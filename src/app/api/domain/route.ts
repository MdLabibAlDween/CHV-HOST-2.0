import { NextResponse, type NextRequest } from "next/server";
import { whmcs, whmcsConfigured } from "@/lib/whmcs";
import { allow, clientIp } from "@/lib/rate-limit";
import { getRawCatalog } from "@/lib/catalog";

export const dynamic = "force-dynamic";

const DOMAIN = /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

type TldRow = { register?: Record<string, string>; renew?: Record<string, string> };

/** 1-year BDT register and renew price for the domain's extension, from WHMCS (cached 1 hour). Null when not sold. */
async function tldPrices(domain: string): Promise<{ price: number | null; renew: number | null }> {
  try {
    const cat = await getRawCatalog();
    const currencyid = cat.currencies.find((c) => c.code === "BDT")?.id;
    const r = await whmcs<{ pricing?: Record<string, TldRow> }>("GetTLDPricing", { currencyid }, { revalidate: 3600, tags: ["catalog"] });
    // longest matching extension wins (.com.bd before .bd)
    const tld = Object.keys(r.pricing ?? {})
      .filter((t) => domain.endsWith(`.${t.replace(/^\./, "")}`))
      .sort((a, b) => b.length - a.length)[0];
    const row = tld ? r.pricing![tld] : undefined;
    const num = (v?: string) => (v !== undefined && Number(v) >= 0 ? Number(v) : null);
    return { price: num(row?.register?.["1"]), renew: num(row?.renew?.["1"]) };
  } catch {
    return { price: null, renew: null };
  }
}

/** True when WHMCS has any pricing row for this extension (so a WHOIS failure is a real outage). */
async function tldSold(domain: string): Promise<boolean> {
  try {
    const r = await whmcs<{ pricing?: Record<string, TldRow> }>("GetTLDPricing", {}, { revalidate: 3600, tags: ["catalog"] });
    return Object.keys(r.pricing ?? {}).some((t) => domain.endsWith(`.${t.replace(/^\./, "")}`));
  } catch {
    return true;
  }
}

export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();
  const domain = q.includes(".") ? q : `${q}.com`;
  if (!DOMAIN.test(domain)) return NextResponse.json({ error: "Please enter a valid domain like yourname.com" }, { status: 400 });

  if (!allow(`domain:${clientIp(req.headers)}`, 20, 60_000)) {
    return NextResponse.json({ error: "Too many searches. Please wait a minute." }, { status: 429 });
  }
  if (!whmcsConfigured()) {
    return NextResponse.json({ error: "Domain search goes live once the WHMCS API is connected." }, { status: 503 });
  }
  const prices = await tldPrices(domain);
  try {
    const r = await whmcs<{ status: string }>("DomainWhois", { domain });
    return NextResponse.json({ domain, status: r.status === "available" ? "available" : "unavailable", ...prices });
  } catch {
    // some registries have no public WHOIS: still sellable when priced, staff confirm availability
    if (prices.price != null) return NextResponse.json({ domain, status: "unknown", ...prices });
    if (prices.price == null && !(await tldSold(domain)))
      return NextResponse.json({ error: "We don't sell this extension yet. Try .com, .net, .xyz or .shop, or contact us." }, { status: 422 });
    return NextResponse.json({ error: "Could not check this domain right now." }, { status: 502 });
  }
}
