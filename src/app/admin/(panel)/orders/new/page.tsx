import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { adminPaymentMethods, attempt, getAdminProducts, getClientDetails } from "@/lib/admin-whmcs";
import { Card, Notice, PageHead, field } from "../../../ui";
import { BackLink, Flash, intParam, one, type SP } from "../../../whmcs-ui";
import { OrderLinesEditor } from "../../../forms/OrderLinesEditor";
import { addOrderAction } from "../../../whmcs-actions";

export const dynamic = "force-dynamic";

export default async function NewOrderPage({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const userid = intParam(sp.userid);
  const pid = intParam(sp.pid);

  const [prodRes, pmRes, clientRes] = await Promise.all([
    attempt(() => getAdminProducts()),
    attempt(() => adminPaymentMethods()),
    userid ? attempt(() => getClientDetails(userid)) : Promise.resolve({ data: null, error: "" }),
  ]);
  const products = (prodRes.data ?? []).map((p) => ({ pid: p.pid, name: p.name, group: `group ${p.gid}`, type: p.type }));
  const methods = pmRes.data ?? [];
  const defaultMethod = methods.find((m) => m.module === "zinipay")?.module ?? methods[0]?.module ?? "";
  const client = clientRes.data;

  return (
    <div className="max-w-4xl space-y-6">
      <BackLink href={userid ? `/admin/clients/${userid}` : "/admin/orders"}>{userid ? `Client #${userid}` : "Orders"}</BackLink>
      <PageHead title="New order" sub="Creates an order and its invoice in WHMCS for a client. For domain-only orders leave the product rows empty." />
      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      {prodRes.error ? <Notice tone="warn">{prodRes.error}</Notice> : null}
      {pmRes.error ? <Notice tone="warn">{pmRes.error}</Notice> : null}
      {client ? <Notice tone="good">Ordering for {client.fullname} ({client.email}) — client #{client.id}.</Notice> : null}

      <form action={addOrderAction} className="space-y-6">
        <input type="hidden" name="back" value={`/admin/orders/new${userid ? `?userid=${userid}` : ""}`} />

        <Card title="Client & payment">
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Client ID *</span>
              <input name="clientid" required inputMode="numeric" defaultValue={userid ? String(userid) : ""} className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Payment method *</span>
              <select name="paymentmethod" required defaultValue={defaultMethod} className={field}>
                {methods.length === 0 ? <option value="">— no gateways loaded —</option> : null}
                {methods.map((m) => (
                  <option key={m.module} value={m.module}>{m.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Promo code (optional)</span>
              <input name="promocode" className={field} />
            </label>
          </div>
          <label className="mt-4 flex items-center gap-2.5 text-sm text-ink">
            <input type="checkbox" name="noemails" className="h-4 w-4 accent-[var(--brand-primary)]" />
            Do not send the order confirmation or invoice email
          </label>
        </Card>

        <Card title="Order lines">
          <OrderLinesEditor products={products} defaultPid={pid} />
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Link href={userid ? `/admin/clients/${userid}` : "/admin/orders"} className="text-sm text-ink-dim hover:text-heading">Cancel</Link>
          <button className="btn btn-primary !px-6 !py-2.5 text-sm">Create order in WHMCS</button>
        </div>
      </form>
    </div>
  );
}
