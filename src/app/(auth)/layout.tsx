import { getAppName } from '@/lib/config';
import { Home } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  const appName = getAppName();
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900 text-sky-400 dark:bg-sky-500 dark:text-slate-950">
          <Home className="h-7 w-7" />
        </span>
        <h1 className="text-2xl font-bold">{appName}</h1>
      </div>
      {children}
    </main>
  );
}
