import 'server-only';
import nodemailer from 'nodemailer';
import * as webpush from 'web-push';
import { and, eq, ne } from 'drizzle-orm';
import { getDb, getSetting, setSetting, schema } from '@/db';
import { getAppName } from './config';

export type SmtpConfig = {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
};

export function getSmtpConfig(): SmtpConfig | null {
  const host = (getSetting('smtp_host') ?? process.env.SMTP_HOST ?? '').trim();
  const port = Number(getSetting('smtp_port') ?? process.env.SMTP_PORT ?? '587') || 587;
  const user = (getSetting('smtp_user') ?? process.env.SMTP_USER ?? '').trim();
  const pass = (getSetting('smtp_pass') ?? process.env.SMTP_PASS ?? '').trim();
  const from = (getSetting('smtp_from') ?? process.env.SMTP_FROM ?? user).trim();
  if (!host || !from) return null;
  return { host, port, user, pass, from };
}

export function getVapidKeys(): { publicKey: string; privateKey: string } {
  let publicKey = getSetting('vapid_public_key');
  let privateKey = getSetting('vapid_private_key');
  if (!publicKey || !privateKey) {
    const keys = webpush.generateVAPIDKeys();
    publicKey = keys.publicKey;
    privateKey = keys.privateKey;
    setSetting('vapid_public_key', publicKey);
    setSetting('vapid_private_key', privateKey);
  }
  return { publicKey, privateKey };
}

function createTransport(cfg: SmtpConfig) {
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    auth: cfg.user ? { user: cfg.user, pass: cfg.pass } : undefined,
  });
}

export async function sendTestEmail(toEmail: string): Promise<void> {
  const cfg = getSmtpConfig();
  if (!cfg) throw new Error('SMTP is not configured yet.');
  const appName = getAppName();
  const transporter = createTransport(cfg);
  await transporter.sendMail({
    from: `${appName} <${cfg.from}>`,
    to: toEmail,
    subject: `${appName}: Test email notification`,
    text: `Email notifications are working for ${appName}!`,
  });
}

export async function notifyUsers({
  event,
  actorUserId,
  title,
  body,
  url = '/',
}: {
  event: 'booking' | 'note';
  actorUserId: number;
  title: string;
  body: string;
  url?: string;
}) {
  const db = getDb();
  const appName = getAppName();
  const eventCol = event === 'booking' ? schema.users.notifyBookings : schema.users.notifyNotes;

  const recipients = db
    .select({
      id: schema.users.id,
      email: schema.users.email,
      notifyEmail: schema.users.notifyEmail,
      notifyPush: schema.users.notifyPush,
    })
    .from(schema.users)
    .where(and(ne(schema.users.id, actorUserId), eq(eventCol, true)))
    .all();

  if (recipients.length === 0) return;

  // 1. Web Push notifications
  const pushRecipients = recipients.filter((r) => r.notifyPush);
  if (pushRecipients.length > 0) {
    const pushIds = new Set(pushRecipients.map((r) => r.id));
    const subs = db
      .select()
      .from(schema.pushSubscriptions)
      .all()
      .filter((s) => pushIds.has(s.userId));

    if (subs.length > 0) {
      const { publicKey, privateKey } = getVapidKeys();
      const contactEmail = getSmtpConfig()?.from || 'noreply@example.com';
      webpush.setVapidDetails(`mailto:${contactEmail}`, publicKey, privateKey);

      const payload = JSON.stringify({ title: `${appName}: ${title}`, body, url });

      await Promise.allSettled(
        subs.map(async (sub) => {
          try {
            await webpush.sendNotification(
              { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
              payload,
            );
          } catch (err: unknown) {
            const status = (err as { statusCode?: number })?.statusCode;
            if (status === 404 || status === 410) {
              db.delete(schema.pushSubscriptions).where(eq(schema.pushSubscriptions.id, sub.id)).run();
            }
          }
        }),
      );
    }
  }

  // 2. Email notifications
  const emailRecipients = recipients.filter((r) => r.notifyEmail);
  const smtp = getSmtpConfig();
  if (smtp && emailRecipients.length > 0) {
    const transporter = createTransport(smtp);
    await Promise.allSettled(
      emailRecipients.map((r) =>
        transporter.sendMail({
          from: `${appName} <${smtp.from}>`,
          to: r.email,
          subject: `${appName}: ${title}`,
          text: `${body}\n\nOpen ${appName} to view details.`,
        }),
      ),
    );
  }
}