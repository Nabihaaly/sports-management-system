import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  scoreCandidatesWithMl,
  type MlCandidatePayload,
} from './ml-matcher.helper';

/* ----------------------------- DTOs ----------------------------- */

export interface CreateMatchRequestDto {
  preferredSport: string;
  availableFrom: string;
  availableUntil: string;
  budget: number;
  courtId?: string;
  notes?: string;
}

export interface GetMatchedPlayersQuery {
  courtId?: string;
  limit?: number;
}

export interface MatchedPlayerDto {
  userId: string;
  profileId: string;
  displayName: string;
  areaName?: string | null;
  skillLevel: string | null;
  budget: number;
  overlapFrom: string;
  overlapUntil: string;
  score: number;
  reasons: string[];
  breakdown: {
    time: number;
    skill: number;
    budget: number;
  };
}

export interface MatchedPlayersResponseDto {
  myRequest: {
    preferredSport: string;
    budget: number | null;
    availableFrom: string;
    availableUntil: string;
  } | null;
  matches: MatchedPlayerDto[];
}

/* --------------------------- Internals --------------------------- */

interface PlayerInfo {
  displayName: string;
  skillLevel: string | null;
  skillRank: number | null; // 1..3, null = not set on profile
  areaName: string | null;
  lat: number | null;
  lng: number | null;
}

interface NormalizedRequest {
  id: string;
  userId: string;
  preferredSport: string;
  availableFrom: Date;
  availableUntil: Date;
  budget: number;
  courtId?: string;
  player: PlayerInfo;
}

// Used only when a profile has no skill / area. Never shown to the user.
const NEUTRAL_SKILL_RANK = 2;
const NEUTRAL_DISTANCE_KM = 8; // rough Karachi cross-town average

// MatchWithPlayers has no relation to User in the schema, so users are
// loaded in a separate query (profile + area for skill and location).
const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  playerProfile: { include: { area: true } },
} as const;

const SKILL_RANK: Record<string, number> = {
  BEGINNER: 1,
  INTERMEDIATE: 2,
  ADVANCED: 3,
  PROFESSIONAL: 3,
  PRO: 3,
  EXPERT: 3,
};

function toSkillRank(level?: string | null): number | null {
  if (!level) return null;
  return SKILL_RANK[String(level).trim().toUpperCase()] ?? null;
}

function clamp(n: number, min = 0, max = 100) {
  return Math.max(min, Math.min(max, n));
}

// Karachi is UTC+5 all year, so no DST handling needed.
function karachiHour(d: Date): number {
  return (d.getUTCHours() + 5) % 24;
}

function haversineKm(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
): number {
  const R = 6371;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(bLat - aLat);
  const dLng = rad(bLng - aLng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/* ----------------------------- Service ----------------------------- */

@Injectable()
export class MatchwithPlayersService {
  private readonly logger = new Logger(MatchwithPlayersService.name);

  // Cast keeps this compiling even if the Prisma model name differs slightly.
  // If your model is not called `matchWithPlayers`, change it here only.
  constructor(private readonly prisma: PrismaService) {}

  private get db() {
    return (this.prisma as any).matchWithPlayers;
  }

  /* ---------------------- Create / update request ---------------------- */

  async createRequest(userId: string, body: CreateMatchRequestDto) {
    if (!body?.preferredSport?.trim()) {
      throw new BadRequestException('preferredSport is required');
    }

    const from = new Date(body.availableFrom);
    const until = new Date(body.availableUntil);
    if (Number.isNaN(from.getTime()) || Number.isNaN(until.getTime())) {
      throw new BadRequestException(
        'Valid availableFrom and availableUntil are required',
      );
    }
    if (until <= from) {
      throw new BadRequestException(
        'availableUntil must be after availableFrom',
      );
    }

    const budget = Number(body.budget ?? 0);
    if (!Number.isFinite(budget) || budget < 0) {
      throw new BadRequestException('budget must be a valid positive number');
    }

    // `budget` is an Int column. userId is not @unique in the schema,
    // so we update the player's latest request instead of using upsert.
    const data = {
      preferredSport: body.preferredSport.trim(),
      availableFrom: from,
      availableUntil: until,
      budget: Math.round(budget),
    };

    const existing = await this.db.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    if (existing) {
      return this.db.update({ where: { id: existing.id }, data });
    }
    return this.db.create({ data: { userId, ...data } });
  }

  /* --------------------------- Find matches --------------------------- */

  async getMatchedPlayers(
    userId: string,
    query: GetMatchedPlayersQuery = {},
  ): Promise<MatchedPlayersResponseDto> {
    const limit = clamp(Number(query.limit ?? 10), 1, 10);
    const now = new Date();

    // 1. My latest request
    const mineRow = await this.db.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    if (!mineRow || new Date(mineRow.availableUntil) <= now) {
      throw new NotFoundException(
        'Active "Request to play" not found. Submit a request on /play first.',
      );
    }

    // 2. Everyone else with an active request (latest one per player)
    const allRows = (await this.db.findMany({
      where: { userId: { not: userId }, availableUntil: { gt: now } },
      orderBy: { createdAt: 'desc' },
    })) as any[];
    const seen = new Set<string>();
    const rows = allRows.filter((r) => {
      if (seen.has(r.userId)) return false;
      seen.add(r.userId);
      return true;
    });

    // 3. Load names, skill and area for everyone in one query
    const users = await this.loadUsers([userId, ...rows.map((r) => r.userId)]);

    const mine = this.normalize(mineRow, users.get(userId));
    const myResponse = {
      preferredSport: mine.preferredSport,
      budget: mine.budget,
      availableFrom: mine.availableFrom.toISOString(),
      availableUntil: mine.availableUntil.toISOString(),
    };

    // 4. Keep only players who can actually play with me:
    //    same sport (any skill, any area) AND a real time overlap.
    const candidates = rows
      .map((r) => this.normalize(r, users.get(r.userId)))
      .filter(
        (c) =>
          c.preferredSport.toLowerCase() === mine.preferredSport.toLowerCase(),
      )
      .map((c) => ({ cand: c, overlap: this.computeOverlap(mine, c, now) }))
      .filter((x) => x.overlap.minutes > 0);

    if (!candidates.length) {
      return { myRequest: myResponse, matches: [] };
    }

    // 4. Cost per player (from the court if we know it)
    const share = await this.resolveShare(
      query.courtId ?? mine.courtId,
      Math.max(mine.budget, 1),
    );

    // 5. Real feature values for every candidate
    const features = candidates.map(({ cand, overlap }) =>
      this.buildFeatures(mine, cand, overlap, share),
    );

    // 6. ML score, with a rule-based fallback if the Python scorer fails
    const mlMap = new Map<string, number>();
    try {
      const payloads = features.map((f) => f.payload);
      const scored = await scoreCandidatesWithMl(payloads, payloads.length);
      for (const row of scored) {
        const pct =
          row.ml_score <= 1
            ? Math.round(row.ml_score * 100)
            : Math.round(row.ml_score);
        mlMap.set(row.user_id, clamp(pct));
      }
    } catch (err) {
      this.logger.error(
        `ML scoring failed, using rule-based fallback: ${
          err instanceof Error ? err.message : String(err)
        }`,
      );
    }

    // 7. Build response
    const matches: MatchedPlayerDto[] = candidates
      .map(({ cand, overlap }, i) => {
        const f = features[i];
        return {
          userId: cand.userId,
          profileId: cand.id,
          displayName: cand.player.displayName,
          areaName: cand.player.areaName,
          skillLevel: cand.player.skillLevel,
          budget: cand.budget,
          overlapFrom: overlap.from.toISOString(),
          overlapUntil: overlap.until.toISOString(),
          score: mlMap.get(cand.userId) ?? f.ruleScore,
          reasons: f.reasons,
          breakdown: f.breakdown,
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    return { myRequest: myResponse, matches };
  }

  /* ----------------------------- Helpers ----------------------------- */

  /** Loads users with their player profile and area, keyed by user id. */
  private async loadUsers(ids: string[]): Promise<Map<string, any>> {
    const users = await (this.prisma as any).user.findMany({
      where: { id: { in: Array.from(new Set(ids)) } },
      select: USER_SELECT,
    });
    return new Map(users.map((u: any) => [u.id, u]));
  }

  /** Turns a request row + its user into a clean object. */
  private normalize(row: any, userRow?: any): NormalizedRequest {
    const user = userRow ?? {};
    const profile = user.playerProfile ?? {};

    const emailName =
      typeof user.email === 'string' ? user.email.split('@')[0] : '';
    const displayName =
      String(profile.displayName ?? '').trim() ||
      String(user.name ?? '').trim() ||
      emailName ||
      'Player';

    const skillLevel: string | null = profile.skillLevel ?? null;
    const areaName: string | null = profile.area?.name ?? null;
    const lat = Number(profile.area?.latitude);
    const lng = Number(profile.area?.longitude);

    return {
      id: row.id,
      userId: row.userId,
      preferredSport: String(row.preferredSport ?? ''),
      availableFrom: new Date(row.availableFrom),
      availableUntil: new Date(row.availableUntil),
      budget: Number(row.budget ?? 0),
      courtId: row.courtId ?? undefined,
      player: {
        displayName,
        skillLevel: skillLevel ? String(skillLevel) : null,
        skillRank: toSkillRank(skillLevel),
        areaName: areaName ? String(areaName) : null,
        lat: Number.isFinite(lat) ? lat : null,
        lng: Number.isFinite(lng) ? lng : null,
      },
    };
  }

  /** Overlap of two windows, ignoring any time already in the past. */
  private computeOverlap(a: NormalizedRequest, b: NormalizedRequest, now: Date) {
    const start = Math.max(
      a.availableFrom.getTime(),
      b.availableFrom.getTime(),
      now.getTime(),
    );
    const end = Math.min(a.availableUntil.getTime(), b.availableUntil.getTime());
    const minutes = Math.max(0, Math.round((end - start) / 60000));
    return {
      minutes,
      from: new Date(minutes > 0 ? start : b.availableFrom.getTime()),
      until: new Date(minutes > 0 ? end : b.availableUntil.getTime()),
      startDiffMinutes: Math.round(
        Math.abs(a.availableFrom.getTime() - b.availableFrom.getTime()) / 60000,
      ),
    };
  }

  /** Per-player cost: court price / max players, else my own budget. */
  private async resolveShare(
    courtId: string | undefined,
    fallback: number,
  ): Promise<number> {
    if (!courtId) return fallback;
    try {
      const court = await (this.prisma as any).court.findUnique({
        where: { id: courtId },
      });
      const price = Number(court?.pricePerSlotPKR);
      const maxPlayers = Number(court?.maxPlayers);
      if (price > 0 && maxPlayers > 0) return Math.round(price / maxPlayers);
    } catch {
      /* court lookup is optional */
    }
    return fallback;
  }

  /** ML payload + rule-based breakdown, all from real data. */
  private buildFeatures(
    mine: NormalizedRequest,
    cand: NormalizedRequest,
    overlap: ReturnType<MatchwithPlayersService['computeOverlap']>,
    share: number,
  ) {
    const me = mine.player;
    const other = cand.player;

    /* Skill: only compare when BOTH players have set a level */
    const skillKnown = me.skillRank != null && other.skillRank != null;
    const skillA = me.skillRank ?? NEUTRAL_SKILL_RANK;
    const skillB = other.skillRank ?? NEUTRAL_SKILL_RANK;
    const skillDiff = skillKnown ? Math.abs(skillA - skillB) : 0;

    /* Area / distance: coordinates > area names > neutral */
    const bothCoords =
      me.lat != null && me.lng != null && other.lat != null && other.lng != null;
    const bothAreas = !!me.areaName && !!other.areaName;
    const sameArea = bothAreas
      ? me.areaName!.trim().toLowerCase() === other.areaName!.trim().toLowerCase()
      : null;

    let distanceKm = NEUTRAL_DISTANCE_KM;
    if (bothCoords) {
      distanceKm = haversineKm(me.lat!, me.lng!, other.lat!, other.lng!);
    } else if (sameArea === true) {
      distanceKm = 0;
    }
    const areaScore = bothCoords
      ? clamp(100 - distanceKm * 5) // 20 km+ => 0
      : sameArea === true
        ? 100
        : sameArea === false
          ? 40
          : 60; // unknown => neutral

    /* Time: share of the shorter window that overlaps */
    const myMins = (mine.availableUntil.getTime() - mine.availableFrom.getTime()) / 60000;
    const candMins = (cand.availableUntil.getTime() - cand.availableFrom.getTime()) / 60000;
    const shorter = Math.max(Math.min(myMins, candMins), 1);
    const timeScore = clamp(Math.round((overlap.minutes / shorter) * 100));

    /* Skill score */
    const skillScore = skillKnown ? clamp(100 - skillDiff * 35) : 50;

    /* Budget: can both afford their share of the court? */
    const minBudget = Math.min(mine.budget, cand.budget);
    const budgetRatio = clamp(minBudget / Math.max(share, 1), 0, 1);
    const budgetScore = Math.round(budgetRatio * 100);

    const ruleScore = Math.round(
      timeScore * 0.4 + skillScore * 0.25 + budgetScore * 0.2 + areaScore * 0.15,
    );

    /* Human-readable reasons, only things that are actually true */
    const reasons: string[] = [`Same sport: ${cand.preferredSport}`];
    reasons.push(`${overlap.minutes}m slot overlap`);
    if (skillKnown) {
      reasons.push(skillDiff === 0 ? 'Same skill level' : skillDiff === 1 ? 'Similar skill' : 'Different skill level');
    }
    if (sameArea === true) reasons.push('Same area');
    else if (bothCoords && distanceKm <= 5) reasons.push(`${distanceKm.toFixed(1)} km away`);
    if (budgetRatio >= 0.8) reasons.push('Budget fits');

    const overlapStartHour = karachiHour(overlap.from);

    const payload: MlCandidatePayload = {
      user_id: cand.userId,
      sport: mine.preferredSport,
      // Categorical inputs need a value the model knows; fall back to
      // neutral defaults for missing profile data only.
      area_a: me.areaName ?? 'Karachi',
      area_b: other.areaName ?? 'Karachi',
      same_area: sameArea === false ? 0 : 1,
      distance_km: Number(distanceKm.toFixed(2)),
      skill_level_a: me.skillLevel ?? 'INTERMEDIATE',
      skill_level_b: other.skillLevel ?? 'INTERMEDIATE',
      skill_num_a: skillA,
      skill_num_b: skillB,
      skill_diff: skillDiff,
      skill_avg: (skillA + skillB) / 2,
      avail_a_hour: karachiHour(mine.availableFrom),
      avail_b_hour: karachiHour(cand.availableFrom),
      is_peak_evening: overlapStartHour >= 18 ? 1 : 0,
      time_overlap_mins: overlap.minutes,
      start_diff_mins: overlap.startDiffMinutes,
      budget_a_pkr: mine.budget,
      budget_b_pkr: cand.budget,
      per_player_share_pkr: share,
      budget_diff_pkr: Math.abs(mine.budget - cand.budget),
      min_budget_vs_share_ratio: Number((minBudget / Math.max(share, 1)).toFixed(2)),
      are_friends: 0,
    };

    return {
      payload,
      ruleScore: clamp(ruleScore),
      reasons,
      breakdown: { time: timeScore, skill: skillScore, budget: budgetScore },
    };
  }
}