'use server';

import { revalidatePath } from 'next/cache';
import { eq, sql } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { requireAdmin, requireUser } from '@/lib/auth';
import { str, type ActionState } from '@/lib/action-state';

const done = () => revalidatePath('/notes');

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

// ---------- Pinned house info (admin) ----------

export async function saveHouseInfoAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  const id = Number(str(fd, 'id')) || null;
  const label = str(fd, 'label', 80);
  const value = str(fd, 'value', 4000);
  if (!label) return { error: 'A label is required.' };
  const db = getDb();
  const now = Date.now();
  if (id) {
    db.update(schema.houseInfo).set({ label, value, updatedBy: user.id, updatedAt: now }).where(eq(schema.houseInfo.id, id)).run();
  } else {
    const max = db.select({ m: sql<number>`coalesce(max(sort_order), 0)` }).from(schema.houseInfo).get()!.m;
    db.insert(schema.houseInfo).values({ label, value, sortOrder: max + 1, updatedBy: user.id, updatedAt: now }).run();
  }
  done();
  return { ok: true };
}

export async function deleteHouseInfoAction(id: number) {
  await requireAdmin();
  getDb().delete(schema.houseInfo).where(eq(schema.houseInfo.id, id)).run();
  done();
}

// ---------- General notes feed ----------

export async function addNoteAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const body = str(fd, 'body', 2000);
  if (!body) return { error: 'Write something first.' };
  getDb().insert(schema.notes).values({ userId: user.id, body, createdAt: Date.now() }).run();
  done();
  return { ok: true };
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
