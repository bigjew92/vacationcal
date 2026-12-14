import type { ReactNode } from 'react';
import { and, asc, desc, eq, isNotNull, lte } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import { getDb, getSetting, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { parseHiddenSections, parseNotesSectionOrder, type NotesSectionId } from '@/lib/notes-sections';
import { ChecklistSection, type ChecklistItemView } from '@/components/notes/ChecklistSection';
import { SuppliesList, type SupplyView } from '@/components/notes/SuppliesList';
import { ContactsSection, DedicatedAccessSections, HouseInfo, type InfoView } from '@/components/notes/HouseInfo';
import { NotesFeed, type NoteView } from '@/components/notes/NotesFeed';
import { SectionOrderBar } from '@/components/notes/SectionOrderBar';

const CHECKLIST_RESET_MS = 24 * 60 * 60 * 1000;

export default async function NotesPage() {
  const user = await requireUser();
  const db = getDb();
  const adder = alias(schema.users, 'adder');
  const claimer = alias(schema.users, 'claimer');
  const doer = alias(schema.users, 'doer');
  const checkoutDoer = alias(schema.users, 'checkout_doer');
  const arrivalDoer = alias(schema.users, 'arrival_doer');

  // Reset checkout and arrival items that were marked done 24+ hours ago.
  const cutoff = Date.now() - CHECKLIST_RESET_MS;
  db.update(schema.checkoutItems)
    .set({ done: false, doneBy: null, doneAt: null })
    .where(and(eq(schema.checkoutItems.done, true), isNotNull(schema.checkoutItems.doneAt), lte(schema.checkoutItems.doneAt, cutoff)))
    .run();
  db.update(schema.arrivalItems)
    .set({ done: false, doneBy: null, doneAt: null })
    .where(and(eq(schema.arrivalItems.done, true), isNotNull(schema.arrivalItems.doneAt), lte(schema.arrivalItems.doneAt, cutoff)))
    .run();

  const checkoutItems: ChecklistItemView[] = db
    .select({
      id: schema.checkoutItems.id,
      section: schema.checkoutItems.section,
      text: schema.checkoutItems.text,
      done: schema.checkoutItems.done,
      doneAt: schema.checkoutItems.doneAt,
      doneByName: checkoutDoer.name,
      createdById: schema.checkoutItems.createdBy,
    })
    .from(schema.checkoutItems)
    .leftJoin(checkoutDoer, eq(checkoutDoer.id, schema.checkoutItems.doneBy))
    .orderBy(asc(schema.checkoutItems.sortOrder), asc(schema.checkoutItems.id))
    .all();

  const arrivalItems: ChecklistItemView[] = db
    .select({
      id: schema.arrivalItems.id,
      section: schema.arrivalItems.section,
      text: schema.arrivalItems.text,
      done: schema.arrivalItems.done,
      doneAt: schema.arrivalItems.doneAt,
      doneByName: arrivalDoer.name,
      createdById: schema.arrivalItems.createdBy,
    })
    .from(schema.arrivalItems)
    .leftJoin(arrivalDoer, eq(arrivalDoer.id, schema.arrivalItems.doneBy))
    .orderBy(asc(schema.arrivalItems.sortOrder), asc(schema.arrivalItems.id))
    .all();

  const supplies: SupplyView[] = db
    .select({
      id: schema.supplies.id,
      text: schema.supplies.text,
      done: schema.supplies.done,
      createdAt: schema.supplies.createdAt,
      addedById: schema.supplies.addedBy,
      addedByName: adder.name,
      addedByColor: adder.colorHex,
      claimedById: schema.supplies.claimedBy,
      claimedByName: claimer.name,
      doneByName: doer.name,
    })
    .from(schema.supplies)
    .leftJoin(adder, eq(adder.id, schema.supplies.addedBy))
    .leftJoin(claimer, eq(claimer.id, schema.supplies.claimedBy))
    .leftJoin(doer, eq(doer.id, schema.supplies.doneBy))
    .orderBy(asc(schema.supplies.done), desc(schema.supplies.createdAt))
    .all();

  const allInfo: InfoView[] = db
    .select({
      id: schema.houseInfo.id,
      label: schema.houseInfo.label,
      value: schema.houseInfo.value,
      kind: schema.houseInfo.kind,
      isChecklist: schema.houseInfo.isChecklist,
      checkedLines: schema.houseInfo.checkedLines,
    })
    .from(schema.houseInfo)
    .orderBy(asc(schema.houseInfo.sortOrder), asc(schema.houseInfo.id))
    .all();

  const wifi = allInfo.find((i) => i.kind === 'wifi');
  const doorCode = allInfo.find((i) => i.kind === 'door_code');
  const contacts = allInfo.find((i) => i.kind === 'contacts');
  const customInfo = allInfo.filter((i) => i.kind === 'custom');

  const notes: NoteView[] = db
    .select({
      id: schema.notes.id,
      body: schema.notes.body,
      isChecklist: schema.notes.isChecklist,
      checkedLines: schema.notes.checkedLines,
      photoPath: schema.notes.photoPath,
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
  const sectionOrder = parseNotesSectionOrder(getSetting('notes_section_order'));
  const hiddenSections = parseHiddenSections(getSetting('notes_hidden_sections'));
  const hiddenSet = new Set(hiddenSections);

  const sections: Record<NotesSectionId, ReactNode> = {
    access: <DedicatedAccessSections key="access" wifi={wifi} doorCode={doorCode} isAdmin={isAdmin} />,
    checkout: <ChecklistSection key="checkout" kind="checkout" title="Checkout checklist" items={checkoutItems} currentUserId={user.id} isAdmin={isAdmin} />,
    arrival: <ChecklistSection key="arrival" kind="arrival" title="Arrival checklist" items={arrivalItems} currentUserId={user.id} isAdmin={isAdmin} />,
    supplies: <SuppliesList key="supplies" items={supplies} currentUserId={user.id} isAdmin={isAdmin} />,
    contacts: <ContactsSection key="contacts" contacts={contacts} isAdmin={isAdmin} />,
    house_info: <HouseInfo key="house_info" items={customInfo} isAdmin={isAdmin} />,
    notes: <NotesFeed key="notes" notes={notes} currentUserId={user.id} isAdmin={isAdmin} />,
  };

  const visibleOrder = sectionOrder.filter((id) => !hiddenSet.has(id));

  return (
    <div className="space-y-6">
      {isAdmin && <SectionOrderBar order={sectionOrder} hidden={hiddenSections} />}
      {visibleOrder.map((id) => sections[id])}
      {visibleOrder.length === 0 && (
        <p className="card text-center text-sm text-slate-500">All sections are hidden. Use &ldquo;Customize sections&rdquo; above to show them.</p>
      )}
    </div>
  );
}
