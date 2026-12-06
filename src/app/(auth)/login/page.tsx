import { redirect } from 'next/navigation';
import { sql } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { LoginForm } from '../AuthForms';

export default async function LoginPage() {
  if (await getCurrentUser()) redirect('/');
  const count = getDb().select({ n: sql<number>`count(*)` }).from(schema.users).get()!.n;
  if (count === 0) redirect('/register');
  return <LoginForm />;
}
