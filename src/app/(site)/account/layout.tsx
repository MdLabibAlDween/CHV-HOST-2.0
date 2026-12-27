import type { Metadata } from "next";
import { requireCustomer, isImpersonating } from "@/lib/session";
import { currentAdmin } from "@/lib/admin-auth";
import { logoutAction } from "@/app/actions/customer";
import { exitImpersonationAction } from "@/app/admin/whmcs-actions";
import { NavLink } from "@/components/NavLink";

export const metadata: Metadata = { title: "My account", robots: { index: false } };
export const dynamic = "force-dynamic";

type NavItem = [href: string, label: string, d: string];
const NAV_GROUPS: { label?: string; items: NavItem[] }[] = [
  { items: [["/account", "Dashboard", "M3 12 12 4l9 8M5 10v10h14V10"]] },
  {
    label: "Services",
    items: [
      ["/account/services", "Services", "M4 5h16v5H4zM4 14h16v5H4zM8 7.5h.01M8 16.5h.01"],
      ["/account/orders", "Orders", "M8 4h8v3H8zM6 4h12a1 1 0 0 1 1 1v15H5V5a1 1 0 0 1 1-1zM9 11h6M9 15h4"],
      ["/account/domains", "Domains", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"],
    ],
  },
  {
    label: "Billing",
    items: [
      ["/account/invoices", "Invoices", "M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"],
      ["/account/transactions", "Transactions", "M3 7h18v10H3zM3 11h18M7 15h3"],
      ["/account/add-funds", "Add funds", "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v8M8 12h8"],
      ["/account/quotes", "Quotes", "M7 3h10v18l-2-1.5L13 21l-2-1.5L9 21l-2-1.5V3zM9 8h6M9 12h6"],
    ],
  },
  {
    label: "Support",
    items: [
      ["/account/tickets", "Support", "M4 5h16v11H8l-4 4zM8 9h8M8 12h5"],
      ["/account/announcements", "Announcements", "M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1zM14 9a4 4 0 0 1 0 6M17 6a8 8 0 0 1 0 12"],
    ],
  },
  {
    label: "Account",
    items: [
      ["/account/users", "Users", "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M18 14a6 6 0 0 1 4 7"],
      ["/account/contacts", "Contacts", "M4 5h16v14H4zM4 9c2 1.5 4 1.5 6 0s4-1.5 6 0M8 14h.01M12 14h4"],
      ["/account/profile", "Profile & security", "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0"],
    ],
  },
];

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  const customer = await requireCustomer("/account");
  const [admin, acting] = await Promise.all([currentAdmin(), isImpersonating()]);
  const initial = customer.name.trim().charAt(0).toUpperCase() || "C";
  return (
    <div className="relative">
      {admin && acting ? (
        <div className="border-b border-warn/30 bg-warn/10">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-sm sm:px-6">
            <p className="text-ink">
              <span className="font-semibold text-warn">Admin view:</span> you are logged in as {customer.name} ({customer.email}).
            </p>
            <form action={exitImpersonationAction}>
              <input type="hidden" name="clientid" value={customer.clientId} />
              <button className="btn btn-ghost !px-4 !py-1.5 text-xs">Return to admin</button>
            </form>
          </div>
        </div>
      ) : null}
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
              {NAV_GROUPS.map((g, gi) => (
                <div key={g.label ?? `group-${gi}`} className="contents lg:block">
                  {g.label ? <p className="hidden px-3 pt-3 pb-1 text-[10px] font-bold tracking-[0.16em] text-ink-dim/70 uppercase lg:block">{g.label}</p> : null}
                  {g.items.map(([href, label, d]) => (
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
                </div>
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
