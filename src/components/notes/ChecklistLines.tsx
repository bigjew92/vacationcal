'use client';

import { useOptimistic, useTransition } from 'react';
import { Check } from 'lucide-react';

export function parseCheckedLines(raw: string): number[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((n): n is number => Number.isInteger(n) && n >= 0) : [];
  } catch {
    return [];
  }
}

export function ChecklistLines({
  text,
  checkedLinesJson,
  onToggle,
}: {
  text: string;
  checkedLinesJson: string;
  onToggle: (lineIndex: number, checked: boolean) => Promise<void>;
}) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-*•]\s*/, '').trim())
    .filter(Boolean);

  const [, startTransition] = useTransition();
  const [optimisticChecked, setOptimisticChecked] = useOptimistic(
    parseCheckedLines(checkedLinesJson),
    (cur, upd: { idx: number; checked: boolean }) =>
      upd.checked ? (cur.includes(upd.idx) ? cur : [...cur, upd.idx]) : cur.filter((i) => i !== upd.idx),
  );

  if (lines.length === 0) return null;

  return (
    <ul className="divide-y divide-stone-100 dark:divide-slate-800">
      {lines.map((line, idx) => {
        const isChecked = optimisticChecked.includes(idx);
        return (
          <li key={idx}>
            <button
              type="button"
              role="checkbox"
              aria-checked={isChecked}
              onClick={() =>
                startTransition(async () => {
                  setOptimisticChecked({ idx, checked: !isChecked });
                  await onToggle(idx, !isChecked);
                })
              }
              className="flex min-h-[40px] w-full items-center gap-3 py-1.5 text-left"
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition ${
                  isChecked ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-stone-300 dark:border-slate-600'
                }`}
              >
                {isChecked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
              </span>
              <span className={`text-[15px] break-words ${isChecked ? 'text-slate-400 line-through' : ''}`}>{line}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
