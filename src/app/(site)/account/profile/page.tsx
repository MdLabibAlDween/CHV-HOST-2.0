import { backend } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtMoney, PageTitle } from "@/components/PortalUi";
import { ChangeEmailForm, ChangePasswordForm, ProfileForm, ResetForMeForm } from "@/components/AccountForms";
import { logoutAction } from "@/app/actions/customer";

const BILLING = (process.env.WHMCS_URL ?? "https://billing.chvhost.com").replace(/\/includes\/api\.php$/, "").replace(/\/$/, "");

export default async function ProfilePage() {
  const c = await requireCustomer("/account/profile");
  const d = await backend().getClient(c.clientId);
  const rows: [string, string][] = [
    ["Email", d.email],
    ["Account credit", fmtMoney(d.credit, d.currencyCode === "BDT" ? "৳" : `${d.currencyCode} `)],
  ];
  return (
    <div className="max-w-2xl space-y-6">
      <PageTitle title="Profile and security" />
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

      <section id="email" className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="font-semibold text-heading">Change email</h2>
        <p className="mt-1 mb-4 text-sm text-ink-dim">This changes the email you log in with and where we send invoices and replies.</p>
        <ChangeEmailForm current={d.email} />
      </section>

      <section id="password" className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="font-semibold text-heading">Change password</h2>
        <p className="mt-1 mb-4 text-sm text-ink-dim">Use at least 8 characters. A mix of words, numbers and symbols is safest.</p>
        <ChangePasswordForm />
        <div className="mt-6 border-t border-line pt-4">
          <p className="mb-3 text-sm text-ink-dim">Forgot your current password? We can email you a link to set a new one.</p>
          <ResetForMeForm />
        </div>
      </section>

      <section id="security" className="rounded-2xl border border-line bg-surface p-6">
        <h2 className="font-semibold text-heading">Two-step login</h2>
        <p className="mt-1 text-sm text-ink-dim">
          For extra safety, turn on two-step login with an authenticator app. It is set up in the billing area; while it is on, log in there instead of here.
        </p>
        <a href={`${BILLING}/index.php?rp=/user/security`} target="_blank" rel="noopener" className="btn btn-ghost mt-4 inline-block border border-line">
          Set up two-step login ↗
        </a>
      </section>

      <form action={logoutAction}>
        <button className="btn btn-ghost">Log out</button>
      </form>
    </div>
  );
}
