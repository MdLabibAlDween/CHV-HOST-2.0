import Link from "next/link";
import { requireAdmin } from "@/lib/admin-auth";
import { getContent } from "@/lib/content";
import { PageHead } from "../../ui";
import { CONTENT_PAGES } from "./shared";

export default async function ContentOverview() {
  // the layout's check runs in parallel with this page, so check here before loading any data
  await requireAdmin();
  const c = await getContent();
  const counts: Record<string, string> = {
    "/admin/content/services": `${Object.keys(c.services ?? {}).length} page${Object.keys(c.services ?? {}).length === 1 ? "" : "s"} customised`,
    "/admin/content/faq": `${c.faq.length} questions`,
    "/admin/content/reviews": `${c.reviews.filter((r) => r.approved).length} shown of ${c.reviews.length}`,
    "/admin/content/legal": `${[c.legal.terms, c.legal.privacy, c.legal.refund].filter((t) => t.trim()).length} of 3 written`,
    "/admin/content/settings": c.announcement.enabled ? "Announcement bar on" : "Announcement bar off",
  };
  return (
    <div className="max-w-5xl space-y-8">
      <PageHead title="Content" sub="Every text on the website. Each page saves only its own section, and changes go live as soon as you save. Plans and prices come from WHMCS." />
      <div className="grid gap-4 sm:grid-cols-2">
        {CONTENT_PAGES.map((p) => (
          <Link key={p.href} href={p.href} className="group rounded-2xl border border-white/10 bg-surface p-5 transition hover:-translate-y-0.5 hover:border-primary/40">
            <p className="flex items-center justify-between font-semibold text-heading">
              {p.label}
              <span className="text-accent transition group-hover:translate-x-0.5" aria-hidden>
                →
              </span>
            </p>
            <p className="mt-1 text-sm text-ink-dim">{p.desc}</p>
            {counts[p.href] ? <p className="mt-3 text-xs font-medium text-ink">{counts[p.href]}</p> : null}
          </Link>
        ))}
      </div>
    </div>
  );
}
