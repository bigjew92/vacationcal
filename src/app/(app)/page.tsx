import { asc, eq } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { CalendarClient, type BookingView } from '@/components/CalendarClient';

export default async function CalendarPage() {
  const user = await requireUser();
  const rows = getDb()
    .select({ b: schema.bookings, name: schema.users.name, color: schema.users.colorHex })
    .from(schema.bookings)
    .innerJoin(schema.users, eq(schema.users.id, schema.bookings.userId))
    .orderBy(asc(schema.bookings.startDate))
    .all();

  const bookings: BookingView[] = rows.map(({ b, name, color }) => ({
    id: b.id,
    userId: b.userId,
    userName: name,
    color,
    startDate: b.startDate,
    endDate: b.endDate,
    arrivalTime: b.arrivalTime,
    departureTime: b.departureTime,
    guestCount: b.guestCount,
    notes: b.notes,
    allowOverlap: b.allowOverlap,
  }));

  return <CalendarClient bookings={bookings} currentUserId={user.id} isAdmin={user.role === 'admin'} />;
}
