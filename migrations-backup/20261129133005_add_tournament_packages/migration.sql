/*
  Warnings:

  - You are about to drop the column `usualPricePKR` on the `Court` table. All the data in the column will be lost.
  - You are about to drop the column `contactPhone` on the `VenueApplicationDetails` table. All the data in the column will be lost.
  - You are about to drop the `LiveStream` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `Review` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "TournamentPackageStatus" AS ENUM ('AVAILABLE', 'BOOKED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TournamentBookingStatus" AS ENUM ('PENDING', 'CONFIRMED', 'CANCELLED');

-- DropForeignKey
ALTER TABLE "LiveStream" DROP CONSTRAINT "LiveStream_hostUserId_fkey";

-- DropForeignKey
ALTER TABLE "Review" DROP CONSTRAINT "Review_userId_fkey";

-- DropForeignKey
ALTER TABLE "Review" DROP CONSTRAINT "Review_venueId_fkey";

-- AlterTable
ALTER TABLE "Court" DROP COLUMN "usualPricePKR";

-- AlterTable
ALTER TABLE "VenueApplicationDetails" DROP COLUMN "contactPhone";

-- DropTable
DROP TABLE "LiveStream";

-- DropTable
DROP TABLE "Review";

-- DropEnum
DROP TYPE "LiveStreamStatus";

-- DropEnum
DROP TYPE "LiveVisibility";

-- CreateTable
CREATE TABLE "TournamentPackage" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "rules" TEXT NOT NULL,
    "tournamentDate" DATE NOT NULL,
    "startTime" TEXT NOT NULL,
    "endTime" TEXT NOT NULL,
    "courtCount" INTEGER NOT NULL,
    "pricePKR" INTEGER NOT NULL,
    "refereeIncluded" BOOLEAN NOT NULL DEFAULT false,
    "drinksIncluded" BOOLEAN NOT NULL DEFAULT false,
    "equipmentIncluded" BOOLEAN NOT NULL DEFAULT false,
    "status" "TournamentPackageStatus" NOT NULL DEFAULT 'AVAILABLE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TournamentPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TournamentPackageCourt" (
    "id" TEXT NOT NULL,
    "tournamentPackageId" TEXT NOT NULL,
    "courtId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TournamentPackageCourt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TournamentBooking" (
    "id" TEXT NOT NULL,
    "tournamentPackageId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "TournamentBookingStatus" NOT NULL DEFAULT 'PENDING',
    "totalPricePKR" INTEGER NOT NULL,
    "bookedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TournamentBooking_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TournamentPackage_venueId_idx" ON "TournamentPackage"("venueId");

-- CreateIndex
CREATE INDEX "TournamentPackage_tournamentDate_status_idx" ON "TournamentPackage"("tournamentDate", "status");

-- CreateIndex
CREATE INDEX "TournamentPackage_status_idx" ON "TournamentPackage"("status");

-- CreateIndex
CREATE INDEX "TournamentPackageCourt_courtId_idx" ON "TournamentPackageCourt"("courtId");

-- CreateIndex
CREATE UNIQUE INDEX "TournamentPackageCourt_tournamentPackageId_courtId_key" ON "TournamentPackageCourt"("tournamentPackageId", "courtId");

-- CreateIndex
CREATE INDEX "TournamentBooking_tournamentPackageId_status_idx" ON "TournamentBooking"("tournamentPackageId", "status");

-- CreateIndex
CREATE INDEX "TournamentBooking_userId_idx" ON "TournamentBooking"("userId");

-- AddForeignKey
ALTER TABLE "TournamentPackage" ADD CONSTRAINT "TournamentPackage_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "VenueApplicationDetails"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentPackageCourt" ADD CONSTRAINT "TournamentPackageCourt_tournamentPackageId_fkey" FOREIGN KEY ("tournamentPackageId") REFERENCES "TournamentPackage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentPackageCourt" ADD CONSTRAINT "TournamentPackageCourt_courtId_fkey" FOREIGN KEY ("courtId") REFERENCES "Court"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentBooking" ADD CONSTRAINT "TournamentBooking_tournamentPackageId_fkey" FOREIGN KEY ("tournamentPackageId") REFERENCES "TournamentPackage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TournamentBooking" ADD CONSTRAINT "TournamentBooking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
