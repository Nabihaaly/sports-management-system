import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ApplicationStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateApplicationDto } from './dto/create-application.dto';
import { BadRequestException } from '@nestjs/common'; // existing import mein
import { StorageService } from '../storage/storage.service';
import { assertImage, imagePath, IMAGE_BUCKET } from '../storage/image.util';

@Injectable()
export class VenueApplicationService {
  constructor(private prisma: PrismaService,
    private storage: StorageService) {}

  // Pehli application: owner personal details + pehla venue (ek transaction mein).
  // Baad ki applications: owner profile already hai → sirf venue banta hai, personal details
  // dobara nahi maangte (frontend bhi section chhupa deta hai).
  async createApplication(userId: string, dto: CreateApplicationDto) {
    const { venueOwner, venueDetails } = dto;

    const venueData = {
      venueName: venueDetails.venueName,
      description: venueDetails.description,
      address: venueDetails.address,
      city: venueDetails.city,
      images: venueDetails.images ?? [],
      businessRegistration: venueDetails.businessRegistration ?? '',
      sizeOfVenue: venueDetails.sizeOfVenue,
      courtsPriceRange: venueDetails.courtsPriceRange,
      contactPhone: venueDetails.contactPhone?.trim() || null,
    };

    const existingOwner = await this.prisma.venueOwnerPersonal.findUnique({
      where: { userId },
    });

    if (existingOwner) {
      const venue = await this.prisma.venueApplicationDetails.create({
        data: { ...venueData, venueOwnerId: existingOwner.id },
      });
      return { owner: existingOwner, venue };
    }

    if (!venueOwner) {
      throw new BadRequestException(
        'Owner details (fullName, cnic, phoneNumber) are required for your first application',
      );
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const owner = await tx.venueOwnerPersonal.create({
          data: {
            userId,
            fullName: venueOwner.fullName,
            cnic: venueOwner.cnic,
            phoneNumber: venueOwner.phoneNumber,
          },
        });
        const venue = await tx.venueApplicationDetails.create({
          data: { ...venueData, venueOwnerId: owner.id },
        });
        return { owner, venue };
      });
    } catch (error) {
      // P2002 = unique constraint (cnic kisi aur owner ka hai)
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'An owner with this CNIC is already registered',
        );
      }
      throw error;
    }
  }

  // Owner ka "effective status" — frontend (redirect, applicationStatus page, Navbar)
  // sirf is ek field pe chalta hai:
  //
  //   null      → owner ne abhi koi application nahi bhari     → /venueApplication
  //   APPROVED  → owner ka KOI EK venue approved hai            → /venueDashboard
  //   PENDING / REJECTED → sabse naye venue ka status          → /applicationStatus
  //
  // "koi ek approved" ka rule isliye: verified owner naya venue add kare jo PENDING ho,
  // to wo dashboard se bahar na ho jaye. Owner-level verification yahin se derive hoti hai,
  // DB mein alag column nahi.
  async getStatus(userId: string) {
    const owner = await this.prisma.venueOwnerPersonal.findUnique({
      where: { userId },
      select: {
        venues: {
          orderBy: { createdAt: 'desc' }, // [0] = sabse naya venue
          select: { status: true },
        },
      },
    });

    // hasOwnerProfile → frontend ko pata chalta hai personal details dobara maangni hain ya nahi
    if (!owner || owner.venues.length === 0) {
      return { status: null, hasOwnerProfile: !!owner };
    }

    const anyApproved = owner.venues.some(
      (v) => v.status === ApplicationStatus.APPROVED,
    );

    return {
      status: anyApproved ? ApplicationStatus.APPROVED : owner.venues[0].status,
      hasOwnerProfile: true,
    };
  }

  // Venue activate / deactivate (SRS FR-14: deactivate without deleting history).
  // Sirf owner ka apna, APPROVED venue — isliye where mein teeno conditions.
  // Venue aur uske saare courts ek transaction mein update hote hain,
  // taake venue inactive aur court active jaisi state kabhi na bane.
  async setVenueActive(userId: string, venueId: string, isActive: boolean) {
    const venue = await this.prisma.venueApplicationDetails.findFirst({
      where: {
        id: venueId,
        venueOwner: { userId },             // ownership check (relation filter)
        status: ApplicationStatus.APPROVED,
      },
      select: { id: true },
    });
    if (!venue) {
      throw new NotFoundException('Approved venue not found');
    }

    const [updatedVenue] = await this.prisma.$transaction([
      this.prisma.venueApplicationDetails.update({
        where: { id: venue.id },
        data: { isActive },
        select: { id: true, isActive: true },
      }),
      this.prisma.court.updateMany({
        where: { venueId: venue.id },
        data: { isActive },
      }),
    ]);

    return updatedVenue;
  }
    // Photos upload (application form se pehle). Venue row abhi nahi hoti → folder venues/<userId>/
  async uploadImages(userId: string, files?: Express.Multer.File[]) {
    if (!files?.length) {
      throw new BadRequestException('No files uploaded (field name: files)');
    }
    const urls: string[] = [];
    for (const f of files) {
      const { contentType, ext } = assertImage(f);
      urls.push(
        await this.storage.upload(
          IMAGE_BUCKET,
          imagePath(`venues/${userId}`, ext),
          f.buffer,
          contentType,
        ),
      );
    }
    return { urls };
  }

  // Venue ki image list replace. Jo URL list se nikla aur humari bucket ka tha → file delete.
  async setImages(userId: string, venueId: string, images: string[]) {
    const venue = await this.prisma.venueApplicationDetails.findFirst({
      where: { id: venueId, venueOwner: { userId } },
      select: { id: true, images: true },
    });
    if (!venue) throw new NotFoundException('Venue not found');

    const updated = await this.prisma.venueApplicationDetails.update({
      where: { id: venue.id },
      data: { images },
      select: { id: true, images: true },
    });

    const removed = venue.images.filter((u) => !images.includes(u));
    for (const u of removed) {
      const p = this.storage.pathFromUrl(IMAGE_BUCKET, u);
      if (p) await this.storage.remove(IMAGE_BUCKET, p);
    }
    return updated;
  }

  // Owner sets / clears the public contact number of one of their venues
  async setContactPhone(userId: string, venueId: string, contactPhone?: string | null) {
    const venue = await this.prisma.venueApplicationDetails.findFirst({
      where: { id: venueId, venueOwner: { userId } },
      select: { id: true },
    });
    if (!venue) throw new NotFoundException('Venue not found');

    return this.prisma.venueApplicationDetails.update({
      where: { id: venue.id },
      data: { contactPhone: contactPhone?.trim() || null },
      select: { id: true, contactPhone: true },
    });
  }
}
