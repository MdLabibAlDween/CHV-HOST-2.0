import { NextResponse, type NextRequest } from "next/server";
import { redirectTo } from "@/lib/redirect";
import { DOMAIN_RE, newId, readCart, writeCart } from "@/lib/cart";
import { CYCLES, type Cycle } from "@/lib/types";

export const dynamic = "force-dynamic";

/** /cart/add?pid=102&cycle=monthly&currency=BDT  or  /cart/add?domain=name.com&type=register */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const cart = await readCart();
  const currency = q.get("currency");
  if (currency && /^[A-Z]{3}$/.test(currency)) cart.currency = currency;

  const pid = Number(q.get("pid"));
  const domain = (q.get("domain") ?? "").trim().toLowerCase();

  if (cart.items.length < 20) {
    if (Number.isInteger(pid) && pid > 0) {
      const cycle = (CYCLES as readonly string[]).includes(q.get("cycle") ?? "") ? (q.get("cycle") as Cycle) : "monthly";
      cart.items.push({ id: newId(), kind: "product", pid, cycle });
    } else if (DOMAIN_RE.test(domain) && !cart.items.some((i) => i.kind === "domain" && i.domain === domain)) {
      cart.items.push({ id: newId(), kind: "domain", domain, type: q.get("type") === "transfer" ? "transfer" : "register", years: 1 });
    }
  }
  await writeCart(cart);
  return redirectTo("/cart");
}
