'use client';

import { useEffect, useOptimistic, useRef, useTransition } from 'react';
import { Check, Hand, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import {
  addSupplyAction,
  claimSupplyAction,
  clearCompletedSuppliesAction,
  deleteSupplyAction,
  toggleSupplyAction,
} from '@/app/actions/house';
import { timeAgo } from '@/lib/dates';
import { FormMessage, useFormAction } from '../ui';

export type SupplyView = {
  id: number;
  text: string;
  done: boolean;
  createdAt: number;
  addedById: number | null;
  addedByName: string | null;
  addedByColor: string | null;
  claimedById: number | null;
  claimedByName: string | null;
  doneByName: string | null;
};

export function SuppliesList({ items, currentUserId, isAdmin }: { items: SupplyView[]; currentUserId: number; isAdmin: boolean }) {
  const { state, onSubmit } = useFormAction(addSupplyAction);
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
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
      await toggleSupplyAction(id, done);
    });

  const remaining = optimistic.filter((i) => !i.done).length;
  const completed = optimistic.length - remaining;

  return (
    <section>
      <h2 className="section-title">
        <ShoppingCart className="h-5 w-5" /> Supplies &amp; shopping
        {remaining > 0 && (
          <span className="rounded-full bg-sky-100 px-2 text-xs font-semibold text-sky-800 dark:bg-sky-900 dark:text-sky-200">{remaining}</span>
        )}
      </h2>
      <div className="card space-y-3">
        <form ref={formRef} onSubmit={onSubmit} className="flex gap-2">
          <input ref={inputRef} name="text" className="input" placeholder="Add an item… e.g. Paper towels" maxLength={200} autoComplete="off" aria-label="New supply item" />
          <button type="submit" className="btn-primary shrink-0 px-3" aria-label="Add item">
            <Plus className="h-5 w-5" />
          </button>
        </form>
        <FormMessage state={state.ok ? {} : state} />

        {optimistic.length === 0 ? (
          <p className="py-4 text-center text-sm text-slate-500">The list is empty. Nice!</p>
        ) : (
          <ul className="divide-y divide-stone-100 dark:divide-slate-800">
            {optimistic.map((i) => {
              const claimedByMe = i.claimedById === currentUserId;
              return (
                <li key={i.id} className="flex items-center gap-2 py-1">
                  <button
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
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        {i.addedByName ?? 'Someone'} · {timeAgo(i.createdAt)}
                        {!i.done && i.claimedByName ? ` · Bringing: ${i.claimedByName.split(' ')[0]}` : ''}
                        {i.done && i.doneByName ? ` · ✓ ${i.doneByName}` : ''}
                      </span>
                    </span>
                  </button>
                  {!i.done && (!i.claimedById || claimedByMe) && (
                    <button
                      type="button"
                      className={`btn-ghost shrink-0 px-2.5 text-xs ${claimedByMe ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500'}`}
                      onClick={() => startTransition(() => claimSupplyAction(i.id, !claimedByMe))}
                    >
                      <Hand className="h-3.5 w-3.5" /> {claimedByMe ? 'Claimed' : "I'll bring"}
                    </button>
                  )}
                  {(isAdmin || i.addedById === currentUserId) && (
                    <button className="icon-btn text-slate-400" aria-label={`Delete ${i.text}`} onClick={() => startTransition(() => deleteSupplyAction(i.id))}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {completed > 0 && (
          <button className="btn-secondary w-full" onClick={() => startTransition(() => clearCompletedSuppliesAction())}>
            Clear completed ({completed})
          </button>
        )}
      </div>
    </section>
  );
}
