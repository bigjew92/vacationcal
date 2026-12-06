'use client';

import { useEffect, useRef, useTransition } from 'react';
import { MessageSquareText, Send, Trash2 } from 'lucide-react';
import { addNoteAction, deleteNoteAction } from '@/app/actions/house';
import { timeAgo } from '@/lib/dates';
import { Avatar, FormMessage, SubmitButton, useFormAction } from '../ui';

export type NoteView = {
  id: number;
  body: string;
  createdAt: number;
  userId: number | null;
  userName: string | null;
  userColor: string | null;
};

export function NotesFeed({ notes, currentUserId, isAdmin }: { notes: NoteView[]; currentUserId: number; isAdmin: boolean }) {
  const { state, onSubmit, pending } = useFormAction(addNoteAction);
  const formRef = useRef<HTMLFormElement>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (state.ok) formRef.current?.reset();
  }, [state]);

  return (
    <section>
      <h2 className="section-title">
        <MessageSquareText className="h-5 w-5" /> Maintenance &amp; general notes
      </h2>
      <form ref={formRef} onSubmit={onSubmit} className="card mb-3 space-y-2">
        <textarea name="body" rows={2} maxLength={2000} className="input" placeholder="e.g. Deck light bulb is out" aria-label="New note" />
        <FormMessage state={state.ok ? {} : state} />
        <div className="flex justify-end">
          <SubmitButton pending={pending} pendingText="Posting…">
            <Send className="h-4 w-4" /> Post note
          </SubmitButton>
        </div>
      </form>
      <ul className="space-y-2">
        {notes.map((n) => (
          <li key={n.id} className="card flex gap-3">
            <Avatar name={n.userName ?? '?'} color={n.userColor ?? '#64748b'} />
            <div className="min-w-0 flex-1">
              <p className="text-sm">
                <span className="font-semibold">{n.userName ?? 'Former member'}</span>{' '}
                <span className="text-slate-500 dark:text-slate-400">· {timeAgo(n.createdAt)}</span>
              </p>
              <p className="whitespace-pre-wrap break-words">{n.body}</p>
            </div>
            {(isAdmin || n.userId === currentUserId) && (
              <button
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
    </section>
  );
}
