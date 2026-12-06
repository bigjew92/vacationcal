import { getAppName } from '@/lib/config';
import { requireUser } from '@/lib/auth';
import { getSetting } from '@/db';
import { Header } from '@/components/Header';
import { BottomNav } from '@/components/BottomNav';

export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const appName = getAppName();
  return (
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col">
      <Header appName={appName} feedToken={getSetting('feed_token') ?? ''} userName={user.name} />
      <main className="flex-1 px-3 pb-28 pt-3 sm:px-4">{children}</main>
      <BottomNav />
    </div>
  );
}
