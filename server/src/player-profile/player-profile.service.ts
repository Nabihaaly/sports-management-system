
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/update-profile.dto';

import { StorageService } from '../storage/storage.service';
import { assertImage, imagePath, IMAGE_BUCKET } from '../storage/image.util';

@Injectable()
export class PlayerProfileService {
  constructor(private prisma: PrismaService,
    private storage: StorageService) {}

  // Areas a player can choose in their profile
  async getAreas() {
    const areas = await this.prisma.area.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        latitude: true,
        longitude: true,
      },
    });

    return { areas };
  }

  // Get logged-in player's profile
  async getProfile(userId: string) {
    const profile = await this.prisma.playerProfile.findUnique({
      where: { userId },
      include: {
        area: { select: { id: true, name: true } },
      },
    });

    // null means profile has not been created yet
    return { profile };
  }

  // Search other players by display name
  async searchPlayers(userId: string, name: string) {
    const searchName = name?.trim();

    if (!searchName) {
      return { players: [] };
    }

    const players = await this.prisma.playerProfile.findMany({
      where: {
        userId: {
          not: userId,
        },

        displayName: {
          contains: searchName,
          mode: 'insensitive',
        },
      },

      select: {
        id: true,
        displayName: true,
        city: true,
        profilePicture: true,
        skillLevel: true,
        preferredSports: true,
        availableForMatching: true,
      },

      take: 20,
      orderBy: {
        displayName: 'asc',
      },
    });

    return { players };
  }

  // Create or update player profile
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const existing = await this.prisma.playerProfile.findUnique({
      where: { userId },
    });

    // Get required fields from new data or existing profile
    const displayName = dto.displayName ?? existing?.displayName;
    const city = dto.city ?? existing?.city;
    const skillLevel = dto.skillLevel ?? existing?.skillLevel;
    const areaId = dto.areaId?.trim() || existing?.areaId;

    // Require display name and city
    if (!displayName?.trim() || !city?.trim()) {
      throw new BadRequestException(
        'Display name and home city are required.',
      );
    }

    // Skill level and area are mandatory
    if (!skillLevel) {
      throw new BadRequestException('Please select your skill level.');
    }

    if (!areaId) {
      throw new BadRequestException('Please select your area.');
    }

    const area = await this.prisma.area.findFirst({
      where: { id: areaId, isActive: true },
      select: { id: true },
    });

    if (!area) {
      throw new BadRequestException('Please select a valid area.');
    }

    const isProfileComplete = Boolean(
      displayName.trim() && city.trim() && skillLevel && areaId,
    );

    const profile = await this.prisma.playerProfile.upsert({
      where: { userId },

      create: {
        userId,
        displayName: displayName.trim(),
        city: city.trim(),
        bio: dto.bio,
        profilePicture: dto.profilePicture,
        skillLevel,
        areaId,
        availableForMatching: dto.availableForMatching ?? false,
        preferredSports: dto.preferredSports ?? [],
        isProfileComplete,
      },

      update: {
        ...dto,
        displayName: displayName.trim(),
        city: city.trim(),
        skillLevel,
        areaId,
        isProfileComplete,
      },
      include: {
        area: { select: { id: true, name: true } },
      },
    });

    return { profile };
  }
    // Profile picture upload: validate → Supabase → URL save → purani file delete.
  // Profile row honi chahiye (displayName/city required hain) → pehle Save, phir photo.
  async uploadPicture(userId: string, file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded (field name: file)');
    }
    const { contentType, ext } = assertImage(file);

    const existing = await this.prisma.playerProfile.findUnique({
      where: { userId },
      select: { profilePicture: true },
    });
    if (!existing) {
      throw new BadRequestException(
        'Save your display name and city first, then add a photo.',
      );
    }

    const url = await this.storage.upload(
      IMAGE_BUCKET,
      imagePath(`profiles/${userId}`, ext),
      file.buffer,
      contentType,
    );

    const profile = await this.prisma.playerProfile.update({
      where: { userId },
      data: { profilePicture: url },
    });

    // Purani picture sirf tab delete jab wo humari bucket ki thi
    const oldPath =
      existing.profilePicture &&
      this.storage.pathFromUrl(IMAGE_BUCKET, existing.profilePicture);
    if (oldPath) await this.storage.remove(IMAGE_BUCKET, oldPath);

    return { profile };
  }

  async removePicture(userId: string) {
    const existing = await this.prisma.playerProfile.findUnique({
      where: { userId },
      select: { profilePicture: true },
    });
    if (!existing?.profilePicture) return this.getProfile(userId);

    const profile = await this.prisma.playerProfile.update({
      where: { userId },
      data: { profilePicture: null },
    });

    const oldPath = this.storage.pathFromUrl(IMAGE_BUCKET, existing.profilePicture);
    if (oldPath) await this.storage.remove(IMAGE_BUCKET, oldPath);

    return { profile };
  }

  // Get another player's public profile
async getPublicProfile(profileId: string) {
  const profile = await this.prisma.playerProfile.findUnique({
    where: {
      id: profileId,
    },
    select: {
      id: true,
      displayName: true,
      city: true,
      bio: true,
      profilePicture: true,
      skillLevel: true,
      preferredSports: true,
      availableForMatching: true,
      area: { select: { id: true, name: true } },
    },
  });

  if (!profile) {
    throw new NotFoundException('Player profile not found');
  }

  return { profile };
}
}