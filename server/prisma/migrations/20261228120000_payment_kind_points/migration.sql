-- Card payment for split shares + reward points with card (additive, safe to run twice).
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "kind" TEXT NOT NULL DEFAULT 'SINGLE';
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "usePoints" BOOLEAN NOT NULL DEFAULT false;
