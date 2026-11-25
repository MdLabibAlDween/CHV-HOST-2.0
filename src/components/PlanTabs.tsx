"use client";

import Link from "next/link";
import { useState } from "react";
import { PlanGrid } from "./PlanGrid";
import type { Currency, Product } from "@/lib/types";

export interface PlanGroup {
  slug: string;
  title: string;
  short: string;
  products: Product[];
}

/** Switch between hosting families without leaving the home page. */
export function PlanTabs({ groups, currencies }: { groups: PlanGroup[]; currencies: Currency[] }) {
  const [active, setActive] = useState(groups[0]?.slug);
  const group = groups.find((g) => g.slug === active) ?? groups[0];
  if (!group) return null;
  return (
    <div>
      {/* one row of pills on desktop; on phones they wrap onto more lines when needed */}
      <div className="mb-8">
        <div
          className="mx-auto flex max-w-full flex-wrap justify-center gap-1.5 rounded-3xl border border-line bg-surface-2 p-1.5 shadow-[0_15px_40px_-25px_rgba(0,0,0,0.8)] sm:w-max sm:flex-nowrap sm:gap-1 sm:rounded-full"
          role="tablist"
          aria-label="Hosting type"
        >
          {groups.map((g) => {
            const on = g.slug === group.slug;
            return (
              <button
                key={g.slug}
                role="tab"
                aria-selected={on}
                onClick={() => setActive(g.slug)}
                className={`rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition sm:px-6 sm:py-2.5 ${
                  on ? "bg-linear-to-r from-primary to-secondary text-white shadow-lg shadow-primary/30" : "text-ink-dim hover:text-heading"
                }`}
              >
                {g.title}
              </button>
            );
          })}
        </div>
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
