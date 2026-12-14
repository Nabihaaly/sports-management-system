-- AlterTable
ALTER TABLE "PlayerProfile" ADD COLUMN     "areaId" TEXT;

-- CreateTable
CREATE TABLE "Area" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Area_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Area_name_key" ON "Area"("name");

-- CreateIndex
CREATE INDEX "PlayerProfile_areaId_idx" ON "PlayerProfile"("areaId");

-- AddForeignKey
ALTER TABLE "PlayerProfile" ADD CONSTRAINT "PlayerProfile_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "Area"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Seed Karachi areas
INSERT INTO "Area" ("id", "name", "latitude", "longitude", "updatedAt") VALUES
  ('area_001', 'North Nazimabad', 24.9416, 67.0309, CURRENT_TIMESTAMP),
  ('area_002', 'Sakhi Hassan', 24.9557, 67.0432, CURRENT_TIMESTAMP),
  ('area_003', 'Shadman Town', 24.9569, 67.0531, CURRENT_TIMESTAMP),
  ('area_004', 'Buffer Zone', 24.9585, 67.0680, CURRENT_TIMESTAMP),
  ('area_005', 'Nazimabad', 24.9186, 67.0320, CURRENT_TIMESTAMP),
  ('area_006', 'Federal B Area', 24.9339, 67.0617, CURRENT_TIMESTAMP),
  ('area_007', 'Karimabad', 24.9135, 67.0585, CURRENT_TIMESTAMP),
  ('area_008', 'Azizabad', 24.9265, 67.0560, CURRENT_TIMESTAMP),
  ('area_009', 'Water Pump', 24.9355, 67.0675, CURRENT_TIMESTAMP),
  ('area_010', 'Aisha Manzil', 24.9325, 67.0730, CURRENT_TIMESTAMP),
  ('area_011', 'Gulberg', 24.9320, 67.0460, CURRENT_TIMESTAMP),
  ('area_012', 'Liaquatabad', 24.9012, 67.0445, CURRENT_TIMESTAMP),
  ('area_013', 'New Karachi', 24.9968, 67.0660, CURRENT_TIMESTAMP),
  ('area_014', 'North Karachi', 24.9830, 67.0580, CURRENT_TIMESTAMP),
  ('area_015', 'Gulshan-e-Iqbal', 24.9207, 67.0924, CURRENT_TIMESTAMP),
  ('area_016', 'Gulistan-e-Johar', 24.9262, 67.1296, CURRENT_TIMESTAMP),
  ('area_017', 'PECHS', 24.8716, 67.0599, CURRENT_TIMESTAMP),
  ('area_018', 'Bahadurabad', 24.8819, 67.0695, CURRENT_TIMESTAMP),
  ('area_019', 'Tariq Road', 24.8712, 67.0580, CURRENT_TIMESTAMP),
  ('area_020', 'Shahrah-e-Faisal', 24.8645, 67.0530, CURRENT_TIMESTAMP),
  ('area_021', 'Jamshed Town', 24.8780, 67.0480, CURRENT_TIMESTAMP),
  ('area_022', 'Mehmoodabad', 24.8550, 67.0710, CURRENT_TIMESTAMP),
  ('area_023', 'Manzoor Colony', 24.8490, 67.0760, CURRENT_TIMESTAMP),
  ('area_024', 'Akhtar Colony', 24.8380, 67.0720, CURRENT_TIMESTAMP),
  ('area_025', 'Gulshan-e-Jamal', 24.8965, 67.1160, CURRENT_TIMESTAMP),
  ('area_026', 'PIB Colony', 24.8920, 67.0550, CURRENT_TIMESTAMP),
  ('area_027', 'Scheme 33', 24.9650, 67.1450, CURRENT_TIMESTAMP),
  ('area_028', 'Safoora', 24.9420, 67.1480, CURRENT_TIMESTAMP),
  ('area_029', 'Clifton', 24.8138, 67.0300, CURRENT_TIMESTAMP),
  ('area_030', 'DHA Phase 1', 24.8165, 67.0530, CURRENT_TIMESTAMP),
  ('area_031', 'DHA Phase 2', 24.8165, 67.0530, CURRENT_TIMESTAMP),
  ('area_032', 'DHA Phase 3', 24.8165, 67.0530, CURRENT_TIMESTAMP),
  ('area_033', 'DHA Phase 4', 24.8165, 67.0530, CURRENT_TIMESTAMP),
  ('area_034', 'DHA Phase 5', 24.7980, 67.0620, CURRENT_TIMESTAMP),
  ('area_035', 'DHA Phase 6', 24.7980, 67.0620, CURRENT_TIMESTAMP),
  ('area_036', 'DHA Phase 7', 24.7980, 67.0620, CURRENT_TIMESTAMP),
  ('area_037', 'DHA Phase 8', 24.7980, 67.0620, CURRENT_TIMESTAMP),
  ('area_038', 'Saddar', 24.8607, 67.0274, CURRENT_TIMESTAMP),
  ('area_039', 'Civil Lines', 24.8485, 67.0260, CURRENT_TIMESTAMP),
  ('area_040', 'Boat Basin', 24.8220, 67.0180, CURRENT_TIMESTAMP),
  ('area_041', 'Lyari', 24.8640, 67.0050, CURRENT_TIMESTAMP),
  ('area_042', 'Kemari', 24.8150, 66.9760, CURRENT_TIMESTAMP),
  ('area_043', 'Korangi', 24.8318, 67.1378, CURRENT_TIMESTAMP),
  ('area_044', 'Landhi Kotal', 24.8430, 67.2020, CURRENT_TIMESTAMP),
  ('area_045', 'Shah Faisal Town', 24.8830, 67.1520, CURRENT_TIMESTAMP),
  ('area_046', 'Malir Town', 24.8940, 67.1960, CURRENT_TIMESTAMP),
  ('area_047', 'Model Colony', 24.9010, 67.1850, CURRENT_TIMESTAMP),
  ('area_048', 'Malir Cantt', 24.9380, 67.2010, CURRENT_TIMESTAMP),
  ('area_049', 'Quaidabad', 24.8790, 67.2580, CURRENT_TIMESTAMP),
  ('area_050', 'SITE Town', 24.8970, 66.9980, CURRENT_TIMESTAMP),
  ('area_051', 'Orangi Town', 24.9480, 66.9920, CURRENT_TIMESTAMP),
  ('area_052', 'Baldia Town', 24.9350, 66.9680, CURRENT_TIMESTAMP)
ON CONFLICT ("name") DO NOTHING;
