import { backend } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { fmtMoney, PageTitle } from "@/components/PortalUi";
import { logoutAction } from "@/app/actions/customer";

export default async function ProfilePage() {
  const c = await requireCustomer("/account/profile");
  const d = await backend().getClient(c.clientId);
  const rows: [string, string][] = [
    ["Name", `${d.firstname} ${d.lastname}`],
    ["Email", d.email],
    ["Mobile", d.phonenumber],
    ["Address", [d.address1, d.city, d.state, d.postcode].filter(Boolean).join(", ")],
    ["Account credit", fmtMoney(d.credit, d.currencyCode === "BDT" ? "৳" : `${d.currencyCode} `)],
  ];
  return (
    <div className="max-w-2xl">
      <PageTitle title="Profile" />
      <dl className="divide-y divide-line rounded-2xl border border-line bg-surface">
        {rows.map(([k, v]) => (
          <div key={k} className="grid gap-1 px-6 py-4 sm:grid-cols-[160px_1fr]">
            <dt className="text-sm text-ink-dim">{k}</dt>
            <dd className="text-heading">{v || "—"}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm text-ink-dim">To change your details or password, open a support ticket and our team will update it for you.</p>
      <form action={logoutAction} className="mt-6">
        <button className="btn btn-ghost">Log out</button>
      </form>
    </div>
  );
}
