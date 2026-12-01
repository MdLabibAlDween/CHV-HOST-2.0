import { requireAdmin } from "@/lib/admin-auth";
import { getRawCatalog } from "@/lib/catalog";
import { getContent } from "@/lib/content";
import { seedGroupMap } from "@/lib/seed-catalog";
import { SERVICES } from "@/lib/services";
import { Card, Notice, PageHead } from "../../ui";
import { setPlanHiddenAction } from "../../actions";

export const dynamic = "force-dynamic";

export default async function PlanVisibility() {
  await requireAdmin();
  const [catalog, content] = await Promise.all([getRawCatalog(), getContent()]);
  const hidden = new Set(content.hiddenPlans ?? []);
  const gids = [...new Set(catalog.products.map((p) => p.gid))].sort((a, b) => a - b);
  const pageOf = (gid: number) => SERVICES.find((s) => (seedGroupMap[s.slug] ?? []).includes(gid));
  const hiddenCount = catalog.products.filter((p) => hidden.has(p.pid) || p.hidden).length;

  return (
    <div className="max-w-5xl space-y-6">
      <PageHead
        title="Plan visibility"
        sub="Every plan from WHMCS is listed here. Hide one to take it off the website and out of the cart; show it to put it back. Changes are live straight away."
      >
        <span className="text-sm text-ink-dim">
          {catalog.products.length - hiddenCount} shown · {hiddenCount} hidden
        </span>
      </PageHead>

      {catalog.products.length === 0 ? <Notice tone="warn">No plans loaded from WHMCS yet. Try again in a minute.</Notice> : null}

      {gids.map((gid) => {
        const page = pageOf(gid);
        return (
          <Card key={gid} title={page ? page.title : `Group ${gid}`} sub={page ? `/${page.slug} · WHMCS group ${gid}` : `WHMCS group ${gid} is not on any page of the website`}>
            <ul className="divide-y divide-white/5">
              {catalog.products
                .filter((p) => p.gid === gid)
                .map((p) => {
                  const off = hidden.has(p.pid);
                  return (
                    <li key={p.pid} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className={`font-medium ${off || p.hidden ? "text-ink-dim line-through" : "text-heading"}`}>
                          {p.name} <span className="text-xs text-ink-dim no-underline">#{p.pid}</span>
                        </p>
                        {p.hidden ? <p className="text-xs text-warn">Hidden in WHMCS itself: untick Hidden on the product in WHMCS to show it</p> : null}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${off ? "bg-warn/15 text-warn" : "bg-good/15 text-good"}`}>
                          {off ? "Hidden" : "Shown"}
                        </span>
                        <form action={setPlanHiddenAction}>
                          <input type="hidden" name="pid" value={p.pid} />
                          <input type="hidden" name="hide" value={off ? "0" : "1"} />
                          <button className="btn btn-ghost border border-white/10 !px-4 !py-1.5 text-sm">{off ? "Show" : "Hide"}</button>
                        </form>
                      </div>
                    </li>
                  );
                })}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
