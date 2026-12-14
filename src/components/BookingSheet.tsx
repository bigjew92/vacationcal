'use client';

import { useEffect, useState, useTransition } from 'react';
import { Trash2, Users } from 'lucide-react';
import { deleteBookingAction, saveBookingAction } from '@/app/actions/bookings';
import { addDays, formatRange, nightsBetween } from '@/lib/dates';
import { FormMessage, Sheet, SubmitButton, useFormAction } from './ui';
import type { BookingView } from './CalendarClient';

export function BookingSheet({
  onClose,
  booking,
  defaultStart,
  defaultEnd,
  readOnly,
}: {
  onClose: () => void;
  booking?: BookingView;
  defaultStart?: string;
  defaultEnd?: string;
  readOnly: boolean;
}) {
  const { state, onSubmit, pending } = useFormAction(saveBookingAction);
  const [start, setStart] = useState(booking?.startDate ?? defaultStart ?? '');
  const [end, setEnd] = useState(booking?.endDate ?? defaultEnd ?? '');
  const [deleting, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (state.ok) onClose();
  }, [state, onClose]);

  const title = readOnly ? `${booking!.userName}'s stay` : booking ? 'Edit stay' : 'Book a stay';

  if (readOnly && booking) {
    return (
      <Sheet open onClose={onClose} title={title}>
        <div className="space-y-3">
          <p className="font-medium">{formatRange(booking.startDate, booking.endDate)}</p>
          <p className="text-sm text-slate-500">
            {nightsBetween(booking.startDate, booking.endDate)} nights
            {booking.guestCount ? ` · ${booking.guestCount} guests` : ''}
            {booking.allowOverlap ? ' · Open to sharing' : ''}
          </p>
          {(booking.arrivalTime || booking.departureTime) && (
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {booking.arrivalTime ? `Arriving: ${booking.arrivalTime}` : ''}
              {booking.arrivalTime && booking.departureTime ? ' · ' : ''}
              {booking.departureTime ? `Leaving: ${booking.departureTime}` : ''}
            </p>
          )}
          {booking.notes && <p className="whitespace-pre-wrap rounded-xl bg-stone-100 p-3 text-sm dark:bg-slate-800">{booking.notes}</p>}
          <button className="btn-secondary w-full" onClick={onClose}>Close</button>
        </div>
      </Sheet>
    );
  }

  const nights = start && end && end > start ? nightsBetween(start, end) : 0;

  const onDelete = () => {
    if (!booking || !confirm('Cancel this stay?')) return;
    startDelete(async () => {
      const res = await deleteBookingAction(booking.id);
      if (res.error) setDeleteError(res.error);
      else onClose();
    });
  };

  return (
    <Sheet open onClose={onClose} title={title}>
      <form onSubmit={onSubmit} className="space-y-4">
        {booking && <input type="hidden" name="id" value={booking.id} />}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="startDate">Check-in</label>
            <input
              id="startDate"
              name="startDate"
              type="date"
              className="input"
              value={start}
              onChange={(e) => {
                setStart(e.target.value);
                if (e.target.value && (!end || end <= e.target.value)) setEnd(addDays(e.target.value, 1));
              }}
              required
            />
          </div>
          <div>
            <label className="label" htmlFor="endDate">Check-out</label>
            <input
              id="endDate"
              name="endDate"
              type="date"
              className="input"
              value={end}
              min={start ? addDays(start, 1) : undefined}
              onChange={(e) => setEnd(e.target.value)}
              required
            />
          </div>
        </div>
        {nights > 0 && (
          <p className="-mt-2 text-sm text-slate-500 dark:text-slate-400">
            {nights} night{nights === 1 ? '' : 's'}
          </p>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="arrivalTime">Arrival time (optional)</label>
            <input
              id="arrivalTime"
              name="arrivalTime"
              type="text"
              maxLength={40}
              className="input"
              defaultValue={booking?.arrivalTime ?? ''}
              placeholder="e.g. ~6 PM"
            />
          </div>
          <div>
            <label className="label" htmlFor="departureTime">Departure time (optional)</label>
            <input
              id="departureTime"
              name="departureTime"
              type="text"
              maxLength={40}
              className="input"
              defaultValue={booking?.departureTime ?? ''}
              placeholder="e.g. Noon"
            />
          </div>
        </div>

        <div>
          <label className="label" htmlFor="guestCount">
            <span className="inline-flex items-center gap-1"><Users className="h-4 w-4" /> Guests (optional)</span>
          </label>
          <input
            id="guestCount"
            name="guestCount"
            type="number"
            inputMode="numeric"
            min={1}
            max={99}
            className="input"
            defaultValue={booking?.guestCount ?? ''}
            placeholder="e.g. 4"
          />
        </div>

        <div>
          <label className="label" htmlFor="notes">Notes (optional)</label>
          <textarea
            id="notes"
            name="notes"
            rows={3}
            maxLength={1000}
            className="input"
            defaultValue={booking?.notes ?? ''}
            placeholder="Arriving Friday night, bringing the dog"
          />
        </div>

        <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-stone-200 p-3 dark:border-slate-700">
          <span>
            <span className="block text-sm font-medium">Allow overlap</span>
            <span className="block text-xs text-slate-500 dark:text-slate-400">Joining another group or sharing the house these dates</span>
          </span>
          <span className="relative inline-flex shrink-0">
            <input type="checkbox" name="allowOverlap" defaultChecked={booking?.allowOverlap} className="peer sr-only" />
            <span className="h-7 w-12 rounded-full bg-stone-300 transition peer-checked:bg-sky-500 peer-focus-visible:ring-2 peer-focus-visible:ring-sky-500/50 dark:bg-slate-700" />
            <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
          </span>
        </label>

        <FormMessage state={state.ok ? {} : state} />
        {deleteError && <FormMessage state={{ error: deleteError }} />}

        <SubmitButton pending={pending} className="btn-primary w-full text-base">{booking ? 'Save changes' : 'Book stay'}</SubmitButton>
        {booking && (
          <button type="button" className="btn-ghost w-full text-red-600 dark:text-red-400" onClick={onDelete} disabled={deleting}>
            <Trash2 className="h-4 w-4" /> {deleting ? 'Cancelling…' : 'Cancel this stay'}
          </button>
        )}
      </form>
    </Sheet>
  );
}
