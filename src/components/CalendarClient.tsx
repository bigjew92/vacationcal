'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ClipboardCheck, KeyRound, Plus, Users, Wifi, X } from 'lucide-react';
import { addDays, formatRange, formatWithWeekday, nightsBetween, toIso, todayIso } from '@/lib/dates';
import { Avatar } from './ui';
import { BookingSheet } from './BookingSheet';

export type BookingView = {
  id: number;
  userId: number;
  userName: string;
  color: string;
  startDate: string;
  endDate: string;
  arrivalTime: string | null;
  departureTime: string | null;
  guestCount: number | null;
  notes: string | null;
  allowOverlap: boolean;
};

type SheetState =
  | { open: false }
  | { open: true; key: number; booking?: BookingView; start?: string; end?: string };

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const monthFmt = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function CalendarClient({
  bookings,
  currentUserId,
  isAdmin,
}: {
  bookings: BookingView[];
  currentUserId: number;
  isAdmin: boolean;
}) {
  const [today, setToday] = useState('');
  const [cursor, setCursor] = useState<{ y: number; m: number } | null>(null);
  const [selStart, setSelStart] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetState>({ open: false });

  // Compute "today" on the client so it matches the user's local date.
  useEffect(() => {
    const t = todayIso();
    setToday(t);
    const [y, m] = t.split('-').map(Number);
    setCursor({ y, m: m - 1 });
  }, []);

  const closeSheet = useCallback(() => setSheet({ open: false }), []);
  const openSheet = (s: Omit<Extract<SheetState, { open: true }>, 'open' | 'key'>) =>
    setSheet({ open: true, key: Date.now(), ...s });

  const weeks = useMemo(() => {
    if (!cursor) return [];
    const first = new Date(Date.UTC(cursor.y, cursor.m, 1));
    const gridStart = addDays(toIso(first), -first.getUTCDay());
    const out: string[][] = [];
    let d = gridStart;
    for (let w = 0; w < 6; w++) {
      const row: string[] = [];
      for (let i = 0; i < 7; i++) {
        row.push(d);
        d = addDays(d, 1);
      }
      // Drop a trailing week that is entirely in the next month.
      if (w > 3 && Number(row[0].slice(5, 7)) - 1 !== cursor.m) break;
      out.push(row);
    }
    return out;
  }, [cursor]);

  const byDay = useMemo(() => {
    const map = new Map<string, BookingView[]>();
    if (!weeks.length) return map;
    const from = weeks[0][0];
    const to = weeks[weeks.length - 1][6];
    for (const b of bookings) {
      if (b.endDate < from || b.startDate > to) continue;
      for (let d = b.startDate; d <= b.endDate; d = addDays(d, 1)) {
        if (d < from || d > to) continue;
        const arr = map.get(d) ?? [];
        arr.push(b);
        map.set(d, arr);
      }
    }
    return map;
  }, [bookings, weeks]);

  const upcoming = bookings.filter((b) => today && b.endDate >= today);
  const past = bookings.filter((b) => today && b.endDate < today).reverse().slice(0, 10);

  const onDayTap = (d: string) => {
    if (!selStart || d <= selStart) {
      setSelStart(d);
      return;
    }
    openSheet({ start: selStart, end: d });
    setSelStart(null);
  };

  const shiftMonth = (delta: number) =>
    setCursor((c) => {
      if (!c) return c;
      const m = c.m + delta;
      return { y: c.y + Math.floor(m / 12), m: ((m % 12) + 12) % 12 };
    });

  const canEdit = (b: BookingView) => isAdmin || b.userId === currentUserId;

  const soonCutoff = today ? addDays(today, 2) : '';
  const myUpcomingStay = today
    ? bookings.find((b) => b.userId === currentUserId && b.endDate >= today && b.startDate <= soonCutoff)
    : undefined;

  if (!cursor) return <div className="card h-96 animate-pulse" />;

  return (
    <div className="space-y-4">
      {myUpcomingStay && (
        <div className="card border-sky-200 bg-sky-50/80 dark:border-sky-900 dark:bg-sky-950/40">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-semibold text-sky-950 dark:text-sky-100">
                {myUpcomingStay.startDate <= today
                  ? "You're checked in!"
                  : myUpcomingStay.startDate === today
                    ? 'Your stay starts today!'
                    : `Your stay starts ${formatWithWeekday(myUpcomingStay.startDate)}`}
              </p>
              <p className="text-xs text-sky-800/80 dark:text-sky-200/80">
                {formatRange(myUpcomingStay.startDate, myUpcomingStay.endDate)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/notes" className="btn-secondary px-3 text-xs">
                <Wifi className="h-3.5 w-3.5" /> <KeyRound className="h-3.5 w-3.5" /> Wi-Fi &amp; Door code
              </Link>
              <Link href="/notes" className="btn-primary px-3 text-xs">
                <ClipboardCheck className="h-3.5 w-3.5" /> Checklists
              </Link>
            </div>
          </div>
        </div>
      )}
      <div className="card p-3 sm:p-4">
        <div className="mb-2 flex items-center justify-between">
          <button className="icon-btn" onClick={() => shiftMonth(-1)} aria-label="Previous month">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            className="min-h-[44px] rounded-xl px-3 text-lg font-semibold"
            onClick={() => {
              const [y, m] = today.split('-').map(Number);
              setCursor({ y, m: m - 1 });
            }}
            title="Jump to today"
          >
            {monthFmt.format(new Date(Date.UTC(cursor.y, cursor.m, 1)))}
          </button>
          <button className="icon-btn" onClick={() => shiftMonth(1)} aria-label="Next month">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-7 text-center text-xs font-medium text-slate-400">
          {WEEKDAYS.map((w, i) => (
            <div key={i} className="py-1">{w}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl bg-stone-200 dark:bg-slate-800">
          {weeks.flat().map((d) => {
            const inMonth = Number(d.slice(5, 7)) - 1 === cursor.m;
            const list = byDay.get(d) ?? [];
            const isToday = d === today;
            const isSel = d === selStart;
            return (
              <button
                key={d}
                onClick={() => onDayTap(d)}
                aria-label={`${d}${list.length ? `, booked by ${list.map((b) => b.userName).join(', ')}` : ''}`}
                className={`flex min-h-[64px] flex-col items-stretch gap-0.5 p-0.5 text-left transition sm:min-h-[76px] sm:p-1 ${
                  inMonth ? 'bg-white dark:bg-slate-900' : 'bg-stone-50 text-slate-400 dark:bg-slate-950 dark:text-slate-600'
                } ${isSel ? 'ring-2 ring-inset ring-sky-500' : ''} hover:bg-sky-50 dark:hover:bg-slate-800`}
              >
                <span
                  className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold sm:mx-0 ${
                    isToday ? 'bg-sky-500 text-white' : ''
                  }`}
                >
                  {Number(d.slice(8))}
                </span>
                {list.slice(0, 2).map((b) => (
                  <span
                    key={b.id}
                    className={`truncate rounded px-1 text-[10px] font-semibold leading-4 text-white sm:text-[11px] ${
                      d === b.endDate ? 'opacity-50' : ''
                    } ${d === b.startDate ? 'rounded-l-md' : ''}`}
                    style={{ backgroundColor: b.color }}
                    title={`${b.userName}${d === b.endDate ? ' (check-out)' : ''}`}
                  >
                    {b.userName.split(' ')[0]}
                  </span>
                ))}
                {list.length > 2 && <span className="text-center text-[10px] text-slate-500">+{list.length - 2}</span>}
              </button>
            );
          })}
        </div>

        <p className="mt-2 text-center text-xs text-slate-500 dark:text-slate-400">
          Tap a check-in day, then a check-out day to book. Faded = check-out day.
        </p>
      </div>

      {selStart && (
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-sky-50 px-4 py-2 text-sm text-sky-900 dark:bg-sky-950/60 dark:text-sky-100">
          <span>
            Check-in <strong>{formatWithWeekday(selStart)}</strong>. Now tap your check-out day.
          </span>
          <button className="icon-btn" onClick={() => setSelStart(null)} aria-label="Cancel selection">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <button
        className="btn-primary w-full text-base shadow-md"
        onClick={() => openSheet({ start: selStart ?? today, end: addDays(selStart ?? today, 2) })}
      >
        <Plus className="h-5 w-5" /> Book Stay
      </button>

      <section>
        <h2 className="section-title">Upcoming stays</h2>
        {upcoming.length === 0 ? (
          <p className="card text-center text-sm text-slate-500">No upcoming stays yet. Be the first to book!</p>
        ) : (
          <ul className="space-y-2">
            {upcoming.map((b) => (
              <BookingRow key={b.id} b={b} today={today} onClick={() => openSheet({ booking: b })} />
            ))}
          </ul>
        )}
      </section>

      {past.length > 0 && (
        <details className="group">
          <summary className="btn-ghost w-full cursor-pointer list-none">Recent past stays</summary>
          <ul className="mt-2 space-y-2 opacity-75">
            {past.map((b) => (
              <BookingRow key={b.id} b={b} today={today} onClick={() => openSheet({ booking: b })} />
            ))}
          </ul>
        </details>
      )}

      {sheet.open && (
        <BookingSheet
          key={sheet.key}
          onClose={closeSheet}
          booking={sheet.booking}
          defaultStart={sheet.start}
          defaultEnd={sheet.end}
          readOnly={sheet.booking ? !canEdit(sheet.booking) : false}
        />
      )}
    </div>
  );
}

function BookingRow({ b, today, onClick }: { b: BookingView; today: string; onClick: () => void }) {
  const nights = nightsBetween(b.startDate, b.endDate);
  const now = b.startDate <= today && b.endDate >= today;
  return (
    <li>
      <button
        onClick={onClick}
        className="card flex w-full items-start gap-3 border-l-[6px] text-left transition hover:bg-stone-50 dark:hover:bg-slate-800/60"
        style={{ borderLeftColor: b.color }}
      >
        <Avatar name={b.userName} color={b.color} size={36} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{b.userName}</span>
            {now && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200">At the house</span>}
            {b.allowOverlap && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/60 dark:text-amber-200">Shared</span>}
          </div>
          <p className="text-sm text-slate-600 dark:text-slate-300">{formatRange(b.startDate, b.endDate)}</p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
            <span>{nights} night{nights === 1 ? '' : 's'}</span>
            {b.guestCount ? (
              <span className="inline-flex items-center gap-1">
                <Users className="h-3 w-3" /> {b.guestCount}
              </span>
            ) : null}
            {b.arrivalTime && <span>In: {b.arrivalTime}</span>}
            {b.departureTime && <span>Out: {b.departureTime}</span>}
          </p>
          {b.notes && <p className="mt-1 line-clamp-2 text-sm text-slate-600 dark:text-slate-300">{b.notes}</p>}
        </div>
      </button>
    </li>
  );
}
