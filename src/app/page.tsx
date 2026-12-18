import Link from 'next/link';
import {
  ArrowRight,
  BellRing,
  ChartColumn,
  Check,
  Clock,
  Columns3,
  FileText,
  GripVertical,
  History,
  Link2,
} from 'lucide-react';

import { getDemoAccount } from '@/lib/demo';
import { buttonClass } from '@/components/ui/button';
import { StageBar } from '@/components/ui/stage-rail';
import { Wordmark } from '@/components/ui/brand';
import { containerClass } from '@/components/ui/container';
import { cx } from '@/components/ui/cx';

export const dynamic = 'force-dynamic';

/* -------------------------------------------------------------------------- */
/*  Small pieces                                                               */
/* -------------------------------------------------------------------------- */

function DemoForm({
  size = 'lg',
  className,
}: {
  size?: 'md' | 'lg';
  className?: string;
}) {
  return (
    <form method="POST" action="/api/demo/login" className={className}>
      <button type="submit" className={buttonClass({ variant: 'primary', size, className: 'group' })}>
        Try the demo
        <ArrowRight
          aria-hidden="true"
          className="size-4 transition-transform duration-150 ease-desk group-hover:translate-x-0.5"
          strokeWidth={2.2}
        />
      </button>
    </form>
  );
}

function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper">
      <div className={cx(containerClass, 'flex h-16 items-center justify-between gap-4 sm:h-[4.5rem]')}>
        <Wordmark href="/" />

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          <a
            href="#how-it-works"
            className="inline-flex h-10 items-center rounded-full px-3.5 text-[13.5px] font-medium text-ink-soft transition-colors duration-150 hover:bg-paper-deep/60 hover:text-ink"
          >
            How it works
          </a>
          <a
            href="#features"
            className="inline-flex h-10 items-center rounded-full px-3.5 text-[13.5px] font-medium text-ink-soft transition-colors duration-150 hover:bg-paper-deep/60 hover:text-ink"
          >
            Features
          </a>
        </nav>

        <Link
          href="/login"
          className="inline-flex h-10 items-center rounded-full px-3 text-[13.5px] font-semibold text-pine transition-colors duration-150 hover:bg-pine-soft/70"
        >
          Sign in
        </Link>
      </div>
    </header>
  );
}

/* -------------------------------------------------------------------------- */
/*  Decorative Kanban preview                                                  */
/* -------------------------------------------------------------------------- */

type BoardCard = {
  role: string;
  company: string;
  portal: string;
  age: string;
  stale?: boolean;
  active?: boolean;
  offer?: boolean;
};

const BOARD: Array<{
  stage: string;
  count: number;
  dot: string;
  cards: BoardCard[];
}> = [
  {
    stage: 'Applied',
    count: 12,
    dot: 'bg-line-strong',
    cards: [
      { role: 'Product Designer', company: 'Northwind Studio', portal: 'LinkedIn', age: '2d' },
      { role: 'Frontend Engineer', company: 'Harbor Labs', portal: 'Greenhouse', age: '16d', stale: true },
      { role: 'UX Researcher', company: 'Fieldnote', portal: 'Lever', age: '6d' },
    ],
  },
  {
    stage: 'Screening',
    count: 5,
    dot: 'bg-ochre',
    cards: [
      { role: 'Data Analyst', company: 'Copperline', portal: 'Company site', age: '8d' },
      {
        role: 'Design Systems Lead',
        company: 'Juniper & Co',
        portal: 'Wellfound',
        age: '9d',
        active: true,
      },
    ],
  },
  {
    stage: 'Interview',
    count: 3,
    dot: 'bg-pine',
    cards: [
      {
        role: 'Senior Product Designer',
        company: 'Marlowe Health',
        portal: 'Greenhouse',
        age: '12d',
      },
      { role: 'Frontend Engineer', company: 'Larkspur', portal: 'LinkedIn', age: '13d' },
    ],
  },
  {
    stage: 'Offer',
    count: 1,
    dot: 'bg-pine',
    cards: [
      {
        role: 'Product Designer',
        company: 'Tidewater',
        portal: 'Referral',
        age: '15d',
        offer: true,
      },
    ],
  },
];

function MiniCard({ card }: { card: BoardCard }) {
  return (
    <div
      className={cx(
        'relative rounded-[7px] border bg-card p-2 shadow-[0_1px_2px_rgba(29,27,23,0.06)] transition-transform duration-200 ease-desk',
        card.active
          ? 'z-10 -rotate-[1.6deg] border-pine/40 shadow-stamp ring-1 ring-pine/10 group-hover:-translate-y-0.5 group-hover:rotate-0'
          : card.offer
            ? 'border-pine/30'
            : 'border-line',
      )}
    >
      <p className="line-clamp-2 pr-3 text-[11.5px] font-semibold leading-snug text-ink">
        {card.role}
      </p>
      <p className="mt-0.5 truncate text-[10.5px] text-ink-soft">{card.company}</p>

      {card.active ? <StageBar active={2} className="mt-2" /> : null}
      {card.offer ? (
        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-pine-soft px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-pine">
          <Check aria-hidden="true" className="size-2.5" strokeWidth={2.6} />
          Offer
        </span>
      ) : null}

      <div className="mt-2 flex items-center justify-between gap-1">
        <span className="truncate rounded border border-line px-1 py-px font-mono text-[8.5px] uppercase tracking-[0.08em] text-ink-muted">
          {card.portal}
        </span>
        <span
          className={cx(
            'shrink-0 font-mono text-[9.5px]',
            card.stale ? 'font-medium text-sienna' : 'text-ink-muted',
          )}
        >
          {card.stale ? 'Stale 16d' : card.age}
        </span>
      </div>

      {card.active ? (
        <GripVertical
          aria-hidden="true"
          className="absolute right-1 top-1 size-3 text-ink-muted/70"
          strokeWidth={2}
        />
      ) : null}
    </div>
  );
}

function BoardPreview() {
  return (
    <div aria-hidden="true" className="relative select-none">
      <div className="animate-rise [animation-delay:120ms]">
        <div className="group relative">
          <div className="relative overflow-hidden rounded-panel border border-line-strong/60 bg-card shadow-lift">
            {/* Board header */}
            <div className="flex items-center justify-between gap-3 border-b border-line px-3.5 py-2.5 sm:px-5 sm:py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="grid size-6 shrink-0 place-items-center rounded-md bg-pine-soft text-pine">
                  <Columns3 className="size-3.5" strokeWidth={2} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-[12.5px] font-semibold leading-tight text-ink">
                    Product design search
                  </p>
                  <p className="font-mono text-[8.5px] uppercase tracking-[0.14em] text-ink-muted">
                    Pipeline · this week
                  </p>
                </div>
              </div>
              <div className="hidden shrink-0 items-center gap-1.5 sm:flex">
                <span className="rounded-full border border-line px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-ink-muted">
                  All portals
                </span>
                <span className="rounded-full bg-pine-soft/70 px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.1em] text-pine">
                  Live
                </span>
              </div>
            </div>

            {/* Columns */}
            <div className="grid grid-cols-2 gap-2 p-2.5 sm:grid-cols-3 sm:gap-2.5 sm:p-3.5 lg:grid-cols-4">
              {BOARD.map((column, index) => (
                <div
                  key={column.stage}
                  className={cx(
                    'flex flex-col gap-1.5 rounded-lg bg-paper-deep/45 p-1.5 sm:p-2',
                    index === 2 && 'hidden sm:flex',
                    index === 3 && 'hidden lg:flex',
                  )}
                >
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <span className="flex items-center gap-1.5">
                      <span className={cx('size-1.5 rounded-full', column.dot)} />
                      <span className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-ink-soft">
                        {column.stage}
                      </span>
                    </span>
                    <span className="font-mono text-[9px] text-ink-muted">{column.count}</span>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {column.cards.map((card) => (
                      <MiniCard key={card.role} card={card} />
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Rejected strip */}
            <div className="flex items-center justify-between gap-3 border-t border-line px-3.5 py-2 font-mono text-[8.5px] uppercase tracking-[0.12em] text-ink-muted sm:px-5">
              <span className="flex items-center gap-1.5">
                <span className="size-1.5 rounded-full border border-sienna/70" />
                Rejected · 19 kept for the record
              </span>
              <span>40 applications</span>
            </div>
          </div>
        </div>
      </div>

      {/* Floating follow-up note */}
      <div className="animate-rise [animation-delay:200ms] mt-4 sm:absolute sm:-bottom-9 sm:-left-6 sm:mt-0 sm:w-[16.5rem] lg:-left-10">
        <div className="-rotate-[1.4deg] rounded-card border border-line-strong/70 bg-card p-3.5 shadow-stamp">
          <p className="flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-sienna">
            <BellRing className="size-3" strokeWidth={2.2} />
            Follow-up due
          </p>
          <p className="mt-1.5 text-[12px] font-semibold leading-snug text-ink">
            Frontend Engineer · Harbor Labs
          </p>
          <p className="mt-0.5 text-[10.5px] leading-relaxed text-ink-soft">
            Quiet for 16 days. A short nudge is enough.
          </p>
          <div className="mt-2.5 flex items-center gap-1.5">
            <span className="rounded-full bg-pine px-2.5 py-1 text-[9.5px] font-semibold text-paper">
              Mark followed up
            </span>
            <span className="rounded-full border border-line px-2.5 py-1 text-[9.5px] font-medium text-ink-soft">
              Snooze
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Sections                                                                   */
/* -------------------------------------------------------------------------- */

const STEPS = [
  {
    title: 'Paste a job link',
    body: 'Add a role from any job board. The title is read from the page; if the link fails, type the details in yourself.',
    visual: (
      <div className="rounded-card border border-line bg-card p-3 shadow-card">
        <div className="flex h-10 items-center gap-2 rounded-field border border-line bg-paper px-2.5">
          <Link2 className="size-3.5 shrink-0 text-ink-muted" strokeWidth={2} />
          <span className="truncate font-mono text-[10px] text-ink-soft">
            jobs.example.com/product-designer
          </span>
          <span className="ml-auto shrink-0 rounded-full bg-pine px-2 py-0.5 text-[9px] font-semibold text-paper">
            Add
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2 rounded-field border border-pine/20 bg-pine-tint px-2.5 py-2">
          <Check className="size-3 shrink-0 text-pine" strokeWidth={2.6} />
          <span className="truncate text-[10.5px] font-medium text-pine-deep">
            Product Designer · Northwind Studio
          </span>
        </div>
      </div>
    ),
  },
  {
    title: 'Move it through the funnel',
    body: 'Drag each application from Applied to Screening, Interview, Offer or Rejected. Every move is stamped in its history.',
    visual: (
      <div className="rounded-card border border-line bg-card p-3.5 shadow-card">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-muted">
            Interview
          </span>
          <StageBar active={3} />
        </div>
        <div className="mt-2.5 flex flex-col gap-1.5">
          <div className="flex items-center gap-2 rounded-[6px] border border-pine/30 bg-card px-2 py-1.5 shadow-[0_1px_2px_rgba(29,27,23,0.06)]">
            <GripVertical className="size-3 text-ink-muted" strokeWidth={2} />
            <span className="text-[10.5px] font-semibold text-ink">Marlowe Health</span>
            <span className="ml-auto font-mono text-[9px] text-ink-muted">12d</span>
          </div>
          <div className="flex items-center gap-2 rounded-[6px] border border-line bg-card px-2 py-1.5">
            <GripVertical className="size-3 text-ink-muted" strokeWidth={2} />
            <span className="text-[10.5px] font-medium text-ink-soft">Larkspur</span>
            <span className="ml-auto font-mono text-[9px] text-ink-muted">13d</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    title: 'Follow up at the right time',
    body: 'Set a reminder for the nudge. Anything quiet for 14 days or more is flagged, and the dashboard shows response rate, portals and pace.',
    visual: (
      <div className="flex flex-col gap-2">
        <div className="flex items-start gap-2.5 rounded-card border border-sienna/25 bg-sienna-soft px-3 py-2.5">
          <BellRing className="mt-0.5 size-3.5 shrink-0 text-sienna" strokeWidth={2.2} />
          <div className="min-w-0">
            <p className="text-[11.5px] font-semibold text-sienna-deep">Quiet for 16 days</p>
            <p className="truncate text-[10.5px] text-sienna-deep">Harbor Labs · Frontend Engineer</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-card border border-line bg-card px-3 py-2.5">
          <span className="flex items-center gap-2">
            <Clock className="size-3.5 shrink-0 text-pine" strokeWidth={2.2} />
            <span className="text-[11.5px] font-medium text-ink">Follow-up due today</span>
          </span>
          <span className="rounded-full bg-pine px-2 py-0.5 text-[9px] font-semibold text-paper">
            Done
          </span>
        </div>
      </div>
    ),
  },
];

const FEATURES = [
  {
    icon: Link2,
    title: 'Add a role from any link',
    body: 'Paste a job URL and the title is read from the page. No URL? Type the company and role yourself.',
  },
  {
    icon: Columns3,
    title: 'A funnel you can read at a glance',
    body: 'Applied, Screening, Interview, Offer and Rejected. Five stages, one board, no hidden tabs.',
  },
  {
    icon: BellRing,
    title: 'Follow-ups and stale alerts',
    body: 'Plan the day you want to nudge a recruiter. Anything quiet for 14 days or more is flagged for you.',
  },
  {
    icon: History,
    title: 'History on every application',
    body: 'Each status change is stamped with a date, so you can see how long a role has been sitting where it is.',
  },
  {
    icon: FileText,
    title: 'A resume library',
    body: 'Keep your PDF versions in one place and remember which one went out with which application.',
  },
  {
    icon: ChartColumn,
    title: 'Numbers that mean something',
    body: 'Response rate, average time to a first reply, which portals answer, and how many applications you send each week.',
  },
];

function HowItWorks() {
  return (
    <section id="how-it-works" className="border-t border-line">
      <div className={cx(containerClass, 'py-16 sm:py-20 lg:py-24')}>
        <div className="max-w-[42rem]">
          <p className="eyebrow text-pine">How it works</p>
          <h2 className="mt-4 font-display text-[2.05rem] font-semibold leading-[1.07] tracking-[-0.02em] text-ink sm:text-[2.6rem]">
            From a job link to a signed offer, without the spreadsheet.
          </h2>
          <p className="mt-4 max-w-[36rem] text-[15px] leading-relaxed text-ink-soft sm:text-base">
            Three small habits, one board. The tracker holds the dates, the nudges and the numbers
            so your attention stays on the conversations.
          </p>
        </div>

        <ol className="mt-12 grid gap-10 sm:mt-14 sm:gap-12 lg:grid-cols-3 lg:gap-0 lg:divide-x lg:divide-line">
          {STEPS.map((step, index) => (
            <li key={step.title} className="lg:px-8 lg:first:pl-0 lg:last:pr-0">
              <div className="flex items-baseline gap-3">
                <span className="font-mono text-[10.5px] tracking-[0.18em] text-pine">
                  STEP 0{index + 1}
                </span>
                <span aria-hidden="true" className="h-px flex-1 bg-line" />
              </div>
              <h3 className="mt-4 font-display text-[1.45rem] font-semibold leading-snug tracking-[-0.01em] text-ink">
                {step.title}
              </h3>
              <p className="mt-2.5 max-w-[24rem] text-[14px] leading-relaxed text-ink-soft">
                {step.body}
              </p>
              <div aria-hidden="true" className="mt-6 max-w-[20rem] select-none">
                {step.visual}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function Features() {
  return (
    <section id="features" className="border-t border-line bg-paper-deep/35">
      <div className={cx(containerClass, 'py-16 sm:py-20 lg:py-24')}>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-[36rem]">
            <p className="eyebrow text-pine">What&apos;s inside</p>
            <h2 className="mt-4 font-display text-[2.05rem] font-semibold leading-[1.07] tracking-[-0.02em] text-ink sm:text-[2.6rem]">
              One board for the funnel, a drawer for everything else.
            </h2>
          </div>
          <p className="max-w-[22rem] text-[14px] leading-relaxed text-ink-soft sm:text-right">
            No formulas, no sticky notes on the monitor. Each part does one job, and the dates stay
            taken care of.
          </p>
        </div>

        <div className="mt-10 overflow-hidden rounded-panel border border-line bg-line sm:mt-12">
          <div className="grid gap-px sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <article
                  key={feature.title}
                  className="group bg-card p-6 transition-colors duration-200 ease-desk hover:bg-white sm:p-7"
                >
                  <div className="flex items-start justify-between">
                    <span className="grid size-10 place-items-center rounded-field border border-line bg-paper text-pine transition-colors duration-200 ease-desk group-hover:border-pine/25 group-hover:bg-pine-soft/70">
                      <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
                    </span>
                    <span className="font-mono text-[9px] tracking-[0.16em] text-ink-muted/70">
                      0{index + 1}
                    </span>
                  </div>
                  <h3 className="mt-5 font-display text-[1.3rem] font-semibold leading-snug tracking-[-0.01em] text-ink">
                    {feature.title}
                  </h3>
                  <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">{feature.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

function ClosingCta() {
  return (
    <section className={cx(containerClass, 'pb-16 pt-14 sm:pb-20 sm:pt-16')}>
      <div className="texture-grain relative isolate overflow-hidden rounded-[1.75rem] bg-pine px-6 py-12 text-paper [--focus-ring:var(--color-paper)] sm:px-10 sm:py-14 lg:px-16">
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-28 size-80 rounded-full border border-paper/10"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-36 -left-20 size-96 rounded-full border border-paper/[0.07]"
        />

        <div className="relative z-10 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-[36rem]">
            <p className="eyebrow text-paper/65">Start here</p>
            <h2 className="mt-3 font-display text-[2rem] font-semibold leading-[1.06] tracking-[-0.02em] sm:text-[2.6rem]">
              Your search deserves better than a spreadsheet.
            </h2>
            <p className="mt-4 max-w-[30rem] text-[14.5px] leading-relaxed text-paper/75">
              Open your own desk in about a minute. The demo is at the top if you would rather look
              around first.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
            <Link
              href="/register"
              className={buttonClass({
                variant: 'on-dark',
                size: 'lg',
                className: 'w-full justify-center sm:w-auto',
              })}
            >
              Start your own desk
            </Link>
            <Link
              href="/login"
              className={buttonClass({
                variant: 'on-dark-outline',
                size: 'lg',
                className: 'w-full justify-center sm:w-auto',
              })}
            >
              I have an account
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className={cx(containerClass, 'flex flex-col gap-8 py-10 sm:py-12')}>
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="max-w-[24rem]">
            <Wordmark />
            <p className="mt-3.5 text-[13px] leading-relaxed text-ink-muted">
              One place to run a job search: the funnel, the follow-ups, the resume versions and the
              numbers.
            </p>
          </div>
          <nav
            aria-label="Footer"
            className="flex flex-wrap gap-x-7 gap-y-2 text-[13px] font-medium text-ink-soft"
          >
            <a href="#how-it-works" className="transition-colors hover:text-ink">
              How it works
            </a>
            <a href="#features" className="transition-colors hover:text-ink">
              Features
            </a>
            <Link href="/login" className="transition-colors hover:text-ink">
              Sign in to your desk
            </Link>
            <Link href="/register" className="transition-colors hover:text-ink">
              Open an account
            </Link>
          </nav>
        </div>
        <div className="flex flex-col gap-2 border-t border-line pt-5 text-[11.5px] text-ink-muted sm:flex-row sm:items-center sm:justify-between">
          <p>Demo data is fictional. Your applications stay private to your account.</p>
          <p>© {new Date().getFullYear()} Job Pipeline Tracker</p>
        </div>
      </div>
    </footer>
  );
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                       */
/* -------------------------------------------------------------------------- */

export default function HomePage() {
  const demo = getDemoAccount();

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <SiteHeader />

      <main id="main" tabIndex={-1} className="flex-1 outline-none">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div aria-hidden="true" className="ruled-paper pointer-events-none absolute inset-0" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-40 -top-64 size-[46rem] rounded-full bg-[radial-gradient(circle_at_center,rgba(29,75,58,0.1),transparent_64%)]"
          />

          <div
            className={cx(
              containerClass,
              'relative pb-20 pt-12 sm:pt-16 lg:pb-24 lg:pt-20',
            )}
          >
            <div className="grid items-center gap-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,6.2fr)] lg:gap-10 xl:gap-14">
              <div className="animate-rise relative z-10 max-w-[35rem]">
                <p className="eyebrow flex items-center gap-2.5 text-pine">
                  <span aria-hidden="true" className="h-px w-7 bg-pine/40" />
                  Application desk
                </p>

                <h1 className="mt-5 font-display text-[2.65rem] font-semibold leading-[1.02] tracking-[-0.025em] text-ink sm:text-[3.55rem] xl:text-[4.15rem]">
                  A calm desk for a <em className="italic text-pine">serious job search</em>.
                </h1>

                <p className="mt-6 max-w-[30rem] text-[1.0625rem] leading-relaxed text-ink-soft sm:text-lg">
                  Keep every application in one place: a five-stage pipeline, follow-up reminders,
                  stale alerts, your resume versions and the numbers behind it all.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-3">
                  {demo ? (
                    <DemoForm />
                  ) : (
                    <Link href="/register" className={buttonClass({ size: 'lg' })}>
                      Create account
                    </Link>
                  )}

                  {demo ? (
                    <Link
                      href="/register"
                      className={buttonClass({ variant: 'secondary', size: 'lg' })}
                    >
                      Create account
                    </Link>
                  ) : (
                    <Link
                      href="/login"
                      className={buttonClass({ variant: 'secondary', size: 'lg' })}
                    >
                      Sign in
                    </Link>
                  )}
                </div>

                {demo ? (
                  <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11.5px] leading-relaxed text-ink-muted">
                    <span className="uppercase tracking-[0.14em]">Demo</span>
                    <span aria-hidden="true">·</span>
                    <span className="select-all text-ink-soft">{demo.email}</span>
                    <span aria-hidden="true">/</span>
                    <span className="select-all text-ink-soft">{demo.password}</span>
                  </p>
                ) : null}

                <div className="mt-9 flex items-start gap-3 border-t border-line pt-5">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 hidden size-2 shrink-0 rounded-full bg-pine sm:block"
                  />
                  <p className="max-w-[28rem] text-[12.5px] leading-relaxed text-ink-muted">
                    Built from a real search of 150+ applications across 20+ portals. The demo holds
                    40 fictional ones.
                  </p>
                </div>
              </div>

              <div className="relative pb-4 sm:pb-8 lg:-mr-8 xl:-mr-14">
                <BoardPreview />
              </div>
            </div>
          </div>
        </section>

        <HowItWorks />
        <Features />
        <ClosingCta />
      </main>

      <SiteFooter />
    </div>
  );
}
