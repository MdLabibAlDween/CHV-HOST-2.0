import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { adminCurrencies, attempt, getAdminProducts, WHMCS_URL } from "@/lib/admin-whmcs";
import { getContent } from "@/lib/content";
import { SERVICES } from "@/lib/services";
import { CYCLES, CYCLE_LABEL } from "@/lib/types";
import { Card, Notice, PageHead, field } from "../../ui";
import { ErrorNotice, Flash, one, type SP } from "../../whmcs-ui";
import { addProductAction } from "../../whmcs-actions";

export const dynamic = "force-dynamic";

const TYPES: [string, string][] = [
  ["hostingaccount", "Shared hosting"],
  ["reselleraccount", "Reseller"],
  ["server", "VPS / server"],
  ["other", "Other / license"],
];
const PAYTYPES: [string, string][] = [
  ["recurring", "Recurring"],
  ["onetime", "One-time"],
  ["free", "Free"],
];
const AUTOSETUP: [string, string][] = [
  ["", "Never (set up by hand)"],
  ["payment", "On first payment"],
  ["on", "On pending order"],
  ["order", "On order completion"],
];

export default async function ProductsAdmin({ searchParams }: { searchParams: Promise<SP> }) {
  await requireAdmin();
  const sp = await searchParams;
  const [prodRes, curRes, content] = await Promise.all([
    attempt(() => getAdminProducts()),
    attempt(() => adminCurrencies()),
    getContent(),
  ]);
  const products = prodRes.data ?? [];
  const currencies = curRes.data ?? [];
  const gids = [...new Set(products.map((p) => p.gid))].sort((a, b) => a - b);
  const hiddenOnSite = new Set([...(content.hiddenPlans ?? []), ...Object.entries(content.products ?? {}).filter(([, o]) => o.hidden).map(([pid]) => Number(pid))]);
  const pageForGroup = (gid: number) => {
    const slug = Object.keys(content.groupMap).find((k) => (content.groupMap[k] ?? []).includes(gid));
    return slug ? SERVICES.find((s) => s.slug === slug) ?? null : null;
  };
  const cycleLabel = (c: string) => CYCLE_LABEL[c as keyof typeof CYCLE_LABEL] ?? c;

  return (
    <div className="max-w-6xl space-y-6">
      <PageHead
        title="Products & pricing"
        sub="The WHMCS product catalogue. New products can be created here and show on the website within a minute when their group is mapped to a page."
      >
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/plans" className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">Plan visibility</Link>
          <a href={`${WHMCS_URL}/admin/configproducts.php`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost border border-white/10 !px-4 !py-2 text-sm">
            Edit in WHMCS ↗
          </a>
        </div>
      </PageHead>

      <Flash ok={one(sp.ok)} err={one(sp.err)} />

      <Notice tone="warn">
        WHMCS&apos;s API can list products and create new ones, but it has no action for editing an existing product&apos;s name, description or prices.
        Use <strong>Edit in WHMCS</strong> for those edits — changes appear on chvhost.com within a minute (or press Sync now on the dashboard).
      </Notice>

      {prodRes.error ? <ErrorNotice error={prodRes.error} /> : null}

      <details id="add-product" className="rounded-2xl border border-white/10 bg-surface p-5 sm:p-6" open={one(sp.add) === "1" || products.length === 0}>
        <summary className="cursor-pointer font-semibold text-heading">Add a product</summary>
        <form action={addProductAction} className="mt-5 space-y-5">
          <input type="hidden" name="back" value="/admin/products" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-sm lg:col-span-2">
              <span className="mb-1.5 block font-medium text-ink">Product name *</span>
              <input name="name" required className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Product group *</span>
              <select name="gid" defaultValue="" className={field}>
                <option value="">— choose group —</option>
                {gids.map((gid) => {
                  const pg = pageForGroup(gid);
                  return (
                    <option key={gid} value={gid}>
                      Group {gid}{pg ? ` · ${pg.title}` : " · not on any page"}
                    </option>
                  );
                })}
              </select>
              <span className="mt-1 block text-xs text-ink-dim">
                Group not listed (empty group)? Enter its ID:{" "}
                <input name="gid_other" inputMode="numeric" placeholder="gid" className={`${field} mt-1.5 !py-2`} aria-label="Other group ID" />
              </span>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Type</span>
              <select name="type" defaultValue="hostingaccount" className={field}>
                {TYPES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Payment type</span>
              <select name="paytype" defaultValue="recurring" className={field}>
                {PAYTYPES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Provisioning module (optional)</span>
              <input name="module" placeholder="e.g. cpanel, virtualizor, or blank" className={field} />
            </label>
            <label className="block text-sm">
              <span className="mb-1.5 block font-medium text-ink">Auto-setup</span>
              <select name="autosetup" defaultValue="payment" className={field}>
                {AUTOSETUP.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </label>
            <label className="block text-sm lg:col-span-2">
              <span className="mb-1.5 block font-medium text-ink">Short description (optional)</span>
              <input name="shortdescription" className={field} />
            </label>
            <label className="block text-sm lg:col-span-3">
              <span className="mb-1.5 block font-medium text-ink">Description — one feature per line (shown on the website as the plan features)</span>
              <textarea name="description" rows={5} className={field} />
            </label>
          </div>

          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="hidden" className="h-4 w-4 accent-[var(--brand-primary)]" />
              Hidden in WHMCS (not sold on the website)
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="stockcontrol" className="h-4 w-4 accent-[var(--brand-primary)]" />
              Stock control
            </label>
            <label className="flex items-center gap-2 text-ink-dim">
              Stock quantity
              <input name="qty" inputMode="numeric" placeholder="0" className={`${field} !w-24 !py-1.5`} />
            </label>
          </div>

          <div>
            <p className="mb-2 text-sm font-medium text-ink">Pricing — leave a cycle empty to not sell it</p>
            {currencies.length === 0 ? (
              <Notice tone="warn">Currencies could not be loaded from WHMCS, so pricing fields are hidden. Create the product now and set prices in WHMCS.</Notice>
            ) : (
              <div className="space-y-4">
                {currencies.map((cur) => (
                  <details key={cur.id} className="rounded-xl border border-white/10 bg-page/40 p-4" open={cur.code === "BDT"}>
                    <summary className="cursor-pointer text-sm font-semibold text-heading">{cur.code} ({cur.prefix})</summary>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {CYCLES.map((c) => (
                        <div key={c} className="grid grid-cols-2 gap-2">
                          <label className="block text-xs">
                            <span className="mb-1 block text-ink-dim">{cycleLabel(c)} price</span>
                            <input name={`price_${cur.id}_${c}`} inputMode="decimal" placeholder="—" className={`${field} !py-2`} />
                          </label>
                          <label className="block text-xs">
                            <span className="mb-1 block text-ink-dim">Setup fee</span>
                            <input name={`setup_${cur.id}_${c}`} inputMode="decimal" placeholder="0" className={`${field} !py-2`} />
                          </label>
                        </div>
                      ))}
                    </div>
                  </details>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <button className="btn btn-primary !px-6 !py-2.5 text-sm">Create product in WHMCS</button>
          </div>
        </form>
      </details>

      {gids.map((gid) => {
        const pg = pageForGroup(gid);
        const list = products.filter((p) => p.gid === gid);
        return (
          <Card
            key={gid}
            title={pg ? `${pg.title} · group ${gid}` : `Group ${gid}`}
            sub={pg ? `Shown on /${pg.slug} · ${list.length} product${list.length === 1 ? "" : "s"}` : "This group is not mapped to any website page, so its products are not shown on chvhost.com."}
          >
            <div className="space-y-4">
              {list.map((p) => {
                const priceLines: string[] = [];
                for (const [code, rows] of Object.entries(p.pricing)) {
                  const parts = CYCLES.filter((c) => rows[c] !== undefined).map((c) => `${cycleLabel(c)} ${rows[c]!.amount}${rows[c]!.setup ? ` + setup ${rows[c]!.setup}` : ""}`);
                  if (parts.length) priceLines.push(`${code}: ${parts.join(" · ")}`);
                }
                return (
                  <div key={p.pid} className="rounded-2xl border border-white/10 bg-page/40 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-heading">
                          {p.name} <span className="font-mono text-xs font-normal text-ink-dim">#{p.pid}</span>
                        </p>
                        <p className="mt-1 flex flex-wrap gap-1.5 text-xs">
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-ink-dim">{TYPES.find(([v]) => v === p.type)?.[1] ?? (p.type || "other")}</span>
                          {p.module ? <span className="rounded-full bg-white/10 px-2 py-0.5 text-ink-dim">module: {p.module}</span> : null}
                          <span className="rounded-full bg-white/10 px-2 py-0.5 text-ink-dim">{p.paytype || "recurring"}</span>
                          {p.hidden ? <span className="rounded-full bg-warn/15 px-2 py-0.5 text-warn">Hidden in WHMCS</span> : null}
                          {hiddenOnSite.has(p.pid) ? <span className="rounded-full bg-warn/15 px-2 py-0.5 text-warn">Hidden on site</span> : null}
                          {p.stockcontrol ? <span className="rounded-full bg-white/10 px-2 py-0.5 text-ink-dim">stock {p.stocklevel}</span> : null}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/admin/orders/new?pid=${p.pid}`} className="rounded-full border border-white/10 px-3 py-1 text-xs font-semibold text-ink transition hover:border-primary/40 hover:text-heading">
                          Order this
                        </Link>
                      </div>
                    </div>
                    {priceLines.length ? (
                      <ul className="mt-3 grid gap-1 text-xs text-ink-dim sm:grid-cols-2">
                        {priceLines.map((line) => <li key={line} className="font-mono break-words">{line}</li>)}
                      </ul>
                    ) : <p className="mt-3 text-xs text-warn">No prices set in any currency — not shown as a plan on the site.</p>}
                    {p.features.length ? (
                      <details className="mt-2">
                        <summary className="cursor-pointer text-xs text-ink-dim">Features / description</summary>
                        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-ink-dim">
                          {p.features.map((f, i) => <li key={i}>{f}</li>)}
                        </ul>
                      </details>
                    ) : null}
                    {p.fields.length ? (
                      <p className="mt-2 text-xs text-ink-dim">Custom fields: {p.fields.map((f) => `${f.name} (#${f.id}${f.required ? ", required" : ""})`).join(", ")}</p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </Card>
        );
      })}

      {products.length === 0 && !prodRes.error ? (
        <p className="rounded-2xl border border-white/10 bg-surface p-8 text-center text-sm text-ink-dim">No products returned by WHMCS.</p>
      ) : null}
    </div>
  );
}
