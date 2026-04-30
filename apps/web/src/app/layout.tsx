import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'FireOS — Station Management',
  description: 'Voice-native, open-source station management for fire departments',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full bg-gray-50">
      <body className="h-full font-sans antialiased">{children}</body>
    </html>
  );
}
