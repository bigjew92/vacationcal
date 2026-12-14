'use client';

import { useState, useTransition } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { saveNotesSectionOrderAction } from '@/app/actions/house';
import { NOTES_SECTION_LABELS, type NotesSectionId } from '@/lib/notes-sections';
import { Sheet } from '../ui';

export function SectionOrderBar({ order }: { order: NotesSectionId[] }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<NotesSectionId[]>(order);
  const [pending, startTransition] = useTransition();

  const openModal = () => {
    setDraft(order);
    setOpen(true);
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draft.length) return;
    setDraft((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const save = () => {
    startTransition(async () => {
      await saveNotesSectionOrderAction(draft);
      setOpen(false);
    });
  };

  return (
    <>
      <div className="flex justify-end">
        <button type="button" className="btn-ghost px-3 text-xs text-slate-500 dark:text-slate-400" onClick={openModal}>
          <ArrowUpDown className="h-3.5 w-3.5" /> Reorder sections
        </button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Reorder sections">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Choose the order sections appear on the House Notes page for everyone.
          </p>
          <ul className="divide-y divide-stone-200 rounded-2xl border border-stone-200 dark:divide-slate-800 dark:border-slate-800">
            {draft.map((id, idx) => (
              <li key={id} className="flex items-center justify-between gap-2 px-3 py-2">
                <span className="text-sm font-medium">{NOTES_SECTION_LABELS[id]}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    className="icon-btn h-9 w-9 disabled:opacity-30"
                    onClick={() => move(idx, -1)}
                    disabled={idx === 0 || pending}
                    aria-label={`Move ${NOTES_SECTION_LABELS[id]} up`}
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn h-9 w-9 disabled:opacity-30"
                    onClick={() => move(idx, 1)}
                    disabled={idx === draft.length - 1 || pending}
                    aria-label={`Move ${NOTES_SECTION_LABELS[id]} down`}
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" className="btn-primary w-full" disabled={pending} onClick={save}>
            {pending ? 'Saving…' : 'Save order'}
          </button>
        </div>
      </Sheet>
    </>
  );
}
