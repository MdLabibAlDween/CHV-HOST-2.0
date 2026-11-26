"use client";

import { useEffect, useRef, useState } from "react";

const THEMES = [
  { id: "indigo", label: "Indigo", a: "#4f46e5", b: "#06b6d4" },
  { id: "ocean", label: "Ocean", a: "#2563eb", b: "#22d3ee" },
  { id: "emerald", label: "Emerald", a: "#059669", b: "#2dd4bf" },
  { id: "sunset", label: "Sunset", a: "#e11d48", b: "#f59e0b" },
  { id: "violet", label: "Violet", a: "#7c3aed", b: "#ec4899" },
  { id: "midnight", label: "Midnight", a: "#1e293b", b: "#4f46e5" },
] as const;

function read(key: string, fallback: string) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage blocked: the choice still applies for this visit */
  }
}

/** Palette button in the header: pick a colour theme, toggle the custom cursor and motion effects. */
export function ThemeSwitcher() {
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState("midnight");
  const [cursor, setCursor] = useState(false);
  const [fx, setFx] = useState(true);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setTheme(read("chv-theme", "midnight"));
    setCursor(read("chv-cursor", "off") === "on");
    setFx(read("chv-fx", "on") !== "off");
  }, []);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    addEventListener("pointerdown", close);
    addEventListener("keydown", close);
    return () => {
      removeEventListener("pointerdown", close);
      removeEventListener("keydown", close);
    };
  }, [open]);

  const pick = (id: string) => {
    setTheme(id);
    write("chv-theme", id);
    if (id === "indigo") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = id;
  };
  const toggle = (key: "chv-cursor" | "chv-fx", on: boolean, set: (v: boolean) => void) => {
    set(on);
    write(key, on ? "on" : "off");
    dispatchEvent(new Event("chv-prefs"));
  };

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Theme and effects"
        aria-expanded={open}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-white/12 text-ink-dim transition hover:border-white/30 hover:text-heading"
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M12 21a9 9 0 1 1 9-9c0 2.5-2 3.5-4 3.5h-1.5a1.5 1.5 0 0 0-1 2.6c.7.7.3 2.9-2.5 2.9z" />
          <circle cx="7.5" cy="11" r="1" fill="currentColor" />
          <circle cx="10.5" cy="7" r="1" fill="currentColor" />
          <circle cx="15.5" cy="7.5" r="1" fill="currentColor" />
        </svg>
      </button>

      <div
        className={`absolute top-full right-0 z-50 mt-3 w-64 origin-top-right rounded-2xl border border-white/12 bg-[#111a2c] p-4 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.85)] transition duration-200 ${
          open ? "visible scale-100 opacity-100" : "invisible scale-95 opacity-0"
        }`}
        role="dialog"
        aria-label="Theme and effects"
      >
        <p className="text-[11px] font-semibold tracking-[0.18em] text-ink-dim uppercase">Theme</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => pick(t.id)}
              aria-pressed={theme === t.id}
              className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 text-[11px] font-medium transition ${
                theme === t.id ? "border-white/40 bg-white/[0.06] text-heading" : "border-white/10 text-ink-dim hover:border-white/25"
              }`}
            >
              <span className="h-6 w-6 rounded-full ring-2 ring-white/10" style={{ background: `linear-gradient(135deg, ${t.a}, ${t.b})` }} />
              {t.label}
            </button>
          ))}
        </div>

        <p className="mt-5 text-[11px] font-semibold tracking-[0.18em] text-ink-dim uppercase">Effects</p>
        {(
          [
            ["Custom cursor", cursor, (v: boolean) => toggle("chv-cursor", v, setCursor)],
            ["Motion effects", fx, (v: boolean) => toggle("chv-fx", v, setFx)],
          ] as const
        ).map(([label, on, set]) => (
          <button key={label} onClick={() => set(!on)} role="switch" aria-checked={on} className="mt-3 flex w-full items-center justify-between text-sm text-heading">
            {label}
            <span className={`relative h-5 w-9 rounded-full transition ${on ? "bg-linear-to-r from-primary to-secondary" : "bg-white/15"}`}>
              <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
