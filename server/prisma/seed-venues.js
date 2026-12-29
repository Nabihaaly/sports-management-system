// Adds 15 Karachi venues (with courts and weekly slots) for the demo.
//
// Run from the server folder:
//   node prisma/seed-venues.js owner@example.com    -> add the venues under this owner account
//   node prisma/seed-venues.js --remove             -> delete only the venues this script added
//
// Safe to run twice: a venue that is already there is skipped.
// Every seeded venue has businessRegistration "SEED-…", which is how --remove finds them.
//
// NOTE: some venue names below are real Karachi places, used so the demo looks
// believable. Prices, opening hours and slot times are our own estimates, not
// the venues' real rates, and the photos are stock images, not their premises.
require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL }),
});

const ALL_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
const NO_MONDAY = ALL_DAYS.filter((d) => d !== 'MONDAY');

// Photos live in client/public/images (real stock photos + themed illustrations)
const PIC = {
  racketDark: '/images/hero-court.jpg', // racket + balls, floodlit court
  courtGreen: '/images/cta-court.jpg', // racket + ball, green hard court
  ballTeal: '/images/steps-ball.jpg', // ball with reflection
  pitchNight: '/images/tour-1.jpg', // floodlit pitch from above
  track: '/images/tour-2.jpg', // red running track
  hardCourt: '/images/tour-3.jpg', // red + green court corner
  pitchDay: '/images/tour-4.jpg', // grass pitch from above
  padel: '/images/venues/padel.svg',
  futsal: '/images/venues/futsal.svg',
  cricket: '/images/venues/cricket.svg',
  badminton: '/images/venues/badminton.svg',
  basketball: '/images/venues/basketball.svg',
  tennis: '/images/venues/tennis.svg',
};

// court: [name, sport, type, maxPlayers, price, usualPrice|null, open, close, minutes, days]
const c = (courtName, sport, courtType, maxPlayers, price, usual, open, close, minutes = 60, days = ALL_DAYS) => ({
  courtName, sport, courtType, maxPlayers, price, usual, open, close, minutes, days,
});

const VENUES = [
  // ---------- Nazimabad / North Nazimabad ----------
  {
    name: 'KHA Legends Arena', address: 'Nazimabad', size: '24,000 sq ft',
    description: 'Floodlit padel courts and a covered futsal turf, busy with evening leagues all week.',
    images: [PIC.racketDark, PIC.padel],
    courts: [
      c('Padel Court 1', 'Padel', 'OUTDOOR', 4, 5500, 6500, '08:00', '23:00'),
      c('Padel Court 2', 'Padel', 'OUTDOOR', 4, 5000, null, '08:00', '23:00'),
      c('Futsal Turf', 'Futsal', 'INDOOR', 12, 4500, null, '10:00', '23:00'),
    ],
  },
  {
    name: 'Moin Khan Cricket Academy', address: 'Block L, North Nazimabad', size: '35,000 sq ft',
    description: 'Practice nets and a turf ground used by club sides and weekend tape-ball teams.',
    images: [PIC.pitchDay, PIC.cricket],
    courts: [
      c('Practice Net 1', 'Cricket', 'OUTDOOR', 6, 2200, null, '07:00', '22:00'),
      c('Practice Net 2', 'Cricket', 'OUTDOOR', 6, 2200, 2800, '07:00', '22:00'),
      c('Turf Ground', 'Cricket', 'OUTDOOR', 22, 8000, null, '07:00', '22:00', 120),
    ],
  },
  {
    name: 'Paposh Sports Arena', address: 'Paposh Nagar, Nazimabad', size: '16,000 sq ft',
    description: 'Neighbourhood arena with a five-a-side turf and an open basketball court.',
    images: [PIC.pitchNight, PIC.futsal],
    courts: [
      c('Five-a-side Turf', 'Futsal', 'OUTDOOR', 10, 3800, 4500, '09:00', '23:00'),
      c('Basketball Court', 'Basketball', 'OUTDOOR', 10, 2500, null, '09:00', '22:00'),
    ],
  },
  {
    name: 'Shuttle Hub Nazimabad', address: 'Block 3, Nazimabad', size: '7,500 sq ft',
    description: 'Air-conditioned wooden-floor badminton courts, rackets available on rent.',
    images: [PIC.hardCourt, PIC.badminton],
    courts: [
      c('Court 1', 'Badminton', 'INDOOR', 4, 1600, null, '09:00', '23:00'),
      c('Court 2', 'Badminton', 'INDOOR', 4, 1600, 2000, '09:00', '23:00'),
    ],
  },

  // ---------- Gulshan-e-Iqbal / Dastagir / Sir Syed ----------
  {
    name: 'Powerplay Indoor Cricket', address: 'Block 10, Gulshan-e-Iqbal', size: '12,000 sq ft',
    description: 'Indoor cricket arena open round the clock, with bowling machines and seating.',
    images: [PIC.track, PIC.cricket],
    courts: [
      c('Indoor Pitch A', 'Cricket', 'INDOOR', 12, 3000, 3600, '00:00', '23:00'),
      c('Indoor Pitch B', 'Cricket', 'INDOOR', 12, 2800, null, '00:00', '23:00'),
    ],
  },
  {
    name: 'Dastagir Futsal Arena', address: 'Block 10-A, Dastagir, Gulshan-e-Iqbal', size: '18,000 sq ft',
    description: 'Two turfs side by side — one covered, one open — popular for late-night games.',
    images: [PIC.pitchNight, PIC.futsal],
    courts: [
      c('Turf A (covered)', 'Futsal', 'INDOOR', 12, 4200, null, '10:00', '23:00'),
      c('Turf B (open)', 'Futsal', 'OUTDOOR', 10, 3500, 4200, '10:00', '23:00'),
    ],
  },
  {
    name: 'Sir Syed Sports Ground', address: 'University Road, near Sir Syed University, Gulshan-e-Iqbal',
    size: '45,000 sq ft',
    description: 'Large ground shared between cricket and football, with student rates in the mornings.',
    images: [PIC.pitchDay, PIC.cricket],
    courts: [
      c('Cricket Ground', 'Cricket', 'OUTDOOR', 22, 7000, 8500, '07:00', '21:00', 120),
      c('Football Pitch', 'Football', 'OUTDOOR', 22, 7500, null, '07:00', '21:00', 120),
    ],
  },

  // ---------- Rest of Karachi ----------
  {
    name: 'Padel Station', address: '2/197 DOHS Minwala, Karachi Cantonment', size: '13,000 sq ft',
    description: 'Glass padel courts with off-peak morning rates and coaching on request.',
    images: [PIC.courtGreen, PIC.padel],
    courts: [
      c('Glass Court 1', 'Padel', 'OUTDOOR', 4, 6500, 7500, '15:00', '23:00'),
      c('Glass Court 2', 'Padel', 'OUTDOOR', 4, 4000, null, '07:00', '15:00'),
    ],
  },
  {
    name: 'Padel Grove', address: 'Korangi Creek Road', size: '15,000 sq ft',
    description: 'Creek-side padel club with a lounge, racket rental and evening floodlights.',
    images: [PIC.ballTeal, PIC.padel],
    courts: [
      c('Court A', 'Padel', 'OUTDOOR', 4, 6000, null, '17:00', '23:00'),
      c('Court B', 'Padel', 'OUTDOOR', 4, 4000, 5000, '08:00', '17:00'),
    ],
  },
  {
    name: 'Padel Park Karachi', address: 'Gulshan-e-Maymar Avenue, Scheme 33', size: '11,000 sq ft',
    description: 'One of the city\u2019s cheaper padel spots, with a flat rate all day.',
    images: [PIC.racketDark, PIC.padel],
    courts: [
      c('Padel Court', 'Padel', 'OUTDOOR', 4, 3500, 4200, '08:00', '23:00'),
    ],
  },
  {
    name: 'Elite Indoor Cricket', address: 'Block 8, Federal B Area, Gulberg Town', size: '10,000 sq ft',
    description: 'Fully covered cricket arena, so games carry on through rain and the summer heat.',
    images: [PIC.track, PIC.cricket],
    courts: [
      c('Indoor Arena', 'Cricket', 'INDOOR', 12, 2800, null, '11:00', '23:00'),
      c('Net Lane', 'Cricket', 'INDOOR', 6, 1800, 2200, '11:00', '23:00'),
    ],
  },
  {
    name: 'Cric Indoor', address: 'Sector 15-A, Buffer Zone, North Karachi', size: '9,000 sq ft',
    description: 'Indoor tape-ball arena that fills up with office teams on Friday nights.',
    images: [PIC.hardCourt, PIC.cricket],
    courts: [
      c('Arena 1', 'Cricket', 'INDOOR', 12, 2500, 3000, '14:00', '23:00'),
    ],
  },
  {
    name: 'Maidan DHA', address: 'Nisar Shaheed Park Road, DHA Phase 4', size: '20,000 sq ft',
    description: 'Open all night — a futsal turf and a cricket net under the same floodlights.',
    images: [PIC.pitchNight, PIC.futsal],
    courts: [
      c('Futsal Turf', 'Futsal', 'OUTDOOR', 10, 4000, null, '00:00', '23:00'),
      c('Cricket Net', 'Cricket', 'OUTDOOR', 6, 2000, 2500, '00:00', '23:00'),
    ],
  },
  {
    name: 'Arena Karsaz', address: 'Karsaz Road, Faisal Cantonment', size: '30,000 sq ft',
    description: 'Multi-sport complex with indoor basketball and badminton halls, plus parking.',
    images: [PIC.hardCourt, PIC.basketball],
    courts: [
      c('Basketball Hall', 'Basketball', 'INDOOR', 10, 3200, 4000, '13:00', '23:00'),
      c('Badminton Hall 1', 'Badminton', 'INDOOR', 4, 1800, null, '13:00', '23:00'),
      c('Badminton Hall 2', 'Badminton', 'INDOOR', 4, 1800, null, '13:00', '23:00'),
    ],
  },
  {
    name: 'Creek Tennis Courts', address: 'DHA Phase 8, near Creek Marina', size: '22,000 sq ft',
    description: 'Hard tennis courts by the water, coolest in the city after sunset.',
    images: [PIC.courtGreen, PIC.tennis],
    courts: [
      c('Hard Court 1', 'Tennis', 'OUTDOOR', 4, 3000, null, '07:00', '22:00', 60, NO_MONDAY),
      c('Hard Court 2', 'Tennis', 'OUTDOOR', 4, 3000, 3600, '07:00', '22:00', 60, NO_MONDAY),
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
  console.log(`Removed ${count} seeded venue(s), with their courts, slots and bookings.`);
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
        city: 'Karachi',
        images: v.images,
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
            images: v.images,
            availabilities: { create: weeklySlots(court) },
          })),
        },
      },
    });
    added += 1;
    console.log(`added  ${v.name} (${v.courts.length} court${v.courts.length === 1 ? '' : 's'})`);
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
