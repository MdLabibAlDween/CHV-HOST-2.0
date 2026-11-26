"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const INTERACTIVE = "a, button, [role='button'], label, select, summary, .btn, [data-cursor='hover']";
const TEXT_FIELD = "input:not([type='checkbox']):not([type='radio']):not([type='submit']):not([type='button']), textarea, [contenteditable='true']";

function prefs() {
  try {
    // the custom cursor is off unless the visitor turns it on in the settings panel
    return { cursor: localStorage.getItem("chv-cursor") === "on", fx: localStorage.getItem("chv-fx") !== "off" };
  } catch {
    return { cursor: false, fx: true };
  }
}

/**
 * Site-wide interaction layer: custom cursor, card spotlights, magnetic buttons,
 * click ripples, 3D tilt, scroll progress, header state and a reveal fallback.
 * Everything is decorative; with JS off or reduced motion the site works as before.
 */
export function Effects() {
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const root = document.documentElement;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(pointer: fine)").matches;
    let p = prefs();

    const applyCursor = () => root.classList.toggle("has-cursor", fine && !reduced && p.cursor);
    applyCursor();

    // cursor position (dot follows exactly, ring eases behind)
    let mx = -100, my = -100, rx = -100, ry = -100, raf = 0;
    const loop = () => {
      rx += (mx - rx) * 0.18;
      ry += (my - ry) * 0.18;
      if (dot.current) dot.current.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
      if (ring.current) ring.current.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      raf = Math.abs(mx - rx) + Math.abs(my - ry) > 0.1 ? requestAnimationFrame(loop) : 0;
    };

    let magnet: HTMLElement | null = null;
    let tilt: HTMLElement | null = null;

    const onMove = (e: PointerEvent) => {
      mx = e.clientX;
      my = e.clientY;
      if (!raf) raf = requestAnimationFrame(loop);
      const t = e.target as Element | null;
      if (!t || !t.closest) return;

      root.classList.toggle("cursor-hover", !!t.closest(INTERACTIVE) && !t.closest(TEXT_FIELD));
      root.classList.toggle("cursor-hidden", !!t.closest(TEXT_FIELD));

      // spotlight position, relative to the hovered card
      const card = t.closest<HTMLElement>(".spot, .chamfer-frame");
      if (card) {
        const r = card.getBoundingClientRect();
        card.style.setProperty("--mx", `${e.clientX - r.left}px`);
        card.style.setProperty("--my", `${e.clientY - r.top}px`);
      }

      if (!p.fx || reduced || e.pointerType !== "mouse") return;

      // magnetic primary buttons
      const m = t.closest<HTMLElement>(".btn-primary");
      if (magnet && magnet !== m) {
        magnet.style.removeProperty("--mag-x");
        magnet.style.removeProperty("--mag-y");
      }
      magnet = m;
      if (m) {
        const r = m.getBoundingClientRect();
        m.style.setProperty("--mag-x", `${((e.clientX - r.left) / r.width - 0.5) * 10}px`);
        m.style.setProperty("--mag-y", `${((e.clientY - r.top) / r.height - 0.5) * 8}px`);
      }

      // 3D tilt
      const tl = t.closest<HTMLElement>("[data-tilt]");
      if (tilt && tilt !== tl) {
        tilt.style.removeProperty("--tilt-x");
        tilt.style.removeProperty("--tilt-y");
      }
      tilt = tl;
      if (tl) {
        const r = tl.getBoundingClientRect();
        tl.style.setProperty("--tilt-y", `${((e.clientX - r.left) / r.width - 0.5) * 8}deg`);
        tl.style.setProperty("--tilt-x", `${-((e.clientY - r.top) / r.height - 0.5) * 8}deg`);
      }
    };

    const onDown = (e: PointerEvent) => {
      root.classList.add("cursor-down");
      if (!p.fx || reduced) return;
      const b = (e.target as Element | null)?.closest?.<HTMLElement>(".btn");
      if (!b) return;
      const r = b.getBoundingClientRect();
      const s = document.createElement("span");
      s.className = "ripple";
      s.style.left = `${e.clientX - r.left}px`;
      s.style.top = `${e.clientY - r.top}px`;
      b.appendChild(s);
      setTimeout(() => s.remove(), 700);
    };
    const onUp = () => root.classList.remove("cursor-down");
    const onLeave = () => root.classList.add("cursor-hidden");
    const onEnter = () => root.classList.remove("cursor-hidden");

    // scroll: progress bar + header state
    let sraf = 0;
    const onScroll = () => {
      if (sraf) return;
      sraf = requestAnimationFrame(() => {
        sraf = 0;
        const max = root.scrollHeight - innerHeight;
        if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
        if (scrollY > 24) root.setAttribute("data-scrolled", "");
        else root.removeAttribute("data-scrolled");
      });
    };

    const onPrefs = () => {
      p = prefs();
      applyCursor();
      root.dataset.fx = p.fx ? "on" : "off";
    };

    onScroll();
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("pointerdown", onDown, { passive: true });
    addEventListener("pointerup", onUp, { passive: true });
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("chv-prefs", onPrefs);
    document.addEventListener("mouseleave", onLeave);
    document.addEventListener("mouseenter", onEnter);
    return () => {
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerdown", onDown);
      removeEventListener("pointerup", onUp);
      removeEventListener("scroll", onScroll);
      removeEventListener("chv-prefs", onPrefs);
      document.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("mouseenter", onEnter);
      cancelAnimationFrame(raf);
      cancelAnimationFrame(sraf);
      root.classList.remove("has-cursor", "cursor-hover", "cursor-down", "cursor-hidden");
    };
  }, []);

  // reveal fallback: only where CSS scroll-driven animations are missing, and only for content below the fold
  useEffect(() => {
    if (typeof CSS === "undefined" || CSS.supports("animation-timeline: view()")) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>(".reveal-on-scroll")).filter(
      (el) => el.getBoundingClientRect().top > innerHeight
    );
    els.forEach((el) => el.classList.add("pre-reveal"));
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          const el = en.target as HTMLElement;
          el.classList.add("reveal-in");
          el.classList.remove("pre-reveal");
          io.unobserve(el);
        }),
      { rootMargin: "0px 0px -8% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [pathname]);

  return (
    <>
      <div ref={bar} className="scroll-progress" aria-hidden />
      <div ref={ring} className="cursor-ring" aria-hidden />
      <div ref={dot} className="cursor-dot" aria-hidden />
    </>
  );
}
