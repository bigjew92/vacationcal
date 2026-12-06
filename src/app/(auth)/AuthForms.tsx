'use client';

import Link from 'next/link';
import { loginAction, registerAction } from '@/app/actions/auth';
import { FormMessage, SubmitButton, useFormAction } from '@/components/ui';

export function LoginForm() {
  const { state, onSubmit, pending } = useFormAction(loginAction);
  return (
    <form onSubmit={onSubmit} className="card space-y-4">
      <h2 className="text-lg font-semibold">Sign in</h2>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input className="input" id="password" name="password" type="password" autoComplete="current-password" required />
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending} className="btn-primary w-full" pendingText="Signing in…">Sign in</SubmitButton>
      <p className="text-center text-sm text-slate-500 dark:text-slate-400">
        Have an invite code?{' '}
        <Link href="/register" className="font-semibold text-sky-600 underline-offset-2 hover:underline dark:text-sky-400">
          Create an account
        </Link>
      </p>
      <p className="text-center text-xs text-slate-400">Forgot your password? Ask a family admin to reset it.</p>
    </form>
  );
}

export function RegisterForm({ isFirstUser, defaultCode }: { isFirstUser: boolean; defaultCode?: string }) {
  const { state, onSubmit, pending } = useFormAction(registerAction);
  return (
    <form onSubmit={onSubmit} className="card space-y-4">
      <h2 className="text-lg font-semibold">{isFirstUser ? 'Set up the admin account' : 'Join the family'}</h2>
      {isFirstUser && (
        <p className="rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-800 dark:bg-sky-950/50 dark:text-sky-200">
          You&apos;re the first person here, so you&apos;ll be the admin. You can invite everyone else from Settings.
        </p>
      )}
      {!isFirstUser && (
        <div>
          <label className="label" htmlFor="invite">Invite code</label>
          <input
            className="input font-mono uppercase tracking-widest"
            id="invite"
            name="invite"
            placeholder="ABCD-1234"
            defaultValue={defaultCode}
            autoCapitalize="characters"
            required
          />
        </div>
      )}
      <div>
        <label className="label" htmlFor="name">Your name</label>
        <input className="input" id="name" name="name" autoComplete="name" required />
      </div>
      <div>
        <label className="label" htmlFor="email">Email</label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">Password</label>
        <input className="input" id="password" name="password" type="password" minLength={8} autoComplete="new-password" required />
        <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending} className="btn-primary w-full" pendingText="Creating account…">Create account</SubmitButton>
      {!isFirstUser && (
        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{' '}
          <Link href="/login" className="font-semibold text-sky-600 hover:underline dark:text-sky-400">Sign in</Link>
        </p>
      )}
    </form>
  );
}
