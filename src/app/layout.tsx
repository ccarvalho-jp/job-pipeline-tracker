import type { Metadata } from 'next';
import { Fraunces, JetBrains_Mono, Manrope } from 'next/font/google';

import './globals.css';

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
  display: 'swap',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  axes: ['opsz'],
  style: ['normal', 'italic'],
  variable: '--font-fraunces',
  display: 'swap',
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'Job Pipeline Tracker',
    template: '%s · Job Pipeline Tracker',
  },
  description:
    'Track every job application in one calm place: a Kanban pipeline from Applied to Offer, follow-up reminders, stale alerts, resume versions and the numbers behind your search.',
  applicationName: 'Job Pipeline Tracker',
  openGraph: {
    title: 'Job Pipeline Tracker',
    description:
      'A calm desk for a serious job search. One pipeline for every application, follow-up and resume version.',
    type: 'website',
    locale: 'en_US',
    siteName: 'Job Pipeline Tracker',
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${manrope.variable} ${fraunces.variable} ${jetBrainsMono.variable}`}
    >
      <body className="min-h-screen bg-paper font-sans text-ink antialiased">{children}</body>
    </html>
  );
}