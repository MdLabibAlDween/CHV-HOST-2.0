import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { getCatalog } from "./catalog";
import { SERVICES } from "./services";
import { seedGroupMap } from "./seed-catalog";
import { backend } from "./backend";
import { CYCLES, CYCLE_LABEL, isServerProduct, type Currency, type Cycle } from "./types";

/**
 * The cart lives in a cookie but only holds ids; every price is recalculated
 * on the server from the WHMCS catalog, so nothing in the cookie can change a price.
 */

const COOKIE = "chv_cart";
export const CART_COUNT_COOKIE = "chv_cart_n";

const productItem = z.object({
  id: z.string().max(12),
  kind: z.literal("product"),
  pid: z.number().int().positive(),
  cycle: z.enum(CYCLES),
  domain: z.string().max(253).optional(),
  /** WHMCS custom field id -> value (e.g. the OS the customer chose) */
  fields: z.record(z.string().regex(/^\d{1,6}$/), z.string().max(120)).optional(),
  /** servers only: hostname the VPS is created with (the root password is asked at checkout, never stored) */
  hostname: z.string().max(253).optional(),
});

/** server1, vps.example.com: letters, digits and hyphens per label, dots between labels */
export const HOSTNAME_RE = /^(?=.{1,253}$)[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)*$/;
const domainItem = z.object({
  id: z.string().max(12),
  kind: z.literal("domain"),
  domain: z.string().max(253),
  type: z.enum(["register", "transfer"]),
  years: z.number().int().min(1).max(10),
  /** id of the hosting item this domain was added for (removed together with it) */
  for: z.string().max(12).optional(),
});
const cartSchema = z.object({
  currency: z.string().max(5),
  promo: z.string().max(40).optional(),
  items: z.array(z.discriminatedUnion("kind", [productItem, domainItem])).max(20),
});

export type Cart = z.infer<typeof cartSchema>;
export type CartItem = Cart["items"][number];

export const DOMAIN_RE = /^(?=.{3,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

export async function readCart(): Promise<Cart> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (raw) {
    try {
      const parsed = cartSchema.safeParse(JSON.parse(Buffer.from(raw, "base64url").toString()));
      if (parsed.success) return parsed.data;
    } catch {
      /* fall through to empty cart */
    }
  }
  return { currency: "BDT", items: [] };
}

export async function writeCart(cart: Cart) {
  const jar = await cookies();
  const opts = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 14 };
  jar.set(COOKIE, Buffer.from(JSON.stringify(cart)).toString("base64url"), opts);
  jar.set(CART_COUNT_COOKIE, String(cart.items.length), { ...opts, httpOnly: false });
}

export async function clearCart() {
  const jar = await cookies();
  jar.delete(COOKIE);
  jar.delete(CART_COUNT_COOKIE);
}

/** WHMCS product groups the website sells (from the service pages) */
const SOLD_GIDS = SERVICES.flatMap((s) => seedGroupMap[s.slug] ?? []);

/** "OS" reads better as "Operating system" for customers */
export const fieldLabel = (name: string) => (/^os$/i.test(name.trim()) ? "Operating system" : name);

export const newId = () => Math.random().toString(36).slice(2, 10);

export interface PricedLine {
  item: CartItem;
  title: string;
  detail: string;
  price: number | null;
  setup: number;
  /** true when this hosting plan should get a domain */
  wantsDomain: boolean;
  /** custom fields WHMCS asks for on this product, with the customer's answers (OS excluded for servers) */
  fields?: { id: number; name: string; required: boolean; value: string }[];
  /** VPS / RDP / dedicated: set up with OS + hostname here and a root password at checkout */
  server?: { hostname: string; osFieldId?: number; os: string; managed: boolean };
  error?: string;
}

export interface PricedCart {
  cart: Cart;
  currency: Currency;
  lines: PricedLine[];
  subtotal: number;
  hasUnpriced: boolean;
  valid: boolean;
}

export async function priceCart(cart: Cart): Promise<PricedCart> {
  const catalog = await getCatalog();
  const currency =
    catalog.currencies.find((c) => c.code === cart.currency) ?? catalog.currencies.find((c) => c.code === "BDT") ?? catalog.currencies[0];
  const lines: PricedLine[] = [];
  for (const item of cart.items) {
    if (item.kind === "product") {
      // only products from the families the site sells (the three VPS types); old hosting links get refused
      const p = catalog.products.find((x) => x.pid === item.pid && SOLD_GIDS.includes(x.gid));
      const price = p?.pricing[currency.code]?.[item.cycle as Cycle];
      const allFields = (p?.fields ?? []).map((fd) => ({ ...fd, value: (item.fields?.[String(fd.id)] ?? "").trim() }));
      const isServer = p ? isServerProduct(p) : false;
      const osField = isServer ? allFields.find((fd) => /^os$/i.test(fd.name.trim())) : undefined;
      const fields = allFields.filter((fd) => fd !== osField);
      const server = isServer
        ? { hostname: item.hostname ?? "", osFieldId: osField?.id, os: osField?.value ?? "", managed: p?.module === "virtualizor" }
        : undefined;
      const missing = fields.find((fd) => fd.required && !fd.value);
      lines.push({
        item,
        title: p?.name ?? `Product #${item.pid}`,
        detail: `${CYCLE_LABEL[item.cycle as Cycle]} billing${server?.hostname ? ` · ${server.hostname}` : !isServer && item.domain ? ` · ${item.domain}` : ""}`,
        price: price ? price.amount : null,
        setup: price?.setup ?? 0,
        // servers get a hostname, not a domain
        wantsDomain: !isServer,
        fields,
        server,
        // a ৳0 plan would get a ৳0 invoice that WHMCS marks paid at once: never sell it online
        error: !p
          ? "This plan is no longer available."
          : !price
            ? "Not available for this billing cycle."
            : price.amount + (price.setup ?? 0) <= 0
              ? "This plan is priced on request. Please contact sales."
              : server && server.osFieldId && !server.os
                ? "Please choose an operating system below."
                : server && !server.hostname
                  ? "Please choose a hostname for your server below."
                  : missing
                ? `Please choose ${fieldLabel(missing.name).toLowerCase()} below.`
                : undefined,
      });
    } else {
      const tld = item.domain.slice(item.domain.indexOf("."));
      // transfers have their own price in WHMCS (usually 1 year of renewal included)
      const price = await backend().tldPrice(tld, currency.code, item.type);
      lines.push({
        item,
        title: item.domain,
        detail: `Domain ${item.type === "transfer" ? "transfer (EPP code asked at checkout)" : "registration"} · ${item.years} year${item.years > 1 ? "s" : ""}`,
        price: price === null ? null : price * item.years,
        setup: 0,
        wantsDomain: false,
      });
    }
  }
  const subtotal = lines.reduce((a, l) => a + (l.price ?? 0) + l.setup, 0);
  return {
    cart,
    currency,
    lines,
    subtotal,
    hasUnpriced: lines.some((l) => l.item.kind === "domain" && l.price === null),
    valid: lines.length > 0 && lines.every((l) => !l.error),
  };
}

export function money(amount: number, c: Currency) {
  return `${c.prefix}${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}${c.suffix && c.suffix.trim() !== c.code ? c.suffix : ""}`;
}
