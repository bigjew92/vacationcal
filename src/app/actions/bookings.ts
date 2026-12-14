'use server';

import { revalidatePath } from 'next/cache';
import { and, eq, gt, lt, ne } from 'drizzle-orm';
import { getDb, recordAudit, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { formatShort, isValidIsoDate, nightsBetween } from '@/lib/dates';
import { notifyUsers } from '@/lib/notifications';
import { str, type ActionState } from '@/lib/action-state';

export async function saveBookingAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const db = getDb();

  const id = Number(str(fd, 'id')) || null;
  const startDate = str(fd, 'startDate', 10);
  const endDate = str(fd, 'endDate', 10);
  const arrivalTime = str(fd, 'arrivalTime', 40) || null;
  const departureTime = str(fd, 'departureTime', 40) || null;
  const guestsRaw = str(fd, 'guestCount', 4);
  const notes = str(fd, 'notes', 1000) || null;
  const allowOverlap = fd.get('allowOverlap') === 'on';

  if (!isValidIsoDate(startDate) || !isValidIsoDate(endDate)) return { error: 'Please pick valid dates.' };
  if (endDate <= startDate) return { error: 'Check-out must be after check-in.' };
  if (nightsBetween(startDate, endDate) > 120) return { error: 'Stays are limited to 120 nights.' };

  let guestCount: number | null = null;
  if (guestsRaw) {
    guestCount = Number(guestsRaw);
    if (!Number.isInteger(guestCount) || guestCount < 1 || guestCount > 99) {
      return { error: 'Guest count must be between 1 and 99.' };
    }
  }

  if (id) {
    const existing = db.select().from(schema.bookings).where(eq(schema.bookings.id, id)).get();
    if (!existing) return { error: 'Booking not found.' };
    if (existing.userId !== user.id && user.role !== 'admin') {
      return { error: 'You can only edit your own bookings.' };
    }
  }

  // Overlap = existing.start < new.end AND existing.end > new.start.
  // Check-out day is exclusive, so a same-day turnover is not a conflict.
  const conflicts = db
    .select({ name: schema.users.name, start: schema.bookings.startDate, end: schema.bookings.endDate })
    .from(schema.bookings)
    .innerJoin(schema.users, eq(schema.users.id, schema.bookings.userId))
    .where(
      and(
        lt(schema.bookings.startDate, endDate),
        gt(schema.bookings.endDate, startDate),
        id ? ne(schema.bookings.id, id) : undefined,
      ),
    )
    .all();

  if (conflicts.length > 0 && !allowOverlap) {
    const list = conflicts.map((c) => `${c.name} (${formatShort(c.start)}–${formatShort(c.end)})`).join(', ');
    return {
      error: `These dates overlap with ${list}. Turn on "Allow overlap" if you're sharing the house.`,
    };
  }

  const now = Date.now();
  if (id) {
    db.update(schema.bookings)
      .set({ startDate, endDate, arrivalTime, departureTime, guestCount, notes, allowOverlap, updatedAt: now })
      .where(eq(schema.bookings.id, id))
      .run();
  } else {
    db.insert(schema.bookings)
      .values({ userId: user.id, startDate, endDate, arrivalTime, departureTime, guestCount, notes, allowOverlap, createdAt: now, updatedAt: now })
      .run();
  }

  const rangeLabel = `${formatShort(startDate)}–${formatShort(endDate)}`;
  recordAudit(user.id, user.name, id ? 'Updated stay' : 'Booked stay', rangeLabel);
  void notifyUsers({
    event: 'booking',
    actorUserId: user.id,
    title: id ? `${user.name} updated a stay` : `${user.name} booked a stay`,
    body: `${user.name} ${id ? 'updated' : 'booked'} ${rangeLabel}${arrivalTime ? ` (arriving ${arrivalTime})` : ''}.`,
    url: '/',
  }).catch(() => {});

  revalidatePath('/');
  return { ok: true, message: id ? 'Booking updated.' : 'Stay booked!' };
}

export async function deleteBookingAction(id: number): Promise<ActionState> {
  const user = await requireUser();
  const db = getDb();
  const existing = db.select().from(schema.bookings).where(eq(schema.bookings.id, id)).get();
  if (!existing) return { error: 'Booking not found.' };
  if (existing.userId !== user.id && user.role !== 'admin') {
    return { error: 'You can only cancel your own bookings.' };
  }
  db.delete(schema.bookings).where(eq(schema.bookings.id, id)).run();

  const rangeLabel = `${formatShort(existing.startDate)}–${formatShort(existing.endDate)}`;
  recordAudit(user.id, user.name, 'Canceled stay', rangeLabel);
  void notifyUsers({
    event: 'booking',
    actorUserId: user.id,
    title: `${user.name} canceled a stay`,
    body: `${user.name} canceled the stay for ${rangeLabel}.`,
    url: '/',
  }).catch(() => {});

  revalidatePath('/');
  return { ok: true };
}
