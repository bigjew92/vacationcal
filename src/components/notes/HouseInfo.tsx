'use client';

import { useEffect, useState, useTransition } from 'react';
import { Check, Copy, KeyRound, Pencil, Pin, Plus, Trash2, Wifi } from 'lucide-react';
import { deleteHouseInfoAction, saveHouseInfoAction, toggleHouseInfoLineAction } from '@/app/actions/house';
import { FormMessage, Sheet, SubmitButton, useFormAction } from '../ui';
import { ChecklistLines } from './ChecklistLines';

export type InfoKind = 'wifi' | 'door_code' | 'custom';

export type InfoView = {
  id: number;
  label: string;
  value: string;
  kind: InfoKind;
  isChecklist: boolean;
  checkedLines: string;
};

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
    </div>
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
  hideLabel = false,
}: {
  item: InfoView;
  isAdmin: boolean;
  onEdit: () => void;
  hideLabel?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await navigator.clipboard?.writeText(item.value).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  return (
    <div className="card">
      <div className={`mb-1 flex items-start gap-2 ${hideLabel ? 'justify-end' : 'justify-between'}`}>
        {!hideLabel && (
          <h3 className="pt-2 text-sm font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">{item.label}</h3>
        )}
        <div className="-mr-2 -mt-1 flex">
          {item.value && (
            <button type="button" className="icon-btn" onClick={copy} aria-label={`Copy ${item.label}`}>
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            </button>
          )}
          {isAdmin && (
            <button type="button" className="icon-btn" onClick={onEdit} aria-label={`Edit ${item.label}`}>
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
  const isDedicated = item?.kind === 'wifi' || item?.kind === 'door_code';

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
            {item?.kind === 'wifi' ? 'Network & password' : item?.kind === 'door_code' ? 'Door lock code & instructions' : 'Details'}
          </label>
          <textarea
            id="value"
            name="value"
            rows={isDedicated ? 3 : 6}
            className="input"
            defaultValue={item?.value}
            placeholder={item?.kind === 'door_code' ? 'e.g. 1234#' : undefined}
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
