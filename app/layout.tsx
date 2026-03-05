import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: "Drummin' Free",
  description: 'Air drumming with CNN hand tracking and synthesized sounds',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
