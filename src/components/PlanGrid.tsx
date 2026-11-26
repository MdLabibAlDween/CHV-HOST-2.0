"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CYCLES, CYCLE_LABEL, CYCLE_MONTHS, type Currency, type Cycle, type Product } from "@/lib/types";

interface Props {
  products: Product[];
  currencies: Currency[];
  /** kept for compatibility; ordering now goes through the native cart */
  whmcsUrl?: string;
}

function money(amount: number, c: Currency) {
  const n = amount.toLocaleString("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `${c.prefix}${n}${c.suffix && c.suffix.trim() !== c.code ? c.suffix : ""}`;
}

export function PlanGrid({ products, currencies }: Props) {
  const usable = currencies.filter((c) => products.some((p) => Object.keys(p.pricing[c.code] ?? {}).length));
  const [code, setCode] = useState(usable.find((c) => c.code === "BDT")?.code ?? usable[0]?.code);
  const currency = usable.find((c) => c.code === code) ?? usable[0];

  const cycles = useMemo(
    () => CYCLES.filter((cy) => currency && products.some((p) => p.pricing[currency.code]?.[cy])),
    [products, currency],
  );
  const [cycle, setCycle] = useState<Cycle>("monthly");
  const active: Cycle = cycles.includes(cycle) ? cycle : (cycles[0] ?? "monthly");

  const trackRef = useRef<HTMLDivElement>(null);
  const [slide, setSlide] = useState(0);
  const startIndex = Math.max(0, products.findIndex((p) => p.badge));
  const onIndex = useCallback((i: number) => setSlide(i), []);
  useCoverflow(trackRef, startIndex, onIndex);
  const goTo = (i: number) => {
    const el = trackRef.current;
    const target = el?.querySelectorAll<HTMLElement>("[data-slide]")[i];
    if (el && target) el.scrollTo({ left: target.offsetLeft - (el.clientWidth - target.offsetWidth) / 2, behavior: "smooth" });
  };

  if (!currency || !products.length) {
    return <p className="text-ink-dim">Plans are being updated. Please check back shortly or contact sales.</p>;
  }

  return (
    <div>
      <div className={`flex flex-wrap items-center justify-center gap-3 ${cycles.length > 1 || usable.length > 1 ? "mb-8" : ""}`}>
        {cycles.length > 1 ? (
          <div className="flex rounded-full border border-line bg-surface p-1" role="radiogroup" aria-label="Billing cycle">
            {cycles.map((cy) => (
              <button
                key={cy}
                role="radio"
                aria-checked={active === cy}
                onClick={() => setCycle(cy)}
                className={`rounded-full px-4 py-1.5 text-sm transition ${active === cy ? "bg-blue-600 text-white" : "text-ink-dim hover:text-heading"}`}
              >
                {CYCLE_LABEL[cy]}
              </button>
            ))}
          </div>
        ) : null}
        {usable.length > 1 ? (
          <div className="flex rounded-full border border-line bg-surface p-1" role="radiogroup" aria-label="Currency">
            {usable.map((c) => (
              <button
                key={c.code}
                role="radio"
                aria-checked={currency.code === c.code}
                onClick={() => setCode(c.code)}
                className={`rounded-full px-4 py-1.5 font-mono text-sm transition ${currency.code === c.code ? "bg-blue-600 text-white" : "text-ink-dim hover:text-heading"}`}
              >
                {c.prefix.trim() || c.code} {c.code}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* phones: one swipeable coverflow row; tablets and up: grid */}
      <div
        ref={trackRef}
        className={`coverflow relative -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-[11%] pt-3 pb-6 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pt-0 sm:pb-0 ${products.length >= 4 ? "xl:grid-cols-4" : "lg:grid-cols-3"}`}
        aria-roledescription="carousel"
      >
        {products.map((p, i) => {
          const price = p.pricing[currency.code]?.[active];
          const hot = Boolean(p.badge);
          const months = CYCLE_MONTHS[active];
          return (
            <div key={p.pid} data-slide className="w-[78%] shrink-0 snap-center will-change-transform sm:w-auto" aria-label={`${i + 1} of ${products.length}: ${p.name}`}>
            <article
              className={`chamfer-frame chamfer reveal group h-full transition duration-300 hover:-translate-y-1 ${hot ? "is-hot" : ""}`}
              style={{ animationDelay: `${i * 70}ms` }}
            >
              <div className="chamfer-inner chamfer flex h-full flex-col p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-display text-lg font-bold text-heading">{p.name}</h3>
                  {p.badge ? (
                    <span className="shrink-0 rounded-full bg-linear-to-r from-primary to-secondary px-2.5 py-1 text-[10px] font-bold tracking-wider text-white uppercase">
                      {p.badge}
                    </span>
                  ) : null}
                </div>
                {p.tagline ? <p className="mt-1 text-sm text-ink-dim">{p.tagline}</p> : null}

                <div className="mt-4 min-h-[3.75rem] [perspective:400px] sm:mt-6 sm:min-h-[4.5rem]">
                  {price && price.amount + price.setup <= 0 ? (
                    <div className="flip-in">
                      <span className="text-3xl font-extrabold tracking-tight text-heading">Custom</span>
                      <p className="mt-1 text-xs text-ink-dim">Price on request</p>
                    </div>
                  ) : price ? (
                    <div key={`${currency.code}-${active}`} className="flip-in">
                      <span className="text-4xl font-extrabold tracking-tight text-heading">{money(price.amount, currency)}</span>
                      <span className="ml-1 text-sm text-ink-dim">/{months === 1 ? "mo" : CYCLE_LABEL[active].toLowerCase()}</span>
                      {months > 1 && price.amount > 0 ? (
                        <p className="mt-1 font-mono text-xs text-ink-dim">≈ {money(Math.round((price.amount / months) * 100) / 100, currency)}/mo</p>
                      ) : null}
                      {price.setup > 0 ? <p className="mt-1 text-xs text-warn">+ {money(price.setup, currency)} setup</p> : null}
                    </div>
                  ) : (
                    <p className="text-sm text-ink-dim">Not available for this billing cycle</p>
                  )}
                </div>

                <ul className="mt-5 flex-1 space-y-2.5 sm:mt-6">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-ink">
                      <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-good" aria-hidden>
                        <path d="M5 10.5l3.2 3.2L15 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      {f}
                    </li>
                  ))}
                </ul>

                {p.outOfStock ? (
                  <span className="btn btn-ghost mt-6 cursor-not-allowed opacity-60">Out of stock</span>
                ) : !price ? (
                  <span className="btn btn-ghost mt-6 cursor-not-allowed opacity-60">Choose another billing cycle</span>
                ) : price.amount + price.setup <= 0 ? (
                  // ৳0 in WHMCS means "price on request": never let it be ordered for free
                  <a href={`/contact?subject=${encodeURIComponent(p.name)}`} className="btn btn-ghost mt-6">
                    Contact sales
                  </a>
                ) : (
                  <a
                    href={`/cart/add?pid=${p.pid}&cycle=${active}&currency=${currency.code}`}
                    className={`btn mt-6 ${hot ? "btn-primary" : "btn-ghost"}`}
                    aria-disabled={!price}
                  >
                    Order {p.name}
                  </a>
                )}
              </div>
            </article>
            </div>
          );
        })}
      </div>

      {products.length > 1 ? (
        <div className="flex justify-center gap-2 sm:hidden" role="tablist" aria-label="Choose a plan">
          {products.map((p, i) => (
            <button
              key={p.pid}
              role="tab"
              aria-selected={i === slide}
              aria-label={p.name}
              onClick={() => goTo(i)}
              className={`h-2 rounded-full transition-all duration-300 ${i === slide ? "w-7 bg-linear-to-r from-cyan-300 to-blue-400" : "w-2 bg-ink/25"}`}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Coverflow effect for the phone slider: as the row scrolls, each card is scaled, faded and
 * tilted in 3D by its distance from the centre. Uses native swipe + scroll-snap, so it feels
 * like the phone's own scrolling. Does nothing on wider screens.
 */
function useCoverflow(trackRef: React.RefObject<HTMLDivElement | null>, startIndex: number, onIndex: (i: number) => void) {
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const mq = window.matchMedia("(max-width: 639px)");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const slides = () => Array.from(el.querySelectorAll<HTMLElement>("[data-slide]"));
    let raf = 0;
    let lastIndex = -1;

    const update = () => {
      raf = 0;
      const list = slides();
      if (!mq.matches) {
        for (const s of list) {
          s.style.transform = "";
          s.style.opacity = "";
          s.style.zIndex = "";
        }
        return;
      }
      const centre = el.scrollLeft + el.clientWidth / 2;
      let best = 0;
      let bestDist = Infinity;
      list.forEach((s, i) => {
        const d = (s.offsetLeft + s.offsetWidth / 2 - centre) / s.offsetWidth;
        if (Math.abs(d) < bestDist) {
          bestDist = Math.abs(d);
          best = i;
        }
        if (reduced) return;
        const a = Math.max(-1, Math.min(1, d));
        s.style.transform = `perspective(900px) rotateY(${(-a * 30).toFixed(2)}deg) scale(${(1 - Math.abs(a) * 0.14).toFixed(3)})`;
        s.style.opacity = (1 - Math.abs(a) * 0.4).toFixed(3);
        s.style.zIndex = String(10 - Math.round(Math.abs(a) * 5));
      });
      if (best !== lastIndex) {
        lastIndex = best;
        onIndex(best);
      }
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    // open centred on the starting card (the "Most popular" plan)
    if (mq.matches) {
      const target = slides()[startIndex];
      if (target) el.scrollLeft = target.offsetLeft - (el.clientWidth - target.offsetWidth) / 2;
    }
    update();
    el.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    mq.addEventListener("change", schedule);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      mq.removeEventListener("change", schedule);
    };
  }, [trackRef, startIndex, onIndex]);
}
