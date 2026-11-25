"use client";

import Link from "next/link";
import { useState } from "react";
import { PlanGrid } from "./PlanGrid";
import type { Currency, Product } from "@/lib/types";

export interface PlanGroup {
  slug: string;
  title: string;
  short: string;
  /** top-level family: Hosting, VPS & RDP or Servers */
  menu: string;
  products: Product[];
}

const pill = (on: boolean) =>
  `rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition sm:px-6 sm:py-2.5 ${
    on ? "bg-linear-to-r from-primary to-secondary text-white shadow-lg shadow-primary/30" : "text-ink-dim hover:text-heading"
  }`;

/** Every WHMCS product group, grouped by family, without leaving the home page. */
export function PlanTabs({ groups, currencies }: { groups: PlanGroup[]; currencies: Currency[] }) {
  const menus = [...new Set(groups.map((g) => g.menu))];
  const [menu, setMenu] = useState(menus[0]);
  const activeMenu = menus.includes(menu) ? menu : menus[0];
  const inMenu = groups.filter((g) => g.menu === activeMenu);
  const [active, setActive] = useState(inMenu[0]?.slug);
  const group = inMenu.find((g) => g.slug === active) ?? inMenu[0];
  if (!group) return null;

  const pickMenu = (m: string) => {
    setMenu(m);
    setActive(groups.find((g) => g.menu === m)?.slug ?? "");
  };

  return (
    <div>
      <div className="mb-8 space-y-3">
        {menus.length > 1 ? (
          <div className="mx-auto flex w-max max-w-full flex-wrap justify-center gap-1 rounded-full border border-line bg-surface-2 p-1" role="tablist" aria-label="Product family">
            {menus.map((m) => (
              <button key={m} role="tab" aria-selected={m === activeMenu} onClick={() => pickMenu(m)} className={pill(m === activeMenu)}>
                {m}
              </button>
            ))}
          </div>
        ) : null}
        {inMenu.length > 1 ? (
          <div className="mx-auto flex max-w-full flex-wrap justify-center gap-1.5" role="tablist" aria-label={`${activeMenu} type`}>
            {inMenu.map((g) => {
              const on = g.slug === group.slug;
              return (
                <button
                  key={g.slug}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setActive(g.slug)}
                  className={`rounded-full border px-4 py-1.5 text-sm font-medium whitespace-nowrap transition ${
                    on ? "border-primary/60 bg-primary/15 text-heading" : "border-line text-ink-dim hover:text-heading"
                  }`}
                >
                  {g.title}
                </button>
              );
            })}
          </div>
        ) : null}
        <p className="text-center text-sm text-ink-dim">{group.short}</p>
      </div>

      <div key={group.slug}>
        <PlanGrid products={group.products} currencies={currencies} />
      </div>

      <p className="mt-8 text-center">
        <Link href={`/${group.slug}`} className="text-sm font-medium text-accent hover:underline">
          See everything included in {group.title} →
        </Link>
      </p>
    </div>
  );
}
