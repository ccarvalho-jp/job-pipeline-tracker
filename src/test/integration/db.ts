import { PrismaClient } from '@prisma/client';

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (!testDatabaseUrl) {
  throw new Error(
    'TEST_DATABASE_URL is not set. Copy .env.example to .env and start the database with npm run db:up.',
  );
}

export const testDb = new PrismaClient({
  datasources: { db: { url: testDatabaseUrl } },
});

export async function resetDatabase(): Promise<void> {
  await testDb.$executeRawUnsafe(
    'TRUNCATE TABLE "Alert", "FollowUp", "StatusTransition", "Application", "ResumeVersion", "User" RESTART IDENTITY CASCADE',
  );
}
