-- CreateEnum
CREATE TYPE "RewardTier" AS ENUM ('BRONZE', 'SILVER', 'GOLD');

-- CreateEnum
CREATE TYPE "RewardTransactionType" AS ENUM ('EARNED', 'REDEEMED', 'REVERSED', 'REFUNDED', 'TIER_UP', 'TIER_DOWN');

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "rewardDiscountPKR" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "BookingParticipant" ADD COLUMN     "rewardDiscountPKR" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "TournamentBooking" ADD COLUMN     "rewardDiscountPKR" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "PlayerReward" (
    "userId" TEXT NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "tier" "RewardTier" NOT NULL DEFAULT 'BRONZE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlayerReward_pkey" PRIMARY KEY ("userId")
);

-- CreateTable
CREATE TABLE "RewardTransaction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "RewardTransactionType" NOT NULL,
    "points" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "bookingId" TEXT,
    "tournamentBookingId" TEXT,
    "tier" "RewardTier",
    "seenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RewardTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RewardTransaction_userId_createdAt_idx" ON "RewardTransaction"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RewardTransaction_userId_type_bookingId_key" ON "RewardTransaction"("userId", "type", "bookingId");

-- CreateIndex
CREATE UNIQUE INDEX "RewardTransaction_userId_type_tournamentBookingId_key" ON "RewardTransaction"("userId", "type", "tournamentBookingId");

-- AddForeignKey
ALTER TABLE "PlayerReward" ADD CONSTRAINT "PlayerReward_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RewardTransaction" ADD CONSTRAINT "RewardTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

