"use client";

import { useState } from "react";
import type { TldPrice } from "@/lib/backend/types";

const taka = (n: number | null) => (n == null ? "—" : `৳${n.toLocaleString("en-US")}`);
const FIRST = 15;

function Price({ amount, years }: { amount: number | null; years: number }) {
  return (
    <>
      {taka(amount)}
      {amount != null && years > 1 ? <span className="block text-[11px] font-normal text-ink-dim">for {years} years</span> : null}
    </>
  );
}

const SORTS = {
  popular: "Popular first",
  register: "Cheapest to register",
  renew: "Cheapest to renew",
  name: "A to Z",
} as const;
type Sort = keyof typeof SORTS;

/** Full price list with a filter. `prices` arrives with the popular extensions first. */
export function TldPrices({ prices }: { prices: TldPrice[] }) {
  const [find, setFind] = useState("");
  const [sort, setSort] = useState<Sort>("popular");
  const [all, setAll] = useState(false);

  const term = find.trim().toLowerCase().replace(/^\./, "");
  const rows = prices.filter((t) => t.tld.includes(term));
  if (sort === "name") rows.sort((a, b) => a.tld.localeCompare(b.tld));
  else if (sort !== "popular") rows.sort((a, b) => (a[sort] ?? Infinity) - (b[sort] ?? Infinity));
  const shown = all || term ? rows : rows.slice(0, FIRST);

  return (
    <div>
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          value={find}
          onChange={(e) => setFind(e.target.value)}
          aria-label="Find an extension"
          placeholder="Find an extension, e.g. shop"
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-heading placeholder:text-ink-dim/70 sm:max-w-xs"
        />
        <label className="flex items-center gap-2 text-sm text-ink-dim">
          Sort
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as Sort)}
            className="flex-1 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-heading"
          >
            {Object.entries(SORTS).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4 overflow-x-auto rounded-2xl border border-white/10 bg-surface">
        <table className="w-full text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-white/10 text-left text-xs text-ink-dim">
              {["Extension", "Register", "Renew", "Transfer"].map((h) => (
                <th key={h} className="px-2.5 py-3 font-semibold sm:px-5">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {shown.map((t) => (
              <tr key={t.tld}>
                <td className="px-2.5 py-3 font-mono font-semibold text-heading sm:px-5">
                  .{t.tld}
                  {t.group ? <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 font-sans text-[11px] font-semibold text-accent capitalize">{t.group}</span> : null}
                </td>
                <td className="px-2.5 py-3 font-semibold text-heading sm:px-5"><Price amount={t.register} years={t.years.register} /></td>
                <td className="px-2.5 py-3 text-ink sm:px-5"><Price amount={t.renew} years={t.years.renew} /></td>
                <td className="px-2.5 py-3 text-ink sm:px-5"><Price amount={t.transfer} years={t.years.transfer} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length ? <p className="px-5 py-6 text-center text-sm text-ink-dim">We don&apos;t sell .{term} yet. Contact us if you need it.</p> : null}
      </div>
      {!term && rows.length > FIRST ? (
        <div className="mt-4 text-center">
          <button type="button" onClick={() => setAll(!all)} className="btn btn-ghost border border-line !py-2 text-sm">
            {all ? "Show fewer" : `Show all ${rows.length} extensions`}
          </button>
        </div>
      ) : null}
    </div>
  );
}
