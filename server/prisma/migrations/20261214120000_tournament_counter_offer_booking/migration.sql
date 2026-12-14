-- AlterEnum
ALTER TYPE "TournamentBookingStatus" ADD VALUE 'PENDING_PAYMENT';

-- AlterEnum
ALTER TYPE "TournamentCounterOfferStatus" ADD VALUE 'EXPIRED';

-- AlterEnum
ALTER TYPE "TournamentPackageStatus" ADD VALUE 'LOCKED';

-- AlterTable
ALTER TABLE "TournamentBooking" ADD COLUMN     "counterOfferId" TEXT,
ADD COLUMN     "endTime" TEXT,
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "paymentExpiresAt" TIMESTAMP(3),
ADD COLUMN     "startTime" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "TournamentBooking_counterOfferId_key" ON "TournamentBooking"("counterOfferId");

-- CreateIndex
CREATE INDEX "TournamentBooking_status_paymentExpiresAt_idx" ON "TournamentBooking"("status", "paymentExpiresAt");

-- AddForeignKey
ALTER TABLE "TournamentBooking" ADD CONSTRAINT "TournamentBooking_counterOfferId_fkey" FOREIGN KEY ("counterOfferId") REFERENCES "TournamentCounterOffer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

