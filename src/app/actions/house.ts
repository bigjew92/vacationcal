'use server';

import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { and, eq, isNotNull, lte, sql } from 'drizzle-orm';
import { getDataDir, getDb, recordAudit, schema, setSetting } from '@/db';
import { requireAdmin, requireUser } from '@/lib/auth';
import { str, type ActionState } from '@/lib/action-state';
import { notifyUsers } from '@/lib/notifications';
import { parseHiddenSections, parseNotesSectionOrder, type NotesSectionId } from '@/lib/notes-sections';

const CHECKLIST_RESET_MS = 24 * 60 * 60 * 1000;
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const PHOTO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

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

export async function claimSupplyAction(id: number, claim: boolean) {
  const user = await requireUser();
  getDb()
    .update(schema.supplies)
    .set({ claimedBy: claim ? user.id : null })
    .where(eq(schema.supplies.id, id))
    .run();
  done();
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

// ---------- Shared Checklist Helpers (Checkout & Arrival) ----------

type ChecklistTable = typeof schema.checkoutItems | typeof schema.arrivalItems;

function checklistTable(kind: 'checkout' | 'arrival'): ChecklistTable {
  return kind === 'arrival' ? schema.arrivalItems : schema.checkoutItems;
}

export async function addChecklistItemAction(kind: 'checkout' | 'arrival', _: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const text = str(fd, 'text', 200);
  if (!text) return { error: 'Type a step first.' };
  const db = getDb();
  const table = checklistTable(kind);
  const max = db.select({ m: sql<number>`coalesce(max(sort_order), 0)` }).from(table).get()!.m;
  db.insert(table).values({ text, sortOrder: max + 1, createdBy: user.id, createdAt: Date.now() }).run();
  done();
  return { ok: true };
}

export async function toggleChecklistItemAction(kind: 'checkout' | 'arrival', id: number, isDone: boolean) {
  const user = await requireUser();
  const db = getDb();
  const table = checklistTable(kind);
  const cutoff = Date.now() - CHECKLIST_RESET_MS;
  db.update(table)
    .set({ done: false, doneBy: null, doneAt: null })
    .where(and(eq(table.done, true), isNotNull(table.doneAt), lte(table.doneAt, cutoff)))
    .run();

  db.update(table)
    .set(isDone ? { done: true, doneBy: user.id, doneAt: Date.now() } : { done: false, doneBy: null, doneAt: null })
    .where(eq(table.id, id))
    .run();
  done();
}

export async function deleteChecklistItemAction(kind: 'checkout' | 'arrival', id: number) {
  const user = await requireUser();
  const db = getDb();
  const table = checklistTable(kind);
  const item = db.select().from(table).where(eq(table.id, id)).get();
  if (!item) return;
  if (item.createdBy !== user.id && user.role !== 'admin') return;
  db.delete(table).where(eq(table.id, id)).run();
  done();
}

export async function resetChecklistAction(kind: 'checkout' | 'arrival') {
  await requireUser();
  const table = checklistTable(kind);
  getDb().update(table).set({ done: false, doneBy: null, doneAt: null }).where(eq(table.done, true)).run();
  done();
}

export async function saveChecklistBulkAction(kind: 'checkout' | 'arrival', _: ActionState, fd: FormData): Promise<ActionState> {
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
  const table = checklistTable(kind);
  const now = Date.now();
  db.$client.transaction(() => {
    db.delete(table).run();
    parsed.forEach((item, i) => {
      db.insert(table)
        .values({ section: item.section, text: item.text, sortOrder: i, createdBy: user.id, createdAt: now })
        .run();
    });
  })();
  recordAudit(user.id, user.name, `Updated ${kind} checklist`, `${parsed.length} items`);
  done();
  return { ok: true };
}

// ---------- Pinned house info, Wi-Fi, Door code & Contacts (admin) ----------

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
    recordAudit(user.id, user.name, 'Updated house info', label);
  } else {
    const max = db.select({ m: sql<number>`coalesce(max(sort_order), 0)` }).from(schema.houseInfo).get()!.m;
    db.insert(schema.houseInfo)
      .values({ label, value, kind: 'custom', isChecklist, sortOrder: max + 1, updatedBy: user.id, updatedAt: now })
      .run();
    recordAudit(user.id, user.name, 'Added house info', label);
  }
  done();
  return { ok: true };
}

export async function deleteHouseInfoAction(id: number) {
  const user = await requireAdmin();
  const db = getDb();
  const existing = db.select().from(schema.houseInfo).where(eq(schema.houseInfo.id, id)).get();
  if (!existing || existing.kind !== 'custom') return;
  db.delete(schema.houseInfo).where(eq(schema.houseInfo.id, id)).run();
  recordAudit(user.id, user.name, 'Deleted house info', existing.label);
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

// ---------- General notes feed (with optional photo & checklist) ----------

export async function addNoteAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const body = str(fd, 'body', 2000);
  const isChecklist = fd.get('isChecklist') === 'on';
  const photo = fd.get('photo');

  let photoPath: string | null = null;
  if (photo instanceof File && photo.size > 0) {
    if (photo.size > MAX_PHOTO_BYTES) {
      return { error: 'Photo must be under 5 MB.' };
    }
    const ext = PHOTO_EXT[photo.type];
    if (!ext) {
      return { error: 'Photo must be a JPG, PNG, WebP, or GIF image.' };
    }
    const uploadsDir = path.join(getDataDir(), 'uploads');
    fs.mkdirSync(uploadsDir, { recursive: true });
    const filename = `${randomUUID()}${ext}`;
    const buf = Buffer.from(await photo.arrayBuffer());
    fs.writeFileSync(path.join(uploadsDir, filename), buf);
    photoPath = filename;
  }

  if (!body && !photoPath) return { error: 'Write something or attach a photo first.' };
  getDb()
    .insert(schema.notes)
    .values({ userId: user.id, body: body || '(Photo)', isChecklist, photoPath, createdAt: Date.now() })
    .run();

  void notifyUsers({
    event: 'note',
    actorUserId: user.id,
    title: `New note from ${user.name}`,
    body: body ? body.slice(0, 140) : 'Attached a photo.',
    url: '/notes',
  }).catch(() => {});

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
  if (note.photoPath) {
    const file = path.join(getDataDir(), 'uploads', note.photoPath);
    if (fs.existsSync(file)) fs.unlinkSync(file);
  }
  db.delete(schema.notes).where(eq(schema.notes.id, id)).run();
  done();
}

export async function saveNotesSectionConfigAction(order: NotesSectionId[], hidden: NotesSectionId[]) {
  const user = await requireAdmin();
  const normalizedOrder = parseNotesSectionOrder(JSON.stringify(order));
  const normalizedHidden = parseHiddenSections(JSON.stringify(hidden));
  setSetting('notes_section_order', JSON.stringify(normalizedOrder));
  setSetting('notes_hidden_sections', JSON.stringify(normalizedHidden));
  recordAudit(user.id, user.name, 'Updated House Notes layout');
  done();
}
