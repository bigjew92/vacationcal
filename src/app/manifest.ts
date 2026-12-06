import type { MetadataRoute } from 'next';
import { getAppName } from '@/lib/config';

export const dynamic = 'force-dynamic';

export default function manifest(): MetadataRoute.Manifest {
  const appName = getAppName();
  return {
    id: '/',
    name: appName,
    short_name: appName,
    description: `Shared calendar and notes for ${appName}`,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f5f5f4',
    theme_color: '#0f172a',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
  };
}
