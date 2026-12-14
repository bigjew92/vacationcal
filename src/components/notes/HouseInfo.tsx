'use client';

import { useEffect, useState, useTransition } from 'react';
import { Check, Copy, KeyRound, Pencil, Phone, Pin, Plus, QrCode, Share2, Trash2, Wifi } from 'lucide-react';
import QRCode from 'qrcode';
import { deleteHouseInfoAction, saveHouseInfoAction, toggleHouseInfoLineAction } from '@/app/actions/house';
import { FormMessage, Sheet, SubmitButton, useFormAction } from '../ui';
import { ChecklistLines } from './ChecklistLines';

export type InfoKind = 'wifi' | 'door_code' | 'contacts' | 'custom';

export type InfoView = {
  id: number;
  label: string;
  value: string;
  kind: InfoKind;
  isChecklist: boolean;
  checkedLines: string;
};

function parseWifiValue(raw: string): { ssid: string; password: string } {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  let ssid = '';
  let password = '';
  const unmatched: string[] = [];

  for (const line of lines) {
    const netMatch = line.match(/^(?:network(?:\s+name)?|ssid|name)\s*:\s*(.*)$/i);
    if (netMatch) {
      ssid = netMatch[1].trim();
      continue;
    }
    const passMatch = line.match(/^(?:password|pass|pw|key)\s*:\s*(.*)$/i);
    if (passMatch) {
      password = passMatch[1].trim();
      continue;
    }
    unmatched.push(line);
  }

  if (!ssid && unmatched.length > 0) ssid = unmatched[0];
  if (!password && unmatched.length > 1) password = unmatched[1];
  return { ssid, password };
}

function escapeWifiField(v: string): string {
  return v.replace(/([\\;,:"])/g, '\\$1');
}

function buildWifiQrString(ssid: string, password: string): string {
  const s = escapeWifiField(ssid);
  const p = escapeWifiField(password);
  return password ? `WIFI:T:WPA;S:${s};P:${p};;` : `WIFI:T:nopass;S:${s};;`;
}

export function DedicatedAccessSections({
  wifi,
  doorCode,
  isAdmin,
}: {
  wifi?: InfoView;
  doorCode?: InfoView;
  isAdmin: boolean;
}) {
  const [editing, setEditing] = useState<{ key: number; item: InfoView } | null>(null);
  const [wifiQrOpen, setWifiQrOpen] = useState(false);
  const close = () => setEditing(null);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {wifi && (
        <section>
          <h2 className="section-title">
            <Wifi className="h-5 w-5" /> Wi-Fi
          </h2>
          <InfoCard
            item={wifi}
            hideLabel
            isAdmin={isAdmin}
            onEdit={() => setEditing({ key: Date.now(), item: wifi })}
            onShowQr={() => setWifiQrOpen(true)}
          />
        </section>
      )}
      {doorCode && (
        <section>
          <h2 className="section-title">
            <KeyRound className="h-5 w-5" /> Door lock code
          </h2>
          <InfoCard
            item={doorCode}
            hideLabel
            isAdmin={isAdmin}
            onEdit={() => setEditing({ key: Date.now(), item: doorCode })}
          />
        </section>
      )}
      {editing && <InfoEditor key={editing.key} item={editing.item} onClose={close} />}
      {wifi && <WifiQrSheet open={wifiQrOpen} value={wifi.value} onClose={() => setWifiQrOpen(false)} />}
    </div>
  );
}

export function ContactsSection({ contacts, isAdmin }: { contacts?: InfoView; isAdmin: boolean }) {
  const [editing, setEditing] = useState<{ key: number; item: InfoView } | null>(null);
  if (!contacts) return null;
  return (
    <section>
      <h2 className="section-title">
        <Phone className="h-5 w-5" /> Emergency &amp; local contacts
      </h2>
      <InfoCard
        item={contacts}
        hideLabel
        isAdmin={isAdmin}
        onEdit={() => setEditing({ key: Date.now(), item: contacts })}
      />
      {editing && <InfoEditor key={editing.key} item={editing.item} onClose={() => setEditing(null)} />}
    </section>
  );
}

export function HouseInfo({ items, isAdmin }: { items: InfoView[]; isAdmin: boolean }) {
  const [editing, setEditing] = useState<{ key: number; item?: InfoView } | null>(null);
  const close = () => setEditing(null);

  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="section-title mb-0">
          <Pin className="h-5 w-5" /> House info
        </h2>
        {isAdmin && (
          <button type="button" className="btn-ghost px-3" onClick={() => setEditing({ key: Date.now() })}>
            <Plus className="h-4 w-4" /> Add
          </button>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((i) => (
          <InfoCard key={i.id} item={i} isAdmin={isAdmin} onEdit={() => setEditing({ key: Date.now(), item: i })} />
        ))}
        {items.length === 0 && <p className="card text-sm text-slate-500">No house info yet.</p>}
      </div>
      {editing && <InfoEditor key={editing.key} item={editing.item} onClose={close} />}
    </section>
  );
}

function InfoCard({
  item,
  isAdmin,
  onEdit,
  onShowQr,
  hideLabel = false,
}: {
  item: InfoView;
  isAdmin: boolean;
  onEdit: () => void;
  onShowQr?: () => void;
  hideLabel?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard?.writeText(item.value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const share = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: item.label, text: item.value });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await copy();
  };
  return (
    <div className="card">
      <div className={`mb-1 flex items-start gap-2 ${hideLabel ? 'justify-end' : 'justify-between'}`}>
        {!hideLabel && (
          <h3 className="pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{item.label}</h3>
        )}
        <div className="-mr-2 -mt-1 flex">
          {item.kind === 'wifi' && onShowQr && (
            <>
              <button type="button" className="icon-btn" onClick={onShowQr} aria-label="Show Wi-Fi QR code" title="Wi-Fi QR code">
                <QrCode className="h-4 w-4" />
              </button>
              {item.value && (
                <button type="button" className="icon-btn" onClick={share} aria-label="Share Wi-Fi" title="Share Wi-Fi">
                  <Share2 className="h-4 w-4" />
                </button>
              )}
            </>
          )}
          {item.value && (
            <button type="button" className="icon-btn" onClick={copy} aria-label={`Copy ${item.label}`} title={`Copy ${item.label}`}>
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            </button>
          )}
          {isAdmin && (
            <button type="button" className="icon-btn" onClick={onEdit} aria-label={`Edit ${item.label}`} title={`Edit ${item.label}`}>
              <Pencil className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
      {item.isChecklist && item.value ? (
        <ChecklistLines
          text={item.value}
          checkedLinesJson={item.checkedLines}
          onToggle={(idx, checked) => toggleHouseInfoLineAction(item.id, idx, checked)}
        />
      ) : (
        <p className="whitespace-pre-wrap break-words text-[15px]">
          {item.value || <span className="text-slate-400">Not set{isAdmin ? ' — tap the pencil to add' : ''}</span>}
        </p>
      )}
    </div>
  );
}

function InfoEditor({ item, onClose }: { item?: InfoView; onClose: () => void }) {
  const { state, onSubmit, pending } = useFormAction(saveHouseInfoAction);
  const [deleting, startDelete] = useTransition();
  const isDedicated = item?.kind === 'wifi' || item?.kind === 'door_code' || item?.kind === 'contacts';

  useEffect(() => {
    if (state.ok) onClose();
  }, [state, onClose]);

  return (
    <Sheet open onClose={onClose} title={item ? `Edit ${item.label}` : 'Add house info'}>
      <form onSubmit={onSubmit} className="space-y-4">
        {item && <input type="hidden" name="id" value={item.id} />}
        {isDedicated ? (
          <input type="hidden" name="label" value={item.label} />
        ) : (
          <div>
            <label className="label" htmlFor="label">
              Label
            </label>
            <input id="label" name="label" className="input" defaultValue={item?.label} placeholder="e.g. Thermostat" required maxLength={80} />
          </div>
        )}
        <div>
          <label className="label" htmlFor="value">
            {item?.kind === 'wifi'
              ? 'Network & password'
              : item?.kind === 'door_code'
                ? 'Door lock code & instructions'
                : item?.kind === 'contacts'
                  ? 'Plumber, electrician, neighbor, urgent care, etc.'
                  : 'Details'}
          </label>
          <textarea
            id="value"
            name="value"
            rows={item?.kind === 'wifi' || item?.kind === 'door_code' ? 3 : 6}
            className="input"
            defaultValue={item?.value}
            placeholder={
              item?.kind === 'door_code'
                ? 'e.g. 1234#'
                : item?.kind === 'contacts'
                  ? 'e.g.\nCaretaker: (555) 123-4567\nPlumber: (555) 987-6543'
                  : undefined
            }
            maxLength={4000}
          />
        </div>
        {!isDedicated && (
          <label className="flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" name="isChecklist" defaultChecked={item?.isChecklist} className="h-4 w-4 rounded border-stone-300 accent-sky-500" />
            <span>Show each line as a checkbox list</span>
          </label>
        )}
        <FormMessage state={state.ok ? {} : state} />
        <SubmitButton pending={pending} className="btn-primary w-full">
          Save
        </SubmitButton>
        {item && !isDedicated && (
          <button
            type="button"
            className="btn-ghost w-full text-red-600 dark:text-red-400"
            disabled={deleting}
            onClick={() => {
              if (!confirm(`Delete "${item.label}"?`)) return;
              startDelete(async () => {
                await deleteHouseInfoAction(item.id);
                onClose();
              });
            }}
          >
            <Trash2 className="h-4 w-4" /> Delete
          </button>
        )}
      </form>
    </Sheet>
  );
}

function WifiQrSheet({ open, value, onClose }: { open: boolean; value: string; onClose: () => void }) {
  const { ssid, password } = parseWifiValue(value);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open || !ssid) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(buildWifiQrString(ssid, password), {
      width: 448,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open, ssid, password]);

  const shareText = ssid ? `Wi-Fi Network: ${ssid}${password ? `\nPassword: ${password}` : ''}` : value;

  const copy = async () => {
    await navigator.clipboard?.writeText(shareText).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const share = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'Wi-Fi', text: shareText });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await copy();
  };

  return (
    <Sheet open={open} onClose={onClose} title="Wi-Fi QR Code">
      <div className="space-y-4 text-center">
        {ssid ? (
          <>
            <p className="text-sm text-slate-600 dark:text-slate-300">Point a phone camera at this code to join automatically.</p>
            <div className="flex justify-center">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`Wi-Fi QR code for ${ssid}`} className="h-56 w-56 rounded-2xl border border-stone-200 bg-white p-2 shadow-sm" />
              ) : (
                <div className="flex h-56 w-56 items-center justify-center rounded-2xl border border-stone-200 bg-stone-50 text-sm text-slate-400 dark:border-slate-800 dark:bg-slate-950">
                  Generating QR…
                </div>
              )}
            </div>
            <div className="rounded-xl bg-stone-100 px-4 py-3 text-left text-sm dark:bg-slate-800/70">
              <div>
                <span className="text-slate-500 dark:text-slate-400">Network: </span>
                <span className="font-semibold">{ssid}</span>
              </div>
              {password && (
                <div>
                  <span className="text-slate-500 dark:text-slate-400">Password: </span>
                  <span className="font-mono font-semibold">{password}</span>
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={share} className="btn-primary flex-1">
                <Share2 className="h-4 w-4" /> Share Wi-Fi
              </button>
              <button type="button" onClick={copy} className="btn-secondary flex-1">
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
          </>
        ) : (
          <p className="py-4 text-sm text-slate-500">
            No Wi-Fi network name is set yet. An admin can add it (e.g. <code className="font-mono">Network: MyWifi</code>) to generate a scannable QR code.
          </p>
        )}
      </div>
    </Sheet>
  );
}
