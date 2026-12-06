import { asc, desc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { getDb, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { SuppliesList, type SupplyView } from '@/components/notes/SuppliesList';
import { HouseInfo, type InfoView } from '@/components/notes/HouseInfo';
import { NotesFeed, type NoteView } from '@/components/notes/NotesFeed';

export default async function NotesPage() {
  const user = await requireUser();
  const db = getDb();
  const adder = alias(schema.users, 'adder');
  const doer = alias(schema.users, 'doer');

  const supplies: SupplyView[] = db
    .select({
      id: schema.supplies.id,
      text: schema.supplies.text,
      done: schema.supplies.done,
      createdAt: schema.supplies.createdAt,
      addedById: schema.supplies.addedBy,
      addedByName: adder.name,
      addedByColor: adder.colorHex,
      doneByName: doer.name,
    })
    .from(schema.supplies)
    .leftJoin(adder, eq(adder.id, schema.supplies.addedBy))
    .leftJoin(doer, eq(doer.id, schema.supplies.doneBy))
    .orderBy(asc(schema.supplies.done), desc(schema.supplies.createdAt))
    .all();

  const info: InfoView[] = db
    .select({ id: schema.houseInfo.id, label: schema.houseInfo.label, value: schema.houseInfo.value })
    .from(schema.houseInfo)
    .orderBy(asc(schema.houseInfo.sortOrder), asc(schema.houseInfo.id))
    .all();

  const notes: NoteView[] = db
    .select({
      id: schema.notes.id,
      body: schema.notes.body,
      createdAt: schema.notes.createdAt,
      userId: schema.notes.userId,
      userName: schema.users.name,
      userColor: schema.users.colorHex,
    })
    .from(schema.notes)
    .leftJoin(schema.users, eq(schema.users.id, schema.notes.userId))
    .orderBy(desc(schema.notes.createdAt))
    .limit(100)
    .all();

  const isAdmin = user.role === 'admin';
  return (
    <div className="space-y-6">
      <SuppliesList items={supplies} currentUserId={user.id} isAdmin={isAdmin} />
      <HouseInfo items={info} isAdmin={isAdmin} />
      <NotesFeed notes={notes} currentUserId={user.id} isAdmin={isAdmin} />
    </div>
  );
}
