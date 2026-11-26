import net from "node:net";
import { NextResponse, type NextRequest } from "next/server";
import { whmcs, whmcsConfigured } from "@/lib/whmcs";
import { allow, clientIp } from "@/lib/rate-limit";
import { getRawCatalog } from "@/lib/catalog";

export const dynamic = "force-dynamic";

const DOMAIN = /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** Registry RDAP endpoints for the TLDs WHMCS's WHOIS client cannot read from this host. */
const RDAP: Record<string, string> = {
  info: "https://rdap.identitydigital.services/rdap/domain/",
  shop: "https://rdap.gmoregistry.net/rdap/domain/",
  store: "https://rdap.radix.host/rdap/domain/",
  tech: "https://rdap.radix.host/rdap/domain/",
};

const tldOf = (domain: string) => domain.slice(domain.lastIndexOf(".") + 1);

/** Minimal WHOIS client: connect, ask, read until close (used where RDAP is unavailable, e.g. .co). */
function whois(domain: string, server: string, timeoutMs: number): Promise<string | null> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: server, port: 43 });
    let data = "";
    let settled = false;
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(value);
    };
    socket.setEncoding("utf8");
    socket.setTimeout(timeoutMs, () => finish(null));
    socket.on("connect", () => socket.write(`${domain}\r\n`));
    socket.on("data", (chunk) => {
      data += chunk;
      if (data.length > 64 * 1024) finish(data);
    });
    socket.on("end", () => finish(data));
    socket.on("error", () => finish(null));
  });
}

/** Ask the registry directly; null means "could not determine" and lets WHMCS try. */
async function registryStatus(domain: string): Promise<"available" | "unavailable" | null> {
  const tld = tldOf(domain);
  const base = RDAP[tld];
  if (base) {
    try {
      const res = await fetch(base + encodeURIComponent(domain), {
        headers: { accept: "application/rdap+json, application/json" },
        signal: AbortSignal.timeout(8_000),
        cache: "no-store",
      });
      if (res.status === 404) return "available";
      if (res.ok) return "unavailable";
    } catch {
      // fall through to WHMCS
    }
    return null;
  }
  if (tld === "co") {
    const reply = await whois(domain, "whois.registry.co", 6_000);
    if (reply) {
      if (/domain not found|queried object does not exist|no match/i.test(reply)) return "available";
      if (/^domain name\s*:/im.test(reply)) return "unavailable";
    }
  }
  return null;
}

type TldRow = { register?: Record<string, string>; renew?: Record<string, string>; transfer?: Record<string, string> };

/** 1-year BDT register, renew and transfer price for the domain's extension, from WHMCS (cached 1 hour). Null when not sold. */
async function tldPrices(domain: string): Promise<{ price: number | null; renew: number | null; transfer: number | null }> {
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
    return { price: num(row?.register?.["1"]), renew: num(row?.renew?.["1"]), transfer: num(row?.transfer?.["1"]) };
  } catch {
    return { price: null, renew: null, transfer: null };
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
  const [prices, direct] = await Promise.all([tldPrices(domain), registryStatus(domain)]);
  if (direct) return NextResponse.json({ domain, status: direct, ...prices });
  // WHMCS reports every name in these extensions as taken, so never fall back to it:
  // if the registry did not answer, let staff confirm instead of showing a false "taken"
  if ((tldOf(domain) in RDAP || tldOf(domain) === "co") && prices.price != null) {
    return NextResponse.json({ domain, status: "unknown", ...prices });
  }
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
