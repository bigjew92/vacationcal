'use client';

import { useEffect, useState } from 'react';
import { Bell, BellRing, Mail } from 'lucide-react';
import { updateNotificationPrefsAction } from '@/app/actions/settings';
import { FormMessage, SubmitButton, useFormAction } from '../ui';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function NotificationSettings({
  notifyEmail,
  notifyPush,
  notifyBookings,
  notifyNotes,
  smtpConfigured,
}: {
  notifyEmail: boolean;
  notifyPush: boolean;
  notifyBookings: boolean;
  notifyNotes: boolean;
  smtpConfigured: boolean;
}) {
  const { state, onSubmit, pending } = useFormAction(updateNotificationPrefsAction);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushActive, setPushActive] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMsg, setPushMsg] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) return;
    setPushSupported(true);
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setPushActive(!!sub))
      .catch(() => {});
  }, []);

  const enablePush = async () => {
    setPushBusy(true);
    setPushMsg(null);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') {
        setPushMsg('Permission denied in browser settings.');
        return;
      }
      const res = await fetch('/api/push/subscribe');
      if (!res.ok) throw new Error('Could not fetch push key.');
      const { publicKey } = (await res.json()) as { publicKey: string };
      const reg = await navigator.serviceWorker.ready;
      const keyBytes = urlBase64ToUint8Array(publicKey);
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: keyBytes.buffer as ArrayBuffer,
      });
      const saveRes = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!saveRes.ok) throw new Error('Failed to save push subscription.');
      setPushActive(true);
      setPushMsg('Push notifications enabled on this device.');
    } catch (err) {
      setPushMsg(err instanceof Error ? err.message : 'Failed to enable push notifications.');
    } finally {
      setPushBusy(false);
    }
  };

  const disablePush = async () => {
    setPushBusy(true);
    setPushMsg(null);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch('/api/push/subscribe', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        });
        await sub.unsubscribe();
      }
      setPushActive(false);
      setPushMsg('Push notifications turned off for this device.');
    } catch {
      setPushMsg('Could not disable push on this device.');
    } finally {
      setPushBusy(false);
    }
  };

  return (
    <form onSubmit={onSubmit} className="card space-y-4">
      <div className="space-y-3">
        <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
          <span className="flex items-center gap-2.5 text-sm">
            <Mail className="h-4 w-4 text-slate-500" />
            <span>
              <span className="block font-medium">Email notifications</span>
              {!smtpConfigured && (
                <span className="block text-xs text-slate-500">Admin hasn&apos;t configured SMTP email yet</span>
              )}
            </span>
          </span>
          <input type="checkbox" name="notifyEmail" defaultChecked={notifyEmail} className="h-4 w-4 rounded accent-sky-500" />
        </label>

        <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
          <span className="flex items-center gap-2.5 text-sm">
            <BellRing className="h-4 w-4 text-slate-500" />
            <span>
              <span className="block font-medium">Push notifications (PWA)</span>
              <span className="block text-xs text-slate-500">Receive alerts on installed devices</span>
            </span>
          </span>
          <input type="checkbox" name="notifyPush" defaultChecked={notifyPush} className="h-4 w-4 rounded accent-sky-500" />
        </label>

        {pushSupported && (
          <div className="rounded-xl bg-stone-50 p-3 text-xs dark:bg-slate-800/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-slate-600 dark:text-slate-300">
                This device: <strong>{pushActive ? 'Subscribed' : 'Not subscribed'}</strong>
              </span>
              <button
                type="button"
                className="btn-secondary min-h-[36px] px-3 text-xs"
                disabled={pushBusy}
                onClick={pushActive ? disablePush : enablePush}
              >
                <Bell className="h-3.5 w-3.5" />
                {pushBusy ? 'Working…' : pushActive ? 'Disable on this device' : 'Enable on this device'}
              </button>
            </div>
            {pushMsg && <p className="mt-1.5 text-slate-600 dark:text-slate-300">{pushMsg}</p>}
          </div>
        )}
      </div>

      <div className="border-t border-stone-200 pt-3 dark:border-slate-800">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Notify me about</p>
        <div className="space-y-2">
          <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="notifyBookings" defaultChecked={notifyBookings} className="h-4 w-4 rounded accent-sky-500" />
            <span>New, updated, or canceled stays</span>
          </label>
          <label className="flex min-h-[36px] cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="notifyNotes" defaultChecked={notifyNotes} className="h-4 w-4 rounded accent-sky-500" />
            <span>New maintenance &amp; house notes</span>
          </label>
        </div>
      </div>

      <FormMessage state={state} />
      <SubmitButton pending={pending} className="btn-primary w-full">
        Save notification preferences
      </SubmitButton>
    </form>
  );
}
