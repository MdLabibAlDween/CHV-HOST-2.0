import { backend, BackendError } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { PageTitle } from "@/components/PortalUi";
import { InviteUserForm, RemoveUserButton } from "@/components/AccountForms";

export const metadata = { title: "Users", robots: { index: false } };

export default async function UsersPage() {
  const c = await requireCustomer("/account/users");
  let users: Awaited<ReturnType<ReturnType<typeof backend>["accountUsers"]>> = [];
  let problem = "";
  try {
    users = await backend().accountUsers(c.clientId);
  } catch (e) {
    if (!(e instanceof BackendError)) throw e;
    problem = e.userMessage;
  }
  return (
    <div className="max-w-3xl space-y-6">
      <PageTitle title="Users" />
      <p className="-mt-4 text-sm text-ink-dim">
        Give a team member, developer or partner their own login to this account. They sign in with their own email and password and only see what you allow.
      </p>

      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="mb-4 font-semibold text-heading">People with access</h2>
        {problem ? (
          <p className="text-sm text-ink-dim">{problem}</p>
        ) : users.length === 0 ? (
          <p className="text-sm text-ink-dim">Only you for now.</p>
        ) : (
          <ul className="divide-y divide-line">
            {users.map((u) => (
              <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium text-heading">{u.name || u.email}</p>
                  <p className="truncate text-xs text-ink-dim">{u.email}</p>
                </div>
                {u.owner ? (
                  <span className="rounded-full bg-primary/15 px-2.5 py-1 text-xs font-semibold text-accent">Owner</span>
                ) : (
                  <RemoveUserButton userId={u.id} email={u.email} />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="mb-4 font-semibold text-heading">Invite someone</h2>
        <InviteUserForm />
      </section>
    </div>
  );
}
