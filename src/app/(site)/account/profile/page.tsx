import { backend } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtMoney, PageTitle } from "@/components/PortalUi";
import { ProfileForm, ResetForMeForm } from "@/components/AccountForms";
import { logoutAction } from "@/app/actions/customer";

export default async function ProfilePage() {
  const c = await requireCustomer("/account/profile");
  const d = await backend().getClient(c.clientId);
  const rows: [string, string][] = [
    ["Email", d.email],
    ["Account credit", fmtMoney(d.credit, d.currencyCode === "BDT" ? "৳" : `${d.currencyCode} `)],
  ];
  return (
    <div className="max-w-2xl space-y-6">
      <PageTitle title="Profile" />
      <dl className="divide-y divide-line rounded-2xl border border-line bg-surface">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 px-6 py-4 sm:grid-cols-[160px_1fr]">
            <dt className="text-sm text-ink-dim">{k}</dt>
            <dd className="text-heading">{v || "—"}</dd>
          </div>
        ))}
      </dl>

      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="mb-4 font-semibold text-heading">Your details</h2>
        <ProfileForm client={d} />
      </section>

      <section className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="font-semibold text-heading">Password</h2>
        <p className="mt-1 mb-4 text-sm text-ink-dim">We email you a secure link to set a new password. To change your login email, open a support ticket.</p>
        <ResetForMeForm />
      </section>

      <form action={logoutAction}>
        <button className="btn btn-ghost">Log out</button>
      </form>
    </div>
  );
}
