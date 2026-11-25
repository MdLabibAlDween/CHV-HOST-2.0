"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

/**
 * "Find your perfect plan": five questions, plain rules, no AI. The answer always says
 * why, and offers the neighbouring plans to compare. Prices come from the live catalog.
 */

export interface FinderPlan {
  pid: number;
  name: string;
  monthly: number;
}
export interface FinderGroup {
  slug: string;
  title: string;
  plans: FinderPlan[];
}

const Q = [
  {
    id: "type",
    q: "What are you building?",
    options: [
      ["blog", "Personal site or blog"],
      ["business", "Business website"],
      ["shop", "Online shop"],
      ["agency", "Sites for my clients"],
      ["app", "App or custom server"],
    ],
  },
  { id: "sites", q: "How many websites?", options: [["1", "Just one"], ["few", "2 to 5"], ["many", "6 or more"]] },
  { id: "traffic", q: "Monthly visitors?", options: [["low", "Under 5,000"], ["mid", "5,000 to 50,000"], ["high", "Over 50,000"]] },
  { id: "budget", q: "Monthly budget?", options: [["s", "Under ৳100"], ["m", "৳100 to ৳300"], ["l", "Over ৳300"]] },
  { id: "bd", q: "Are most visitors in Bangladesh?", options: [["yes", "Yes"], ["no", "No, worldwide"]] },
] as const;

type Answers = Partial<Record<(typeof Q)[number]["id"], string>>;

const BUDGET_MAX: Record<string, number> = { s: 100, m: 300, l: Infinity };

function recommend(a: Answers, groups: FinderGroup[]) {
  const has = (slug: string) => groups.find((g) => g.slug === slug && g.plans.length);
  const reasons: string[] = [];
  let slug = "web-hosting";

  if (a.type === "app") {
    slug = has("bdix-vps") ? "bdix-vps" : "managed-vps";
    reasons.push("Apps and custom software need root access, which a VPS gives you.");
  } else if (a.type === "agency" || a.sites === "many") {
    slug = "reseller-hosting";
    reasons.push(a.type === "agency" ? "Reseller hosting lets you give each client their own cPanel under your brand." : "With 6 or more sites, separate cPanel accounts keep them tidy and isolated.");
  } else if (a.type === "shop" || a.traffic === "high") {
    slug = "turbo-hosting";
    reasons.push(a.type === "shop" ? "Online shops need extra CPU and caching to stay fast at checkout." : "Turbo plans have more CPU and tuned caching for busy sites.");
  } else if (a.bd === "yes") {
    slug = "bdix-hosting";
    reasons.push("BDIX keeps traffic inside Bangladesh, so local visitors load your site faster.");
  } else {
    reasons.push("Standard web hosting covers most websites, with cPanel, LiteSpeed and free SSL.");
  }

  let group = has(slug);
  // shared hosting is never a stand-in for a VPS
  if (!group && a.type === "app") return { vps: slug } as const;
  if (!group) {
    // the ideal category is not sold right now: fall back and say so honestly
    group = has("bdix-hosting") || has("web-hosting") || groups.find((g) => g.plans.length);
    if (!group) return null;
    slug = group.slug;
    reasons.length = 0;
    reasons.push(`${group.title} is our closest plan for this. Ask our team if you need more power.`);
  }
  if (a.bd === "yes" && slug !== "bdix-hosting" && slug !== "bdix-vps") reasons.push("Ask us about a BDIX option if most visitors are local.");

  const plans = [...group.plans].sort((x, y) => x.monthly - y.monthly);
  const sitesIdx = a.sites === "many" ? 2 : a.sites === "few" ? 1 : 0;
  const trafficIdx = a.traffic === "high" ? 2 : a.traffic === "mid" ? 1 : 0;
  let idx = Math.min(plans.length - 1, Math.max(sitesIdx, trafficIdx));
  if (sitesIdx) reasons.push(`It hosts ${a.sites === "many" ? "many" : "several"} websites on one plan.`);
  if (trafficIdx) reasons.push(`It has room for ${a.traffic === "high" ? "high" : "growing"} traffic.`);

  const max = BUDGET_MAX[a.budget ?? "l"];
  if (plans[idx].monthly > max) {
    const fit = plans.map((p, i) => [p, i] as const).filter(([p, i]) => i <= idx && p.monthly <= max).pop();
    if (fit) {
      idx = fit[1];
      reasons.push("We picked the strongest plan inside your budget.");
    } else reasons.push("This is the closest plan; it is a little above the budget you chose.");
  }

  return { group, plan: plans[idx], alternatives: plans.filter((_, i) => i !== idx && Math.abs(i - idx) === 1), reasons };
}

export function PlanFinder({ groups, prefix }: { groups: FinderGroup[]; prefix: string }) {
  const [a, setA] = useState<Answers>({});
  const complete = Q.every((q) => a[q.id]);
  const result = useMemo(() => (complete ? recommend(a, groups) : null), [a, complete, groups]);
  const money = (n: number) => `${prefix}${n.toLocaleString("en-US")}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
      <div className="space-y-6 rounded-3xl border border-white/10 bg-surface p-5 sm:p-8">
        {Q.map((q, n) => (
          <fieldset key={q.id}>
            <legend className="flex items-center gap-2.5 text-sm font-semibold text-heading">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${a[q.id] ? "bg-linear-to-br from-primary to-secondary text-white" : "border border-white/15 text-ink-dim"}`}>
                {n + 1}
              </span>
              {q.q}
            </legend>
            <div className="mt-3 flex flex-wrap gap-2">
              {q.options.map(([v, label]) => {
                const on = a[q.id] === v;
                return (
                  <button
                    key={v}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setA((x) => ({ ...x, [q.id]: v }))}
                    className={`min-h-10 rounded-full border px-4 py-2 text-sm font-medium transition ${
                      on ? "border-primary/60 bg-primary/15 text-heading" : "border-white/10 text-ink-dim hover:border-white/25 hover:text-heading"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="relative overflow-hidden rounded-3xl border border-transparent p-px [background:linear-gradient(140deg,var(--brand-primary),var(--brand-secondary))_border-box] lg:sticky lg:top-28 lg:h-fit" aria-live="polite">
        <div className="relative h-full rounded-[calc(1.5rem-1px)] bg-surface p-6 sm:p-8">
          {result && "vps" in result ? (
            <>
              <p className="text-xs font-semibold tracking-widest text-accent uppercase">We recommend</p>
              <h3 className="mt-2 text-2xl font-extrabold text-heading">A VPS server</h3>
              <p className="mt-3 text-sm text-ink">Apps and custom software need root access and their own resources, which a VPS gives you. Shared hosting would not fit.</p>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                <Link href={`/${result.vps}`} className="btn btn-primary flex-1">See VPS options</Link>
                <Link href="/contact?subject=VPS%20advice" className="btn btn-ghost flex-1">Ask our team</Link>
              </div>
              <button type="button" onClick={() => setA({})} className="mt-4 text-xs text-ink-dim hover:text-heading">Start again</button>
            </>
          ) : result ? (
            <>
              <p className="text-xs font-semibold tracking-widest text-accent uppercase">We recommend</p>
              <h3 className="mt-2 text-2xl font-extrabold text-heading">{result.plan.name}</h3>
              <p className="text-sm text-ink-dim">{result.group.title}</p>
              <p className="mt-4 text-3xl font-extrabold text-heading">
                {money(result.plan.monthly)}
                <span className="text-sm font-medium text-ink-dim">/month</span>
              </p>
              <ul className="mt-5 space-y-2">
                {result.reasons.map((r) => (
                  <li key={r} className="flex items-start gap-2 text-sm text-ink">
                    <svg viewBox="0 0 20 20" className="mt-0.5 h-4 w-4 shrink-0 text-good" aria-hidden>
                      <path d="M5 10.5l3.2 3.2L15 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                    {r}
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                <Link href={`/cart/add?pid=${result.plan.pid}&cycle=monthly&currency=BDT`} className="btn btn-primary flex-1">Order {result.plan.name}</Link>
                <Link href={`/${result.group.slug}`} className="btn btn-ghost flex-1">Compare plans</Link>
              </div>
              {result.alternatives.length ? (
                <p className="mt-5 text-xs text-ink-dim">
                  Also worth a look:{" "}
                  {result.alternatives.map((p, i) => (
                    <span key={p.pid}>
                      {i ? ", " : ""}
                      <Link href={`/cart/add?pid=${p.pid}&cycle=monthly&currency=BDT`} className="text-accent hover:underline">{p.name} ({money(p.monthly)}/mo)</Link>
                    </span>
                  ))}
                </p>
              ) : null}
              <button type="button" onClick={() => setA({})} className="mt-4 text-xs text-ink-dim hover:text-heading">Start again</button>
            </>
          ) : complete ? (
            <p className="text-sm text-ink-dim">No plans are available right now. Please contact our team.</p>
          ) : (
            <div className="flex h-full min-h-56 flex-col items-start justify-center">
              <p className="text-xs font-semibold tracking-widest text-accent uppercase">Your match</p>
              <p className="mt-2 text-xl font-bold text-heading">Answer {Q.length - Object.keys(a).length} more question{Q.length - Object.keys(a).length === 1 ? "" : "s"}</p>
              <p className="mt-2 text-sm text-ink-dim">We match you with a plan using simple rules and tell you exactly why. No sign-up needed.</p>
              <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-linear-to-r from-primary to-secondary transition-all duration-500" style={{ width: `${(Object.keys(a).length / Q.length) * 100}%` }} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
