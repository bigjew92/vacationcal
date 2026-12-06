'use client';

import { useState, useTransition } from 'react';
import { Check, Copy, KeyRound, RefreshCw, Shield, Ticket, Trash2, UserMinus, UserPlus } from 'lucide-react';
import {
  createInviteAction,
  deleteUserAction,
  resetPasswordAction,
  revokeInviteAction,
  rotateFeedTokenAction,
  setRoleAction,
} from '@/app/actions/settings';
import type { ActionState } from '@/lib/action-state';
import { Avatar, FormMessage } from '../ui';

type Member = { id: number; name: string; email: string; role: 'admin' | 'member'; colorHex: string };
type Invite = { code: string; expiresAt: number };

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={label}
      onClick={async () => {
        await navigator.clipboard?.writeText(text).catch(() => {});
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
    >
      {done ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
    </button>
  );
}

export function AdminPanel({ currentUserId, members, invites }: { currentUserId: number; members: Member[]; invites: Invite[] }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<ActionState>({});
  const [tempPw, setTempPw] = useState<{ name: string; pw: string } | null>(null);
  const now = Date.now();

  const run = (fn: () => Promise<ActionState | void>) =>
    start(async () => {
      const r = await fn();
      setMsg(r ?? {});
    });

  const inviteLink = (code: string) => `${typeof window !== 'undefined' ? window.location.origin : ''}/register?code=${code}`;

  return (
    <div className="space-y-6">
      <h2 className="flex items-center gap-2 border-t border-stone-200 pt-6 text-lg font-bold dark:border-slate-800">
        <Shield className="h-5 w-5 text-sky-600" /> Admin
      </h2>

      {msg.error && <FormMessage state={msg} />}

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="section-title mb-0">
            <Ticket className="h-5 w-5" /> Invite codes
          </h3>
          <button className="btn-primary" disabled={pending} onClick={() => run(createInviteAction)}>
            <UserPlus className="h-4 w-4" /> New invite
          </button>
        </div>
        <div className="card space-y-2">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Each code works once and expires after 14 days. Send the link to a family member by text.
          </p>
          {invites.length === 0 && <p className="py-2 text-center text-sm text-slate-400">No open invites.</p>}
          <ul className="divide-y divide-stone-100 dark:divide-slate-800">
            {invites.map((i) => {
              const expired = i.expiresAt < now;
              return (
                <li key={i.code} className="flex items-center gap-2 py-1">
                  <div className="min-w-0 flex-1">
                    <p className={`font-mono text-base font-semibold tracking-widest ${expired ? 'text-slate-400 line-through' : ''}`}>{i.code}</p>
                    <p className="text-xs text-slate-500">
                      {expired ? 'Expired' : `Expires ${new Date(i.expiresAt).toLocaleDateString()}`}
                    </p>
                  </div>
                  {!expired && <CopyButton text={inviteLink(i.code)} label={`Copy invite link for ${i.code}`} />}
                  <button className="icon-btn text-slate-400" aria-label={`Revoke ${i.code}`} onClick={() => run(() => revokeInviteAction(i.code))}>
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section>
        <h3 className="section-title">Family members ({members.length})</h3>
        {tempPw && (
          <div className="mb-3 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-sm dark:border-amber-800 dark:bg-amber-950/50">
            <p>
              Temporary password for <strong>{tempPw.name}</strong>. Share it privately; they can change it in Settings.
            </p>
            <div className="mt-2 flex items-center gap-2">
              <code className="flex-1 rounded-lg bg-white px-3 py-2 font-mono text-base dark:bg-slate-900">{tempPw.pw}</code>
              <CopyButton text={tempPw.pw} label="Copy temporary password" />
              <button className="btn-ghost" onClick={() => setTempPw(null)}>Done</button>
            </div>
          </div>
        )}
        <ul className="space-y-2">
          {members.map((m) => (
            <li key={m.id} className="card">
              <div className="flex items-center gap-3">
                <Avatar name={m.name} color={m.colorHex} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">
                    {m.name} {m.id === currentUserId && <span className="text-xs font-normal text-slate-500">(you)</span>}
                  </p>
                  <p className="truncate text-xs text-slate-500">{m.email}</p>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    m.role === 'admin' ? 'bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200' : 'bg-stone-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {m.role}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  className="btn-secondary px-3 text-xs"
                  disabled={pending}
                  onClick={() => {
                    if (!confirm(`Reset ${m.name}'s password? They will be signed out everywhere.`)) return;
                    start(async () => {
                      const r = await resetPasswordAction(m.id);
                      if (r.secret) setTempPw({ name: m.name, pw: r.secret });
                      setMsg(r.error ? r : {});
                    });
                  }}
                >
                  <KeyRound className="h-4 w-4" /> Reset password
                </button>
                <button
                  className="btn-secondary px-3 text-xs"
                  disabled={pending}
                  onClick={() => run(() => setRoleAction(m.id, m.role === 'admin' ? 'member' : 'admin'))}
                >
                  <Shield className="h-4 w-4" /> {m.role === 'admin' ? 'Make member' : 'Make admin'}
                </button>
                {m.id !== currentUserId && (
                  <button
                    className="btn-ghost px-3 text-xs text-red-600 dark:text-red-400"
                    disabled={pending}
                    onClick={() => confirm(`Remove ${m.name}? Their bookings will be deleted too.`) && run(() => deleteUserAction(m.id))}
                  >
                    <UserMinus className="h-4 w-4" /> Remove
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3 className="section-title">Calendar feed</h3>
        <div className="card space-y-3">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            If the subscription link was shared outside the family, rotate it. The old link stops working immediately and everyone must
            re-subscribe from the Sync button.
          </p>
          {msg.ok && msg.message?.startsWith('Feed') && <FormMessage state={msg} />}
          <button
            className="btn-secondary w-full"
            disabled={pending}
            onClick={() => confirm('Rotate the calendar feed URL? Existing subscriptions will stop updating.') && run(rotateFeedTokenAction)}
          >
            <RefreshCw className="h-4 w-4" /> Rotate feed URL
          </button>
        </div>
      </section>
    </div>
  );
}
