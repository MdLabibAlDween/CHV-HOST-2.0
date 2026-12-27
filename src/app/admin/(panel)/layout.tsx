import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { logoutAction } from "../actions";
import { BrandLogo } from "@/components/LogoMark";
import { NavLink } from "@/components/NavLink";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

type NavItem = { href: string; label: string; d: string };
const NAV_GROUPS: { title?: string; items: NavItem[] }[] = [
  {
    items: [{ href: "/admin", label: "Dashboard", d: "M3 12 12 4l9 8M5 10v10h14V10" }],
  },
  {
    title: "WHMCS",
    items: [
      { href: "/admin/whmcs", label: "Overview", d: "M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4h6v4h-6z" },
      { href: "/admin/clients", label: "Clients", d: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87" },
      { href: "/admin/orders", label: "Orders", d: "M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0" },
      { href: "/admin/invoices", label: "Invoices", d: "M4 3h16v18l-3-2-2 2-3-2-3 2-2-2-3 2zM8 8h8M8 12h8M8 16h5" },
      { href: "/admin/services", label: "Services", d: "M4 4h16v6H4zM4 14h16v6H4zM8 7h.01M8 17h.01" },
      { href: "/admin/domains", label: "Domains", d: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" },
      { href: "/admin/tickets", label: "Tickets", d: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" },
      { href: "/admin/products", label: "Products", d: "M21 8l-9-5-9 5 9 5 9-5zM3 8v8l9 5 9-5V8M12 13v8" },
      { href: "/admin/promotions", label: "Promotions", d: "M20 12l-8 8-9-9V4h7l10 8zM7.5 8.5h.01" },
      { href: "/admin/system", label: "System", d: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M14 4v4M8 10v4M16 16v4" },
    ],
  },
  {
    title: "Website",
    items: [
      { href: "/admin/content/home", label: "Home page", d: "M3 11 12 4l9 7M6 10v10h12V10" },
      { href: "/admin/content/services", label: "Service pages", d: "M4 5h16v4H4zM4 11h16v8H4zM8 15h4" },
      { href: "/admin/content/legal", label: "Legal pages", d: "M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6" },
      { href: "/admin/content/faq", label: "FAQ", d: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01" },
      { href: "/admin/content/reviews", label: "Reviews", d: "M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" },
      { href: "/admin/content/settings", label: "Site settings", d: "M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0M14 4v4M8 10v4M16 16v4" },
    ],
  },
  {
    title: "Business",
    items: [
      { href: "/admin/plans", label: "Plan visibility", d: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" },
      { href: "/admin/gateways", label: "Payment gateways", d: "M3 7h18v10H3zM3 11h18M7 15h3M16 15h1" },
      { href: "/admin/payments", label: "Payments ledger", d: "M4 5h16v14H4zM8 9h8M8 13h5" },
      { href: "/admin/leads", label: "Leads", d: "M4 5h16v11H8l-4 4zM8 9h8M8 12h5" },
    ],
  },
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
        <nav className="mt-5 flex gap-1 overflow-x-auto lg:mt-6 lg:flex-1 lg:flex-col lg:overflow-x-visible lg:overflow-y-auto lg:pr-1" aria-label="Admin">
          {NAV_GROUPS.map((g, gi) => (
            <div key={g.title ?? `group-${gi}`} className="contents lg:block">
              {g.title ? <p className="hidden px-3 pt-4 pb-1 text-[10px] font-bold tracking-[0.18em] text-ink-dim uppercase lg:block">{g.title}</p> : null}
              {g.items.map((item) => (
                <NavLink
                  key={item.href}
                  href={item.href}
                  exact={item.href === "/admin"}
                  className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap text-ink-dim transition hover:bg-white/5 hover:text-heading"
                  activeClassName="bg-primary/15 !text-heading ring-1 ring-primary/30"
                >
                  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d={item.d} />
                  </svg>
                  {item.label}
                </NavLink>
              ))}
            </div>
          ))}
          <a href="/" target="_blank" rel="noopener" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium whitespace-nowrap text-ink-dim transition hover:bg-white/5 hover:text-heading">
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
