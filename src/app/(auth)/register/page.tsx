import { redirect } from 'next/navigation';
import { sql } from 'drizzle-orm';
import { getDb, schema } from '@/db';
import { getCurrentUser } from '@/lib/auth';
import { RegisterForm } from '../AuthForms';

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  if (await getCurrentUser()) redirect('/');
  const { code } = await searchParams;
  const count = getDb().select({ n: sql<number>`count(*)` }).from(schema.users).get()!.n;
  return <RegisterForm isFirstUser={count === 0} defaultCode={code} />;
}
