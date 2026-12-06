'use server';

import bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { and, eq, ne, sql } from 'drizzle-orm';
import { getDb, schema, setSetting } from '@/db';
import { createSession, requireAdmin, requireUser, sessionVersion } from '@/lib/auth';
import { isPaletteColor } from '@/lib/colors';
import { str, type ActionState } from '@/lib/action-state';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Unambiguous alphabet (no 0/O/1/I/L).
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

function randomCode(len: number): string {
  const bytes = randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}

function bumpSessionVersion(uid: number) {
  setSetting(`session_ver:${uid}`, String(sessionVersion(uid) + 1));
}

// ---------- Own profile ----------

export async function updateProfileAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const name = str(fd, 'name', 80);
  const email = str(fd, 'email', 200).toLowerCase();
  const color = str(fd, 'color', 7).toLowerCase();
  if (!name) return { error: 'Name is required.' };
  if (!EMAIL_RE.test(email)) return { error: 'Please enter a valid email.' };
  if (!isPaletteColor(color)) return { error: 'Please pick a color from the palette.' };
  const db = getDb();
  const clash = db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(and(eq(schema.users.email, email), ne(schema.users.id, user.id)))
    .get();
  if (clash) return { error: 'That email is already used by another account.' };
  db.update(schema.users).set({ name, email, colorHex: color }).where(eq(schema.users.id, user.id)).run();
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Profile saved.' };
}

export async function changePasswordAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const current = str(fd, 'current', 200);
  const next = str(fd, 'next', 200);
  if (next.length < 8) return { error: 'New password must be at least 8 characters.' };
  const db = getDb();
  const row = db.select().from(schema.users).where(eq(schema.users.id, user.id)).get()!;
  if (!(await bcrypt.compare(current, row.passwordHash))) return { error: 'Current password is incorrect.' };
  db.update(schema.users).set({ passwordHash: await bcrypt.hash(next, 12) }).where(eq(schema.users.id, user.id)).run();
  bumpSessionVersion(user.id); // sign out other devices
  await createSession(user.id); // keep this device signed in
  return { ok: true, message: 'Password changed. Other devices were signed out.' };
}

// ---------- Admin ----------

export async function createInviteAction(): Promise<ActionState> {
  const admin = await requireAdmin();
  const code = `${randomCode(4)}-${randomCode(4)}`;
  const now = Date.now();
  getDb()
    .insert(schema.inviteCodes)
    .values({ code, createdBy: admin.id, createdAt: now, expiresAt: now + 14 * 86_400_000 })
    .run();
  revalidatePath('/settings');
  return { ok: true, message: code };
}

export async function revokeInviteAction(code: string) {
  await requireAdmin();
  getDb().delete(schema.inviteCodes).where(eq(schema.inviteCodes.code, code)).run();
  revalidatePath('/settings');
}

export async function resetPasswordAction(userId: number): Promise<ActionState> {
  await requireAdmin();
  const temp = `${randomCode(4)}-${randomCode(4)}-${randomCode(4)}`;
  const db = getDb();
  const res = db
    .update(schema.users)
    .set({ passwordHash: await bcrypt.hash(temp, 12) })
    .where(eq(schema.users.id, userId))
    .run();
  if (res.changes === 0) return { error: 'User not found.' };
  bumpSessionVersion(userId);
  return { ok: true, secret: temp };
}

export async function setRoleAction(userId: number, role: 'admin' | 'member'): Promise<ActionState> {
  const admin = await requireAdmin();
  const db = getDb();
  if (role === 'member') {
    const admins = db.select({ n: sql<number>`count(*)` }).from(schema.users).where(eq(schema.users.role, 'admin')).get()!.n;
    if (admins <= 1) return { error: 'There must be at least one admin.' };
  }
  db.update(schema.users).set({ role }).where(eq(schema.users.id, userId)).run();
  revalidatePath('/settings');
  if (userId === admin.id) revalidatePath('/', 'layout');
  return { ok: true };
}

export async function deleteUserAction(userId: number): Promise<ActionState> {
  const admin = await requireAdmin();
  if (userId === admin.id) return { error: "You can't delete your own account." };
  getDb().delete(schema.users).where(eq(schema.users.id, userId)).run();
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function rotateFeedTokenAction(): Promise<ActionState> {
  await requireAdmin();
  setSetting('feed_token', randomUUID());
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Feed URL rotated. Everyone must re-subscribe with the new link.' };
}
