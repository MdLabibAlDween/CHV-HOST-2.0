"use client";

import { useEffect, useState } from "react";

/**
 * Hero terminal: an illustrated deployment. Steps type in one by one, then the window
 * shows a "website ready" state with a short infrastructure summary. Nothing here talks
 * to real servers, and the label says so. Reduced-motion visitors see the final state.
 */
const STEPS = [
  "Creating hosting environment",
  "Configuring NVMe storage",
  "Activating SSL certificate",
  "Optimizing LiteSpeed cache",
  "Configuring backup schedule",
  "Deployment complete",
];
const CMD = "chv deploy --plan business --region bdix";

function Check({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={`h-4 w-4 shrink-0 ${className}`} aria-hidden>
      <path d="M5 10.5l3.2 3.2L15 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Icon({ d, className = "h-4 w-4" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

function Chip({ className, icon, tone, title, sub }: { className: string; icon: string; tone: string; title: string; sub: string }) {
  return (
    <div className={`hero-float absolute hidden items-center gap-2.5 rounded-2xl border border-white/10 bg-surface/95 px-3.5 py-2.5 shadow-[0_20px_40px_-20px_rgba(0,0,0,0.9)] lg:flex ${className}`}>
      <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${tone}`}>
        <Icon d={icon} />
      </span>
      <span className="leading-tight">
        <span className="block text-[13px] font-semibold text-heading">{title}</span>
        <span className="block text-[11px] text-ink-dim">{sub}</span>
      </span>
    </div>
  );
}

export function HeroTerminal({ startingAt }: { startingAt?: string }) {
  // -1: typing the command, 0..n: steps shown, n+1: website ready
  const [shown, setShown] = useState(-1);
  const [typed, setTyped] = useState(0);
  const [run, setRun] = useState(0);
  const done = shown > STEPS.length - 1;

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTyped(CMD.length);
      setShown(STEPS.length);
      return;
    }
    setTyped(0);
    setShown(-1);
    const timers: number[] = [];
    let t = 500;
    for (let i = 1; i <= CMD.length; i++) timers.push(window.setTimeout(() => setTyped(i), (t += 32)));
    t += 350;
    for (let s = 0; s <= STEPS.length; s++) timers.push(window.setTimeout(() => setShown(s), (t += s === STEPS.length ? 700 : 520)));
    return () => timers.forEach(clearTimeout);
  }, [run]);

  return (
    <div className="relative" role="img" aria-label="Illustration: a website being deployed on CHV Host, with SSL, NVMe storage, LiteSpeed and backups set up.">
      <div className="overflow-hidden rounded-3xl border border-white/10 bg-[color-mix(in_srgb,var(--surface)_92%,black)] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8)]">
        {/* title bar */}
        <div className="flex items-center justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-5 py-3.5">
          <div className="flex items-center gap-2" aria-hidden>
            <span className="h-3 w-3 rounded-full bg-[#fb7185]/80" />
            <span className="h-3 w-3 rounded-full bg-[#fbbf24]/80" />
            <span className="h-3 w-3 rounded-full bg-[#34d399]/80" />
          </div>
          <span className="truncate font-mono text-xs text-ink-dim">chv@cloud: ~/my-website</span>
          <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-ink-dim uppercase">Demo</span>
        </div>

        {/* console */}
        <div className="min-h-[248px] space-y-2.5 px-5 py-5 font-mono text-[12.5px] leading-relaxed sm:px-6 sm:text-[13px]" aria-hidden>
          <p className="flex items-start gap-2.5">
            <span className="text-accent">$</span>
            <span className="text-heading">
              {CMD.slice(0, typed)}
              {shown < 0 ? <span className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 animate-pulse bg-secondary/80" /> : null}
            </span>
          </p>
          {STEPS.map((s, i) => (
            <p key={s} className={`flex items-start gap-2.5 transition-all duration-300 ${i <= shown ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"}`}>
              <Check className={`mt-0.5 ${i === STEPS.length - 1 ? "text-secondary" : "text-good"}`} />
              <span className={i === STEPS.length - 1 ? "font-semibold text-heading" : "text-ink"}>{s}</span>
            </p>
          ))}
        </div>

        {/* website ready */}
        <div className={`border-t border-white/10 transition-all duration-500 ${done ? "opacity-100" : "opacity-40"}`}>
          <div className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${done ? "bg-good/15 text-good" : "bg-white/5 text-ink-dim"}`}>
              <Icon d="M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 truncate font-mono text-xs text-heading">
                <Icon d="M6 11V8a6 6 0 1 1 12 0v3M5 11h14v10H5z" className="h-3.5 w-3.5 text-good" />
                https://yourbusiness.com
              </span>
              <span className="block text-[11px] text-ink-dim">{done ? "Website ready" : "Deploying..."}</span>
            </span>
            {done ? (
              <button onClick={() => setRun((r) => r + 1)} className="rounded-full border border-white/10 px-3 py-1 text-[11px] font-semibold text-ink-dim transition hover:border-white/25 hover:text-heading">
                Replay
              </button>
            ) : (
              <span className="h-2 w-2 animate-ping rounded-full bg-secondary" aria-hidden />
            )}
          </div>
          <div className="grid grid-cols-4 gap-px border-t border-white/10 bg-white/10 text-center" aria-hidden>
            {[
              ["BDIX", "Region"],
              ["NVMe", "Storage"],
              ["LiteSpeed", "Web server"],
              ["Daily", "Backups"],
            ].map(([v, l]) => (
              <div key={l} className="bg-[color-mix(in_srgb,var(--surface)_92%,black)] px-1 py-3">
                <p className="text-[13px] font-bold text-heading sm:text-sm">{v}</p>
                <p className="mt-0.5 text-[9.5px] tracking-wider text-ink-dim uppercase sm:text-[10px]">{l}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* floating illustrative chips: desktop only, so nothing overlaps on phones */}
      <Chip className="-top-6 -left-8" icon="M3 12h4l3-7 4 14 3-7h4" tone="bg-good/15 text-good" title="Server health" sub="All checks passing" />
      <Chip className="top-1/2 -right-10" icon="M12 3 5 6v6c0 4.4 3 7.6 7 9 4-1.4 7-4.6 7-9V6zM9 12l2 2 4-4" tone="bg-primary/20 text-accent" title="SSL protected" sub="Free certificate" />
      <Chip className="-bottom-7 left-6" icon="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2" tone="bg-secondary/15 text-secondary" title="Backup complete" sub="Daily, restorable" />
      {startingAt ? (
        <div className="hero-float absolute -top-6 -right-4 hidden rounded-2xl border border-white/10 bg-surface/95 px-4 py-2.5 text-right shadow-xl sm:block" style={{ animationDelay: "-2s" }}>
          <span className="block text-[11px] text-ink-dim">Hosting from</span>
          <span className="block text-lg leading-tight font-bold text-heading">
            {startingAt}
            <span className="text-xs font-medium text-ink-dim">/mo</span>
          </span>
        </div>
      ) : null}
    </div>
  );
}
