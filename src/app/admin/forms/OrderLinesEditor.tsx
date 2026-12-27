"use client";

import { useState } from "react";

const input =
  "w-full rounded-xl border border-white/10 bg-page/60 px-3.5 py-2.5 text-sm text-heading placeholder:text-ink-dim/60 transition focus:border-primary/60 focus:outline-none";

const CYCLES = [
  ["monthly", "Monthly"],
  ["quarterly", "Quarterly"],
  ["semiannually", "Semi-annually"],
  ["annually", "Annually"],
  ["biennially", "Biennially"],
  ["triennially", "Triennially"],
] as const;

export type ProductOption = { pid: number; name: string; group: string; type: string };
type ProductRow = { key: number; pid: string; cycle: string; domain: string; hostname: string; rootpw: string };
type DomainRow = { key: number; domain: string; type: string; years: string; epp: string };

/** Product + domain lines for AddOrder. Reads in whmcs-actions.ts: p_* / d_* with p_count / d_count. */
export function OrderLinesEditor({ products, defaultPid }: { products: ProductOption[]; defaultPid?: number }) {
  const [pRows, setPRows] = useState<ProductRow[]>([
    { key: 1, pid: defaultPid ? String(defaultPid) : "", cycle: "monthly", domain: "", hostname: "", rootpw: "" },
  ]);
  const [dRows, setDRows] = useState<DomainRow[]>([]);
  const nextPK = () => pRows.reduce((m, r) => Math.max(m, r.key), 0) + 1;
  const nextDK = () => dRows.reduce((m, r) => Math.max(m, r.key), 0) + 1;
  const upP = (key: number, patch: Partial<ProductRow>) => setPRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const upD = (key: number, patch: Partial<DomainRow>) => setDRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  return (
    <div className="space-y-6">
      <input type="hidden" name="p_count" value={pRows.length} />
      <input type="hidden" name="d_count" value={dRows.length} />

      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-heading">Products / services</h3>
          <button
            type="button"
            onClick={() => setPRows((rs) => [...rs, { key: nextPK(), pid: "", cycle: "monthly", domain: "", hostname: "", rootpw: "" }])}
            className="rounded-full border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-primary/40 hover:text-heading"
          >
            + Add product
          </button>
        </div>
        {pRows.length === 0 ? <p className="text-xs text-ink-dim">No products added.</p> : null}
        <div className="space-y-3">
          {pRows.map((r, i) => {
            const product = products.find((p) => String(p.pid) === r.pid);
            const isServer = product ? product.type === "server" : false;
            return (
              <div key={r.key} className="rounded-2xl border border-white/10 bg-page/40 p-3.5">
                <div className="grid gap-2 sm:grid-cols-[1fr_160px_auto] sm:items-center">
                  <select
                    name={`p_pid_${i}`}
                    value={r.pid}
                    onChange={(e) => upP(r.key, { pid: e.target.value })}
                    className={input}
                    aria-label="Product"
                  >
                    <option value="">— Choose a product —</option>
                    {products.map((p) => (
                      <option key={p.pid} value={p.pid}>
                        {p.name} (#{p.pid}{p.group ? ` · ${p.group}` : ""})
                      </option>
                    ))}
                  </select>
                  <select
                    name={`p_cycle_${i}`}
                    value={r.cycle}
                    onChange={(e) => upP(r.key, { cycle: e.target.value })}
                    className={input}
                    aria-label="Billing cycle"
                  >
                    {CYCLES.map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setPRows((rs) => rs.filter((x) => x.key !== r.key))}
                    className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-ink-dim transition hover:border-bad/40 hover:text-bad"
                  >
                    Remove
                  </button>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <input
                    name={`p_domain_${i}`}
                    value={r.domain}
                    onChange={(e) => upP(r.key, { domain: e.target.value })}
                    placeholder={isServer ? "Domain (optional)" : "Domain for this service (optional)"}
                    className={input}
                    aria-label="Service domain"
                  />
                  {isServer ? (
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        name={`p_hostname_${i}`}
                        value={r.hostname}
                        onChange={(e) => upP(r.key, { hostname: e.target.value })}
                        placeholder="Server hostname"
                        className={input}
                        aria-label="Hostname"
                      />
                      <input
                        name={`p_rootpw_${i}`}
                        value={r.rootpw}
                        onChange={(e) => upP(r.key, { rootpw: e.target.value })}
                        placeholder="Root password"
                        className={input}
                        aria-label="Root password"
                      />
                    </div>
                  ) : (
                    <div className="hidden sm:block" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold text-heading">Domains</h3>
          <button
            type="button"
            onClick={() => setDRows((rs) => [...rs, { key: nextDK(), domain: "", type: "register", years: "1", epp: "" }])}
            className="rounded-full border border-white/10 px-3.5 py-1.5 text-xs font-semibold text-ink transition hover:border-primary/40 hover:text-heading"
          >
            + Add domain
          </button>
        </div>
        {dRows.length === 0 ? <p className="text-xs text-ink-dim">No domains added to this order.</p> : null}
        <div className="space-y-3">
          {dRows.map((r, i) => (
            <div key={r.key} className="rounded-2xl border border-white/10 bg-page/40 p-3.5">
              <div className="grid gap-2 sm:grid-cols-[1fr_130px_90px_auto] sm:items-center">
                <input
                  name={`d_domain_${i}`}
                  value={r.domain}
                  onChange={(e) => upD(r.key, { domain: e.target.value })}
                  placeholder="example.com"
                  className={input}
                  aria-label="Domain name"
                />
                <select
                  name={`d_type_${i}`}
                  value={r.type}
                  onChange={(e) => upD(r.key, { type: e.target.value })}
                  className={input}
                  aria-label="Domain type"
                >
                  <option value="register">Register</option>
                  <option value="transfer">Transfer</option>
                </select>
                <input
                  name={`d_years_${i}`}
                  value={r.years}
                  onChange={(e) => upD(r.key, { years: e.target.value })}
                  inputMode="numeric"
                  className={input}
                  aria-label="Years"
                />
                <button
                  type="button"
                  onClick={() => setDRows((rs) => rs.filter((x) => x.key !== r.key))}
                  className="rounded-lg border border-white/10 px-2.5 py-1.5 text-xs font-semibold text-ink-dim transition hover:border-bad/40 hover:text-bad"
                >
                  Remove
                </button>
              </div>
              {r.type === "transfer" ? (
                <input
                  name={`d_epp_${i}`}
                  value={r.epp}
                  onChange={(e) => upD(r.key, { epp: e.target.value })}
                  placeholder="EPP code (optional)"
                  className={`${input} mt-2`}
                  aria-label="EPP code"
                />
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
