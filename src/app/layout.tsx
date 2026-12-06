import { getAppName } from '@/lib/config';
import type { Metadata, Viewport } from 'next';
import './globals.css';

export function generateMetadata(): Metadata {
  const appName = getAppName();
  return {
    title: appName,
    description: `Shared calendar and notes for ${appName}`,
    appleWebApp: { capable: true, title: appName, statusBarStyle: 'default' },
    icons: { icon: '/icon.svg', apple: '/icon.svg' },
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f5f4' },
    { media: '(prefers-color-scheme: dark)', color: '#020617' },
  ],
};

// Runs before paint to apply the saved theme and avoid a flash.
const themeScript = `(function(){try{var t=localStorage.getItem('theme')||'system';var d=t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
