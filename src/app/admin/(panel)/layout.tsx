import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { logoutAction } from "../actions";
import { BrandLogo } from "@/components/LogoMark";
import { NavLink } from "@/components/NavLink";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

/** [href, label, icon path]; null starts a group label */
const NAV: ([string, string, string] | [null, string])[] = [
  ["/admin", "Dashboard", "M3 12 12 4l9 8M5 10v10h14V10"],
  [null, "Content"],
  ["/admin/content/home", "Home page", "M3 11 12 4l9 7M6 10v10h12V10"],
  ["/admin/content/services", "Service pages", "M4 5h16v4H4zM4 11h16v8H4zM8 15h4"],
  ["/admin/content/legal", "Legal pages", "M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6"],
  ["/admin/content/faq", "FAQ", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01"],
  ["/admin/content/reviews", "Reviews", "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"],
  ["/admin/content/settings", "Site settings", "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4"],
  [null, "Business"],
  ["/admin/plans", "Plan visibility", "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"],
  ["/admin/payments", "Payments", "M3 7h18v10H3zM3 11h18M7 15h3"],
  ["/admin/leads", "Leads", "M4 5h16v11H8l-4 4zM8 9h8M8 12h5"],
];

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
          {NAV.map(([href, label, d]) =>
            href === null ? (
              <Link key={label} href={label === "Content" ? "/admin/content" : "/admin/payments"} className="hidden px-3 pt-4 pb-1 text-[10px] font-bold tracking-[0.18em] text-ink-dim uppercase hover:text-heading lg:block">
                {label}
              </Link>
            ) : (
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
            ),
          )}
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
