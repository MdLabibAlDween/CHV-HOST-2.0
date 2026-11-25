"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { BrandLogo } from "./LogoMark";

export interface DrawerGroup {
  title: string;
  links: { href: string; title: string; short: string }[];
}

/** Phone-only menu: button on the left of the bar, drawer slides in from the left. */
export function MobileDrawer({ groups }: { groups: DrawerGroup[] }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(groups[0]?.title ?? null);
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname();

  useEffect(() => setMounted(true), []);
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const drawer = (
    <div className={`fixed inset-0 z-[100] lg:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      {/* backdrop */}
      <button
        aria-label="Close menu"
        tabIndex={open ? 0 : -1}
        onClick={() => setOpen(false)}
        className={`absolute inset-0 bg-[#020818]/70 transition-opacity duration-300 ${open ? "opacity-100" : "opacity-0"}`}
      />
      {/* panel */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        className={`dark-surface absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col border-r border-white/10 bg-[#0b1220] shadow-2xl transition-transform duration-300 ease-out ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <BrandLogo onDark className="h-10 w-auto" />
          <button onClick={() => setOpen(false)} aria-label="Close menu" className="flex h-10 w-10 items-center justify-center rounded-full border border-white/15 text-heading">
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Mobile">
          {groups.map((g) => {
            const isOpen = expanded === g.title;
            return (
              <div key={g.title} className="mb-1">
                <button
                  onClick={() => setExpanded(isOpen ? null : g.title)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between rounded-xl px-3 py-3 text-left font-semibold text-heading hover:bg-white/5"
                >
                  {g.title}
                  <svg viewBox="0 0 12 12" className={`h-3.5 w-3.5 transition ${isOpen ? "rotate-180" : ""}`} aria-hidden>
                    <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  </svg>
                </button>
                <div className={`grid transition-all duration-300 ${isOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"}`}>
                  <div className="overflow-hidden">
                    {g.links.map((l) => (
                      <Link key={l.href} href={l.href} tabIndex={open && isOpen ? 0 : -1} className="ml-3 block rounded-lg border-l border-white/10 px-4 py-2 hover:bg-white/5">
                        <span className="block text-sm font-medium text-ink">{l.title}</span>
                        <span className="block text-xs text-ink-dim">{l.short}</span>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
          <div className="mt-2 border-t border-white/10 pt-2">
            {[
              ["/domains", "Domains"],
              ["/pricing", "Pricing"],
              ["/contact", "Support"],
            ].map(([href, label]) => (
              <Link key={href} href={href} tabIndex={open ? 0 : -1} className="block rounded-xl px-3 py-3 font-semibold text-heading hover:bg-white/5">
                {label}
              </Link>
            ))}
          </div>
        </nav>

        <div className="grid grid-cols-2 gap-2 border-t border-white/10 p-4">
          <Link href="/account" tabIndex={open ? 0 : -1} className="btn btn-ghost !rounded-full text-sm [clip-path:none]">Log in</Link>
          <Link href="/pricing" tabIndex={open ? 0 : -1} className="btn btn-primary !rounded-full text-sm [clip-path:none]">Get started</Link>
        </div>
      </aside>
    </div>
  );

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-heading lg:hidden"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
          <path d="M4 7h16M4 12h10M4 17h16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      {mounted ? createPortal(drawer, document.body) : null}
    </>
  );
}
