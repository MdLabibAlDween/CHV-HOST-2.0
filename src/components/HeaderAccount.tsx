"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

function readCookie(name: string) {
  const m = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return m ? decodeURIComponent(m[1]) : null;
}

/** Cart count and account link, read from small non-secret cookies so pages stay cacheable. */
export function HeaderAccount() {
  const pathname = usePathname();
  const [cart, setCart] = useState(0);
  const [name, setName] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => {
      setCart(Number(readCookie("chv_cart_n")) || 0);
      setName(readCookie("chv_name"));
    };
    sync();
    // server actions can change these cookies without a navigation (e.g. sign-up on checkout)
    const t = setInterval(sync, 1500);
    window.addEventListener("focus", sync);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", sync);
    };
  }, [pathname]);

  return (
    <>
      <Link href="/cart" className="relative flex h-10 w-10 items-center justify-center rounded-lg text-ink-dim hover:bg-ink/5 hover:text-heading" aria-label={`Cart, ${cart} item${cart === 1 ? "" : "s"}`}>
        <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden>
          <path d="M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h9.2a1 1 0 0 0 1-.8L20 8H6.2" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="9.5" cy="19.5" r="1.3" fill="currentColor" />
          <circle cx="17" cy="19.5" r="1.3" fill="currentColor" />
        </svg>
        {cart > 0 ? (
          <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-cyan-300 px-1 font-mono text-[11px] font-bold text-navy-950">
            {cart}
          </span>
        ) : null}
      </Link>
      <Link href="/account" className="btn btn-ghost hidden !rounded-full !px-5 !py-2.5 text-sm whitespace-nowrap [clip-path:none] md:inline-flex">
        {name ? `Hi, ${name}` : "Log in"}
      </Link>
    </>
  );
}
