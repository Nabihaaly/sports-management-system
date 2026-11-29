-- Puts back the tables and columns that went missing from the shared database.
-- Safe to run more than once: every step is skipped if the thing already exists.
-- It only ADDS. It does not drop or change anything else.
-- Run from the server folder:  npx prisma db execute --file prisma/restore_missing.sql

-- reviews_discount_contact
ALTER TABLE "Court" ADD COLUMN IF NOT EXISTS "usualPricePKR" INTEGER;
ALTER TABLE "VenueApplicationDetails" ADD COLUMN IF NOT EXISTS "contactPhone" TEXT;

CREATE TABLE IF NOT EXISTS "Review" (
    "id" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Review_venueId_idx" ON "Review"("venueId");
CREATE UNIQUE INDEX IF NOT EXISTS "Review_venueId_userId_key" ON "Review"("venueId", "userId");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Review_venueId_fkey') THEN
    ALTER TABLE "Review" ADD CONSTRAINT "Review_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "VenueApplicationDetails"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Review_userId_fkey') THEN
    ALTER TABLE "Review" ADD CONSTRAINT "Review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;

-- add_live_streams
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'LiveStreamStatus') THEN
    CREATE TYPE "LiveStreamStatus" AS ENUM ('LIVE', 'ENDED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'LiveVisibility') THEN
    CREATE TYPE "LiveVisibility" AS ENUM ('FRIENDS', 'PUBLIC');
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS "LiveStream" (
    "id" TEXT NOT NULL,
    "hostUserId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "visibility" "LiveVisibility" NOT NULL DEFAULT 'FRIENDS',
    "roomName" TEXT NOT NULL,
    "status" "LiveStreamStatus" NOT NULL DEFAULT 'LIVE',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),

    CONSTRAINT "LiveStream_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "LiveStream_roomName_key" ON "LiveStream"("roomName");
CREATE INDEX IF NOT EXISTS "LiveStream_status_startedAt_idx" ON "LiveStream"("status", "startedAt");
CREATE INDEX IF NOT EXISTS "LiveStream_hostUserId_status_idx" ON "LiveStream"("hostUserId", "status");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LiveStream_hostUserId_fkey') THEN
    ALTER TABLE "LiveStream" ADD CONSTRAINT "LiveStream_hostUserId_fkey" FOREIGN KEY ("hostUserId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
