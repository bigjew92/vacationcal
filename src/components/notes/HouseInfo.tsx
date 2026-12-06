'use client';

import { useEffect, useState, useTransition } from 'react';
import { Check, Copy, Pencil, Pin, Plus, Trash2 } from 'lucide-react';
import { deleteHouseInfoAction, saveHouseInfoAction } from '@/app/actions/house';
import { FormMessage, Sheet, SubmitButton, useFormAction } from '../ui';

export type InfoView = { id: number; label: string; value: string };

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
          <button className="btn-ghost px-3" onClick={() => setEditing({ key: Date.now() })}>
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

function InfoCard({ item, isAdmin, onEdit }: { item: InfoView; isAdmin: boolean; onEdit: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard?.writeText(item.value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="card">
      <div className="mb-1 flex items-start justify-between gap-2">
        <h3 className="pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{item.label}</h3>
        <div className="-mr-2 -mt-1 flex">
          {item.value && (
            <button className="icon-btn" onClick={copy} aria-label={`Copy ${item.label}`}>
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            </button>
          )}
          {isAdmin && (
            <button className="icon-btn" onClick={onEdit} aria-label={`Edit ${item.label}`}>
              <Pencil className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
      <p className="whitespace-pre-wrap break-words text-[15px]">
        {item.value || <span className="text-slate-400">Not set{isAdmin ? ' — tap the pencil to add' : ''}</span>}
      </p>
    </div>
  );
}

function InfoEditor({ item, onClose }: { item?: InfoView; onClose: () => void }) {
  const { state, onSubmit, pending } = useFormAction(saveHouseInfoAction);
  const [deleting, startDelete] = useTransition();
  useEffect(() => {
    if (state.ok) onClose();
  }, [state, onClose]);
  return (
    <Sheet open onClose={onClose} title={item ? `Edit ${item.label}` : 'Add house info'}>
      <form onSubmit={onSubmit} className="space-y-4">
        {item && <input type="hidden" name="id" value={item.id} />}
        <div>
          <label className="label" htmlFor="label">Label</label>
          <input id="label" name="label" className="input" defaultValue={item?.label} placeholder="e.g. Thermostat" required maxLength={80} />
        </div>
        <div>
          <label className="label" htmlFor="value">Details</label>
          <textarea id="value" name="value" rows={6} className="input" defaultValue={item?.value} maxLength={4000} />
        </div>
        <FormMessage state={state.ok ? {} : state} />
        <SubmitButton pending={pending} className="btn-primary w-full">Save</SubmitButton>
        {item && (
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
