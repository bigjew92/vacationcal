import { getAppName } from '@/lib/config';
import { timingSafeEqual } from 'node:crypto';
import ical, { ICalCalendarMethod } from 'ical-generator';
import { eq } from 'drizzle-orm';
import { getDb, getSetting, schema } from '@/db';
import { addDays, parseIso } from '@/lib/dates';

export const dynamic = 'force-dynamic';

function tokenMatches(given: string | null, expected: string | undefined): boolean {
  if (!given || !expected) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get('token');
  if (!tokenMatches(token, getSetting('feed_token'))) {
    return new Response('Not found', { status: 404 });
  }

  const appName = getAppName();
  const cal = ical({
    name: appName,
    description: `Stays at ${appName}`,
    prodId: { company: 'vacation-home', product: 'booking-calendar', language: 'EN' },
    method: ICalCalendarMethod.PUBLISH,
    ttl: 60 * 30, // hint clients to refresh every 30 minutes
  });

  // Include recent history (90 days) plus everything upcoming.
  const since = addDays(new Date().toISOString().slice(0, 10), -90);
  const rows = getDb()
    .select({ b: schema.bookings, name: schema.users.name })
    .from(schema.bookings)
    .innerJoin(schema.users, eq(schema.users.id, schema.bookings.userId))
    .all()
    .filter((r) => r.b.endDate >= since);

  const host = new URL(req.url).host;
  for (const { b, name } of rows) {
    const desc: string[] = [];
    if (b.arrivalTime) desc.push(`Arrival: ${b.arrivalTime}`);
    if (b.departureTime) desc.push(`Departure: ${b.departureTime}`);
    if (b.notes) desc.push(b.notes);
    if (b.guestCount) desc.push(`Guests: ${b.guestCount}`);
    if (b.allowOverlap) desc.push('(Shared stay)');
    cal.createEvent({
      id: `booking-${b.id}@${host}`,
      // All-day events: DATE values (no time, no TZ) so clients never shift a day.
      // DTEND is exclusive in RFC 5545, so +1 day shows the check-out day too.
      allDay: true,
      start: parseIso(b.startDate),
      end: parseIso(addDays(b.endDate, 1)),
      summary: `${name} at ${appName}`,
      description: desc.join('\n') || undefined,
      stamp: new Date(b.updatedAt),
      lastModified: new Date(b.updatedAt),
      created: new Date(b.createdAt),
    });
  }

  return new Response(cal.toString(), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="vacation-home.ics"',
      'Cache-Control': 'private, max-age=300',
    },
  });
}
