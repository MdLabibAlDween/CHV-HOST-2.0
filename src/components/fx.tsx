"use client";

import { useEffect, useRef, useState } from "react";

/** Round "back to top" button with a ring that fills as you scroll. Appears after the first screen. */
export function BackToTop() {
  const [show, setShow] = useState(false);
  const ring = useRef<SVGCircleElement>(null);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? scrollY / max : 0;
      setShow(scrollY > innerHeight * 0.8);
      if (ring.current) ring.current.style.strokeDashoffset = String(113 * (1 - p));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    return () => {
      removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return (
    <button
      onClick={() => scrollTo({ top: 0, behavior: "smooth" })}
      aria-label="Back to top"
      className={`fixed right-4 bottom-5 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-white/15 bg-[#071a4a]/90 text-heading shadow-[0_15px_35px_-12px_rgba(0,0,0,0.8)] transition-all duration-300 hover:scale-110 sm:right-6 sm:bottom-6 ${
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
      }`}
    >
      <svg viewBox="0 0 40 40" className="absolute inset-0 h-full w-full -rotate-90" aria-hidden>
        <circle cx="20" cy="20" r="18" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="2.5" />
        <circle ref={ring} cx="20" cy="20" r="18" fill="none" stroke="url(#btt)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="113" strokeDashoffset="113" />
        <defs>
          <linearGradient id="btt" x1="0" x2="1">
            <stop offset="0" stopColor="#3FD4F7" />
            <stop offset="1" stopColor="#8B3DFF" />
          </linearGradient>
        </defs>
      </svg>
      <svg viewBox="0 0 20 20" className="relative h-4 w-4" aria-hidden>
        <path d="M10 15V5m-4.5 4.5L10 5l4.5 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

/**
 * Fades and lifts its children in as they scroll into view, using CSS scroll-driven animation.
 * No JavaScript needed, so content is never hidden while the page loads.
 * `delay` staggers siblings by shifting where in the scroll the animation runs.
 */
export function Reveal({ children, delay = 0, className = "" }: { children: React.ReactNode; delay?: number; className?: string }) {
  const shift = Math.min(30, Math.round(delay / 12));
  return (
    <div className={`reveal-on-scroll ${className}`} style={delay ? ({ animationRange: `entry ${shift}% entry ${60 + shift}%` } as React.CSSProperties) : undefined}>
      {children}
    </div>
  );
}

/** Counts up to the number inside a label like "1,000+" or "99.9%" when visible. */
export function CountUp({ value, className = "" }: { value: string; className?: string }) {
  const m = value.match(/^([^\d]*)([\d,]+(?:\.\d+)?)(.*)$/);
  const target = m ? parseFloat(m[2].replace(/,/g, "")) : NaN;
  const decimals = m && m[2].includes(".") ? m[2].split(".")[1].length : 0;
  const [shown, setShown] = useState(Number.isFinite(target) ? 0 : NaN);
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!Number.isFinite(target) || !ref.current) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(target);
      return;
    }
    let raf = 0;
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const tick = (t: number) => {
        const p = Math.min(1, (t - t0) / 1600);
        setShown(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    io.observe(ref.current);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [target]);

  if (!m || !Number.isFinite(target)) return <span className={className}>{value}</span>;
  return (
    <span ref={ref} className={className} aria-label={value}>
      {m[1]}
      {shown.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
      {m[3]}
    </span>
  );
}
