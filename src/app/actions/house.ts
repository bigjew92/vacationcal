'use server';

import { revalidatePath } from 'next/cache';
import { and, eq, isNotNull, lte, sql } from 'drizzle-orm';
import { getDb, schema, setSetting } from '@/db';
import { requireAdmin, requireUser } from '@/lib/auth';
import { str, type ActionState } from '@/lib/action-state';
import { parseNotesSectionOrder, type NotesSectionId } from '@/lib/notes-sections';

const CHECKOUT_RESET_MS = 24 * 60 * 60 * 1000;
const done = () => revalidatePath('/notes');

function toggleLineIndex(rawJson: string, lineIndex: number, checked: boolean): string {
  let set: Set<number>;
  try {
    const parsed = JSON.parse(rawJson);
    set = new Set(Array.isArray(parsed) ? parsed.filter((n): n is number => Number.isInteger(n) && n >= 0) : []);
  } catch {
    set = new Set();
  }
  if (checked) set.add(lineIndex);
  else set.delete(lineIndex);
  return JSON.stringify([...set].sort((a, b) => a - b));
}

// ---------- Supplies ----------

export async function addSupplyAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const text = str(fd, 'text', 200);
  if (!text) return { error: 'Type an item first.' };
  getDb().insert(schema.supplies).values({ text, addedBy: user.id, createdAt: Date.now() }).run();
  done();
  return { ok: true };
}

export async function toggleSupplyAction(id: number, isDone: boolean) {
  const user = await requireUser();
  getDb()
    .update(schema.supplies)
    .set(isDone ? { done: true, doneBy: user.id, doneAt: Date.now() } : { done: false, doneBy: null, doneAt: null })
    .where(eq(schema.supplies.id, id))
    .run();
  done();
}

export async function deleteSupplyAction(id: number) {
  const user = await requireUser();
  const db = getDb();
  const item = db.select().from(schema.supplies).where(eq(schema.supplies.id, id)).get();
  if (!item) return;
  if (item.addedBy !== user.id && user.role !== 'admin') return;
  db.delete(schema.supplies).where(eq(schema.supplies.id, id)).run();
  done();
}

export async function clearCompletedSuppliesAction() {
  await requireUser();
  getDb().delete(schema.supplies).where(eq(schema.supplies.done, true)).run();
  done();
}

// ---------- Checkout checklist (auto-resets 24h after completion) ----------

export async function addCheckoutItemAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const text = str(fd, 'text', 200);
  if (!text) return { error: 'Type a checkout step first.' };
  const db = getDb();
  const max = db.select({ m: sql<number>`coalesce(max(sort_order), 0)` }).from(schema.checkoutItems).get()!.m;
  db.insert(schema.checkoutItems).values({ text, sortOrder: max + 1, createdBy: user.id, createdAt: Date.now() }).run();
  done();
  return { ok: true };
}

export async function toggleCheckoutItemAction(id: number, isDone: boolean) {
  const user = await requireUser();
  const db = getDb();
  const cutoff = Date.now() - CHECKOUT_RESET_MS;
  db.update(schema.checkoutItems)
    .set({ done: false, doneBy: null, doneAt: null })
    .where(and(eq(schema.checkoutItems.done, true), isNotNull(schema.checkoutItems.doneAt), lte(schema.checkoutItems.doneAt, cutoff)))
    .run();

  db.update(schema.checkoutItems)
    .set(isDone ? { done: true, doneBy: user.id, doneAt: Date.now() } : { done: false, doneBy: null, doneAt: null })
    .where(eq(schema.checkoutItems.id, id))
    .run();
  done();
}

export async function deleteCheckoutItemAction(id: number) {
  const user = await requireUser();
  const db = getDb();
  const item = db.select().from(schema.checkoutItems).where(eq(schema.checkoutItems.id, id)).get();
  if (!item) return;
  if (item.createdBy !== user.id && user.role !== 'admin') return;
  db.delete(schema.checkoutItems).where(eq(schema.checkoutItems.id, id)).run();
  done();
}

export async function resetCheckoutListAction() {
  await requireUser();
  getDb().update(schema.checkoutItems).set({ done: false, doneBy: null, doneAt: null }).where(eq(schema.checkoutItems.done, true)).run();
  done();
}

export async function saveCheckoutListAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  const raw = str(fd, 'items', 12000);
  const parsed: { section: string; text: string }[] = [];
  let currentSection = '';

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith('#')) {
      currentSection = line.replace(/^#+\s*/, '').trim().slice(0, 80);
      continue;
    }
    const text = line.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim().slice(0, 200);
    if (text) parsed.push({ section: currentSection, text });
  }

  const db = getDb();
  const now = Date.now();
  db.$client.transaction(() => {
    db.delete(schema.checkoutItems).run();
    parsed.forEach((item, i) => {
      db.insert(schema.checkoutItems)
        .values({ section: item.section, text: item.text, sortOrder: i, createdBy: user.id, createdAt: now })
        .run();
    });
  })();
  done();
  return { ok: true };
}

// ---------- Pinned house info, Wi-Fi & Door code (admin) ----------

export async function saveHouseInfoAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  const id = Number(str(fd, 'id')) || null;
  const label = str(fd, 'label', 80);
  const value = str(fd, 'value', 4000);
  const isChecklist = fd.get('isChecklist') === 'on';
  if (!label) return { error: 'A label is required.' };
  const db = getDb();
  const now = Date.now();
  if (id) {
    const existing = db.select().from(schema.houseInfo).where(eq(schema.houseInfo.id, id)).get();
    if (!existing) return { error: 'Item not found.' };
    const allowChecklist = existing.kind === 'custom' ? isChecklist : false;
    db.update(schema.houseInfo)
      .set({
        label,
        value,
        isChecklist: allowChecklist,
        checkedLines: allowChecklist ? existing.checkedLines : '[]',
        updatedBy: user.id,
        updatedAt: now,
      })
      .where(eq(schema.houseInfo.id, id))
      .run();
  } else {
    const max = db.select({ m: sql<number>`coalesce(max(sort_order), 0)` }).from(schema.houseInfo).get()!.m;
    db.insert(schema.houseInfo)
      .values({ label, value, kind: 'custom', isChecklist, sortOrder: max + 1, updatedBy: user.id, updatedAt: now })
      .run();
  }
  done();
  return { ok: true };
}

export async function deleteHouseInfoAction(id: number) {
  await requireAdmin();
  const db = getDb();
  const existing = db.select().from(schema.houseInfo).where(eq(schema.houseInfo.id, id)).get();
  if (!existing || existing.kind !== 'custom') return;
  db.delete(schema.houseInfo).where(eq(schema.houseInfo.id, id)).run();
  done();
}

export async function toggleHouseInfoLineAction(id: number, lineIndex: number, checked: boolean) {
  await requireUser();
  const db = getDb();
  const item = db.select().from(schema.houseInfo).where(eq(schema.houseInfo.id, id)).get();
  if (!item || !item.isChecklist) return;
  db.update(schema.houseInfo)
    .set({ checkedLines: toggleLineIndex(item.checkedLines, lineIndex, checked) })
    .where(eq(schema.houseInfo.id, id))
    .run();
  done();
}

// ---------- General notes feed ----------

export async function addNoteAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const body = str(fd, 'body', 2000);
  const isChecklist = fd.get('isChecklist') === 'on';
  if (!body) return { error: 'Write something first.' };
  getDb().insert(schema.notes).values({ userId: user.id, body, isChecklist, createdAt: Date.now() }).run();
  done();
  return { ok: true };
}

export async function toggleNoteLineAction(id: number, lineIndex: number, checked: boolean) {
  await requireUser();
  const db = getDb();
  const note = db.select().from(schema.notes).where(eq(schema.notes.id, id)).get();
  if (!note || !note.isChecklist) return;
  db.update(schema.notes)
    .set({ checkedLines: toggleLineIndex(note.checkedLines, lineIndex, checked) })
    .where(eq(schema.notes.id, id))
    .run();
  done();
}

export async function deleteNoteAction(id: number) {
  const user = await requireUser();
  const db = getDb();
  const note = db.select().from(schema.notes).where(eq(schema.notes.id, id)).get();
  if (!note) return;
  if (note.userId !== user.id && user.role !== 'admin') return;
  db.delete(schema.notes).where(eq(schema.notes.id, id)).run();
  done();
}

export async function saveNotesSectionOrderAction(order: NotesSectionId[]) {
  await requireAdmin();
  const normalized = parseNotesSectionOrder(JSON.stringify(order));
  setSetting('notes_section_order', JSON.stringify(normalized));
  done();
}
