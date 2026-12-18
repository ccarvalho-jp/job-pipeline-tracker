/**
 * Runs the daily alerts job from the command line.
 *
 *   npm run alerts:run                 # all users; emails if RESEND_API_KEY is set
 *   npm run alerts:run -- --dry-run    # never sends email
 *   npm run alerts:run -- --user you@example.com
 *
 * In production the same job is triggered by Vercel Cron (or any scheduler)
 * through GET /api/cron/alerts with the CRON_SECRET bearer token.
 */
import 'dotenv/config';

import { prisma } from '../src/server/db';
import { runDailyAlerts } from '../src/server/services/alerts';

function readFlag(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const userEmail = readFlag('--user')?.trim().toLowerCase();

  let userId: string | undefined;
  if (userEmail) {
    const user = await prisma.user.findUnique({ where: { email: userEmail }, select: { id: true } });
    if (!user) {
      console.error(`No user found with email ${userEmail}.`);
      process.exitCode = 1;
      return;
    }
    userId = user.id;
  }

  const summary = await runDailyAlerts({
    ...(userId ? { userId } : {}),
    ...(dryRun ? { sender: null } : {}),
  });

  console.log(JSON.stringify({ dryRun, ...summary }, null, 2));
  if (!summary.email.configured) {
    console.log('Email is not configured (RESEND_API_KEY / ALERT_EMAIL_FROM). Alerts are on the dashboard only.');
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
