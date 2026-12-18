import type { Metadata } from 'next';

import './globals.css';

export const metadata: Metadata = {
  title: 'Job Pipeline Tracker',
  description:
    'A calm, single place to track every job application — from first application to offer.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}