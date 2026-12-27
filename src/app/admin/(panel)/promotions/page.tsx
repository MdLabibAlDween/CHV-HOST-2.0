import { requireAdmin } from "@/lib/admin-auth";
import { attempt, getPromotions, WHMCS_URL } from "@/lib/admin-whmcs";
import { Card, PageHead, field } from "../../ui";
import { Empty, ErrorNotice, Flash, TABLE, TABLE_WRAP, TD, TH, THEAD, TR, one, type SP } from "../../whmcs-ui";

export const dynamic = "force-dynamic";

export default async function PromotionsAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const code = one(sp.code).trim();
  const res = await attempt(() => getPromotions(code || undefined));
  const rows = res.data ?? [];

  return (
    <div className="max-w-6xl space-y-6">
      <PageHead title="Promotions" sub="Promotional codes configured in WHMCS. They are applied automatically in the cart and on orders.">
        <a href={`${WHMCS_URL}/admin/promotions.php`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">
          Manage in WHMCS ↗
        </a>
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <form action="/admin/promotions" className="flex flex-wrap items-center gap-2">
        <input name="code" defaultValue={code} placeholder="Promo code" className={`${field} sm:w-64`} aria-label="Promo code" />
        <button className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Search</button>
      </form>

      {res.error ? <ErrorNotice error={res.error} /> : (
        <Card title={code ? `Results for "${code}"` : "All promotions"} sub="WHMCS's API only lists promotions; create or edit them in WHMCS.">
          <div className={TABLE_WRAP}>
            <table className={`${TABLE} min-w-[820px]`}>
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Code</th>
                  <th className={TH}>Type</th>
                  <th className={TH}>Value</th>
                  <th className={TH}>Recurring</th>
                  <th className={TH}>Uses</th>
                  <th className={TH}>Starts</th>
                  <th className={TH}>Expires</th>
                  <th className={TH}>Notes</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? <Empty colSpan={8}>No promotions found.</Empty> : null}
                {rows.map((p) => (
                  <tr key={p.id} className={TR}>
                    <td className={`${TD} font-mono font-semibold text-heading`}>{p.code}</td>
                    <td className={`${TD} text-xs text-ink-dim`}>{p.type}</td>
                    <td className={`${TD} font-mono`}>{p.type.toLowerCase().includes("percent") ? `${p.value}%` : p.value}</td>
                    <td className={`${TD} text-xs text-ink-dim`}>{p.recurring ? "Yes" : "No"}</td>
                    <td className={`${TD} font-mono text-xs`}>{p.uses}{p.maxuses ? ` / ${p.maxuses}` : ""}</td>
                    <td className={`${TD} text-xs text-ink-dim`}>{p.startdate || "—"}</td>
                    <td className={`${TD} text-xs text-ink-dim`}>{p.expirationdate || "—"}</td>
                    <td className={`${TD} max-w-[220px] text-xs break-words text-ink-dim`}>{p.notes || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
