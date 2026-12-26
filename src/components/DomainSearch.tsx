"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

type Mode = "register" | "transfer";

type Result = {
  domain: string;
  status: "available" | "taken" | "info";
  message?: string;
  price?: number | null;
  renew?: number | null;
  transfer?: number | null;
  years?: { register: number; transfer: number; renew: number };
};

const taka = (n: number) => `৳${n.toLocaleString("en-US")}`;

/**
 * Domain search with two clear modes:
 * - Register: a taken name shows "Taken" plus free alternatives (never a transfer offer,
 *   because the visitor most likely does not own it).
 * - Transfer: for a domain the visitor owns; it must already be registered.
 */
export function DomainSearch({ initialQuery = "", tlds }: { initialQuery?: string; /** extensions to suggest, without the dot, from WHMCS */ tlds: string[] }) {
  const [mode, setMode] = useState<Mode>("register");
  const [q, setQ] = useState(initialQuery);
  const [results, setResults] = useState<Result[]>([]);
  const [busy, setBusy] = useState(false);
  const [suggestions, setSuggestions] = useState<Result[]>([]);
  const [suggesting, setSuggesting] = useState(false);
  const ran = useRef(false);

  useEffect(() => {
    if (initialQuery && !ran.current) {
      ran.current = true;
      void run(initialQuery);
    }
    // run only for the initial query from the URL
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  async function check(domain: string): Promise<Result> {
    try {
      const res = await fetch(`/api/domain?q=${encodeURIComponent(domain)}`);
      const data = (await res.json()) as {
        status?: string;
        domain?: string;
        error?: string;
        price?: number | null;
        renew?: number | null;
        transfer?: number | null;
        years?: Result["years"];
      };
      const base = { domain: data.domain ?? domain, price: data.price, renew: data.renew, transfer: data.transfer, years: data.years };
      if (!res.ok || data.error) return { domain, status: "info", message: data.error ?? "Search failed. Please try again." };
      if (data.status === "unknown") return { ...base, status: "available", message: "Availability is confirmed by our team after you order." };
      if (data.status === "available" && data.price == null)
        return { ...base, status: "info", message: "Available, but we don't sell this extension yet. Contact us to register it." };
      return { ...base, status: data.status === "available" ? "available" : "taken" };
    } catch {
      return { domain, status: "info", message: "Network error. Please try again." };
    }
  }

  async function run(input: string, m: Mode = mode) {
    const raw = input.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
    if (!raw) return;
    const domain = raw.includes(".") ? raw : `${raw}.com`;
    setBusy(true);
    setSuggestions([]);
    const r = await check(domain);
    setResults((prev) => [r, ...prev.filter((p) => p.domain !== r.domain)].slice(0, 6));
    setBusy(false);

    // register mode, name taken: offer the same name with other extensions that are still free
    if (m === "register" && r.status === "taken") {
      const name = domain.slice(0, domain.indexOf("."));
      const tld = domain.slice(domain.indexOf("."));
      const tries = tlds
        .filter((t) => `.${t}` !== tld)
        .slice(0, 5)
        .map((t) => `${name}.${t}`);
      setSuggesting(true);
      const found = (await Promise.all(tries.map(check))).filter((x) => x.status === "available" && x.price != null);
      setSuggestions(found);
      setSuggesting(false);
    }
  }

  const switchMode = (m: Mode) => {
    if (m === mode) return;
    setMode(m);
    setResults([]);
    setSuggestions([]);
  };

  const base = q.trim().toLowerCase().split(".")[0];

  return (
    <div>
      <div className="mb-3 flex justify-center gap-1.5" role="tablist" aria-label="What do you want to do?">
        {(
          [
            ["register", "Register a new domain"],
            ["transfer", "Transfer a domain I own"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => switchMode(m)}
            className={`rounded-full border px-4 py-1.5 text-sm font-medium transition ${
              mode === m ? "border-primary/60 bg-primary/15 text-heading" : "border-line text-ink-dim hover:text-heading"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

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
        <label htmlFor="domain-q" className="sr-only">
          Domain name
        </label>
        <input
          id="domain-q"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={mode === "register" ? "yourbusiness.com" : "the domain you own, e.g. mysite.com"}
          autoComplete="off"
          spellCheck={false}
          className="bare min-w-0 flex-1 bg-transparent px-3 py-3 text-heading placeholder:text-ink-dim/70 focus:outline-none sm:px-0 sm:text-lg"
        />
        <button type="submit" disabled={busy} className="btn btn-primary !px-8 !py-3.5 disabled:opacity-60">
          {busy ? "Checking…" : mode === "register" ? "Search" : "Check domain"}
        </button>
      </form>

      {mode === "transfer" ? (
        <p className="mt-3 text-center text-xs text-ink-dim">
          Moving a domain you already own to CHV Host. Unlock it at your current registrar and get its EPP code; we ask for the code at checkout.
        </p>
      ) : base && tlds.length ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-dim">Try:</span>
          {tlds.slice(0, 6).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setQ(`${base}.${t}`);
                void run(`${base}.${t}`);
              }}
              className="rounded-full border border-white/10 px-3 py-1 font-mono text-xs text-ink transition hover:border-primary/50 hover:text-heading"
            >
              {base}
              <span className="text-accent">.{t}</span>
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
                {mode === "transfer" && r.status === "available" ? (
                  <p className="mt-0.5 text-xs text-ink-dim">This domain isn&apos;t registered yet, so there is nothing to transfer. Switch to &quot;Register a new domain&quot;.</p>
                ) : mode === "register" && r.status === "taken" ? (
                  <p className="mt-0.5 text-xs text-ink-dim">Someone already owns this name.{suggestions.length ? " See the available alternatives below." : ""}</p>
                ) : r.message ? (
                  <p className="mt-0.5 text-xs text-ink-dim">{r.message}</p>
                ) : null}
              </div>
              <div className="flex items-center gap-3">
                {mode === "transfer" ? (
                  r.status === "taken" ? (
                    <>
                      {r.transfer != null ? (
                        <span className="text-right leading-tight">
                          <span className="block font-bold text-heading">{taka(r.transfer)}</span>
                          <span className="block text-[11px] text-ink-dim">transfer (adds {(r.years?.transfer ?? 1) > 1 ? `${r.years?.transfer} years` : "1 year"})</span>
                        </span>
                      ) : null}
                      <Link href={`/cart/add?domain=${encodeURIComponent(r.domain)}&type=transfer`} className="btn btn-primary !px-4 !py-2 text-sm">
                        Transfer to CHV Host
                      </Link>
                    </>
                  ) : r.status === "available" ? (
                    <button type="button" onClick={() => switchMode("register")} className="btn btn-ghost !px-4 !py-2 text-sm">
                      Register instead
                    </button>
                  ) : (
                    <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-ink-dim">Not checked</span>
                  )
                ) : r.status === "available" ? (
                  <>
                    {r.message ? (
                      <span className="rounded-full bg-warn/15 px-2.5 py-1 text-xs font-semibold text-warn">Manual check</span>
                    ) : (
                      <span className="rounded-full bg-good/15 px-2.5 py-1 text-xs font-semibold text-good">Available</span>
                    )}
                    {r.price != null ? (
                      <span className="text-right leading-tight">
                        <span className="block font-bold text-heading">{taka(r.price)}</span>
                        <span className="block text-[11px] text-ink-dim">
                          {(r.years?.register ?? 1) > 1 ? `first ${r.years?.register} years` : "first year"}{r.renew != null && r.renew !== r.price ? `, then ${taka(r.renew)}` : ""}
                        </span>
                      </span>
                    ) : null}
                    <Link href={`/cart/add?domain=${encodeURIComponent(r.domain)}`} className="btn btn-primary !px-4 !py-2 text-sm">
                      Register
                    </Link>
                  </>
                ) : r.status === "taken" ? (
                  <span className="rounded-full bg-bad/15 px-2.5 py-1 text-xs font-semibold text-bad">Taken</span>
                ) : (
                  <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-ink-dim">Not checked</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : null}

      {suggesting ? <p className="mt-4 text-sm text-ink-dim">Looking for available alternatives…</p> : null}
      {mode === "register" && suggestions.length ? (
        <div className="mt-5">
          <p className="mb-2 text-sm font-semibold text-heading">Available alternatives</p>
          <ul className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-good/30 bg-surface">
            {suggestions.map((s) => (
              <li key={s.domain} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                <p className="min-w-0 truncate font-semibold text-heading">{s.domain}</p>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-good/15 px-2.5 py-1 text-xs font-semibold text-good">{s.message ? "Manual check" : "Available"}</span>
                  {s.price != null ? (
                    <span className="text-right leading-tight">
                      <span className="block font-bold text-heading">{taka(s.price)}</span>
                      <span className="block text-[11px] text-ink-dim">{(s.years?.register ?? 1) > 1 ? `first ${s.years?.register} years` : "first year"}{s.renew != null && s.renew !== s.price ? `, then ${taka(s.renew)}` : ""}</span>
                    </span>
                  ) : null}
                  <Link href={`/cart/add?domain=${encodeURIComponent(s.domain)}`} className="btn btn-primary !px-4 !py-2 text-sm">
                    Register
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
