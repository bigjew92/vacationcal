'use client';

import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react';
import { Check, ClipboardCheck, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  addCheckoutItemAction,
  deleteCheckoutItemAction,
  resetCheckoutListAction,
  saveCheckoutListAction,
  toggleCheckoutItemAction,
} from '@/app/actions/house';
import { timeAgo } from '@/lib/dates';
import { FormMessage, Sheet, SubmitButton, useFormAction } from '../ui';

export type CheckoutItemView = {
  id: number;
  section: string;
  text: string;
  done: boolean;
  doneAt: number | null;
  doneByName: string | null;
  createdById: number | null;
};

function groupBySection(items: CheckoutItemView[]): { section: string; items: CheckoutItemView[] }[] {
  const groups: { section: string; items: CheckoutItemView[] }[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.section === item.section) {
      last.items.push(item);
    } else {
      groups.push({ section: item.section, items: [item] });
    }
  }
  return groups;
}

function serializeChecklist(items: CheckoutItemView[]): string {
  const lines: string[] = [];
  let prevSection = '';
  for (const item of items) {
    if (item.section && item.section !== prevSection) {
      if (lines.length > 0) lines.push('');
      lines.push(`# ${item.section}`);
      prevSection = item.section;
    } else if (!item.section && prevSection) {
      if (lines.length > 0) lines.push('');
      prevSection = '';
    }
    lines.push(item.text);
  }
  return lines.join('\n');
}

export function CheckoutChecklist({
  items,
  currentUserId,
  isAdmin,
}: {
  items: CheckoutItemView[];
  currentUserId: number;
  isAdmin: boolean;
}) {
  const { state, onSubmit } = useFormAction(addCheckoutItemAction);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [editingKey, setEditingKey] = useState<number | null>(null);
  const [, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(items, (cur, upd: { id: number; done: boolean }) =>
    cur.map((i) => (i.id === upd.id ? { ...i, done: upd.done } : i)),
  );

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      inputRef.current?.focus();
    }
  }, [state]);

  const toggle = (id: number, done: boolean) =>
    startTransition(async () => {
      setOptimistic({ id, done });
      await toggleCheckoutItemAction(id, done);
    });

  const remaining = optimistic.filter((i) => !i.done).length;
  const completed = optimistic.length - remaining;
  const groups = groupBySection(optimistic);

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-title mb-0">
          <ClipboardCheck className="h-5 w-5" /> Checkout checklist
          {remaining > 0 && (
            <span className="rounded-full bg-sky-100 px-2 text-xs font-semibold text-sky-800 dark:bg-sky-900 dark:text-sky-200">
              {remaining}
            </span>
          )}
        </h2>
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 dark:text-slate-400">Resets 24h after check-off</span>
          {isAdmin && (
            <button type="button" className="btn-ghost px-2.5 text-xs" onClick={() => setEditingKey(Date.now())}>
              <Pencil className="h-3.5 w-3.5" /> Edit list
            </button>
          )}
        </div>
      </div>
      <div className="card space-y-3">
        <form ref={formRef} onSubmit={onSubmit} className="flex gap-2">
          <input
            ref={inputRef}
            name="text"
            className="input"
            placeholder="Add a checkout step…"
            maxLength={200}
            autoComplete="off"
            aria-label="New checkout step"
          />
          <button type="submit" className="btn-primary shrink-0 px-3" aria-label="Add checkout step">
            <Plus className="h-5 w-5" />
          </button>
        </form>
        <FormMessage state={state.ok ? {} : state} />

        {optimistic.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">No checkout steps yet.</p>
        ) : (
          <div className="space-y-3">
            {groups.map((group, gi) => (
              <div key={`${group.section}-${gi}`}>
                {group.section && (
                  <h3 className="mb-1 pt-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {group.section}
                  </h3>
                )}
                <ul className="divide-y divide-stone-100 dark:divide-slate-800">
                  {group.items.map((i) => (
                    <li key={i.id} className="flex items-center gap-3 py-1">
                      <button
                        type="button"
                        onClick={() => toggle(i.id, !i.done)}
                        role="checkbox"
                        aria-checked={i.done}
                        aria-label={i.text}
                        className="flex min-h-[44px] flex-1 items-center gap-3 text-left"
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition ${
                            i.done ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-stone-300 dark:border-slate-600'
                          }`}
                        >
                          {i.done && <Check className="h-4 w-4" strokeWidth={3} />}
                        </span>
                        <span className="min-w-0">
                          <span className={`block break-words ${i.done ? 'text-slate-400 line-through' : ''}`}>{i.text}</span>
                          {i.done && (i.doneByName || i.doneAt) && (
                            <span className="block text-xs text-slate-500 dark:text-slate-400">
                              ✓ {i.doneByName ?? 'Someone'}
                              {i.doneAt ? ` · ${timeAgo(i.doneAt)}` : ''}
                            </span>
                          )}
                        </span>
                      </button>
                      {(isAdmin || i.createdById === currentUserId) && (
                        <button
                          type="button"
                          className="icon-btn text-slate-400"
                          aria-label={`Delete ${i.text}`}
                          onClick={() => startTransition(() => deleteCheckoutItemAction(i.id))}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {completed > 0 && (
          <button type="button" className="btn-secondary w-full" onClick={() => startTransition(() => resetCheckoutListAction())}>
            <RotateCcw className="h-4 w-4" /> Reset checklist ({completed})
          </button>
        )}
      </div>

      {editingKey !== null && (
        <CheckoutBulkEditor key={editingKey} items={items} onClose={() => setEditingKey(null)} />
      )}
    </section>
  );
}

function CheckoutBulkEditor({ items, onClose }: { items: CheckoutItemView[]; onClose: () => void }) {
  const { state, onSubmit, pending } = useFormAction(saveCheckoutListAction);
  useEffect(() => {
    if (state.ok) onClose();
  }, [state, onClose]);

  return (
    <Sheet open onClose={onClose} title="Edit checkout checklist">
      <form onSubmit={onSubmit} className="space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          One step per line. Start a line with <code className="font-mono"># Section Name</code> to group steps under a heading.
        </p>
        <textarea
          name="items"
          rows={14}
          className="input font-mono text-xs leading-relaxed"
          defaultValue={serializeChecklist(items)}
          maxLength={12000}
          aria-label="Checkout checklist items"
        />
        <FormMessage state={state.ok ? {} : state} />
        <SubmitButton pending={pending} className="btn-primary w-full">
          Save checklist
        </SubmitButton>
      </form>
    </Sheet>
  );
}
