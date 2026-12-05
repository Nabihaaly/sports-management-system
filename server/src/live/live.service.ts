import {
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { LiveStreamStatus, LiveVisibility } from '@prisma/client';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { PrismaService } from '../prisma/prisma.service';
import { StartLiveDto } from './dto/start-live.dto';

// LiveKit carries the video (WebRTC). This service only decides WHO may join
// and hands out short-lived tokens. Keys stay on the server:
//   LIVEKIT_URL=wss://<project>.livekit.cloud  LIVEKIT_API_KEY=...  LIVEKIT_API_SECRET=...
@Injectable()
export class LiveService {
  private readonly url = process.env.LIVEKIT_URL ?? '';
  private readonly apiKey = process.env.LIVEKIT_API_KEY ?? '';
  private readonly apiSecret = process.env.LIVEKIT_API_SECRET ?? '';

  constructor(private prisma: PrismaService) {}

  private assertConfigured() {
    if (!this.url || !this.apiKey || !this.apiSecret) {
      throw new InternalServerErrorException(
        'Live streaming is not set up on the server (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET)',
      );
    }
  }

  private roomClient() {
    // REST API uses http(s); the browser uses ws(s)
    const httpUrl = this.url.replace(/^ws/, 'http');
    return new RoomServiceClient(httpUrl, this.apiKey, this.apiSecret);
  }

  // How far this computer's clock is from real time, in minutes (+ = ahead).
  // LiveKit rejects every token when the clock is wrong, even with correct keys.
  private async clockSkewMinutes(): Promise<number | null> {
    try {
      const res = await fetch(this.url.replace(/^ws/, 'http'));
      const serverDate = res.headers.get('date');
      if (!serverDate) return null;
      return Math.round((Date.now() - new Date(serverDate).getTime()) / 60000);
    } catch {
      return null;
    }
  }

  // Ask LiveKit something small with our keys. If something is wrong, fail here
  // with a clear message instead of a browser stuck on "Connecting…".
  private async assertKeysWork() {
    try {
      await this.roomClient().listRooms([]);
    } catch (e) {
      // The raw error contains a token, so never send it to the browser.
      const raw = e instanceof Error ? e.message : String(e);
      const skew = await this.clockSkewMinutes();

      let hint: string;
      if ((skew !== null && Math.abs(skew) > 5) || /not valid yet|expired/i.test(raw)) {
        const size =
          skew === null
            ? ''
            : ` It is about ${Math.abs(skew) >= 90 ? `${Math.round(Math.abs(skew) / 60)} hours` : `${Math.abs(skew)} minutes`} ${skew > 0 ? 'ahead' : 'behind'}.`;
        hint = `this computer's clock is wrong.${size} Set the correct time zone and turn on automatic time in Windows.`;
      } else if (/invalid api key/i.test(raw)) {
        hint = 'LIVEKIT_API_KEY is not a key of this LiveKit project. Fix server/.env.';
      } else if (/invalid token/i.test(raw)) {
        hint = 'LIVEKIT_API_SECRET does not match LIVEKIT_API_KEY. Fix server/.env.';
      } else {
        hint = 'LiveKit could not be reached at LIVEKIT_URL. Check server/.env and your internet.';
      }
      throw new InternalServerErrorException(
        `Live streaming is not set up correctly: ${hint} Then restart the server.`,
      );
    }
  }

  private readonly streamSelect = {
    id: true,
    title: true,
    visibility: true,
    status: true,
    startedAt: true,
    endedAt: true,
    hostUserId: true,
    host: {
      select: {
        name: true,
        playerProfile: {
          select: { id: true, displayName: true, profilePicture: true, city: true },
        },
      },
    },
  } as const;

  // userIds of this player's accepted friends
  private async friendIds(userId: string): Promise<Set<string>> {
    const rows = await this.prisma.friend.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ senderId: userId }, { receiverId: userId }],
      },
      select: { senderId: true, receiverId: true },
    });
    return new Set(rows.map((r) => (r.senderId === userId ? r.receiverId : r.senderId)));
  }

  private async areFriends(a: string, b: string) {
    const row = await this.prisma.friend.findFirst({
      where: {
        status: 'ACCEPTED',
        OR: [
          { senderId: a, receiverId: b },
          { senderId: b, receiverId: a },
        ],
      },
      select: { id: true },
    });
    return !!row;
  }

  // If the host closed the tab without pressing End, LiveKit removes the empty
  // room but our row would stay LIVE. Mark such streams as ended.
  private async endStale(streams: { id: string; roomName: string; startedAt: Date }[]) {
    const old = streams.filter((s) => Date.now() - s.startedAt.getTime() > 90_000);
    if (old.length === 0) return new Set<string>();
    try {
      const rooms = await this.roomClient().listRooms(old.map((s) => s.roomName));
      const alive = new Set(rooms.filter((r) => r.numParticipants > 0).map((r) => r.name));
      const dead = old.filter((s) => !alive.has(s.roomName)).map((s) => s.id);
      if (dead.length > 0) {
        await this.prisma.liveStream.updateMany({
          where: { id: { in: dead }, status: LiveStreamStatus.LIVE },
          data: { status: LiveStreamStatus.ENDED, endedAt: new Date() },
        });
      }
      return new Set(dead);
    } catch {
      return new Set<string>(); // LiveKit not reachable → leave the list as it is
    }
  }

  async listWatchable(userId: string) {
    const friends = await this.friendIds(userId);

    const live = await this.prisma.liveStream.findMany({
      where: {
        status: LiveStreamStatus.LIVE,
        hostUserId: { not: userId },
        OR: [
          { visibility: LiveVisibility.PUBLIC },
          { hostUserId: { in: [...friends] } },
        ],
      },
      orderBy: { startedAt: 'desc' },
      select: { ...this.streamSelect, roomName: true },
    });

    const dead = await this.endStale(live);

    return live
      .filter((s) => !dead.has(s.id))
      .map(({ roomName: _room, ...s }) => ({ ...s, isFriend: friends.has(s.hostUserId) }));
  }

  async mine(userId: string) {
    const stream = await this.prisma.liveStream.findFirst({
      where: { hostUserId: userId, status: LiveStreamStatus.LIVE },
      orderBy: { startedAt: 'desc' },
      select: this.streamSelect,
    });
    return { stream };
  }

  // FR-13: on a player's profile, show their stream if I am allowed to watch it
  async byProfile(userId: string, profileId: string) {
    const profile = await this.prisma.playerProfile.findUnique({
      where: { id: profileId },
      select: { userId: true },
    });
    if (!profile) return { stream: null };

    const stream = await this.prisma.liveStream.findFirst({
      where: { hostUserId: profile.userId, status: LiveStreamStatus.LIVE },
      orderBy: { startedAt: 'desc' },
      select: this.streamSelect,
    });
    if (!stream) return { stream: null };

    const isFriend = await this.areFriends(userId, profile.userId);
    const allowed =
      profile.userId === userId || stream.visibility === LiveVisibility.PUBLIC || isFriend;
    return { stream: allowed ? { ...stream, isFriend } : null };
  }

  // Loads a stream and checks the viewer may see it
  private async loadAllowed(userId: string, id: string) {
    const stream = await this.prisma.liveStream.findUnique({
      where: { id },
      select: { ...this.streamSelect, roomName: true },
    });
    if (!stream) throw new NotFoundException('Stream not found');

    const isHost = stream.hostUserId === userId;
    const isFriend = isHost ? false : await this.areFriends(userId, stream.hostUserId);

    if (!isHost && stream.visibility !== LiveVisibility.PUBLIC && !isFriend) {
      throw new ForbiddenException("Only the host's friends can watch this stream");
    }
    return { stream, isHost, isFriend };
  }

  async getOne(userId: string, id: string) {
    const { stream, isHost, isFriend } = await this.loadAllowed(userId, id);
    const { roomName: _room, ...rest } = stream;
    return { ...rest, isHost, isFriend };
  }

  private async makeToken(roomName: string, userId: string, canPublish: boolean) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        playerProfile: { select: { displayName: true, profilePicture: true } },
      },
    });

    const at = new AccessToken(this.apiKey, this.apiSecret, {
      identity: userId,
      name: user?.playerProfile?.displayName || user?.name || 'Player',
      // shown in the "watching" list
      metadata: JSON.stringify({ picture: user?.playerProfile?.profilePicture ?? null }),
      ttl: '6h',
    });
    at.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish,          // camera + mic: host only
      canPublishData: true, // chat: everyone in the room
      canSubscribe: true,
    });
    return at.toJwt();
  }

  // One running stream per player: starting a new one ends the old one.
  async start(userId: string, dto: StartLiveDto) {
    this.assertConfigured();
    await this.assertKeysWork();

    await this.prisma.liveStream.updateMany({
      where: { hostUserId: userId, status: LiveStreamStatus.LIVE },
      data: { status: LiveStreamStatus.ENDED, endedAt: new Date() },
    });

    const created = await this.prisma.liveStream.create({
      data: {
        hostUserId: userId,
        title: dto.title.trim(),
        visibility: dto.visibility ?? LiveVisibility.FRIENDS,
        roomName: `live_${userId}_${Date.now()}`,
      },
      select: { ...this.streamSelect, roomName: true },
    });

    const { roomName, ...stream } = created;
    const token = await this.makeToken(roomName, userId, true);
    return { stream: { ...stream, isHost: true, isFriend: false }, token, url: this.url };
  }

  async end(userId: string, id: string) {
    const stream = await this.prisma.liveStream.findUnique({
      where: { id },
      select: { id: true, hostUserId: true, status: true, roomName: true },
    });
    if (!stream) throw new NotFoundException('Stream not found');
    if (stream.hostUserId !== userId) {
      throw new ForbiddenException('Only the host can end this stream');
    }
    if (stream.status === LiveStreamStatus.ENDED) {
      return { id: stream.id, status: stream.status };
    }

    const updated = await this.prisma.liveStream.update({
      where: { id: stream.id },
      data: { status: LiveStreamStatus.ENDED, endedAt: new Date() },
      select: { id: true, status: true, endedAt: true },
    });

    // Close the room so every viewer is disconnected
    try {
      await this.roomClient().deleteRoom(stream.roomName);
    } catch {
      /* the room may already be gone */
    }
    return updated;
  }

  async joinToken(userId: string, id: string) {
    this.assertConfigured();
    const { stream, isHost } = await this.loadAllowed(userId, id);

    if (stream.status !== LiveStreamStatus.LIVE) {
      throw new ForbiddenException('This stream has ended');
    }

    const token = await this.makeToken(stream.roomName, userId, isHost);
    return { token, url: this.url, isHost };
  }
}
