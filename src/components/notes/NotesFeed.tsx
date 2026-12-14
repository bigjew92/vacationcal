'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { ImagePlus, MessageSquareText, Send, Trash2, X } from 'lucide-react';
import { addNoteAction, deleteNoteAction, toggleNoteLineAction } from '@/app/actions/house';
import { timeAgo } from '@/lib/dates';
import { Avatar, FormMessage, Sheet, SubmitButton, useFormAction } from '../ui';
import { ChecklistLines } from './ChecklistLines';

export type NoteView = {
  id: number;
  body: string;
  isChecklist: boolean;
  checkedLines: string;
  photoPath: string | null;
  createdAt: number;
  userId: number | null;
  userName: string | null;
  userColor: string | null;
};

export function NotesFeed({ notes, currentUserId, isAdmin }: { notes: NoteView[]; currentUserId: number; isAdmin: boolean }) {
  const { state, onSubmit, pending } = useFormAction(addNoteAction);
  const formRef = useRef<HTMLFormElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [previewPhoto, setPreviewPhoto] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (state.ok) {
      formRef.current?.reset();
      setFileName(null);
    }
  }, [state]);

  return (
    <section>
      <h2 className="section-title">
        <MessageSquareText className="h-5 w-5" /> Maintenance &amp; general notes
      </h2>
      <form ref={formRef} onSubmit={onSubmit} className="card mb-3 space-y-2">
        <textarea name="body" rows={2} maxLength={2000} className="input" placeholder="e.g. Deck light bulb is out" aria-label="New note" />
        <FormMessage state={state.ok ? {} : state} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <input type="checkbox" name="isChecklist" className="h-4 w-4 rounded border-stone-300 accent-sky-500" />
              <span>Checklist</span>
            </label>
            <label className="btn-ghost min-h-[36px] cursor-pointer px-2.5 text-xs text-slate-600 dark:text-slate-300">
              <ImagePlus className="h-4 w-4" />
              <span>{fileName ? 'Change photo' : 'Add photo'}</span>
              <input
                ref={fileRef}
                type="file"
                name="photo"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="sr-only"
                onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)}
              />
            </label>
            {fileName && (
              <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-1 text-xs dark:bg-slate-800">
                <span className="max-w-[120px] truncate">{fileName}</span>
                <button
                  type="button"
                  aria-label="Remove photo"
                  onClick={() => {
                    if (fileRef.current) fileRef.current.value = '';
                    setFileName(null);
                  }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            )}
          </div>
          <SubmitButton pending={pending} pendingText="Posting…">
            <Send className="h-4 w-4" /> Post note
          </SubmitButton>
        </div>
      </form>
      <ul className="space-y-2">
        {notes.map((n) => (
          <li key={n.id} className="card flex gap-3">
            <Avatar name={n.userName ?? '?'} color={n.userColor ?? '#64748b'} />
            <div className="min-w-0 flex-1 space-y-2">
              <div>
                <p className="text-sm">
                  <span className="font-semibold">{n.userName ?? 'Former member'}</span>{' '}
                  <span className="text-slate-500 dark:text-slate-400">· {timeAgo(n.createdAt)}</span>
                </p>
                {n.isChecklist ? (
                  <div className="mt-1">
                    <ChecklistLines
                      text={n.body}
                      checkedLinesJson={n.checkedLines}
                      onToggle={(idx, checked) => toggleNoteLineAction(n.id, idx, checked)}
                    />
                  </div>
                ) : (
                  <p className="whitespace-pre-wrap break-words">{n.body}</p>
                )}
              </div>
              {n.photoPath && (
                <button
                  type="button"
                  onClick={() => setPreviewPhoto(`/api/uploads/${n.photoPath}`)}
                  className="block overflow-hidden rounded-xl border border-stone-200 dark:border-slate-700"
                >
                  <img
                    src={`/api/uploads/${n.photoPath}`}
                    alt="Note attachment"
                    className="max-h-56 w-auto object-cover"
                    loading="lazy"
                  />
                </button>
              )}
            </div>
            {(isAdmin || n.userId === currentUserId) && (
              <button
                type="button"
                className="icon-btn -mr-2 -mt-2 text-slate-400"
                aria-label="Delete note"
                onClick={() => confirm('Delete this note?') && startTransition(() => deleteNoteAction(n.id))}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </li>
        ))}
        {notes.length === 0 && <p className="text-center text-sm text-slate-500">No notes yet.</p>}
      </ul>

      <Sheet open={!!previewPhoto} onClose={() => setPreviewPhoto(null)} title="Photo">
        {previewPhoto && <img src={previewPhoto} alt="Note attachment full view" className="w-full rounded-xl" />}
      </Sheet>
    </section>
  );
}
