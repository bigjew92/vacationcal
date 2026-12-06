import { asc, desc, isNull } from 'drizzle-orm';
import { LogOut } from 'lucide-react';
import { getDb, schema } from '@/db';
import { requireUser } from '@/lib/auth';
import { logoutAction } from '@/app/actions/auth';
import { ThemeToggle } from '@/components/ThemeToggle';
import { PasswordForm, ProfileForm } from '@/components/settings/ProfileForms';
import { AdminPanel } from '@/components/settings/AdminPanel';

export default async function SettingsPage() {
  const user = await requireUser();
  const isAdmin = user.role === 'admin';
  const db = getDb();

  const members = isAdmin
    ? db
        .select({ id: schema.users.id, name: schema.users.name, email: schema.users.email, role: schema.users.role, colorHex: schema.users.colorHex })
        .from(schema.users)
        .orderBy(asc(schema.users.name))
        .all()
    : [];
  const invites = isAdmin
    ? db
        .select({ code: schema.inviteCodes.code, expiresAt: schema.inviteCodes.expiresAt })
        .from(schema.inviteCodes)
        .where(isNull(schema.inviteCodes.usedAt))
        .orderBy(desc(schema.inviteCodes.createdAt))
        .all()
    : [];

  return (
    <div className="space-y-6">
      <section>
        <h2 className="section-title">Your profile</h2>
        <ProfileForm name={user.name} email={user.email} color={user.colorHex} />
      </section>

      <section>
        <h2 className="section-title">Appearance</h2>
        <div className="card">
          <ThemeToggle />
        </div>
      </section>

      <section>
        <h2 className="section-title">Change password</h2>
        <PasswordForm />
      </section>

      {isAdmin && <AdminPanel currentUserId={user.id} members={members} invites={invites} />}

      <form action={logoutAction}>
        <button className="btn-secondary w-full">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </form>
    </div>
  );
}
