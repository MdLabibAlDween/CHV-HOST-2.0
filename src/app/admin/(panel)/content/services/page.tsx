import { requireAdmin } from "@/lib/admin-auth";
import { getContent } from "@/lib/content";
import { SERVICES, servicesWith } from "@/lib/services";
import { Card, Field, PageHead } from "../../../ui";
import { ContentTabs, SectionForm } from "../shared";

export default async function ServiceContent({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireAdmin();
  const [c, { saved }] = await Promise.all([getContent(), searchParams]);
  const current = servicesWith(c.services);
  const menus = [...new Set(SERVICES.map((s) => s.menu))];
  return (
    <div className="max-w-5xl space-y-6">
      <PageHead title="Service pages" sub="The text on each product page and in the menus. Plans and prices on these pages come from WHMCS. Clear a field to go back to the original text." />
      <ContentTabs current="/admin/content/services" />
      <SectionForm section="services" back="/admin/content/services" saved={Boolean(saved)}>
        {menus.map((menu) => (
          <div key={menu} className="space-y-3">
            <h2 className="pt-2 text-xs font-semibold tracking-[0.18em] text-ink-dim uppercase">{menu}</h2>
            {current
              .filter((s) => s.menu === menu)
              .map((s) => {
                const custom = Boolean(c.services?.[s.slug]);
                return (
                  <details key={s.slug} className="group rounded-2xl border border-white/10 bg-surface open:border-primary/30">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
                      <span>
                        <span className="font-semibold text-heading">{s.title}</span>
                        <span className="ml-2 text-xs text-ink-dim">/{s.slug}</span>
                        {custom ? <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 text-[11px] font-semibold text-accent">edited</span> : null}
                      </span>
                      <span className="text-ink-dim transition group-open:rotate-90" aria-hidden>
                        ›
                      </span>
                    </summary>
                    <div className="border-t border-white/10 p-5">
                      <Card>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <Field name={`svc.${s.slug}.title`} label="Name (menus and page title)" value={s.title} />
                          <Field name={`svc.${s.slug}.short`} label="Short line (under the name in menus)" value={s.short} />
                          <div className="sm:col-span-2">
                            <Field name={`svc.${s.slug}.headline`} label="Page headline" value={s.headline} />
                          </div>
                          <div className="sm:col-span-2">
                            <Field name={`svc.${s.slug}.intro`} label="Intro paragraph" value={s.intro} area />
                          </div>
                          <div className="sm:col-span-2">
                            <Field name={`svc.${s.slug}.points`} label="Feature points" value={s.points.join("\n")} area rows={6} hint="One per line, up to 10." />
                          </div>
                        </div>
                        <a href={`/${s.slug}`} target="_blank" rel="noopener" className="mt-4 inline-block text-sm font-semibold text-accent hover:underline">
                          View /{s.slug} ↗
                        </a>
                      </Card>
                    </div>
                  </details>
                );
              })}
          </div>
        ))}
      </SectionForm>
    </div>
  );
}
