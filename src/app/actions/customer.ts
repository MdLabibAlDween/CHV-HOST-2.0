"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { backend, BackendError } from "@/lib/backend";
import { clearCart, DOMAIN_RE, priceCart, readCart, writeCart } from "@/lib/cart";
import { endCustomerSession, getCustomer, requireCustomer, safeNext, startCustomerSession } from "@/lib/session";
import { allow, clientIp } from "@/lib/rate-limit";

export type FormState = { error?: string; ok?: string } | null;

const ip = async () => clientIp(await headers());
const field = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function friendly(e: unknown): string {
  if (e instanceof BackendError) return e.userMessage;
  console.error(e);
  return "Something went wrong on our side. Please try again in a minute.";
}

/* ---------- accounts ---------- */

export async function loginAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!allow(`login:${await ip()}`, 8, 15 * 60_000)) return { error: "Too many attempts. Please wait 15 minutes." };
  const email = field(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  let result;
  try {
    result = await backend().login(email, password);
  } catch (e) {
    return { error: friendly(e) };
  }
  if (!result) return { error: "Wrong email or password." };
  await startCustomerSession(result, form.get("remember") === "on");
  redirect(safeNext(form.get("next")));
}

const registerSchema = z
  .object({
    firstname: z.string().min(1, "Enter your first name").max(50),
    lastname: z.string().min(1, "Enter your last name").max(50),
    email: z.string().email("Enter a valid email").max(150),
    phonenumber: z.string().regex(/^\+?[0-9 ()-]{7,20}$/, "Enter a valid phone number"),
    address1: z.string().min(3, "Enter your address").max(150),
    city: z.string().min(2, "Enter your city").max(60),
    state: z.string().min(2, "Choose your division").max(60),
    postcode: z.string().min(3, "Enter your postcode").max(12),
    password: z.string().min(8, "Use at least 8 characters for your password").max(100),
    confirm: z.string(),
    terms: z.literal("on", { message: "Please accept the terms of service" }),
  })
  .refine((d) => d.password === d.confirm, { message: "The two passwords do not match", path: ["confirm"] });

export async function registerAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!allow(`register:${await ip()}`, 5, 60 * 60_000)) return { error: "Too many sign-ups from this network. Please try later." };
  if (field(form, "website")) return { error: "Please try again." }; // honeypot
  const parsed = registerSchema.safeParse(Object.fromEntries([...form.entries()].map(([k, v]) => [k, typeof v === "string" ? v.trim() : v])));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const { confirm: _c, terms: _t, ...data } = parsed.data;
  void _c;
  void _t;
  let result;
  try {
    result = await backend().register({ ...data, email: data.email.toLowerCase(), country: "BD" });
  } catch (e) {
    return { error: friendly(e) };
  }
  await startCustomerSession(result, true);
  redirect(safeNext(form.get("next")));
}

export async function logoutAction() {
  await endCustomerSession();
  redirect("/");
}

/* ---------- cart ---------- */

export async function removeCartItemAction(form: FormData) {
  const cart = await readCart();
  cart.items = cart.items.filter((i) => i.id !== field(form, "id"));
  await writeCart(cart);
}

export async function setCartDomainAction(_prev: FormState, form: FormData): Promise<FormState> {
  const domain = field(form, "domain").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "");
  if (domain && !DOMAIN_RE.test(domain)) return { error: "Enter a valid domain like yourname.com" };
  const cart = await readCart();
  const item = cart.items.find((i) => i.id === field(form, "id"));
  if (item?.kind === "product") item.domain = domain || undefined;
  await writeCart(cart);
  return { ok: domain ? "Saved" : "Removed" };
}

export async function setCycleAction(form: FormData) {
  const cart = await readCart();
  const item = cart.items.find((i) => i.id === field(form, "id"));
  const cycle = field(form, "cycle");
  if (item?.kind === "product" && ["monthly", "quarterly", "semiannually", "annually", "biennially", "triennially"].includes(cycle)) {
    item.cycle = cycle as typeof item.cycle;
    await writeCart(cart);
  }
}

export async function setPromoAction(form: FormData) {
  const cart = await readCart();
  const code = field(form, "promo").toUpperCase().slice(0, 40);
  cart.promo = /^[A-Z0-9_-]*$/.test(code) && code ? code : undefined;
  await writeCart(cart);
}

/* ---------- checkout ---------- */

export async function placeOrderAction(_prev: FormState, form: FormData): Promise<FormState> {
  const customer = await getCustomer();
  if (!customer) return { error: "Please log in or create an account first." };
  if (!allow(`order:${customer.clientId}`, 10, 60 * 60_000)) return { error: "Too many orders in a short time. Please contact support." };
  if (form.get("terms") !== "on") return { error: "Please accept the terms of service." };

  const priced = await priceCart(await readCart());
  if (!priced.valid) return { error: "Your cart has an item that can't be ordered. Please review it." };

  const b = backend();
  const methods = await b.paymentMethods();
  const paymentMethod = field(form, "payment");
  if (!methods.some((m) => m.module === paymentMethod)) return { error: "Choose a payment method." };

  let result;
  try {
    result = await b.addOrder({
      clientId: customer.clientId,
      currencyCode: priced.currency.code,
      paymentMethod,
      promoCode: priced.cart.promo,
      products: priced.cart.items.flatMap((i) => (i.kind === "product" ? [{ pid: i.pid, cycle: i.cycle, domain: i.domain }] : [])),
      domains: priced.cart.items.flatMap((i) => (i.kind === "domain" ? [{ domain: i.domain, type: i.type, years: i.years }] : [])),
    });
  } catch (e) {
    return { error: friendly(e) };
  }
  await clearCart();
  redirect(result.invoiceId ? `/account/invoices/${result.invoiceId}?new=1` : "/account?ordered=1");
}

/* ---------- support ---------- */

export async function openTicketAction(_prev: FormState, form: FormData): Promise<FormState> {
  const customer = await requireCustomer("/account/tickets");
  if (!allow(`ticket:${customer.clientId}`, 10, 60 * 60_000)) return { error: "Too many tickets. Please wait a little." };
  const subject = field(form, "subject");
  const message = field(form, "message");
  const dept = Number(field(form, "dept"));
  if (subject.length < 3 || message.length < 10) return { error: "Please add a subject and a short description (10+ characters)." };
  try {
    const { tid } = await backend().openTicket(customer.clientId, dept, subject.slice(0, 200), message.slice(0, 10000));
    revalidatePath("/account/tickets");
    return { ok: `Ticket #${tid} opened. We will reply by email.` };
  } catch (e) {
    return { error: friendly(e) };
  }
}
