import type { Metadata } from "next";
import { requireCustomer } from "@/lib/session";
import { logoutAction } from "@/app/actions/customer";
import { NavLink } from "@/components/NavLink";

export const metadata: Metadata = { title: "My account", robots: { index: false } };
export const dynamic = "force-dynamic";

const NAV = [
  ["/account", "Dashboard", "M3 12 12 4l9 8M5 10v10h14V10"],
  ["/account/services", "Services", "M4 5h16v5H4zM4 14h16v5H4zM8 7.5h.01M8 16.5h.01"],
  ["/account/domains", "Domains", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"],
  ["/account/invoices", "Invoices", "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"],
  ["/account/tickets", "Support", "M4 5h16v11H8l-4 4zM8 9h8M8 12h5"],
  ["/account/users", "Users", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M18 14a6 6 0 0 1 4 7"],
  ["/account/profile", "Profile & security", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0"],
] as const;

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const customer = await requireCustomer("/account");
  const initial = customer.name.trim().charAt(0).toUpperCase() || "C";
  return (
    <div className="relative">
      <div className="glow-brand pointer-events-none absolute -top-40 left-0 h-80 w-96 max-w-[70vw] opacity-60" aria-hidden />
      <div className="relative mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:pt-14">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[240px_minmax(0,1fr)]">
          <aside className="min-w-0 lg:sticky lg:top-28 lg:h-fit">
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-surface p-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-primary to-secondary font-bold text-white">
                {initial}
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] tracking-widest text-ink-dim uppercase">Signed in as</span>
                <span className="block truncate font-semibold text-heading">{customer.name}</span>
              </span>
            </div>
            <nav className="mt-4 flex gap-1 overflow-x-auto pb-2 lg:flex-col lg:rounded-2xl lg:border lg:border-white/10 lg:bg-surface lg:p-2" aria-label="Account">
              {NAV.map(([href, label, d]) => (
                <NavLink
                  key={href}
                  href={href}
                  exact={href === "/account"}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium whitespace-nowrap text-ink-dim transition hover:bg-white/5 hover:text-heading"
                  activeClassName="bg-primary/15 !text-heading ring-1 ring-primary/30"
                >
                  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d={d} />
                  </svg>
                  {label}
                </NavLink>
              ))}
              <form action={logoutAction} className="hidden lg:mt-1 lg:block lg:border-t lg:border-white/10 lg:pt-1">
                <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-dim transition hover:bg-bad/10 hover:text-bad">
                  <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />
                  </svg>
                  Log out
                </button>
              </form>
            </nav>
          </aside>
          <div className="min-w-0">{children}</div>
        </div>
      </div>
    </div>
  );
}
