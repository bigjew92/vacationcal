'use client';

import { useCallback, useState } from 'react';
import { CalendarPlus, Check, Copy, Home } from 'lucide-react';
import { Sheet } from './ui';

export function Header({ appName, feedToken, userName }: { appName: string; feedToken: string; userName: string }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-stone-200/80 bg-stone-100/90 backdrop-blur dark:border-slate-800 dark:bg-slate-950/90">
        <div className="flex items-center justify-between gap-2 px-3 py-2 sm:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-sky-400 dark:bg-sky-500 dark:text-slate-950">
              <Home className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold leading-tight">{appName}</h1>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400">Hi, {userName.split(' ')[0]}</p>
            </div>
          </div>
          <button className="btn-secondary px-3" onClick={() => setOpen(true)}>
            <CalendarPlus className="h-4 w-4" />
            <span>Sync</span>
          </button>
        </div>
      </header>
      <Sheet open={open} onClose={close} title="Sync to my calendar">
        <SyncInstructions feedToken={feedToken} />
      </Sheet>
    </>
  );
}

function SyncInstructions({ feedToken }: { feedToken: string }) {
  // Only mounted client-side when the sheet opens, so window is available.
  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const httpsUrl = `${origin}/api/calendar/feed.ics?token=${encodeURIComponent(feedToken)}`;
  const [copied, setCopied] = useState(false);

  const webcalUrl = httpsUrl.replace(/^https?:\/\//, 'webcal://');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(httpsUrl);
    } catch {
      // Fallback for non-secure contexts.
      const ta = document.createElement('textarea');
      ta.value = httpsUrl;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-5">
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Subscribe once and every family stay appears in your phone&apos;s calendar, updating automatically.
      </p>

      <section className="space-y-2">
        <h3 className="font-semibold">Apple Calendar (iPhone, iPad, Mac)</h3>
        <a href={webcalUrl} className="btn-primary w-full">
          <CalendarPlus className="h-4 w-4" /> Subscribe in Apple Calendar
        </a>
      </section>

      <section className="space-y-2">
        <h3 className="font-semibold">Google Calendar / Outlook</h3>
        <div className="flex gap-2">
          <input readOnly value={httpsUrl} className="input font-mono text-xs" onFocus={(e) => e.currentTarget.select()} aria-label="Calendar feed URL" />
          <button onClick={copy} className="btn-secondary shrink-0" aria-label="Copy URL">
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600 dark:text-slate-300">
          <li>
            On a computer, open <span className="font-medium">calendar.google.com</span> → <span className="font-medium">Other calendars +</span> →{' '}
            <span className="font-medium">From URL</span>.
          </li>
          <li>Paste the URL and click <span className="font-medium">Add calendar</span>. It syncs to your phone automatically.</li>
        </ol>
      </section>

      <p className="text-xs text-slate-500 dark:text-slate-400">
        Keep this link within the family. Anyone with it can see the stay schedule. Google refreshes subscribed calendars every few
        hours; Apple refreshes about every 30 minutes or so.
      </p>
    </div>
  );
}
