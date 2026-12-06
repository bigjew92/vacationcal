'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { CalendarDays, NotebookPen, Settings } from 'lucide-react';

const items = [
  { href: '/', label: 'Calendar', Icon: CalendarDays },
  { href: '/notes', label: 'House Notes', Icon: NotebookPen },
  { href: '/settings', label: 'Settings', Icon: Settings },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <ul className="mx-auto grid max-w-2xl grid-cols-3">
        {items.map(({ href, label, Icon }) => {
          const active = href === '/' ? path === '/' : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-xs font-medium transition ${
                  active ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-6 w-6" strokeWidth={active ? 2.4 : 1.8} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
