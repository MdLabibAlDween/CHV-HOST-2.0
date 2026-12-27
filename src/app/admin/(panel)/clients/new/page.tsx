import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { adminCurrencies, attempt, clientGroups } from "@/lib/admin-whmcs";
import { Card, Field, Notice, PageHead, field } from "../../../ui";
import { BackLink, Flash, one, type SP } from "../../../whmcs-ui";
import { createClientAction } from "../../../whmcs-actions";

export const dynamic = "force-dynamic";

export default async function NewClientPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [curRes, groupRes] = await Promise.all([
    attempt(() => adminCurrencies()),
    attempt(() => clientGroups()),
  ]);
  const currencies = curRes.data ?? [];
  const groups = groupRes.data ?? [];
  const bdt = currencies.find((c) => c.code === "BDT") ?? currencies[0];

  return (
    <div className="max-w-4xl space-y-6">
      <BackLink href="/admin/clients">Clients</BackLink>
      <PageHead title="New client" sub="Creates a client in WHMCS. The client can log in on chvhost.com with this email and password straight away." />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      {curRes.error ? <Notice tone="warn">{curRes.error}</Notice> : null}

      <form action={createClientAction} className="space-y-6">
        <input type="hidden" name="back" value="/admin/clients/new" />

        <Card title="Contact">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">First name *</span>
              <input name="firstname" required className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Last name *</span>
              <input name="lastname" required className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Email *</span>
              <input name="email" type="email" required className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Phone *</span>
              <input name="phonenumber" required placeholder="+8801XXXXXXXXX" className={field} />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1.5 block font-medium text-ink">Company (optional)</span>
              <input name="companyname" className={field} />
            </label>
          </div>
        </Card>

        <Card title="Billing address">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1.5 block font-medium text-ink">Address line 1 *</span>
              <input name="address1" required className={field} />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1.5 block font-medium text-ink">Address line 2 (optional)</span>
              <input name="address2" className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">City *</span>
              <input name="city" required className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">State / Division *</span>
              <input name="state" required className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Postcode *</span>
              <input name="postcode" required className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Country code (2 letters) *</span>
              <input name="country" required defaultValue="BD" maxLength={2} className={field} />
            </label>
          </div>
        </Card>

        <Card title="Account">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Password *</span>
              <input name="password" required minLength={8} type="text" className={field} />
              <span className="mt-1 block text-xs text-ink-dim">At least 8 characters. Share it with the client securely.</span>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Currency</span>
              <select name="currency" defaultValue={bdt ? String(bdt.id) : ""} className={field}>
                {currencies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} ({c.prefix})
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Client group</span>
              <select name="groupid" defaultValue="0" className={field}>
                <option value="0">None</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Language</span>
              <input name="language" defaultValue="english" className={field} />
            </label>
          </div>
          <div className="mt-4">
            <Field name="notes" label="Admin notes (optional)" value="" area rows={3} />
          </div>
          <label className="mt-4 flex items-center gap-2.5 text-sm text-ink">
            <input type="checkbox" name="sendemail" defaultChecked className="h-4 w-4 accent-[var(--brand-primary)]" />
            Send the WHMCS welcome / signup email (can take several seconds while WHMCS sends it)
          </label>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Link href="/admin/clients" className="text-sm text-ink-dim hover:text-heading">Cancel</Link>
          <button className="btn btn-primary !px-6 !py-2.5 text-sm">Create client</button>
        </div>
      </form>
    </div>
  );
}
