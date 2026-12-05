// Adds 15 DUMMY venues (with courts and weekly slots) for demos and testing.
// The venue names are made up. They are not real businesses.
//
// Run from the server folder:
//   node prisma/seed-venues.js owner@example.com    -> add the venues under this owner account
//   node prisma/seed-venues.js --remove             -> delete only the venues this script added
//
// Safe to run twice: a venue that is already there is skipped.
// Every seeded venue has businessRegistration "SEED-…", which is how --remove finds them.
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }),
});

const ALL_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const NO_MONDAY = ALL_DAYS.filter((d) => d !== 'MONDAY');
const IMG = (name) => `/images/venues/${name}.svg`; // pictures live in client/public/images/venues

// court: [name, sport, type, maxPlayers, price, usualPrice|null, open, close, minutes, days]
const c = (courtName, sport, courtType, maxPlayers, price, usual, open, close, minutes = 60, days = ALL_DAYS) => ({
  courtName, sport, courtType, maxPlayers, price, usual, open, close, minutes, days,
});

const VENUES = [
  {
    name: 'Saahil Padel Club', city: 'Karachi', address: 'Block 4, Clifton',
    size: '14,000 sq ft', description: 'Two glass padel courts a few minutes from the sea, with floodlights for night games.',
    images: ['padel', 'tennis'],
    courts: [
      c('Glass Court 1', 'Padel', 'OUTDOOR', 4, 4000, 5000, '08:00', '23:00'),
      c('Glass Court 2', 'Padel', 'OUTDOOR', 4, 4500, null, '08:00', '23:00'),
    ],
  },
  {
    name: 'Khel Ghar Arena', city: 'Karachi', address: 'Khayaban-e-Shahbaz, DHA Phase 6',
    size: '22,000 sq ft', description: 'A multi-sport arena with a covered futsal pitch and a padel court side by side.',
    images: ['futsal', 'padel'],
    courts: [
      c('Main Turf', 'Futsal', 'INDOOR', 12, 6000, 7000, '09:00', '23:00'),
      c('Padel Box', 'Padel', 'OUTDOOR', 4, 3800, null, '09:00', '23:00'),
    ],
  },
  {
    name: 'Gol Maidan Futsal', city: 'Karachi', address: 'Block 13-D, Gulshan-e-Iqbal',
    size: '18,000 sq ft', description: 'Two five-a-side turfs popular with evening leagues and university teams.',
    images: ['futsal'],
    courts: [
      c('Turf A', 'Futsal', 'OUTDOOR', 10, 4500, null, '10:00', '23:00'),
      c('Turf B', 'Futsal', 'OUTDOOR', 10, 4000, 4800, '10:00', '23:00'),
    ],
  },
  {
    name: 'Sixer Nets', city: 'Karachi', address: 'Block H, North Nazimabad',
    size: '9,000 sq ft', description: 'Cricket practice nets with bowling machines and a small tape-ball ground.',
    images: ['cricket'],
    courts: [
      c('Practice Net 1', 'Cricket', 'OUTDOOR', 6, 2000, null, '08:00', '22:00'),
      c('Tape-ball Ground', 'Cricket', 'OUTDOOR', 16, 5000, 6000, '08:00', '22:00', 120),
    ],
  },
  {
    name: 'Shuttle Point', city: 'Karachi', address: 'Block 6, PECHS',
    size: '8,000 sq ft', description: 'Indoor wooden-floor badminton courts with air conditioning.',
    images: ['badminton'],
    courts: [
      c('Court 1', 'Badminton', 'INDOOR', 4, 1800, null, '09:00', '22:00'),
      c('Court 2', 'Badminton', 'INDOOR', 4, 1800, 2200, '09:00', '22:00'),
    ],
  },
  {
    name: 'Baseline Sports Complex', city: 'Karachi', address: 'Precinct 10, Bahria Town',
    size: '40,000 sq ft', description: 'A large complex with tennis, padel and futsal, plus parking and a cafe.',
    images: ['tennis', 'padel', 'futsal'],
    courts: [
      c('Clay Court', 'Tennis', 'OUTDOOR', 4, 3000, null, '07:00', '22:00'),
      c('Padel Court', 'Padel', 'OUTDOOR', 4, 3500, 4200, '07:00', '22:00'),
      c('Seven-a-side Turf', 'Futsal', 'OUTDOOR', 14, 6500, null, '07:00', '22:00'),
    ],
  },
  {
    name: 'Johar Turf Club', city: 'Karachi', address: 'Block 15, Gulistan-e-Johar',
    size: '16,000 sq ft', description: 'A neighbourhood turf for futsal and night cricket.',
    images: ['futsal', 'cricket'],
    courts: [
      c('Futsal Turf', 'Futsal', 'OUTDOOR', 10, 3500, null, '10:00', '23:00'),
      c('Night Cricket Pitch', 'Cricket', 'OUTDOOR', 14, 4000, 5000, '10:00', '23:00', 120),
    ],
  },
  {
    name: 'Seaview Kickoff', city: 'Karachi', address: 'Sea View Road, DHA Phase 8',
    size: '30,000 sq ft', description: 'A full-size football pitch and a hard tennis court with a sea breeze.',
    images: ['futsal', 'tennis'],
    courts: [
      c('Football Pitch', 'Football', 'OUTDOOR', 22, 9000, 11000, '08:00', '22:00', 120),
      c('Hard Court', 'Tennis', 'OUTDOOR', 4, 2800, null, '08:00', '22:00'),
    ],
  },
  {
    name: 'Creekside Padel', city: 'Karachi', address: 'Korangi Creek Road, DHA Phase 7 Extension',
    size: '11,000 sq ft', description: 'Padel-only club with coaching sessions in the mornings.',
    images: ['padel'],
    courts: [
      c('Court A', 'Padel', 'OUTDOOR', 4, 3600, null, '07:00', '23:00'),
      c('Court B', 'Padel', 'INDOOR', 4, 4200, 5000, '07:00', '23:00'),
    ],
  },
  {
    name: 'Cantt Sports Yard', city: 'Karachi', address: 'Malir Cantt',
    size: '20,000 sq ft', description: 'Open ground with a cricket pitch and an outdoor basketball court.',
    images: ['cricket', 'basketball'],
    courts: [
      c('Cricket Ground', 'Cricket', 'OUTDOOR', 22, 7000, null, '08:00', '20:00', 120, NO_MONDAY),
      c('Basketball Court', 'Basketball', 'OUTDOOR', 10, 2500, 3000, '08:00', '20:00', 60, NO_MONDAY),
    ],
  },
  {
    name: 'Dhamaal Indoor Arena', city: 'Karachi', address: 'Block 10, Federal B Area',
    size: '15,000 sq ft', description: 'Fully covered arena, so games go on in rain and summer heat.',
    images: ['futsal', 'badminton'],
    courts: [
      c('Indoor Futsal', 'Futsal', 'INDOOR', 10, 5000, 6000, '10:00', '23:00'),
      c('Badminton Court', 'Badminton', 'INDOOR', 4, 1500, null, '10:00', '23:00'),
    ],
  },
  {
    name: 'Hoop Adda', city: 'Karachi', address: 'Tariq Road, PECHS Block 2',
    size: '7,000 sq ft', description: 'A single full-size basketball court with evening pick-up games.',
    images: ['basketball'],
    courts: [c('Full Court', 'Basketball', 'OUTDOOR', 10, 3000, null, '09:00', '23:00')],
  },
  {
    name: 'Lahori Padel House', city: 'Lahore', address: 'Model Town',
    size: '12,000 sq ft', description: 'Two padel courts with a lounge and racket rental.',
    images: ['padel'],
    courts: [
      c('Court 1', 'Padel', 'OUTDOOR', 4, 4000, 4800, '08:00', '23:00'),
      c('Court 2', 'Padel', 'OUTDOOR', 4, 4000, null, '08:00', '23:00'),
    ],
  },
  {
    name: 'Zinda Dil Futsal Park', city: 'Lahore', address: 'Block G, Johar Town',
    size: '19,000 sq ft', description: 'Futsal turf and a cricket net area with seating for friends.',
    images: ['futsal', 'cricket'],
    courts: [
      c('Futsal Turf', 'Futsal', 'OUTDOOR', 10, 4200, null, '10:00', '23:00'),
      c('Cricket Net', 'Cricket', 'OUTDOOR', 6, 1800, 2200, '10:00', '23:00'),
    ],
  },
  {
    name: 'Margalla Racquet Club', city: 'Islamabad', address: 'F-11 Markaz',
    size: '26,000 sq ft', description: 'Tennis, padel and badminton under the Margalla hills.',
    images: ['tennis', 'padel', 'badminton'],
    courts: [
      c('Tennis Court', 'Tennis', 'OUTDOOR', 4, 3200, null, '07:00', '21:00'),
      c('Padel Court', 'Padel', 'OUTDOOR', 4, 3800, 4500, '07:00', '21:00'),
      c('Badminton Hall', 'Badminton', 'INDOOR', 4, 1600, null, '07:00', '21:00'),
    ],
  },
];

const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
const toHM = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// One row per slot per day, the same shape the owner's "Add court" form saves
function weeklySlots(court) {
  const rows = [];
  for (const day of court.days) {
    for (let start = toMin(court.open); start + court.minutes <= toMin(court.close); start += court.minutes) {
      rows.push({ dayOfWeek: day, startTime: toHM(start), endTime: toHM(start + court.minutes) });
    }
  }
  return rows;
}

const tag = (i) => `SEED-${String(i + 1).padStart(4, '0')}`;

async function remove() {
  const { count } = await prisma.venueApplicationDetails.deleteMany({
    where: { businessRegistration: { startsWith: 'SEED-' } },
  });
  console.log(`Removed ${count} seeded venue(s), with their courts and slots.`);
}

async function add(email) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) throw new Error(`No account with email ${email}. Sign up on the site first.`);
  if (user.role !== 'OWNER') {
    throw new Error(`${email} is a ${user.role} account. Use an account that chose "Venue owner".`);
  }

  // The owner profile normally comes from the venue application form
  let owner = await prisma.venueOwnerPersonal.findUnique({ where: { userId: user.id } });
  if (!owner) {
    owner = await prisma.venueOwnerPersonal.create({
      data: { userId: user.id, fullName: user.name, cnic: `SEED-${user.id.slice(0, 12)}`, phoneNumber: '0000000000' },
    });
    console.log('Created an owner profile for this account.');
  }

  let added = 0;
  for (const [i, v] of VENUES.entries()) {
    const exists = await prisma.venueApplicationDetails.findFirst({
      where: { businessRegistration: tag(i) },
      select: { id: true },
    });
    if (exists) {
      console.log(`skip   ${v.name} (already there)`);
      continue;
    }

    const prices = v.courts.map((x) => x.price);
    await prisma.venueApplicationDetails.create({
      data: {
        venueOwnerId: owner.id,
        venueName: v.name,
        description: v.description,
        address: v.address,
        city: v.city,
        images: v.images.map(IMG),
        businessRegistration: tag(i),
        sizeOfVenue: v.size,
        courtsPriceRange: `Rs ${Math.min(...prices).toLocaleString()} - ${Math.max(...prices).toLocaleString()}`,
        status: 'APPROVED',
        isActive: true,
        courts: {
          create: v.courts.map((court) => ({
            courtName: court.courtName,
            sport: court.sport,
            courtType: court.courtType,
            maxPlayers: court.maxPlayers,
            bookingDurationMinutes: court.minutes,
            description: `${court.sport} at ${v.name}.`,
            pricePerSlotPKR: court.price,
            usualPricePKR: court.usual,
            openingTime: court.open,
            closingTime: court.close,
            operatingDays: court.days,
            images: [IMG(court.sport === 'Football' ? 'futsal' : court.sport.toLowerCase())],
            availabilities: { create: weeklySlots(court) },
          })),
        },
      },
    });
    added += 1;
    console.log(`added  ${v.name} (${v.city}, ${v.courts.length} court${v.courts.length === 1 ? '' : 's'})`);
  }
  console.log(`\nDone. Added ${added} venue(s) under ${email}.`);
}

(async () => {
  const arg = process.argv[2];
  if (arg === '--remove') return remove();
  if (!arg || !arg.includes('@')) {
    console.log('Usage:\n  node prisma/seed-venues.js owner@example.com\n  node prisma/seed-venues.js --remove');
    return;
  }
  return add(arg.toLowerCase());
})()
  .catch((e) => {
    console.error('Seed failed:', e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
