import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { unstable_cache } from "next/cache";
import { whmcs, whmcsConfigured } from "./whmcs";
import { seedCatalog } from "./seed-catalog";
import { getContent } from "./content";
import { CYCLES, type Catalog, type Currency, type Cycle, type Price, type Product } from "./types";

const SETUP_KEY: Record<Cycle, string> = {
  monthly: "msetupfee",
  quarterly: "qsetupfee",
  semiannually: "ssetupfee",
  annually: "asetupfee",
  biennially: "bsetupfee",
  triennially: "tsetupfee",
};

interface RawProduct {
  pid: number | string;
  gid: number | string;
  name: string;
  description?: string;
  paytype?: string;
  type?: string;
  module?: string;
  stockcontrol?: string | boolean;
  stocklevel?: number | string;
  hidden?: number | string | boolean;
  pricing?: Record<string, Record<string, string>>;
  customfields?: { customfield?: { id: number | string; name: string; required?: string }[] | { id: number | string; name: string; required?: string } };
}

interface RawCurrency {
  id: number | string;
  code: string;
  prefix: string;
  suffix: string;
  rate?: number | string;
}

function features(description = ""): string[] {
  return description
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(li|p|div)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 10);
}

function mapProduct(raw: RawProduct): Product {
  const pricing: Product["pricing"] = {};
  for (const [code, row] of Object.entries(raw.pricing ?? {})) {
    const out: Partial<Record<Cycle, Price>> = {};
    for (const cycle of CYCLES) {
      const amount = parseFloat(row[cycle]);
      if (Number.isFinite(amount) && amount >= 0) out[cycle] = { amount, setup: Math.max(0, parseFloat(row[SETUP_KEY[cycle]]) || 0) };
    }
    if (raw.paytype === "free") out.monthly = { amount: 0, setup: 0 };
    pricing[code] = out;
  }
  const stock = raw.stockcontrol === true || raw.stockcontrol === "true" || raw.stockcontrol === "1";
  return {
    pid: Number(raw.pid),
    gid: Number(raw.gid),
    name: raw.name,
    features: features(raw.description),
    pricing,
    hidden: raw.hidden === true || raw.hidden === 1 || raw.hidden === "1",
    outOfStock: stock && Number(raw.stocklevel) <= 0,
    type: raw.type ? String(raw.type) : undefined,
    module: raw.module ? String(raw.module) : "",
    fields: (() => {
      const cf = raw.customfields?.customfield;
      const list = Array.isArray(cf) ? cf : cf ? [cf] : [];
      return list
        .map((c) => ({ id: Number(c.id), name: String(c.name ?? "").trim(), required: Boolean(c.required) }))
        .filter((c) => c.id > 0 && c.name);
    })(),
  };
}

/** Production must never show sample prices. Only the demo flag enables the seed fallback there. */
const demoAllowed = () => process.env.ALLOW_DEMO_BACKEND === "true";

function productionFallback(error: string): Catalog {
  // Keep currency metadata (BDT comes from the live settings) but no products:
  // an empty page is safer than a made-up price.
  return {
    source: "seed",
    fetchedAt: new Date().toISOString(),
    currencies: seedCatalog.currencies,
    products: [],
    error,
  };
}

async function loadFromWhmcs(): Promise<Catalog> {
  const [prod, cur] = await Promise.all([
    whmcs<{ products?: { product?: RawProduct[] } }>("GetProducts", {}, { timeoutMs: 30_000 }),
    whmcs<{ currencies?: { currency?: RawCurrency[] } }>("GetCurrencies", {}, { timeoutMs: 30_000 }),
  ]);
  const currencies: Currency[] = (cur.currencies?.currency ?? []).map((c) => ({
    id: Number(c.id),
    code: c.code,
    prefix: c.prefix,
    suffix: c.suffix,
    rate: Number(c.rate) > 0 ? Number(c.rate) : undefined,
  }));
  return {
    source: "whmcs",
    fetchedAt: new Date().toISOString(),
    currencies,
    products: (prod.products?.product ?? []).map(mapProduct),
  };
}

/**
 * Last catalog that loaded from WHMCS, kept on disk (data/ survives deploys). If a sync fails
 * because WHMCS is busy for a moment, visitors keep seeing real plans and prices instead of
 * an empty page for the next 15 minutes.
 */
const LAST_GOOD_FILE = path.join(process.cwd(), "data", "catalog-last-good.json");

async function saveLastGood(c: Catalog) {
  try {
    await fs.mkdir(path.dirname(LAST_GOOD_FILE), { recursive: true });
    const tmp = `${LAST_GOOD_FILE}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(c), "utf8");
    await fs.rename(tmp, LAST_GOOD_FILE);
  } catch (e) {
    console.error("Could not save catalog copy:", (e as Error).message);
  }
}

async function readLastGood(): Promise<Catalog | null> {
  try {
    const c = JSON.parse(await fs.readFile(LAST_GOOD_FILE, "utf8")) as Catalog;
    // only a copy in the current format (with product type/module), so servers keep their setup step
    return c.source === "whmcs" && Array.isArray(c.products) && c.products.length && "module" in c.products[0] ? c : null;
  } catch {
    return null;
  }
}

/** Raw catalog, cached 15 minutes. `revalidateTag("catalog")` forces a sync. */
export const getRawCatalog = unstable_cache(
  async (): Promise<Catalog> => {
    if (!whmcsConfigured()) {
      if (process.env.NODE_ENV === "production" && !demoAllowed()) {
        return productionFallback("WHMCS API credentials are not configured");
      }
      return seedCatalog;
    }
    try {
      const fresh = await loadFromWhmcs();
      if (fresh.products.length) await saveLastGood(fresh);
      return fresh;
    } catch (e) {
      const message = (e as Error).message;
      console.error("WHMCS catalog sync failed:", message);
      const last = await readLastGood();
      if (last) return { ...last, error: `${message} (showing prices from ${last.fetchedAt})` };
      if (process.env.NODE_ENV === "production" && !demoAllowed()) return productionFallback(message);
      return { ...seedCatalog, error: message };
    }
  },
  // bump when the Product shape changes, so an older cached copy is never reused
  ["whmcs-catalog-v3"],
  // one GetProducts call a minute at most, so WHMCS edits show on the site within about a minute
  { revalidate: 60, tags: ["catalog"] },
);

/** Catalog with admin overlays (badge, tagline, hidden) applied. */
export async function getCatalog(): Promise<Catalog> {
  const [raw, content] = await Promise.all([getRawCatalog(), getContent()]);
  const products = raw.products
    .map((p) => {
      const o = content.products[String(p.pid)] ?? {};
      return { ...p, badge: o.badge || p.badge, tagline: o.tagline || p.tagline, hidden: Boolean(p.hidden || o.hidden) };
    })
    .filter((p) => !p.hidden && !(content.hiddenPlans ?? []).includes(p.pid));
  return { ...raw, products };
}

export async function getProductsForPage(slug: string) {
  const [catalog, content] = await Promise.all([getCatalog(), getContent()]);
  const gids = content.groupMap[slug] ?? [];
  return {
    catalog,
    products: catalog.products.filter((p) => gids.includes(p.gid)),
  };
}
