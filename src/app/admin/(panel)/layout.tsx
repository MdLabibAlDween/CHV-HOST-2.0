import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { logoutAction } from "../actions";
import { BrandLogo } from "@/components/LogoMark";
import { NavLink } from "@/components/NavLink";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

const NAV = [
  ["/admin", "Dashboard", "M3 12 12 4l9 8M5 10v10h14V10"],
  ["/admin/content", "Site content", "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"],
  ["/admin/payments", "Payments", "M3 7h18v10H3zM3 11h18M7 15h3"],
  ["/admin/leads", "Leads", "M4 5h16v11H8l-4 4zM8 9h8M8 12h5"],
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const who = await requireAdmin();
  return (
    <div className="min-h-screen bg-page lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="border-b border-white/10 bg-surface/60 p-4 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:border-r lg:border-b-0 lg:p-5">
        <div className="flex items-center justify-between gap-3">
          <Link href="/admin" className="flex items-center gap-2">
            <BrandLogo onDark className="h-10 w-auto" />
            <span className="rounded-full border border-primary/40 bg-primary/15 px-2 py-0.5 text-[10px] font-bold tracking-widest text-accent uppercase">Admin</span>
          </Link>
          <form action={logoutAction} className="lg:hidden">
            <button className="text-xs text-ink-dim hover:text-bad">Sign out</button>
          </form>
        </div>
        <nav className="mt-5 flex gap-1 overflow-x-auto lg:mt-8 lg:flex-col" aria-label="Admin">
          {NAV.map(([href, label, d]) => (
            <NavLink
              key={href}
              href={href}
              exact={href === "/admin"}
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap text-ink-dim transition hover:bg-white/5 hover:text-heading"
              activeClassName="bg-primary/15 !text-heading ring-1 ring-primary/30"
            >
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={d} />
              </svg>
              {label}
            </NavLink>
          ))}
          <a href="/" target="_blank" rel="noopener" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap text-ink-dim transition hover:bg-white/5 hover:text-heading">
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" />
            </svg>
            View site
          </a>
        </nav>
        <div className="mt-auto hidden rounded-2xl border border-white/10 bg-page/60 p-4 text-xs lg:block">
          <p className="text-ink-dim">Signed in as</p>
          <p className="mt-0.5 truncate font-medium text-heading">{who}</p>
          <form action={logoutAction}>
            <button className="mt-3 text-ink-dim hover:text-bad">Sign out</button>
          </form>
        </div>
      </aside>
      <div className="min-w-0 p-4 sm:p-8 lg:p-10">{children}</div>
    </div>
  );
}
