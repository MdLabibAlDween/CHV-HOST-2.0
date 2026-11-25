"use client";

import { useEffect, useMemo, useState } from "react";

export const faqId = (q: string) => `q-${q.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60)}`;

/** Searchable, categorised FAQ. Each question has a shareable #link that opens it. */
export function FaqBrowser({ items, categories }: { items: { category: string; q: string; a: string }[]; categories: readonly string[] }) {
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("All");
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id) {
      setOpen(id);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "center" }));
    }
  }, []);

  const used = categories.filter((c) => items.some((i) => i.category === c));
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return items.filter((i) => (cat === "All" || i.category === cat) && words.every((w) => `${i.q} ${i.a}`.toLowerCase().includes(w)));
  }, [items, query, cat]);

  return (
    <div>
      <div className="search-bar flex items-center gap-3 rounded-2xl border border-white/10 bg-surface px-4 transition">
        <svg viewBox="0 0 20 20" className="h-5 w-5 shrink-0 text-ink-dim" aria-hidden>
          <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M13.2 13.2 17 17" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <label htmlFor="faq-q" className="sr-only">Search questions</label>
        <input
          id="faq-q"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search, e.g. bKash, refund, BDIX"
          className="bare min-w-0 flex-1 bg-transparent py-4 text-heading placeholder:text-ink-dim/70 focus:outline-none"
        />
      </div>

      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Categories">
        {["All", ...used].map((c) => (
          <button
            key={c}
            onClick={() => setCat(c)}
            aria-pressed={cat === c}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
              cat === c ? "border-primary/60 bg-primary/15 text-heading" : "border-white/10 text-ink-dim hover:text-heading"
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="mt-8 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-surface">
        {shown.length === 0 ? <p className="p-8 text-center text-ink-dim">No answers match that search. Try another word, or contact us.</p> : null}
        {shown.map((i) => {
          const id = faqId(i.q);
          return (
            <details
              key={id}
              id={id}
              open={open === id}
              onToggle={(e) => (e.currentTarget.open ? setOpen(id) : open === id && setOpen(null))}
              className="group scroll-mt-28 px-6 py-5"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-semibold text-heading">
                <span>
                  <span className="mb-1 block text-[11px] font-semibold tracking-wider text-accent uppercase">{i.category}</span>
                  {i.q}
                </span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 text-accent transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-ink-dim">{i.a}</p>
              <a href={`#${id}`} className="mt-3 inline-block text-xs text-ink-dim hover:text-accent">Link to this answer</a>
            </details>
          );
        })}
      </div>
    </div>
  );
}
