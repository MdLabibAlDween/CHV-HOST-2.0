"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { backend, BackendError } from "@/lib/backend";
import { clearCart, DOMAIN_RE, HOSTNAME_RE, newId, priceCart, readCart, writeCart } from "@/lib/cart";
import { getCatalog } from "@/lib/catalog";
import { isServerProduct } from "@/lib/types";
import { osTemplates, templatesForPlan } from "@/lib/virtualizor";
import { getContent } from "@/lib/content";
import { endCustomerSession, getCustomer, requireCustomer, safeNext, startCustomerSession } from "@/lib/session";
import { allow, clientIp } from "@/lib/rate-limit";
import { logError } from "@/lib/error-log";
import { normalizeBdPhone } from "@/lib/phone";

export type FormState = { error?: string; ok?: string } | null;

const ip = async () => clientIp(await headers());
const field = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

/** WHMCS only accepts BD numbers in local form; normalise +880… before sending. */
const phoneField = z
  .string()
  .trim()
  .max(30, "Enter a valid mobile number like 01712345678")
  .transform((v) => normalizeBdPhone(v) ?? "")
  .refine((v) => v.length > 0, "Enter a valid mobile number like 01712345678");

/** Message for the customer; the technical reason goes to the admin dashboard's error log. */
function friendly(e: unknown, where: string): string {
  if (e instanceof BackendError) {
    // "already exists" and similar are normal answers, not faults worth logging
    if (e.message !== e.userMessage) void logError(where, e.userMessage, e.message);
    return e.userMessage;
  }
  const shown = "Something went wrong on our side. Please try again in a minute.";
  void logError(where, shown, e instanceof Error ? `${e.name}: ${e.message}` : String(e));
  return shown;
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
    return { error: friendly(e, "login") };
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
    phonenumber: phoneField,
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
    return { error: friendly(e, "register") };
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
  const id = field(form, "id");
  // a domain added for a hosting plan goes with it
  cart.items = cart.items.filter((i) => i.id !== id && !(i.kind === "domain" && i.for === id));
  await writeCart(cart);
}

/**
 * Domain for a hosting plan, three ways: register a new one, transfer one in (EPP code at
 * checkout), or use a domain the customer already owns elsewhere (nothing to buy).
 */
export async function chooseHostingDomainAction(_prev: FormState, form: FormData): Promise<FormState> {
  const mode = field(form, "mode");
  if (!["register", "transfer", "existing"].includes(mode)) return { error: "Choose how you want to use a domain." };
  const domain = field(form, "domain").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/.*$/, "");
  if (!DOMAIN_RE.test(domain)) return { error: "Enter a valid domain like yourname.com" };

  const cart = await readCart();
  const item = cart.items.find((i) => i.id === field(form, "id"));
  if (item?.kind !== "product") return { error: "This plan is no longer in your cart." };

  if (mode !== "existing") {
    const tld = domain.slice(domain.indexOf("."));
    const price = await backend().tldPrice(tld, cart.currency || "BDT", mode as "register" | "transfer");
    if (price === null) return { error: `We don't ${mode === "transfer" ? "accept transfers for" : "sell"} ${tld} domains yet. Choose "I already have a domain" or contact us.` };
  }

  // replace whatever domain was picked for this plan before
  cart.items = cart.items.filter((i) => !(i.kind === "domain" && (i.for === item.id || i.domain === domain)));
  item.domain = domain;
  if (mode !== "existing") {
    if (cart.items.length >= 20) return { error: "Your cart is full." };
    cart.items.push({ id: newId(), kind: "domain", domain, type: mode as "register" | "transfer", years: 1, for: item.id });
  }
  await writeCart(cart);
  revalidatePath("/cart");
  return { ok: mode === "register" ? `${domain} added to your order.` : mode === "transfer" ? `Transfer of ${domain} added. We ask for the EPP code at checkout.` : `${domain} will be used for this plan.` };
}

/** Removes the domain chosen for a hosting plan (and a domain bought for it). */
export async function clearHostingDomainAction(form: FormData) {
  const cart = await readCart();
  const item = cart.items.find((i) => i.id === field(form, "id"));
  if (item?.kind !== "product") return;
  cart.items = cart.items.filter((i) => !(i.kind === "domain" && i.for === item.id));
  item.domain = undefined;
  await writeCart(cart);
  revalidatePath("/cart");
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

/**
 * Root password rules: long enough for Linux and Windows (Windows needs upper, lower and a digit),
 * and only characters that are safe for every OS installer and shell.
 */
function rootPasswordProblem(pw: string): string | null {
  if (pw.length < 10 || pw.length > 64) return "the root password must be 10 to 64 characters.";
  if (!/^[A-Za-z0-9!@#%^*_+=.,:-]+$/.test(pw)) return "the root password may only use letters, numbers and ! @ # % ^ * _ + = . , : -";
  if (!/[a-z]/.test(pw) || !/[A-Z]/.test(pw) || !/[0-9]/.test(pw)) return "the root password needs an uppercase letter, a lowercase letter and a number.";
  return null;
}

/** VPS / server setup from the cart: operating system and hostname. */
export async function setServerSetupAction(_prev: FormState, form: FormData): Promise<FormState> {
  const cart = await readCart();
  const item = cart.items.find((i) => i.id === field(form, "id"));
  if (item?.kind !== "product") return { error: "This item is no longer in your cart." };
  const product = (await getCatalog()).products.find((p) => p.pid === item.pid);
  if (!product || !isServerProduct(product)) return { error: "This plan does not need server setup." };

  const hostname = field(form, "hostname").toLowerCase().replace(/^https?:\/\//, "").replace(/\.$/, "");
  if (!HOSTNAME_RE.test(hostname)) return { error: "Use a hostname like server1 or vps.yourdomain.com (letters, numbers, hyphens and dots)." };

  const osField = product.fields?.find((f) => /^os$/i.test(f.name.trim()));
  const fields = { ...(item.fields ?? {}) };
  if (osField) {
    const os = field(form, "os").slice(0, 120);
    const windowsOnly = ((await getContent()).groupMap["windows-rdp"] ?? []).includes(product.gid);
    const templates = templatesForPlan(await osTemplates(), windowsOnly);
    // with the live template list, only accept a real template name (the module needs an exact match)
    if (templates.length ? !templates.some((t) => t.name === os) : !/^[\p{L}\p{N} .,()+_/:-]{2,120}$/u.test(os)) {
      return { error: "Choose an operating system from the list." };
    }
    fields[String(osField.id)] = os;
  }
  item.hostname = hostname;
  item.fields = fields;
  await writeCart(cart);
  // refresh the cart so its "choose an operating system" notice and checkout button update
  revalidatePath("/cart");
  return { ok: "Saved" };
}

/** Answers to WHMCS product custom fields (e.g. the OS), sent with the order. */
export async function setCartFieldsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const cart = await readCart();
  const item = cart.items.find((i) => i.id === field(form, "id"));
  if (item?.kind !== "product") return { error: "This item is no longer in your cart." };
  const values: Record<string, string> = {};
  for (const [k, v] of form.entries()) {
    const m = /^f_(\d{1,6})$/.exec(k);
    const text = typeof v === "string" ? v.replace(/[^\p{L}\p{N} .,()+_/:-]/gu, "").trim().slice(0, 120) : "";
    if (m && text) values[m[1]] = text;
  }
  item.fields = values;
  await writeCart(cart);
  return { ok: "Saved" };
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

/** customers with an order in flight (single server process) */
const placing = new Set<number>();

export async function placeOrderAction(_prev: FormState, form: FormData): Promise<FormState> {
  const customer = await getCustomer();
  if (!customer) return { error: "Please log in or create an account first." };
  if (!allow(`order:${customer.clientId}`, 10, 60 * 60_000)) return { error: "Too many orders in a short time. Please contact support." };
  if (form.get("terms") !== "on") return { error: "Please accept the terms of service." };

  const priced = await priceCart(await readCart());
  if (!priced.valid) return { error: "Your cart has an item that can't be ordered. Please review it." };

  // servers: the root password is typed at checkout and sent straight to WHMCS, never stored
  const rootPasswords = new Map<string, string>();
  for (const l of priced.lines) {
    if (!l.server) continue;
    const pw = String(form.get(`rootpw_${l.item.id}`) ?? "");
    const problem = rootPasswordProblem(pw);
    if (problem) return { error: `${l.title}: ${problem}` };
    rootPasswords.set(l.item.id, pw);
  }

  // domain transfers: the EPP / auth code is typed at checkout, never stored in the cart
  const eppCodes = new Map<string, string>();
  for (const l of priced.lines) {
    if (l.item.kind !== "domain" || l.item.type !== "transfer") continue;
    const code = String(form.get(`epp_${l.item.id}`) ?? "").trim();
    if (code.length < 4 || code.length > 64 || /\s/.test(code)) return { error: `${l.title}: enter the EPP (transfer) code from your current registrar.` };
    eppCodes.set(l.item.id, code);
  }

  const b = backend();
  const methods = await b.paymentMethods();
  const paymentMethod = field(form, "payment");
  if (!methods.some((m) => m.module === paymentMethod)) return { error: "Choose a payment method." };

  // one order at a time per customer: a second click or tab must not create a duplicate order
  if (placing.has(customer.clientId)) return { error: "Your order is already being placed. Please wait a moment, then check Invoices." };
  placing.add(customer.clientId);
  let result;
  try {
    result = await b.addOrder({
      clientId: customer.clientId,
      currencyCode: priced.currency.code,
      paymentMethod,
      promoCode: priced.cart.promo,
      products: priced.lines.flatMap((l) =>
        l.item.kind === "product"
          ? [
              {
                pid: l.item.pid,
                cycle: l.item.cycle,
                // servers have a hostname instead of a domain
                domain: l.server ? undefined : l.item.domain,
                hostname: l.server?.hostname || undefined,
                rootpw: rootPasswords.get(l.item.id),
                // only fields WHMCS defines for this product, never ids from the cookie alone
                customfields: Object.fromEntries([
                  ...(l.fields ?? []).filter((fd) => fd.value).map((fd) => [fd.id, fd.value] as const),
                  ...(l.server?.osFieldId && l.server.os ? [[l.server.osFieldId, l.server.os] as const] : []),
                ]),
              },
            ]
          : [],
      ),
      domains: priced.cart.items.flatMap((i) =>
        i.kind === "domain" ? [{ domain: i.domain, type: i.type, years: i.years, eppcode: eppCodes.get(i.id) }] : [],
      ),
    });
  } catch (e) {
    return { error: friendly(e, "placeOrder") };
  } finally {
    placing.delete(customer.clientId);
  }
  await clearCart();
  redirect(result.invoiceId ? `/account/invoices/${result.invoiceId}?new=1` : "/account?ordered=1");
}

/* ---------- domains ---------- */

/** EPP codes are shown once, so they travel back with the action result instead of the URL. */
export type DomainEppState = { error?: string; code?: string } | null;

function domainIdFrom(form: FormData): number | null {
  const id = Number(field(form, "domain"));
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function updateDomainNameserversAction(_prev: FormState, form: FormData): Promise<FormState> {
  const id = domainIdFrom(form);
  const customer = await requireCustomer(id ? `/account/domains/${id}` : "/account/domains");
  if (!id) return { error: "Domain not found." };
  const ns = [1, 2, 3, 4, 5]
    .map((n) => field(form, `ns${n}`).toLowerCase().replace(/\.$/, ""))
    .filter(Boolean);
  if (ns.length < 2) return { error: "Enter at least two nameservers, like ns1.example.com and ns2.example.com." };
  if (ns.some((n) => !DOMAIN_RE.test(n))) return { error: "Enter nameservers as hostnames, like ns1.example.com (no spaces or IP addresses)." };
  try {
    await backend().updateDomainNameservers(customer.clientId, id, ns);
  } catch (e) {
    return { error: friendly(e, "updateDomainNameservers") };
  }
  revalidatePath(`/account/domains/${id}`);
  return { ok: "Nameservers saved. Changes can take a few hours to spread across the internet." };
}

export async function updateDomainLockAction(_prev: FormState, form: FormData): Promise<FormState> {
  const id = domainIdFrom(form);
  const customer = await requireCustomer(id ? `/account/domains/${id}` : "/account/domains");
  if (!id) return { error: "Domain not found." };
  const locked = field(form, "locked") === "1";
  try {
    await backend().updateDomainLock(customer.clientId, id, locked);
  } catch (e) {
    return { error: friendly(e, "updateDomainLock") };
  }
  revalidatePath(`/account/domains/${id}`);
  return { ok: locked ? "Registrar lock is on. The domain cannot be transferred out without unlocking it first." : "Registrar lock is off. You can now transfer the domain to another registrar." };
}

export async function updateDomainAutoRenewAction(_prev: FormState, form: FormData): Promise<FormState> {
  const id = domainIdFrom(form);
  const customer = await requireCustomer(id ? `/account/domains/${id}` : "/account/domains");
  if (!id) return { error: "Domain not found." };
  const autoRenew = field(form, "autoRenew") === "1";
  try {
    await backend().updateDomainAutoRenew(customer.clientId, id, autoRenew);
  } catch (e) {
    return { error: friendly(e, "updateDomainAutoRenew") };
  }
  revalidatePath(`/account/domains/${id}`);
  return { ok: autoRenew ? "Auto-renew is on. We will invoice you before the domain expires." : "Auto-renew is off. Remember to renew before the expiry date or the domain will lapse." };
}

export async function toggleDomainIdProtectAction(_prev: FormState, form: FormData): Promise<FormState> {
  const id = domainIdFrom(form);
  const customer = await requireCustomer(id ? `/account/domains/${id}` : "/account/domains");
  if (!id) return { error: "Domain not found." };
  const enabled = field(form, "enabled") === "1";
  try {
    await backend().toggleDomainIdProtect(customer.clientId, id, enabled);
  } catch (e) {
    return { error: friendly(e, "toggleDomainIdProtect") };
  }
  revalidatePath(`/account/domains/${id}`);
  return { ok: enabled ? "ID protection is on. Your personal details are hidden from the public WHOIS." : "ID protection is off. Your registrant details may now be visible in the public WHOIS." };
}

export async function requestDomainEppAction(_prev: DomainEppState, form: FormData): Promise<DomainEppState> {
  const id = domainIdFrom(form);
  const customer = await requireCustomer(id ? `/account/domains/${id}` : "/account/domains");
  if (!id) return { error: "Domain not found." };
  if (!allow(`epp:${customer.clientId}`, 5, 60 * 60_000)) return { error: "Too many EPP requests. Please wait a little and check your email." };
  try {
    const code = await backend().domainEpp(customer.clientId, id);
    return code
      ? { code }
      : { code: "" };
  } catch (e) {
    return { error: friendly(e, "domainEpp") };
  }
}

export async function updateDomainContactsAction(_prev: FormState, form: FormData): Promise<FormState> {
  const id = domainIdFrom(form);
  const customer = await requireCustomer(id ? `/account/domains/${id}` : "/account/domains");
  if (!id) return { error: "Domain not found." };
  const type = field(form, "type");
  if (!["registrant", "admin", "technical", "billing"].includes(type)) return { error: "Choose a contact type." };
  const contact = {
    firstName: field(form, "firstName").slice(0, 100),
    lastName: field(form, "lastName").slice(0, 100),
    company: field(form, "company").slice(0, 150),
    email: field(form, "email").slice(0, 150),
    address1: field(form, "address1").slice(0, 150),
    address2: field(form, "address2").slice(0, 150),
    city: field(form, "city").slice(0, 80),
    state: field(form, "state").slice(0, 80),
    postcode: field(form, "postcode").slice(0, 20),
    country: field(form, "country").toUpperCase().slice(0, 2),
    phone: field(form, "phone").slice(0, 30),
  };
  if (!contact.firstName || !contact.lastName || !contact.email || !contact.address1 || !contact.city || !contact.state || !contact.postcode || !contact.country || !contact.phone) {
    return { error: "Fill in all the required contact fields." };
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact.email)) return { error: "Enter a valid email address for this contact." };
  if (!/^[A-Z]{2}$/.test(contact.country)) return { error: "Enter the two-letter country code, like BD for Bangladesh." };
  try {
    await backend().updateDomainContacts(customer.clientId, id, type as "registrant" | "admin" | "technical" | "billing", contact);
  } catch (e) {
    return { error: friendly(e, "updateDomainContacts") };
  }
  revalidatePath(`/account/domains/${id}`);
  return { ok: `${type[0].toUpperCase()}${type.slice(1)} contact details saved.` };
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
    return { error: friendly(e, "openTicket") };
  }
}

export async function replyTicketAction(_prev: FormState, form: FormData): Promise<FormState> {
  const customer = await requireCustomer("/account/tickets");
  if (!allow(`reply:${customer.clientId}`, 30, 60 * 60_000)) return { error: "Too many replies. Please wait a little." };
  const ticketId = Number(field(form, "ticket"));
  const message = field(form, "message");
  if (!Number.isInteger(ticketId) || ticketId <= 0) return { error: "Ticket not found." };
  if (message.length < 2) return { error: "Write a reply first." };
  try {
    await backend().replyTicket(customer.clientId, ticketId, message.slice(0, 10000));
  } catch (e) {
    return { error: friendly(e, "replyTicket") };
  }
  revalidatePath(`/account/tickets/${ticketId}`);
  return { ok: "Reply sent. We will answer here and by email." };
}

export async function closeTicketAction(_prev: FormState, form: FormData): Promise<FormState> {
  const customer = await requireCustomer("/account/tickets");
  const ticketId = Number(field(form, "ticket"));
  if (!Number.isInteger(ticketId) || ticketId <= 0) return { error: "Ticket not found." };
  try {
    await backend().closeTicket(customer.clientId, ticketId);
  } catch (e) {
    return { error: friendly(e, "closeTicket") };
  }
  revalidatePath(`/account/tickets/${ticketId}`);
  revalidatePath("/account/tickets");
  return { ok: "Ticket closed." };
}

/* ---------- profile and password ---------- */

const profileSchema = z.object({
  firstname: z.string().min(1, "Enter your first name").max(50),
  lastname: z.string().min(1, "Enter your last name").max(50),
  phonenumber: phoneField,
  address1: z.string().min(3, "Enter your address").max(150),
  city: z.string().min(2, "Enter your city").max(60),
  state: z.string().min(2, "Choose your division").max(60),
  postcode: z.string().min(3, "Enter your postcode").max(12),
});

export async function updateProfileAction(_prev: FormState, form: FormData): Promise<FormState> {
  const customer = await requireCustomer("/account/profile");
  if (!allow(`profile:${customer.clientId}`, 10, 60 * 60_000)) return { error: "Too many changes. Please wait a little." };
  const parsed = profileSchema.safeParse(Object.fromEntries(Object.keys(profileSchema.shape).map((k) => [k, field(form, k)])));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  try {
    await backend().updateProfile(customer.clientId, parsed.data);
  } catch (e) {
    return { error: friendly(e, "updateProfile") };
  }
  revalidatePath("/account/profile");
  return { ok: "Your details are saved." };
}

export async function changeEmailAction(_prev: FormState, form: FormData): Promise<FormState> {
  const customer = await requireCustomer("/account/profile");
  if (!allow(`email:${customer.clientId}`, 5, 60 * 60_000)) return { error: "Too many tries. Please wait a little." };
  const email = field(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!z.string().email().max(150).safeParse(email).success) return { error: "Enter a valid new email." };
  if (!password) return { error: "Enter your current password." };
  try {
    await backend().changeEmail(customer.clientId, customer.email, password, email);
  } catch (e) {
    return { error: friendly(e, "changeEmail") };
  }
  // keep the visitor signed in with the new email
  await startCustomerSession({ clientId: customer.clientId, email, name: customer.name }, true);
  revalidatePath("/account", "layout");
  return { ok: `Your email is now ${email}. Use it next time you log in.` };
}

export async function changePasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  const customer = await requireCustomer("/account/profile");
  if (!allow(`pass:${customer.clientId}`, 5, 60 * 60_000)) return { error: "Too many tries. Please wait a little." };
  const current = String(form.get("current") ?? "");
  const next = String(form.get("next") ?? "");
  const again = String(form.get("again") ?? "");
  if (!current) return { error: "Enter your current password." };
  if (next.length < 8) return { error: "The new password needs at least 8 characters." };
  if (next !== again) return { error: "The two new passwords do not match." };
  if (next === current) return { error: "Choose a password different from your current one." };
  try {
    await backend().changePassword(customer.clientId, customer.email, current, next);
  } catch (e) {
    return { error: friendly(e, "changePassword") };
  }
  return { ok: "Your password is changed." };
}

const USER_PERMS = ["profile", "contacts", "products", "manageproducts", "productsso", "domains", "managedomains", "invoices", "quotes", "tickets", "affiliates", "emails", "orders"];

export async function inviteUserAction(_prev: FormState, form: FormData): Promise<FormState> {
  const customer = await requireCustomer("/account/users");
  if (!allow(`invite:${customer.clientId}`, 10, 60 * 60_000)) return { error: "Too many invites. Please wait a little." };
  const email = field(form, "email").toLowerCase();
  if (!z.string().email().max(150).safeParse(email).success) return { error: "Enter a valid email." };
  const perms = form.getAll("perm").map(String).filter((p) => USER_PERMS.includes(p));
  if (!perms.length) return { error: "Choose at least one thing they can do." };
  try {
    await backend().inviteUser(customer.clientId, email, perms);
  } catch (e) {
    return { error: friendly(e, "inviteUser") };
  }
  revalidatePath("/account/users");
  return { ok: `Invite sent to ${email}. They get access after accepting it by email.` };
}

export async function removeUserAction(_prev: FormState, form: FormData): Promise<FormState> {
  const customer = await requireCustomer("/account/users");
  const userId = Number(field(form, "user"));
  if (!Number.isInteger(userId) || userId <= 0) return { error: "User not found." };
  try {
    await backend().removeUser(customer.clientId, userId);
  } catch (e) {
    return { error: friendly(e, "removeUser") };
  }
  revalidatePath("/account/users");
  return { ok: "Access removed." };
}

/** Sends the password reset email for the logged-in customer. */
export async function sendResetForMeAction(_prev: FormState): Promise<FormState> {
  const customer = await requireCustomer("/account/profile");
  if (!allow(`reset:${customer.clientId}`, 3, 60 * 60_000)) return { error: "We already sent a few emails. Please check your inbox and spam folder." };
  try {
    await backend().resetPassword(customer.email);
  } catch (e) {
    return { error: friendly(e, "sendResetForMe") };
  }
  return { ok: `We emailed a password reset link to ${customer.email}.` };
}

export async function forgotPasswordAction(_prev: FormState, form: FormData): Promise<FormState> {
  if (!allow(`forgot:${await ip()}`, 5, 60 * 60_000)) return { error: "Too many requests. Please wait an hour or contact support." };
  const email = field(form, "email").toLowerCase();
  if (!z.string().email().max(150).safeParse(email).success) return { error: "Enter the email you signed up with." };
  try {
    await backend().resetPassword(email);
  } catch (e) {
    return { error: friendly(e, "forgotPassword") };
  }
  // same answer whether or not the account exists
  return { ok: "If an account uses this email, a password reset link is on its way. Check your spam folder too." };
}
