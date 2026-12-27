-- Favourite venues (additive only). Safe to run twice.

CREATE TABLE IF NOT EXISTS "FavoriteVenue" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "venueId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FavoriteVenue_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "FavoriteVenue_venueId_idx" ON "FavoriteVenue"("venueId");

CREATE UNIQUE INDEX IF NOT EXISTS "FavoriteVenue_userId_venueId_key" ON "FavoriteVenue"("userId", "venueId");

DO $$ BEGIN
  ALTER TABLE "FavoriteVenue" ADD CONSTRAINT "FavoriteVenue_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "FavoriteVenue" ADD CONSTRAINT "FavoriteVenue_venueId_fkey" FOREIGN KEY ("venueId") REFERENCES "VenueApplicationDetails"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
