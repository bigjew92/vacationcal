'use server';

import bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { and, eq, ne, sql } from 'drizzle-orm';
import { getDb, getSetting, recordAudit, schema, setSetting } from '@/db';
import { createSession, requireAdmin, requireUser, sessionVersion } from '@/lib/auth';
import { isPaletteColor } from '@/lib/colors';
import { sendTestEmail } from '@/lib/notifications';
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

// ---------- Own profile & notification preferences ----------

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

export async function updateNotificationPrefsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireUser();
  const notifyEmail = fd.get('notifyEmail') === 'on';
  const notifyPush = fd.get('notifyPush') === 'on';
  const notifyBookings = fd.get('notifyBookings') === 'on';
  const notifyNotes = fd.get('notifyNotes') === 'on';

  getDb()
    .update(schema.users)
    .set({ notifyEmail, notifyPush, notifyBookings, notifyNotes })
    .where(eq(schema.users.id, user.id))
    .run();
  revalidatePath('/settings');
  return { ok: true, message: 'Notification preferences saved.' };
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
  recordAudit(admin.id, admin.name, 'Created invite code', code);
  revalidatePath('/settings');
  return { ok: true, message: code };
}

export async function revokeInviteAction(code: string) {
  const admin = await requireAdmin();
  getDb().delete(schema.inviteCodes).where(eq(schema.inviteCodes.code, code)).run();
  recordAudit(admin.id, admin.name, 'Revoked invite code', code);
  revalidatePath('/settings');
}

export async function resetPasswordAction(userId: number): Promise<ActionState> {
  const admin = await requireAdmin();
  const temp = `${randomCode(4)}-${randomCode(4)}-${randomCode(4)}`;
  const db = getDb();
  const target = db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, userId)).get();
  if (!target) return { error: 'User not found.' };
  db.update(schema.users).set({ passwordHash: await bcrypt.hash(temp, 12) }).where(eq(schema.users.id, userId)).run();
  bumpSessionVersion(userId);
  recordAudit(admin.id, admin.name, 'Reset password', target.name);
  revalidatePath('/settings');
  return { ok: true, secret: temp };
}

export async function createMagicLoginLinkAction(userId: number): Promise<ActionState> {
  const admin = await requireAdmin();
  const db = getDb();
  const target = db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, userId)).get();
  if (!target) return { error: 'User not found.' };

  const token = randomBytes(24).toString('base64url');
  const now = Date.now();
  db.insert(schema.loginTokens)
    .values({ token, userId, createdBy: admin.id, expiresAt: now + 24 * 60 * 60 * 1000 })
    .run();
  recordAudit(admin.id, admin.name, 'Created sign-in link', target.name);
  revalidatePath('/settings');
  return { ok: true, secret: token };
}

export async function setRoleAction(userId: number, role: 'admin' | 'member'): Promise<ActionState> {
  const admin = await requireAdmin();
  const db = getDb();
  if (role === 'member') {
    const admins = db.select({ n: sql<number>`count(*)` }).from(schema.users).where(eq(schema.users.role, 'admin')).get()!.n;
    if (admins <= 1) return { error: 'There must be at least one admin.' };
  }
  const target = db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, userId)).get();
  db.update(schema.users).set({ role }).where(eq(schema.users.id, userId)).run();
  recordAudit(admin.id, admin.name, `Changed role to ${role}`, target?.name ?? String(userId));
  revalidatePath('/settings');
  if (userId === admin.id) revalidatePath('/', 'layout');
  return { ok: true };
}

export async function deleteUserAction(userId: number): Promise<ActionState> {
  const admin = await requireAdmin();
  if (userId === admin.id) return { error: "You can't delete your own account." };
  const db = getDb();
  const target = db.select({ name: schema.users.name }).from(schema.users).where(eq(schema.users.id, userId)).get();
  db.delete(schema.users).where(eq(schema.users.id, userId)).run();
  recordAudit(admin.id, admin.name, 'Removed member', target?.name ?? String(userId));
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function rotateFeedTokenAction(): Promise<ActionState> {
  const admin = await requireAdmin();
  setSetting('feed_token', randomUUID());
  recordAudit(admin.id, admin.name, 'Rotated calendar feed URL');
  revalidatePath('/', 'layout');
  return { ok: true, message: 'Feed URL rotated. Everyone will need to re-subscribe.' };
}

export async function saveSmtpSettingsAction(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const host = str(fd, 'smtpHost', 200);
  const port = str(fd, 'smtpPort', 10) || '587';
  const user = str(fd, 'smtpUser', 200);
  const pass = str(fd, 'smtpPass', 200);
  const from = str(fd, 'smtpFrom', 200) || user;

  setSetting('smtp_host', host);
  setSetting('smtp_port', port);
  setSetting('smtp_user', user);
  if (pass) setSetting('smtp_pass', pass);
  else if (!host) setSetting('smtp_pass', '');
  setSetting('smtp_from', from);

  const hasPass = Boolean(pass || getSetting('smtp_pass'));
  recordAudit(admin.id, admin.name, host ? 'Updated email (SMTP) settings' : 'Cleared email (SMTP) settings');
  revalidatePath('/settings');
  return { ok: true, message: host ? `Email settings saved${hasPass ? '' : ' (no password set)'}.` : 'Email settings cleared.' };
}

export async function sendTestEmailAction(): Promise<ActionState> {
  const admin = await requireAdmin();
  try {
    await sendTestEmail(admin.email);
    return { ok: true, message: `Test email sent to ${admin.email}.` };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Failed to send test email.' };
  }
}
