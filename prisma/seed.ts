/**
 * Demo seed: one demo account with 40 fictional applications spread across the
 * funnel, three resume versions, follow-up reminders and generated alerts.
 *
 * Idempotent: re-running deletes and recreates only the demo account's data.
 * Everything is deterministic for a fixed day, except dates which are relative
 * to "now" so stale alerts and weekly metrics always look alive.
 */
import { PrismaClient, type ApplicationStatus, type Portal } from '@prisma/client';
import { hash } from 'bcryptjs';

import { followUpAlertMessage, staleAlertMessage } from '../src/lib/domain/alerts';
import { addDays, startOfUtcDay } from '../src/lib/domain/dates';
import { daysWithoutMovement, isStale } from '../src/lib/domain/stale';
import { resolveDemoAccount } from '../src/lib/demo';

import { buildDemoPdf } from './demo-pdf';

const prisma = new PrismaClient();
const MS_DAY = 86_400_000;
const MS_HOUR = 3_600_000;

function mulberry32(seed: number) {
  let state = seed;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rng = () => number;

function pick<T>(rng: Rng, items: readonly T[]): T {
  return items[Math.floor(rng() * items.length)]!;
}

function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const COMPANIES = [
  'Kestrel Cloud',
  'Northstar Labs',
  'Aurora Health',
  'Tidepool Analytics',
  'Cobalt Systems',
  'Lumen Bank',
  'Vela Logistics',
  'Pilar Insurance',
  'Orchid Education',
  'Maple Grid',
  'Harbor Mobility',
  'Cedar Finance',
  'Nimbus Retail',
  'Quartz Studio',
  'Bluebird Energy',
  'Atlas Foundry',
  'Saffron Media',
  'Driftwood Games',
  'Meridian Bio',
  'Copperline',
  'Fable Softworks',
  'Terra Nova Foods',
  'Pixel & Pine',
  'Juniper Legal',
  'Halcyon Travel',
  'Signal Craft',
  'Moss & Mortar',
  'Beacon Freight',
  'Lattice Works',
  'Wren & Co',
  'Foxglove Health',
  'Silverline Data',
  'Paloma Air',
  'Basalt Security',
  'Tangerine Pay',
  'Willow Robotics',
  'Ironwood Energy',
  'Coral Reef Media',
  'Sable & Stone',
  'Marigold Learning',
] as const;

const ROLES = [
  'Senior Backend Engineer',
  'Full-stack Developer',
  'Frontend Engineer',
  'Data Engineer',
  'DevOps Engineer',
  'Mobile Engineer (React Native)',
  'Platform Engineer',
  'Software Engineer II',
  'Tech Lead',
  'QA Automation Engineer',
  'Product Engineer',
  'Staff Backend Engineer',
] as const;

const STACKS = [
  'TypeScript, Node.js, PostgreSQL',
  'React, Next.js, TypeScript',
  'Go, Kubernetes, gRPC',
  'Python, Airflow, dbt',
  'Java, Spring Boot, AWS',
  'React Native, TypeScript',
  'Ruby on Rails, PostgreSQL',
  'Elixir, Phoenix, PostgreSQL',
  'Node.js, NestJS, Docker',
  'React, GraphQL, AWS',
  'Kotlin, Android, Jetpack Compose',
  'Python, FastAPI, Redis',
] as const;

const SALARIES = [
  'R$ 9.000 – R$ 12.000 / month',
  'R$ 12.000 – R$ 15.000 / month',
  'R$ 14.000 – R$ 18.000 / month',
  '$110k – $140k / year',
  '$130k – $160k / year',
  '€60k – €75k / year',
] as const;

const NOTES = [
  'Recruiter reached out on LinkedIn.',
  'Referred by a former teammate.',
  'Take-home due on Friday.',
  'Recruiter said the team is growing fast.',
  'Role is hybrid, two days in the office.',
  'Applied through the careers page.',
  'Waiting to hear back about the technical interview.',
  'They asked for salary expectations — said I would confirm after the next call.',
  'Interview with the engineering manager went well.',
  'Sent thank-you note after the interview.',
  'Recruiter mentioned a decision by the end of the month.',
  'Recruiter asked for an English version of my resume.',
  'Role focuses on payments infrastructure.',
] as const;

const FOLLOW_UP_NOTES = [
  'Ping the recruiter for an update.',
  'Send a short follow-up email.',
  'Ask if the take-home was received.',
  'Ask about next steps.',
  'Check in after the interview.',
  'Confirm the interview time.',
] as const;

const RESUME_VERSIONS = [
  {
    name: 'Backend Engineer — v1',
    fileName: 'alex-morgan-backend-v1.pdf',
    lines: [
      'Alex Morgan — Backend Engineer',
      '6 years building APIs and data pipelines with TypeScript, Node.js and PostgreSQL.',
      'Experience with Go, Docker, AWS and event-driven systems.',
    ],
  },
  {
    name: 'Full-stack Engineer — v2',
    fileName: 'alex-morgan-fullstack-v2.pdf',
    lines: [
      'Alex Morgan — Full-stack Engineer',
      'Product-minded engineer: React, Next.js, TypeScript, Node.js and PostgreSQL.',
      'Shipped features end to end in small product teams.',
    ],
  },
  {
    name: 'Backend Engineer — v2 (EN)',
    fileName: 'alex-morgan-backend-v2-en.pdf',
    lines: [
      'Alex Morgan — Senior Backend Engineer',
      'English version tailored to international remote roles.',
      'TypeScript, Go, PostgreSQL, Kubernetes, distributed systems.',
    ],
  },
] as const;

type PlannedTransition = {
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  changedAt: Date;
};

function chainFor(status: ApplicationStatus, rng: Rng): ApplicationStatus[] {
  switch (status) {
    case 'APPLIED':
      return ['APPLIED'];
    case 'SCREENING':
      return ['APPLIED', 'SCREENING'];
    case 'INTERVIEW':
      return ['APPLIED', 'SCREENING', 'INTERVIEW'];
    case 'OFFER':
      return ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER'];
    case 'REJECTED': {
      const roll = rng();
      if (roll < 0.35) return ['APPLIED', 'REJECTED'];
      if (roll < 0.7) return ['APPLIED', 'SCREENING', 'REJECTED'];
      return ['APPLIED', 'SCREENING', 'INTERVIEW', 'REJECTED'];
    }
  }
}

/**
 * Builds a plausible, chronological status history. Active applications end up
 * either stale (last change 15–44 days ago) or fresh (0–10 days ago).
 */
function planHistory(status: ApplicationStatus, rng: Rng, now: Date): PlannedTransition[] {
  const today = startOfUtcDay(now);
  const chain = chainFor(status, rng);
  const isActive = status === 'APPLIED' || status === 'SCREENING' || status === 'INTERVIEW';
  const makeStale = isActive && rng() < 0.55;

  let lastOffsetDays: number;
  if (makeStale) lastOffsetDays = 15 + Math.floor(rng() * 30);
  else if (isActive) lastOffsetDays = Math.floor(rng() * 11);
  else lastOffsetDays = 1 + Math.floor(rng() * 45);

  const transitions: PlannedTransition[] = [];

  if (chain.length === 1) {
    const appliedAt = addDays(today, -lastOffsetDays);
    return [{ fromStatus: null, toStatus: 'APPLIED', changedAt: appliedAt }];
  }

  let lastChange = addDays(today, -lastOffsetDays);
  lastChange.setUTCHours(9 + Math.floor(rng() * 9), 0, 0, 0);
  if (lastChange.getTime() > now.getTime() - MS_HOUR) {
    lastChange = new Date(now.getTime() - (2 + Math.floor(rng() * 8)) * MS_HOUR);
  }

  // Walk backwards from the last change, one transition at a time.
  const times: Date[] = new Array<Date>(chain.length);
  times[chain.length - 1] = lastChange;
  for (let index = chain.length - 2; index >= 1; index -= 1) {
    const gapDays = 1 + Math.floor(rng() * 3);
    times[index] = new Date(times[index + 1]!.getTime() - gapDays * MS_DAY);
  }

  // Applied date is date-only (midnight UTC), a few days before the next step.
  const firstGapDays = 1 + Math.floor(rng() * 4);
  const appliedAt = startOfUtcDay(new Date(times[1]!.getTime() - firstGapDays * MS_DAY));
  times[0] = appliedAt;

  transitions.push({ fromStatus: null, toStatus: 'APPLIED', changedAt: appliedAt });
  for (let index = 1; index < chain.length; index += 1) {
    transitions.push({
      fromStatus: chain[index - 1]!,
      toStatus: chain[index]!,
      changedAt: times[index]!,
    });
  }
  return transitions;
}

function jobUrl(portal: Portal, company: string, index: number): string {
  const slug = slugify(company);
  switch (portal) {
    case 'LINKEDIN':
      return `https://www.linkedin.com/jobs/view/${4100000000 + index * 7919}`;
    case 'GUPY':
      return `https://${slug}.gupy.io/job/${slug}-${1000 + index}`;
    case 'GREENHOUSE':
      return `https://boards.greenhouse.io/${slug}/jobs/${4000000 + index * 31}`;
    case 'WELLFOUND':
      return `https://wellfound.com/jobs/${100000 + index * 53}-${slug}`;
    case 'OTHER':
      return `https://jobs.${slug}.example.com/openings/${index + 1}`;
  }
}

async function main() {
  const account = resolveDemoAccount();
  const rng = mulberry32(20261218);
  const now = new Date();
  const today = startOfUtcDay(now);

  console.log(`Seeding demo account ${account.email} ...`);

  // Fresh demo data every run; other users are never touched.
  const existing = await prisma.user.findUnique({ where: { email: account.email } });
  if (existing) {
    await prisma.user.delete({ where: { id: existing.id } });
  }

  const passwordHash = await hash(account.password, 10);
  const user = await prisma.user.create({
    data: { name: account.name, email: account.email, passwordHash },
  });

  const resumes = [];
  for (const version of RESUME_VERSIONS) {
    const data = buildDemoPdf(version.name, version.lines);
    resumes.push(
      await prisma.resumeVersion.create({
        data: {
          userId: user.id,
          name: version.name,
          fileName: version.fileName,
          mimeType: 'application/pdf',
          sizeBytes: data.length,
          data: new Uint8Array(data),
          createdAt: addDays(now, -60 + resumes.length * 10),
        },
      }),
    );
  }

  const statuses: ApplicationStatus[] = shuffle(rng, [
    ...Array<ApplicationStatus>(12).fill('APPLIED'),
    ...Array<ApplicationStatus>(8).fill('SCREENING'),
    ...Array<ApplicationStatus>(6).fill('INTERVIEW'),
    ...Array<ApplicationStatus>(2).fill('OFFER'),
    ...Array<ApplicationStatus>(12).fill('REJECTED'),
  ]);

  const portals: Portal[] = shuffle(rng, [
    ...Array<Portal>(14).fill('LINKEDIN'),
    ...Array<Portal>(10).fill('GUPY'),
    ...Array<Portal>(8).fill('GREENHOUSE'),
    ...Array<Portal>(4).fill('WELLFOUND'),
    ...Array<Portal>(4).fill('OTHER'),
  ]);

  const createdApps: Array<{
    id: string;
    company: string;
    role: string;
    status: ApplicationStatus;
    lastChange: Date;
  }> = [];

  for (let index = 0; index < 40; index += 1) {
    const company = COMPANIES[index]!;
    const role = pick(rng, ROLES);
    const portal = portals[index]!;
    const status = statuses[index]!;
    const history = planHistory(status, rng, now);
    const appliedAt = history[0]!.changedAt;
    const lastChange = history[history.length - 1]!.changedAt;
    const resume = rng() < 0.7 ? pick(rng, resumes) : null;
    const salary = rng() < 0.65 ? pick(rng, SALARIES) : null;
    const notes = rng() < 0.65 ? pick(rng, NOTES) : null;

    const app = await prisma.application.create({
      data: {
        userId: user.id,
        company,
        role,
        portal,
        url: jobUrl(portal, company, index),
        stack: pick(rng, STACKS),
        salary,
        appliedAt,
        status,
        notes,
        resumeVersionId: resume?.id ?? null,
        createdAt: appliedAt,
        updatedAt: lastChange,
        transitions: {
          create: history.map((transition) => ({
            fromStatus: transition.fromStatus,
            toStatus: transition.toStatus,
            changedAt: transition.changedAt,
            createdAt: transition.changedAt,
          })),
        },
      },
      select: { id: true },
    });

    createdApps.push({ id: app.id, company, role, status, lastChange });
  }

  // Follow-up reminders: 2 overdue, 2 upcoming, 2 done.
  const followUpTargets = [createdApps[2]!, createdApps[9]!, createdApps[15]!, createdApps[22]!, createdApps[28]!, createdApps[35]!];
  const followUpPlan = [
    { dueAt: addDays(now, -1.5), doneAt: null, note: FOLLOW_UP_NOTES[0]! },
    { dueAt: addDays(now, -3), doneAt: null, note: FOLLOW_UP_NOTES[1]! },
    { dueAt: addDays(now, 1), doneAt: null, note: FOLLOW_UP_NOTES[2]! },
    { dueAt: addDays(now, 4), doneAt: null, note: FOLLOW_UP_NOTES[3]! },
    { dueAt: addDays(now, -8), doneAt: addDays(now, -7), note: FOLLOW_UP_NOTES[4]! },
    { dueAt: addDays(now, -20), doneAt: addDays(now, -18), note: FOLLOW_UP_NOTES[5]! },
  ];

  const dueFollowUps: Array<{ id: string; applicationId: string; company: string; role: string }> = [];

  for (let index = 0; index < followUpTargets.length; index += 1) {
    const target = followUpTargets[index]!;
    const plan = followUpPlan[index]!;
    const followUp = await prisma.followUp.create({
      data: {
        applicationId: target.id,
        dueAt: plan.dueAt,
        note: plan.note,
        doneAt: plan.doneAt,
      },
      select: { id: true },
    });
    if (!plan.doneAt && plan.dueAt.getTime() <= now.getTime()) {
      dueFollowUps.push({
        id: followUp.id,
        applicationId: target.id,
        company: target.company,
        role: target.role,
      });
    }
  }

  // Alerts the daily job would have produced today (no email provider in seed).
  let staleAlerts = 0;
  for (const app of createdApps) {
    if (!isStale(app.status, app.lastChange, now)) continue;
    await prisma.alert.create({
      data: {
        userId: user.id,
        applicationId: app.id,
        type: 'STALE',
        staleKey: app.id,
        message: staleAlertMessage({
          company: app.company,
          role: app.role,
          days: daysWithoutMovement(app.lastChange, now),
        }),
        generatedAt: now,
      },
    });
    staleAlerts += 1;
  }

  for (const followUp of dueFollowUps) {
    await prisma.alert.create({
      data: {
        userId: user.id,
        applicationId: followUp.applicationId,
        followUpId: followUp.id,
        type: 'FOLLOW_UP',
        message: followUpAlertMessage({ company: followUp.company, role: followUp.role }),
        generatedAt: now,
      },
    });
  }

  console.log(`  user:        ${account.name} <${account.email}>`);
  console.log(`  resumes:     ${resumes.length}`);
  console.log(`  applications: ${createdApps.length} (${createdApps.filter((a) => a.status === 'APPLIED').length} applied, ${createdApps.filter((a) => a.status === 'SCREENING').length} screening, ${createdApps.filter((a) => a.status === 'INTERVIEW').length} interview, ${createdApps.filter((a) => a.status === 'OFFER').length} offer, ${createdApps.filter((a) => a.status === 'REJECTED').length} rejected)`);
  console.log(`  follow-ups:  ${followUpTargets.length} (${dueFollowUps.length} due)`);
  console.log(`  alerts:      ${staleAlerts} stale + ${dueFollowUps.length} follow-up`);
  console.log(`  today (UTC): ${today.toISOString().slice(0, 10)}`);
  console.log('Done. Use the "Try the demo" button or sign in with the demo credentials.');
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
