'use client';

import { useState, useTransition } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, SlidersHorizontal } from 'lucide-react';
import { saveNotesSectionConfigAction } from '@/app/actions/house';
import { NOTES_SECTION_LABELS, type NotesSectionId } from '@/lib/notes-sections';
import { Sheet } from '../ui';

export function SectionOrderBar({
  order,
  hidden,
}: {
  order: NotesSectionId[];
  hidden: NotesSectionId[];
}) {
  const [open, setOpen] = useState(false);
  const [draftOrder, setDraftOrder] = useState<NotesSectionId[]>(order);
  const [draftHidden, setDraftHidden] = useState<NotesSectionId[]>(hidden);
  const [pending, startTransition] = useTransition();

  const openModal = () => {
    setDraftOrder(order);
    setDraftHidden(hidden);
    setOpen(true);
  };

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draftOrder.length) return;
    setDraftOrder((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const toggleVisibility = (id: NotesSectionId) => {
    setDraftHidden((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const save = () => {
    startTransition(async () => {
      await saveNotesSectionConfigAction(draftOrder, draftHidden);
      setOpen(false);
    });
  };

  return (
    <>
      <div className="flex justify-end">
        <button type="button" className="btn-ghost px-3 text-xs text-slate-500 dark:text-slate-400" onClick={openModal}>
          <SlidersHorizontal className="h-3.5 w-3.5" /> Customize sections
        </button>
      </div>
      <Sheet open={open} onClose={() => setOpen(false)} title="Customize sections">
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Reorder sections or hide any unused cards on the House Notes page.
          </p>
          <ul className="divide-y divide-stone-200 rounded-2xl border border-stone-200 dark:divide-slate-800 dark:border-slate-800">
            {draftOrder.map((id, idx) => {
              const isHidden = draftHidden.includes(id);
              return (
                <li key={id} className="flex items-center justify-between gap-2 px-3 py-2">
                  <span className={`text-sm font-medium ${isHidden ? 'text-slate-400 line-through' : ''}`}>
                    {NOTES_SECTION_LABELS[id]}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      className={`icon-btn h-9 w-9 ${isHidden ? 'text-slate-400' : 'text-sky-600 dark:text-sky-400'}`}
                      onClick={() => toggleVisibility(id)}
                      disabled={pending}
                      aria-label={isHidden ? `Show ${NOTES_SECTION_LABELS[id]}` : `Hide ${NOTES_SECTION_LABELS[id]}`}
                      title={isHidden ? 'Hidden — tap to show' : 'Visible — tap to hide'}
                    >
                      {isHidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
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
                      disabled={idx === draftOrder.length - 1 || pending}
                      aria-label={`Move ${NOTES_SECTION_LABELS[id]} down`}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          <button type="button" className="btn-primary w-full" disabled={pending} onClick={save}>
            {pending ? 'Saving…' : 'Save layout'}
          </button>
        </div>
      </Sheet>
    </>
  );
}
