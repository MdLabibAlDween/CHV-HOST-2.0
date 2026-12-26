import { NextResponse, type NextRequest } from "next/server";
import { whmcs, whmcsConfigured } from "@/lib/whmcs";
import { allow, clientIp } from "@/lib/rate-limit";
import { backend } from "@/lib/backend";
import { registryStatus } from "@/lib/domain-check";
import type { TldPrice } from "@/lib/backend/types";

export const dynamic = "force-dynamic";

const DOMAIN = /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** Availability plus the BDT prices set in WHMCS (Domain Pricing) for one name. */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase().replace(/^www\./, "");
  const domain = q.includes(".") ? q : `${q}.com`;
  if (!DOMAIN.test(domain)) return NextResponse.json({ error: "Please enter a valid domain like yourname.com" }, { status: 400 });

  // one search can check several alternatives, so this allows about ten searches a minute
  if (!allow(`domain:${clientIp(req.headers)}`, 60, 60_000)) {
    return NextResponse.json({ error: "Too many searches. Please wait a minute." }, { status: 429 });
  }
  if (!whmcsConfigured()) {
    return NextResponse.json({ error: "Domain search goes live once the WHMCS API is connected." }, { status: 503 });
  }

  let list: TldPrice[];
  try {
    list = await backend().tldPriceList("BDT");
  } catch {
    return NextResponse.json({ error: "Could not load domain prices right now. Please try again in a minute." }, { status: 502 });
  }
  // longest matching extension wins (.com.bd before .bd)
  const row = list.filter((t) => domain.endsWith(`.${t.tld}`)).sort((a, b) => b.tld.length - a.tld.length)[0];
  if (!row || (row.register == null && row.transfer == null)) {
    return NextResponse.json({ error: "We don't sell this extension yet. Pick one from the price list, or contact us." }, { status: 422 });
  }
  // "shop.name.com" is a subdomain: a registry would call it free, but nobody can register it
  if (domain.slice(0, -(row.tld.length + 1)).includes(".")) {
    return NextResponse.json({ error: `Enter just the domain, like yourname.${row.tld}, without anything in front of it.` }, { status: 400 });
  }

  const prices = { price: row.register, renew: row.renew, transfer: row.transfer, years: row.years };
  const registry = await registryStatus(domain);
  if (registry.status) return NextResponse.json({ domain, status: registry.status, ...prices });
  try {
    const r = await whmcs<{ status: string }>("DomainWhois", { domain });
    if (r.status === "available") return NextResponse.json({ domain, status: "available", ...prices });
    // WHMCS calls free names taken in many extensions: believe it only where there is no registry to ask
    if (!registry.known) return NextResponse.json({ domain, status: "unavailable", ...prices });
  } catch {
    // fall through: staff confirm availability
  }
  return NextResponse.json({ domain, status: "unknown", ...prices });
}
