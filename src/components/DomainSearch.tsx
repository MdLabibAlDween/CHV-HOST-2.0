"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Result = { domain: string; status: "available" | "taken" | "info"; message?: string; price?: number | null; renew?: number | null };

const QUICK_TLDS = [".com", ".net", ".org", ".xyz", ".shop"];

/** Clean domain search: a search bar, quick extension buttons and a list of results (WHMCS DomainWhois). */
export function DomainSearch({ initialQuery = "" }: { whmcsUrl?: string; initialQuery?: string }) {
  const [q, setQ] = useState(initialQuery);
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const ran = useRef(false);

  useEffect(() => {
    if (initialQuery && !ran.current) {
      ran.current = true;
      void run(initialQuery);
    }
  }, [initialQuery]);

  async function run(input: string) {
    const raw = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
    if (!raw) return;
    const domain = raw.includes(".") ? raw : `${raw}.com`;
    setBusy(true);
    let r: Result;
    try {
      const res = await fetch(`/api/domain?q=${encodeURIComponent(domain)}`);
      const data = (await res.json()) as { status?: string; domain?: string; error?: string; price?: number | null; renew?: number | null };
      if (!res.ok || data.error) r = { domain, status: "info", message: data.error ?? "Search failed. Please try again." };
      else if (data.status === "unknown")
        r = { domain: data.domain ?? domain, status: "available", price: data.price, renew: data.renew, message: "Availability is confirmed by our team after you order." };
      else if (data.status === "available" && data.price == null)
        r = { domain: data.domain ?? domain, status: "info", message: "Available, but we don't sell this extension yet. Contact us to register it." };
      else r = { domain: data.domain ?? domain, status: data.status === "available" ? "available" : "taken", price: data.price, renew: data.renew };
    } catch {
      r = { domain, status: "info", message: "Network error. Please try again." };
    }
    setResults((prev) => [r, ...prev.filter((p) => p.domain !== r.domain)].slice(0, 6));
    setBusy(false);
  }

  const base = q.trim().toLowerCase().split(".")[0];

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(q);
        }}
        className="search-bar flex flex-col gap-3 rounded-2xl border border-white/10 bg-surface p-2.5 transition sm:flex-row sm:items-center sm:pl-5"
      >
        <svg viewBox="0 0 20 20" className="hidden h-5 w-5 shrink-0 text-ink-dim sm:block" aria-hidden>
          <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M13.2 13.2 17 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <label htmlFor="domain-q" className="sr-only">Domain name</label>
        <input
          id="domain-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="yourbusiness.com"
          autoComplete="off"
          spellCheck={false}
          className="bare min-w-0 flex-1 bg-transparent px-3 py-3 text-heading placeholder:text-ink-dim/70 focus:outline-none sm:px-0 sm:text-lg"
        />
        <button type="submit" disabled={busy} className="btn btn-primary !px-8 !py-3.5 disabled:opacity-60">
          {busy ? "Checking…" : "Search"}
        </button>
      </form>

      {base ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-dim">Try:</span>
          {QUICK_TLDS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setQ(base + t);
                void run(base + t);
              }}
              className="rounded-full border border-white/10 px-3 py-1 font-mono text-xs text-ink transition hover:border-primary/50 hover:text-heading"
            >
              {base}
              <span className="text-accent">{t}</span>
            </button>
          ))}
        </div>
      ) : null}

      {results.length ? (
        <ul className="mt-6 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-surface" aria-live="polite">
          {results.map((r) => (
            <li key={r.domain} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
              <div className="min-w-0">
                <p className="truncate font-semibold text-heading">{r.domain}</p>
                {r.message ? <p className="mt-0.5 text-xs text-ink-dim">{r.message}</p> : null}
              </div>
              <div className="flex items-center gap-3">
                {r.status === "available" ? (
                  <>
                    {r.message ? (
                      <span className="rounded-full bg-warn/15 px-2.5 py-1 text-xs font-semibold text-warn">Manual check</span>
                    ) : (
                      <span className="rounded-full bg-good/15 px-2.5 py-1 text-xs font-semibold text-good">Available</span>
                    )}
                    {r.price != null ? (
                      <span className="text-right leading-tight">
                        <span className="block font-bold text-heading">৳{r.price.toLocaleString("en-US")}</span>
                        <span className="block text-[11px] text-ink-dim">
                          first year{r.renew != null && r.renew !== r.price ? `, then ৳${r.renew.toLocaleString("en-US")}` : ""}
                        </span>
                      </span>
                    ) : null}
                    <Link href={`/cart/add?domain=${encodeURIComponent(r.domain)}`} className="btn btn-primary !px-4 !py-2 text-sm">
                      Register
                    </Link>
                  </>
                ) : r.status === "taken" ? (
                  <>
                    <span className="rounded-full bg-bad/15 px-2.5 py-1 text-xs font-semibold text-bad">Taken</span>
                    <Link href={`/cart/add?domain=${encodeURIComponent(r.domain)}&type=transfer`} className="btn btn-ghost !px-4 !py-2 text-sm">
                      Transfer
                    </Link>
                  </>
                ) : (
                  <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-ink-dim">Not checked</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
