'use client';

import { useEffect, useOptimistic, useRef, useState, useTransition } from 'react';
import { Check, ChevronDown, ChevronRight, ClipboardCheck, ListChecks, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  addChecklistItemAction,
  deleteChecklistItemAction,
  resetChecklistAction,
  saveChecklistBulkAction,
  toggleChecklistItemAction,
} from '@/app/actions/house';
import { timeAgo } from '@/lib/dates';
import { FormMessage, Sheet, SubmitButton, useFormAction } from '../ui';

export type ChecklistKind = 'checkout' | 'arrival';

export type ChecklistItemView = {
  id: number;
  section: string;
  text: string;
  done: boolean;
  doneAt: number | null;
  doneByName: string | null;
  createdById: number | null;
};

type SectionGroup = { key: string; section: string; items: ChecklistItemView[] };

function groupBySection(items: ChecklistItemView[]): SectionGroup[] {
  const groups: SectionGroup[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.section === item.section) {
      last.items.push(item);
    } else {
      groups.push({ key: `${item.section || 'default'}-${groups.length}`, section: item.section, items: [item] });
    }
  }
  return groups;
}

function serializeChecklist(items: ChecklistItemView[]): string {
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

export function ChecklistSection({
  kind,
  title,
  items,
  currentUserId,
  isAdmin,
}: {
  kind: ChecklistKind;
  title: string;
  items: ChecklistItemView[];
  currentUserId: number;
  isAdmin: boolean;
}) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [editingKey, setEditingKey] = useState<number | null>(null);
  const [, startTransition] = useTransition();
  const [optimistic, setOptimistic] = useOptimistic(items, (cur, upd: { id: number; done: boolean }) =>
    cur.map((i) => (i.id === upd.id ? { ...i, done: upd.done } : i)),
  );

  const toggle = (id: number, done: boolean) =>
    startTransition(async () => {
      setOptimistic({ id, done });
      await toggleChecklistItemAction(kind, id, done);
    });

  const total = optimistic.length;
  const remaining = optimistic.filter((i) => !i.done).length;
  const completed = total - remaining;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
  const Icon = kind === 'arrival' ? ListChecks : ClipboardCheck;

  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="section-title mb-0">
          <Icon className="h-5 w-5" /> {title}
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
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-slate-700 dark:text-slate-200">
              {total === 0 ? 'No steps yet' : remaining === 0 ? 'All steps completed ✓' : `${completed} of ${total} completed`}
            </span>
            {total > 0 && <span className="text-xs text-slate-500 dark:text-slate-400">{pct}%</span>}
          </div>
          {total > 0 && (
            <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${remaining === 0 ? 'bg-emerald-500' : 'bg-sky-500'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          )}
        </div>

        <button type="button" className="btn-primary w-full justify-between" onClick={() => setSheetOpen(true)}>
          <span className="flex items-center gap-2">
            <Icon className="h-4 w-4" /> Open checklist
          </span>
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      <ChecklistSheet
        kind={kind}
        title={title}
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        items={optimistic}
        onToggle={toggle}
        currentUserId={currentUserId}
        isAdmin={isAdmin}
      />

      {editingKey !== null && (
        <ChecklistBulkEditor key={editingKey} kind={kind} title={title} items={items} onClose={() => setEditingKey(null)} />
      )}
    </section>
  );
}

function ChecklistSheet({
  kind,
  title,
  open,
  onClose,
  items,
  onToggle,
  currentUserId,
  isAdmin,
}: {
  kind: ChecklistKind;
  title: string;
  open: boolean;
  onClose: () => void;
  items: ChecklistItemView[];
  onToggle: (id: number, done: boolean) => void;
  currentUserId: number;
  isAdmin: boolean;
}) {
  const addAction = addChecklistItemAction.bind(null, kind);
  const { state, onSubmit } = useFormAction(addAction);
  const formRef = useRef<HTMLFormElement>(null);
  const [, startTransition] = useTransition();
  const groups = groupBySection(items);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!open) return;
    const initial: Record<string, boolean> = {};
    const firstIncomplete = groups.find((g) => g.items.some((i) => !i.done)) ?? groups[0];
    if (firstIncomplete) initial[firstIncomplete.key] = true;
    setExpanded(initial);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  const total = items.length;
  const completed = items.filter((i) => i.done).length;
  const pct = total > 0 ? Math.round((completed / total) * 100) : 0;

  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="space-y-4">
        {total > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">
                {completed === total ? 'All steps completed ✓' : `${completed} of ${total} completed`}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400">{pct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-stone-200 dark:bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${completed === total ? 'bg-emerald-500' : 'bg-sky-500'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}

        <form ref={formRef} onSubmit={onSubmit} className="flex gap-2">
          <input
            name="text"
            className="input"
            placeholder="Add a step…"
            maxLength={200}
            autoComplete="off"
            aria-label="New checklist step"
          />
          <button type="submit" className="btn-primary shrink-0 px-3" aria-label="Add step">
            <Plus className="h-5 w-5" />
          </button>
        </form>
        <FormMessage state={state.ok ? {} : state} />

        {items.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No steps yet.</p>
        ) : (
          <div className="space-y-2">
            {groups.map((group) => {
              const groupDone = group.items.filter((i) => i.done).length;
              const groupTotal = group.items.length;
              const allGroupDone = groupDone === groupTotal;
              const isOpen = groups.length === 1 ? true : !!expanded[group.key];
              const sectionTitle = group.section || 'Steps';

              return (
                <div key={group.key} className="overflow-hidden rounded-2xl border border-stone-200 dark:border-slate-800">
                  {groups.length > 1 || group.section ? (
                    <button
                      type="button"
                      onClick={() => setExpanded((prev) => ({ ...prev, [group.key]: !isOpen }))}
                      aria-expanded={isOpen}
                      className="flex min-h-[48px] w-full items-center justify-between gap-2 bg-stone-50 px-3.5 py-2.5 text-left dark:bg-slate-800/60"
                    >
                      <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                        {isOpen ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronRight className="h-4 w-4 shrink-0" />}
                        <span className="truncate">{sectionTitle}</span>
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                          allGroupDone
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-stone-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {allGroupDone ? 'Done ✓' : `${groupDone}/${groupTotal}`}
                      </span>
                    </button>
                  ) : null}

                  {isOpen && (
                    <ul className="divide-y divide-stone-100 px-3 dark:divide-slate-800">
                      {group.items.map((i) => (
                        <li key={i.id} className="flex items-center gap-2 py-1">
                          <button
                            type="button"
                            onClick={() => onToggle(i.id, !i.done)}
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
                              <span className={`block break-words text-[15px] ${i.done ? 'text-slate-400 line-through' : ''}`}>{i.text}</span>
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
                              onClick={() => startTransition(() => deleteChecklistItemAction(kind, i.id))}
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {completed > 0 && (
          <button type="button" className="btn-secondary w-full" onClick={() => startTransition(() => resetChecklistAction(kind))}>
            <RotateCcw className="h-4 w-4" /> Reset checklist ({completed})
          </button>
        )}
      </div>
    </Sheet>
  );
}

function ChecklistBulkEditor({
  kind,
  title,
  items,
  onClose,
}: {
  kind: ChecklistKind;
  title: string;
  items: ChecklistItemView[];
  onClose: () => void;
}) {
  const saveAction = saveChecklistBulkAction.bind(null, kind);
  const { state, onSubmit, pending } = useFormAction(saveAction);
  useEffect(() => {
    if (state.ok) onClose();
  }, [state, onClose]);

  return (
    <Sheet open onClose={onClose} title={`Edit ${title.toLowerCase()}`}>
      <form onSubmit={onSubmit} className="space-y-4">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          One step per line. Start a line with <code className="font-mono"># Section Name</code> to group steps under a collapsible heading.
        </p>
        <textarea
          name="items"
          rows={14}
          className="input font-mono text-xs leading-relaxed"
          defaultValue={serializeChecklist(items)}
          maxLength={12000}
          aria-label={`${title} items`}
        />
        <FormMessage state={state.ok ? {} : state} />
        <SubmitButton pending={pending} className="btn-primary w-full">
          Save checklist
        </SubmitButton>
      </form>
    </Sheet>
  );
}
