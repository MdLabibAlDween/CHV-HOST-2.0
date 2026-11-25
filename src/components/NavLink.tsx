"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** True when `pathname` is `href` or sits under it (exact match only for "/" and "/account"). */
export function isActive(pathname: string, href: string, exact = false) {
  if (exact || href === "/") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function NavLink({
  href,
  className,
  activeClassName,
  exact,
  children,
}: {
  href: string;
  className: string;
  activeClassName: string;
  exact?: boolean;
  children: React.ReactNode;
}) {
  const active = isActive(usePathname() ?? "", href, exact);
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={`${className} ${active ? activeClassName : ""}`}>
      {children}
    </Link>
  );
}

/** Dropdown trigger that lights up while the visitor is on one of its pages. */
export function MenuTrigger({ paths, children }: { paths: string[]; children: React.ReactNode }) {
  const pathname = usePathname() ?? "";
  const active = paths.some((p) => isActive(pathname, p));
  return (
    <button
      className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium whitespace-nowrap transition group-hover/menu:bg-white/5 group-hover/menu:text-heading group-focus-within/menu:text-heading ${
        active ? "bg-white/[0.07] text-heading" : "text-ink-dim"
      }`}
      aria-haspopup="true"
    >
      {children}
    </button>
  );
}
