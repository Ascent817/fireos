/* eslint-disable no-console */
/**
 * Prisma seed script — creates a development station with sample users and apparatus.
 * Run with: pnpm --filter @fireos/api db:seed
 */
import { PrismaClient } from '@prisma/client';
import { hashPassword } from '../src/../../../packages/crypto/src/hashing';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create Station 7
  const station = await prisma.station.upsert({
    where: { stationNumber: '07' },
    update: {},
    create: {
      name: 'Station 7',
      stationNumber: '07',
      address: '1234 Elm Street',
      city: 'Springfield',
      state: 'CA',
      zipCode: '90210',
      timezone: 'America/Los_Angeles',
    },
  });
  console.log(`Station: ${station.name} (${station.id})`);

  // Create users with different roles
  const usersData = [
    {
      email: 'chief@station7.local',
      firstName: 'Maria',
      lastName: 'Rodriguez',
      badgeNumber: '001',
      rank: 'CHIEF',
      role: 'ADMIN',
      password: 'Dev@Password123!',
    },
    {
      email: 'captain@station7.local',
      firstName: 'James',
      lastName: 'Chen',
      badgeNumber: '007',
      rank: 'CAPTAIN',
      role: 'OFFICER',
      password: 'Dev@Password123!',
    },
    {
      email: 'ff1@station7.local',
      firstName: 'Alex',
      lastName: 'Johnson',
      badgeNumber: '042',
      rank: 'FIREFIGHTER',
      role: 'MEMBER',
      password: 'Dev@Password123!',
    },
    {
      email: 'admin@fireos.local',
      firstName: 'System',
      lastName: 'Admin',
      badgeNumber: null,
      rank: 'FIREFIGHTER',
      role: 'SYSTEM_ADMIN',
      password: 'Dev@Admin456!',
    },
  ] as const;

  for (const userData of usersData) {
    const passwordHash = await hashPassword(userData.password);
    const user = await prisma.user.upsert({
      where: { email: userData.email },
      update: {},
      create: {
        email: userData.email,
        passwordHash,
        firstName: userData.firstName,
        lastName: userData.lastName,
        badgeNumber: userData.badgeNumber ?? undefined,
        rank: userData.rank,
        role: userData.role,
        stationId: userData.role === 'SYSTEM_ADMIN' ? undefined : station.id,
      },
    });
    console.log(`User: ${user.email} (${user.role})`);
  }

  // Create apparatus
  const apparatusData = [
    { unitDesignator: 'Engine 7', type: 'ENGINE', make: 'Pierce', model: 'Enforcer', year: 2019, status: 'IN_SERVICE' },
    { unitDesignator: 'Truck 7', type: 'TRUCK_LADDER', make: 'Pierce', model: 'Aerial', year: 2017, status: 'IN_SERVICE' },
    { unitDesignator: 'Rescue 7', type: 'RESCUE', make: 'Spartan', model: 'ERV', year: 2020, status: 'OUT_OF_SERVICE' },
    { unitDesignator: 'Medic 7', type: 'AMBULANCE', make: 'Ford', model: 'F-550', year: 2021, status: 'IN_SERVICE' },
  ] as const;

  for (const apData of apparatusData) {
    const apparatus = await prisma.apparatus.upsert({
      where: { vin: `TEST-VIN-${apData.unitDesignator.replace(' ', '-')}` },
      update: { status: apData.status },
      create: {
        stationId: station.id,
        unitDesignator: apData.unitDesignator,
        type: apData.type,
        make: apData.make,
        model: apData.model,
        year: apData.year,
        vin: `TEST-VIN-${apData.unitDesignator.replace(' ', '-')}`,
        status: apData.status,
        lastInspection: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        nextInspection: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      },
    });
    console.log(`Apparatus: ${apparatus.unitDesignator} [${apparatus.status}]`);
  }

  // Create sample memos
  const memos = [
    {
      title: '⚠️ Engine 7 Pump Panel Check Required',
      content: 'The pressure gauge on the driver-side pump panel was reading inconsistently during last drill. All engineers please verify readings before each shift.',
      priority: 'HIGH',
      isPinned: true,
    },
    {
      title: 'NERIS Training - All Personnel',
      content: 'Mandatory NERIS reporting training scheduled for next week. All shift personnel must complete the online module by end of month. Link in email.',
      priority: 'NORMAL',
      isPinned: false,
    },
    {
      title: 'Welcome to FireOS',
      content: 'This is your station\'s digital logbook. Use the voice log feature to record apparatus checks, maintenance issues, and shift notes. Contact your admin for access questions.',
      priority: 'LOW',
      isPinned: false,
    },
  ] as const;

  const captainUser = await prisma.user.findUnique({ where: { email: 'captain@station7.local' } });
  if (captainUser) {
    for (const memoData of memos) {
      await prisma.memo.create({
        data: {
          stationId: station.id,
          authorId: captainUser.id,
          title: memoData.title,
          content: memoData.content,
          priority: memoData.priority,
          isPinned: memoData.isPinned,
        },
      });
      console.log(`Memo: ${memoData.title}`);
    }
  }

  console.log('\nSeed complete!');
  console.log('\nDev login credentials:');
  console.log('  chief@station7.local  / Dev@Password123!  (ADMIN)');
  console.log('  captain@station7.local / Dev@Password123! (OFFICER)');
  console.log('  ff1@station7.local    / Dev@Password123!  (MEMBER)');
  console.log('  admin@fireos.local    / Dev@Admin456!     (SYSTEM_ADMIN)');
  console.log('\nNote: MFA is not pre-configured on seed users. Set it up via /auth/mfa/setup.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
