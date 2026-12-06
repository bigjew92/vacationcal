'use client';

import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { changePasswordAction, updateProfileAction } from '@/app/actions/settings';
import { PALETTE } from '@/lib/colors';
import { FormMessage, SubmitButton, useFormAction } from '../ui';

export function ProfileForm({ name, email, color }: { name: string; email: string; color: string }) {
  const { state, onSubmit, pending } = useFormAction(updateProfileAction);
  const [selected, setSelected] = useState(color);
  return (
    <form onSubmit={onSubmit} className="card space-y-4">
      <div>
        <label className="label" htmlFor="name">Name</label>
        <input id="name" name="name" className="input" defaultValue={name} required maxLength={80} />
      </div>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" name="email" type="email" className="input" defaultValue={email} required />
      </div>
      <fieldset>
        <legend className="label">Calendar color</legend>
        <input type="hidden" name="color" value={selected} />
        <div className="grid grid-cols-6 gap-2">
          {PALETTE.map((c) => (
            <button
              key={c.hex}
              type="button"
              onClick={() => setSelected(c.hex)}
              aria-label={c.name}
              aria-pressed={selected === c.hex}
              className={`flex h-11 items-center justify-center rounded-xl text-white ring-offset-2 transition dark:ring-offset-slate-900 ${
                selected === c.hex ? 'ring-2 ring-slate-900 dark:ring-white' : ''
              }`}
              style={{ backgroundColor: c.hex }}
            >
              {selected === c.hex && <Check className="h-5 w-5" strokeWidth={3} />}
            </button>
          ))}
        </div>
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Save profile</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const { state, onSubmit, pending } = useFormAction(changePasswordAction);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} onSubmit={onSubmit} className="card space-y-4">
      <div>
        <label className="label" htmlFor="current">Current password</label>
        <input id="current" name="current" type="password" className="input" autoComplete="current-password" required />
      </div>
      <div>
        <label className="label" htmlFor="next">New password</label>
        <input id="next" name="next" type="password" minLength={8} className="input" autoComplete="new-password" required />
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending}>Update password</SubmitButton>
    </form>
  );
}
