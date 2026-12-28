import "server-only";
import { logError } from "../error-log";
import { isPermissionError, isUnknownOutcome, whmcs, WhmcsError } from "../whmcs";
import { getRawCatalog } from "../catalog";
import { calcGatewayFee, gatewayFeeBase, gatewayFeeTotal, topUpCreditAmount } from "../gateway-fees";
import { resolveGatewayFees } from "../gateway-settings";
import {
  BackendError,
  CREDIT_TOPUP_PREFIX,
  type Announcement,
  type Backend,
  type CancelRequestType,
  type ClientDetails,
  type ContactInput,
  type CustomerContact,
  type CustomerOrder,
  type CustomerQuote,
  type CustomerTransaction,
  type Domain,
  type DomainContact,
  type DomainContactSet,
  type DomainContactType,
  type HostingAccess,
  type Invoice,
  type InvoiceSummary,
  type LoginResult,
} from "./types";

/** WHMCS returns lists as { things: { thing: [...] } } and omits empty ones. */
function list<T>(container: unknown, key: string): T[] {
  const inner = (container as Record<string, unknown> | undefined)?.[key];
  if (Array.isArray(inner)) return inner as T[];
  return inner ? [inner as T] : [];
}

/** Newer WHMCS actions (e.g. GetUsers) return a plain array instead of { thing: [...] }. */
function listEither<T>(value: unknown, key: string): T[] {
  if (Array.isArray(value)) return value as T[];
  return list<T>(value, key);
}

/** Some older WHMCS actions flatten list rows into keys like "credits[credit][0][amount]". */
function flatRows(value: unknown, sub: string): Record<string, unknown>[] {
  if (!value || typeof value !== "object") return [];
  const rows: Record<string, Record<string, unknown>> = {};
  const re = new RegExp(`^(?:[a-z0-9_]+)?\\[${sub}\\]\\[(\\d+)\\]\\[([a-z0-9_]+)\\]$`, "i");
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    const m = re.exec(k);
    if (m) (rows[m[1]] ??= {})[m[2]] = v;
  }
  return Object.keys(rows)
    .sort((a, b) => Number(a) - Number(b))
    .map((i) => rows[i]);
}

/** Read a WHMCS list whether it is nested ({ key: { sub: [...] } }), plain, or flattened. */
function allRows(container: unknown, key: string, sub = key): Record<string, unknown>[] {
  const nested = listEither<Record<string, unknown>>((container as Record<string, unknown> | undefined)?.[key], sub);
  if (nested.length) return nested;
  const flat = flatRows(container, sub);
  if (flat.length) return flat;
  const inner = (container as Record<string, unknown> | undefined)?.[key];
  return inner && typeof inner === "object" ? flatRows(inner, sub) : [];
}

/** Y-m-d in the billing system's timezone (Asia/Dhaka). */
function whmcsDate(offsetDays = 0): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(Date.now() + offsetDays * 86_400_000));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const num = (v: unknown) => Number(v) || 0;

/** The WHMCS Virtualizor module keeps the VPS id in a product custom field named "vpsid". */
function vpsIdOf(customfields: unknown): number | undefined {
  const field = list<{ name?: string; value?: string }>(customfields, "customfield").find((f) => String(f.name ?? "").trim().toLowerCase() === "vpsid");
  const id = Number(field?.value);
  return Number.isInteger(id) && id > 0 ? id : undefined;
}
const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** WHMCS expects Y-m-d H:i:s in the billing system's timezone (Asia/Dhaka). */
function whmcsNow(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Dhaka",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")}`;
}

/** WHMCS actions that send email or provision services can take 20 s+; stay under nginx's 60 s limit. */
const SLOW_MS = 45_000;

/**
 * AddClient runs with noemail (WHMCS's SMTP can take 5-40 s), so the welcome email is sent
 * here in the background: the visitor is already in their account while it goes out.
 * Needs "SendEmail" in the WHMCS API role; failures show on the admin error card.
 */
function sendWelcomeEmail(clientId: number) {
  void whmcs("SendEmail", { messagename: "Client Signup Email", id: clientId }, { timeoutMs: 120_000 }).catch((e) =>
    logError("welcome email", "welcome email not sent", `client ${clientId}: ${(e as Error).message}`),
  );
}

/** AddOrder wants customfields[i] as base64(PHP serialize(array(fieldid => value))). */
function phpSerializeB64(values: Record<number, string>): string {
  const entries = Object.entries(values);
  const body = entries.map(([k, v]) => `i:${Number(k)};s:${Buffer.byteLength(v, "utf8")}:"${v}";`).join("");
  return Buffer.from(`a:${entries.length}:{${body}}`, "utf8").toString("base64");
}

async function clientIdByEmail(email: string): Promise<number | null> {
  const found = await whmcs<{ clients?: unknown }>("GetClients", { search: email, limitnum: 10 });
  const c = list<{ id?: number | string; email?: string }>(found.clients, "client").find((x) => String(x.email).toLowerCase() === email.toLowerCase());
  return c ? Number(c.id) : null;
}

interface RawClient {
  id?: number | string;
  userid?: number | string;
  firstname: string;
  lastname: string;
  email: string;
  phonenumber?: string;
  address1?: string;
  address2?: string;
  city?: string;
  state?: string;
  postcode?: string;
  country?: string;
  credit?: string | number;
  currency_code?: string;
  currency_prefix?: string;
}

async function clientRaw(clientId: number): Promise<RawClient> {
  const r = await whmcs<{ client?: RawClient } & RawClient>("GetClientsDetails", { clientid: clientId, stats: false });
  return r.client ?? r;
}

function mapDomain(d: Record<string, unknown>): Domain {
  return {
    id: num(d.id),
    domain: s(d.domainname),
    status: s(d.status),
    expiryDate: s(d.expirydate),
    nextDueDate: s(d.nextduedate),
    registrationDate: s(d.regdate),
    registrar: s(d.registrar),
    // WHMCS stores "Do Not Renew"; the customer-facing switch is the opposite.
    autoRenew: !num(d.donotrenew),
    idProtection: Boolean(num(d.idprotection)),
    dnsManagement: Boolean(num(d.dnsmanagement)),
    emailForwarding: Boolean(num(d.emailforwarding)),
    recurringAmount: num(d.recurringamount),
    regPeriod: num(d.regperiod),
  };
}

/** Fetch a domain only when it belongs to this client, so ids from a form cannot reach another account. */
async function ownedDomain(clientId: number, domainId: number): Promise<Record<string, unknown> | null> {
  const r = await whmcs<{ domains?: unknown }>("GetClientsDomains", { clientid: clientId, domainid: domainId, limitnum: 1 });
  return list<Record<string, unknown>>(r.domains, "domain").find((d) => num(d.id) === domainId) ?? null;
}

function domainActionError(e: unknown, what: "read" | "update" | "request"): never {
  if (e instanceof BackendError) throw e;
  const detail = (e as Error).message;
  if (isPermissionError(e)) {
    throw new BackendError("Domain management is not enabled yet. Please contact support and we will finish setting it up.", detail);
  }
  if (/not supported|unsupported|not available|no registrar|registrar function/i.test(detail)) {
    throw new BackendError("Your registrar does not support this from the website. Please contact support and we will do it for you.", detail);
  }
  const message =
    what === "read"
      ? "We could not read this from the registrar just now. Please refresh in a minute or contact support."
      : what === "request"
        ? "We could not request this from the registrar just now. Please try again or contact support."
        : "We could not update this domain just now. Please try again or contact support.";
  throw new BackendError(message, detail);
}

/** WHMCS returns WHOIS fields as First_Name, Email_Address, etc.; accept spaces and camelCase too. */
function contactValue(raw: Record<string, unknown>, ...names: string[]): string {
  const fields = Object.fromEntries(
    Object.entries(raw).map(([k, v]) => [k.toLowerCase().replace(/[^a-z0-9]/g, ""), s(v)]),
  );
  for (const name of names) {
    const value = fields[name.toLowerCase().replace(/[^a-z0-9]/g, "")];
    if (value) return value;
  }
  return "";
}

function mapContact(raw: unknown): DomainContact {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    firstName: contactValue(r, "First Name", "FirstName"),
    lastName: contactValue(r, "Last Name", "LastName"),
    company: contactValue(r, "Company Name", "Company"),
    email: contactValue(r, "Email Address", "Email"),
    address1: contactValue(r, "Address 1", "Address1"),
    address2: contactValue(r, "Address 2", "Address2"),
    city: contactValue(r, "City"),
    state: contactValue(r, "State"),
    postcode: contactValue(r, "Postcode", "Zip"),
    country: contactValue(r, "Country"),
    phone: contactValue(r, "Phone Number", "PhoneNumber", "Telephone"),
  };
}

const WHOIS_ELEMENT: Record<DomainContactType, string> = {
  registrant: "Registrant",
  admin: "Admin",
  technical: "Technical",
  billing: "Billing",
};

/** DomainUpdateWhoisInfo takes the same field names DomainGetWhoisInfo returns, wrapped in XML. */
function contactXml(type: DomainContactType, c: DomainContact): string {
  const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const fields: [string, string][] = [
    ["First_Name", c.firstName],
    ["Last_Name", c.lastName],
    ["Company_Name", c.company],
    ["Email_Address", c.email],
    ["Address_1", c.address1],
    ["Address_2", c.address2],
    ["City", c.city],
    ["State", c.state],
    ["Postcode", c.postcode],
    ["Country", c.country],
    ["Phone_Number", c.phone],
  ];
  const element = WHOIS_ELEMENT[type];
  return `<contactdetails><${element}>${fields.map(([tag, value]) => `<${tag}>${esc(value)}</${tag}>`).join("")}</${element}></contactdetails>`;
}

async function currencyIdFor(code: string): Promise<number | undefined> {
  const cat = await getRawCatalog();
  return cat.currencies.find((c) => c.code === code)?.id;
}

/** GetInvoice does not return a prefix, so take it from the catalog by currency code. */
async function currencyPrefixFor(code: string): Promise<string> {
  const cat = await getRawCatalog();
  return cat.currencies.find((c) => c.code === code)?.prefix ?? "";
}

async function rawInvoice(invoiceId: number): Promise<Record<string, unknown> | null> {
  try {
    return await whmcs<Record<string, unknown>>("GetInvoice", { invoiceid: invoiceId });
  } catch {
    return null;
  }
}

/** Map a raw WHMCS GetInvoice response to the website's Invoice shape. */
async function mapInvoice(invoiceId: number, r: Record<string, unknown>): Promise<Invoice> {
  const clientId = num(r.userid);
  const client = await clientRaw(clientId);
  const currencyCode = s(client.currency_code) || "BDT";
  return {
    id: invoiceId,
    date: s(r.date),
    dueDate: s(r.duedate),
    subtotal: num(r.subtotal),
    tax: num(r.tax) + num(r.tax2),
    credit: num(r.credit),
    total: num(r.total),
    balance: num(r.balance),
    status: s(r.status),
    paymentMethod: s(r.paymentmethod),
    currencyPrefix: await currencyPrefixFor(currencyCode),
    notes: s(r.notes),
    datePaid: s(r.datepaid) && !s(r.datepaid).startsWith("0000-00-00") ? s(r.datepaid) : undefined,
    items: list<Record<string, unknown>>(r.items, "item").map((it) => ({
      description: s(it.description),
      amount: num(it.amount),
      type: s(it.type) || undefined,
    })),
  };
}

/** True when the invoice's gateway or addon fee line no longer matches the chosen gateway. */
async function invoiceNeedsGatewaySync(raw: Record<string, unknown>, gateway: string): Promise<boolean> {
  if (s(raw.paymentmethod) !== gateway) return true;
  if (gateway !== "eps" && gateway !== "zinipay") return false;
  const rules = await resolveGatewayFees();
  const rule = gateway === "eps" ? rules.eps : rules.zinipay;
  const items = list<Record<string, unknown>>(raw.items, "item").map((it) => ({
    description: s(it.description),
    amount: num(it.amount),
    type: s(it.type),
  }));
  const expected = calcGatewayFee(rule, gatewayFeeBase(items));
  const actual = gatewayFeeTotal(items);
  return Math.abs(actual - expected) > 0.009;
}

export const whmcsBackend: Backend = {
  kind: "whmcs",

  async register(input) {
    try {
      // The storefront sells in BDT only. New clients must be created with the
      // BDT currency, otherwise WHMCS prices their orders in the default
      // currency and ZiniPay (BDT) cannot take the payment.
      const bdtId = await currencyIdFor("BDT");
      if (!bdtId) throw new BackendError("Account sign-up is temporarily unavailable. Please try again in a minute.");
      if (await clientIdByEmail(input.email)) {
        throw new BackendError("An account with this email already exists. Please log in instead.");
      }
      const r = await whmcs<{ clientid: number }>("AddClient", {
        firstname: input.firstname,
        lastname: input.lastname,
        email: input.email,
        phonenumber: input.phonenumber,
        address1: input.address1,
        city: input.city,
        state: input.state,
        postcode: input.postcode,
        country: input.country,
        password2: input.password,
        currency: bdtId,
        language: "english",
        clientip: undefined,
        // WHMCS sends the welcome email inside AddClient; its SMTP can take 5-40 s
        // and the visitor is left waiting. Create the account first, mail later.
        noemail: true,
      }, { timeoutMs: SLOW_MS });
      sendWelcomeEmail(Number(r.clientid));
      return { clientId: Number(r.clientid), email: input.email, name: `${input.firstname} ${input.lastname}`.trim() };
    } catch (e) {
      if (e instanceof BackendError) throw e;
      if (isUnknownOutcome(e)) {
        // WHMCS may still have created the account (it sends the welcome email first).
        // Only continue if the new account accepts the password this visitor just chose,
        // so nobody can get into an existing account by signing up with its email.
        for (let i = 0; i < 6; i++) {
          try {
            const ok = await this.login(input.email, input.password);
            if (ok) {
              console.warn(`AddClient timed out but client ${ok.clientId} exists and the password matches`);
              sendWelcomeEmail(ok.clientId);
              return ok;
            }
          } catch (err) {
            // WHMCS created the login user but not the billing client (for example
            // when the verification email could not be sent). Retrying won't help.
            if (err instanceof BackendError && /no billing account is linked/i.test(err.userMessage)) {
              throw new BackendError(
                "Your account could not finish setting up. Please contact support and we will complete it for you.",
                `AddClient timed out; ${input.email} exists as a WHMCS login without a linked billing account`,
              );
            }
          }
          await new Promise((r) => setTimeout(r, 2500));
        }
        throw new BackendError(
          "Creating your account is taking longer than usual. Please try logging in in a minute; if that fails, contact support.",
          (e as Error).message,
        );
      }
      const msg = (e as Error).message;
      if (/already exists|duplicate/i.test(msg)) throw new BackendError("An account with this email already exists. Please log in instead.", msg);
      throw new BackendError("We could not create your account. Please check your details and try again.", msg);
    }
  },

  async login(email, password): Promise<LoginResult | null> {
    let v: { userid?: number | string; twoFactorEnabled?: boolean };
    try {
      v = await whmcs("ValidateLogin", { email, password2: password });
    } catch (e) {
      // only this answer means a wrong email or password; anything else is a fault to report
      if (e instanceof WhmcsError && /email or password invalid/i.test(e.message)) return null;
      throw new BackendError("We could not log you in right now. Please try again in a minute.", (e as Error).message);
    }
    if (v.twoFactorEnabled) {
      throw new BackendError("Your account has two-factor login turned on. Please sign in at billing.chvhost.com for now.");
    }

    // The billing account is linked to the WHMCS login user, not necessarily by
    // email: invited team members sign in with their own email, and an email
    // change can move the login before the client record catches up.
    const userId = Number(v.userid);
    let clientId = 0;
    if (Number.isInteger(userId) && userId > 0) {
      try {
        const foundUsers = await whmcs<{ users?: unknown }>("GetUsers", { search: email, limitnum: 25 });
        const user = listEither<{ id?: number | string; clients?: unknown }>(foundUsers.users, "user").find((u) => Number(u.id) === userId);
        const links = listEither<{ id?: number | string; isOwner?: boolean | number | string }>(user?.clients, "client").filter((c) => num(c.id) > 0);
        const ownerLink = links.find((c) => c.isOwner === true || c.isOwner === 1 || c.isOwner === "1" || c.isOwner === "true");
        const link = ownerLink ?? links[0];
        if (link) clientId = num(link.id);
      } catch {
        // fall through to the email match below
      }
    }

    // Fallback for older accounts / unexpected API responses: match the client by email.
    if (!clientId) {
      const found = await whmcs<{ clients?: unknown }>("GetClients", { search: email, limitnum: 10 });
      const client = list<RawClient>(found.clients, "client").find((c) => s(c.email).toLowerCase() === email.toLowerCase());
      if (client) clientId = num(client.id);
    }

    if (!clientId) {
      throw new BackendError(
        "Your login worked, but no billing account is linked to it. Please contact support.",
        `user ${userId || "?"} (${email}) has no linked billing account`,
      );
    }

    const client = await clientRaw(clientId);
    return {
      clientId,
      email: s(client.email) || email,
      name: `${s(client.firstname)} ${s(client.lastname)}`.trim(),
    };
  },

  async getClient(clientId): Promise<ClientDetails> {
    const c = await clientRaw(clientId);
    return {
      id: clientId,
      firstname: c.firstname,
      lastname: c.lastname,
      email: c.email,
      phonenumber: s(c.phonenumber),
      address1: s(c.address1),
      city: s(c.city),
      state: s(c.state),
      postcode: s(c.postcode),
      country: s(c.country),
      credit: num(c.credit),
      currencyCode: s(c.currency_code) || "BDT",
      currencyPrefix: s(c.currency_prefix) || undefined,
    };
  },

  async paymentMethods() {
    const r = await whmcs<{ paymentmethods?: unknown }>("GetPaymentMethods", {}, { revalidate: 3600 });
    return list<{ module: string; displayname: string }>(r.paymentmethods, "paymentmethod").map((m) => ({ module: m.module, name: m.displayname }));
  },

  async addOrder(input) {
    // Never place an order in a currency the site did not quote: WHMCS would
    // price it in the client's currency, while checkout showed BDT.
    const client = await clientRaw(input.clientId);
    const clientCurrency = s(client.currency_code) || "BDT";
    if (clientCurrency !== input.currencyCode) {
      // Older accounts were created in USD (the old WHMCS default). With nothing billed yet,
      // switching to BDT is safe. With services or invoices it is not (a $5 renewal would
      // become ৳5), so those wait for staff to convert them.
      const [svc, inv, targetId] = await Promise.all([
        whmcs<{ totalresults?: number | string }>("GetClientsProducts", { clientid: input.clientId, limitnum: 1 }),
        whmcs<{ totalresults?: number | string }>("GetInvoices", { userid: input.clientId, limitnum: 1 }),
        currencyIdFor(input.currencyCode),
      ]);
      if (!num(svc.totalresults) && !num(inv.totalresults) && targetId) {
        await whmcs("UpdateClient", { clientid: input.clientId, currency: targetId });
        console.warn(`Client ${input.clientId} switched ${clientCurrency} -> ${input.currencyCode} at checkout (no services or invoices)`);
      } else {
        // existing services keep their currency; the order is invoiced in it and paid in BDT at WHMCS's rate
        console.warn(`Client ${input.clientId} orders in ${clientCurrency}; ZiniPay converts to BDT at payment`);
      }
    }
    const params: Record<string, string | number | undefined> = {
      clientid: input.clientId,
      paymentmethod: input.paymentMethod,
      promocode: input.promoCode || undefined,
    };
    input.products.forEach((p, i) => {
      params[`pid[${i}]`] = p.pid;
      params[`billingcycle[${i}]`] = p.cycle;
      if (p.domain) params[`domain[${i}]`] = p.domain;
      if (p.customfields && Object.keys(p.customfields).length) params[`customfields[${i}]`] = phpSerializeB64(p.customfields);
      // VPS / dedicated: the Virtualizor module builds the server from these
      if (p.hostname) params[`hostname[${i}]`] = p.hostname;
      if (p.rootpw) params[`rootpw[${i}]`] = p.rootpw;
    });
    const offset = input.products.length;
    input.domains.forEach((d, j) => {
      const i = offset + j;
      params[`domain[${i}]`] = d.domain;
      params[`domaintype[${i}]`] = d.type;
      params[`regperiod[${i}]`] = d.years;
      if (d.eppcode) params[`eppcode[${i}]`] = d.eppcode;
    });
    // newest invoice before ordering: if WHMCS answers too slowly we look for the invoice it created
    const latestInvoice = async () => {
      const r = await whmcs<{ invoices?: unknown }>("GetInvoices", { userid: input.clientId, limitnum: 1, orderby: "id", order: "desc" });
      return num(list<Record<string, unknown>>(r.invoices, "invoice")[0]?.id);
    };
    const before = await latestInvoice();
    try {
      // WHMCS can take 15-30 s here (order emails, fraud checks); stay under nginx's 60 s limit
      const r = await whmcs<{ orderid: number; invoiceid?: number }>("AddOrder", params, { timeoutMs: 45_000 });
      return { orderId: Number(r.orderid), invoiceId: r.invoiceid ? Number(r.invoiceid) : null };
    } catch (e) {
      if (isUnknownOutcome(e)) {
        // the order may still have gone through: never tell the customer to retry if it did
        for (let i = 0; i < 6; i++) {
          const latest = await latestInvoice().catch(() => 0);
          if (latest > before) {
            console.warn(`AddOrder timed out but invoice ${latest} was created for client ${input.clientId}`);
            return { orderId: 0, invoiceId: latest };
          }
          await new Promise((r) => setTimeout(r, 2500));
        }
        throw new BackendError(
          "Your order is taking longer than usual. Please check Invoices in your account before ordering again, or contact support.",
          (e as Error).message,
        );
      }
      const msg = (e as Error).message;
      if (/promo/i.test(msg)) throw new BackendError("That promo code is not valid for this order.", msg);
      throw new BackendError("We could not place your order. Please try again or contact support.", msg);
    }
  },

  async invoices(clientId): Promise<InvoiceSummary[]> {
    const r = await whmcs<{ invoices?: unknown }>("GetInvoices", { userid: clientId, limitnum: 100, orderby: "date", order: "desc" });
    return list<Record<string, unknown>>(r.invoices, "invoice").map((i) => ({
      id: num(i.id),
      date: s(i.date),
      dueDate: s(i.duedate),
      total: num(i.total),
      status: s(i.status),
      currencyPrefix: s(i.currencyprefix),
    }));
  },

  async invoice(clientId, invoiceId): Promise<Invoice | null> {
    const r = await rawInvoice(invoiceId);
    if (!r || num(r.userid) !== clientId) return null;
    return mapInvoice(invoiceId, r);
  },

  async setInvoiceGateway(clientId, invoiceId, gateway): Promise<Invoice | null> {
    let raw = await rawInvoice(invoiceId);
    if (!raw || num(raw.userid) !== clientId) return null;
    if (s(raw.status) === "Unpaid" && num(raw.balance) > 0 && (await invoiceNeedsGatewaySync(raw, gateway))) {
      const origDate = s(raw.date);
      const origDue = s(raw.duedate);
      // WHMCS's UpdateInvoice API does not fire InvoiceChangeGateway (only the
      // WHMCS client area does). Sending the invoice through Draft + publish
      // makes WHMCS run its InvoiceCreation hooks, where the Gateway Fees addon
      // removes/rebuilds the gateway fee line and recalculates the invoice total.
      // No email is sent: publish (not publishandsendemail) only runs the hooks.
      await whmcs("UpdateInvoice", { invoiceid: invoiceId, status: "Draft", paymentmethod: gateway });
      await whmcs("UpdateInvoice", { invoiceid: invoiceId, status: "Unpaid", publish: 1, paymentmethod: gateway });
      const today = whmcsDate(0);
      if (origDate && origDate !== today) {
        await whmcs("UpdateInvoice", { invoiceid: invoiceId, date: origDate, duedate: origDue || undefined });
      }
      raw = await rawInvoice(invoiceId);
      if (!raw) return null;
    } else if (s(raw.status) === "Unpaid" && s(raw.paymentmethod) !== gateway) {
      await whmcs("UpdateInvoice", { invoiceid: invoiceId, paymentmethod: gateway });
      raw = await rawInvoice(invoiceId);
      if (!raw) return null;
    }
    return mapInvoice(invoiceId, raw);
  },

  async invoiceForPayment(invoiceId) {
    const r = await rawInvoice(invoiceId);
    if (!r) return null;
    const clientId = num(r.userid);
    const c = await clientRaw(clientId);
    const items = list<Record<string, unknown>>(r.items, "item").map((it) => ({
      description: s(it.description),
      amount: num(it.amount),
      type: s(it.type) || undefined,
    }));
    const creditAmount = topUpCreditAmount(items);
    const creditTopUp = creditAmount !== null && creditAmount > 0;
    return {
      id: invoiceId,
      clientId,
      status: s(r.status),
      balance: num(r.balance),
      currencyCode: s(c.currency_code) || "BDT",
      name: `${c.firstname} ${c.lastname}`.trim(),
      email: c.email,
      creditTopUp: creditTopUp || undefined,
      creditAmount: creditTopUp ? creditAmount : undefined,
      phone: s(c.phonenumber),
      address1: s(c.address1),
      address2: s(c.address2),
      city: s(c.city),
      state: s(c.state),
      postcode: s(c.postcode),
      country: s(c.country),
    };
  },

  async addPayment(invoiceId, transactionId, amount, gateway) {
    await whmcs("AddInvoicePayment", {
      invoiceid: invoiceId,
      transid: transactionId,
      amount,
      gateway,
      date: whmcsNow(),
    }, { timeoutMs: 90_000 });
  },

  async services(clientId) {
    const r = await whmcs<{ products?: unknown }>("GetClientsProducts", { clientid: clientId, limitnum: 200 });
    return list<Record<string, unknown>>(r.products, "product").map((p) => ({
      id: num(p.id),
      name: s(p.name),
      group: s(p.groupname),
      domain: s(p.domain),
      status: s(p.status),
      nextDueDate: s(p.nextduedate),
      amount: num(p.recurringamount),
      cycle: s(p.billingcycle),
      username: s(p.username) || undefined,
      ip: s(p.dedicatedip) || undefined,
      vpsid: vpsIdOf(p.customfields),
      assignedIps: s(p.assignedips).split(/[\s,]+/).filter(Boolean),
      os: list<{ name?: string; value?: string }>(p.customfields, "customfield").find((f) => /^os$/i.test(String(f.name ?? "").trim()))?.value || undefined,
      serverHostname: s(p.serverhostname) || undefined,
      serverIp: s(p.serverip) || undefined,
      diskUsage: num(p.diskusage),
      diskLimit: num(p.disklimit),
      bandwidthUsage: num(p.bwusage),
      bandwidthLimit: num(p.bwlimit),
      lastUpdated: s(p.lastupdate) || undefined,
      registrationDate: s(p.regdate) || undefined,
      paymentMethod: s(p.paymentmethodname) || undefined,
    }));
  },

  async servicePassword(clientId, serviceId) {
    const r = await whmcs<{ products?: unknown }>("GetClientsProducts", { clientid: clientId, serviceid: serviceId });
    const p = list<Record<string, unknown>>(r.products, "product").find((x) => num(x.id) === serviceId && num(x.clientid) === clientId);
    return p && s(p.password) ? s(p.password) : null;
  },

  async updateServicePassword(clientId, serviceId, password) {
    const r = await whmcs<{ products?: unknown }>("GetClientsProducts", { clientid: clientId, serviceid: serviceId });
    const p = list<Record<string, unknown>>(r.products, "product").find((x) => num(x.id) === serviceId && num(x.clientid) === clientId);
    if (!p) throw new BackendError("Service not found.");
    await whmcs("UpdateClientProduct", { serviceid: serviceId, servicepassword: password }, { timeoutMs: SLOW_MS });
  },

  async hostingAccess(clientId, serviceId): Promise<HostingAccess | null> {
    const r = await whmcs<{ products?: unknown }>("GetClientsProducts", { clientid: clientId, serviceid: serviceId });
    const p = list<Record<string, unknown>>(r.products, "product").find((x) => num(x.id) === serviceId && num(x.clientid) === clientId);
    if (!p) return null;
    const serverHostname = s(p.serverhostname).trim();
    const username = s(p.username).trim();
    // Shared hosting has a cPanel username and server, but no Virtualizor VPS id and
    // no root/Administrator login (those are VPS / dedicated servers).
    if (!serverHostname || !username || vpsIdOf(p.customfields)) return null;
    if (/^(root|administrator)$/i.test(username)) return null;
    const token = list<{ name?: string; value?: string }>(p.customfields, "customfield")
      .find((f) => String(f.name ?? "").trim().toLowerCase() === "cpanel_api_token")?.value;
    return {
      serverHostname,
      serverIp: s(p.serverip) || undefined,
      username,
      domain: s(p.domain),
      status: s(p.status),
      password: s(p.password) || undefined,
      apiToken: token ? String(token) : undefined,
    };
  },

  async domains(clientId) {
    const r = await whmcs<{ domains?: unknown }>("GetClientsDomains", { clientid: clientId, limitnum: 200 });
    return list<Record<string, unknown>>(r.domains, "domain").map(mapDomain);
  },

  async domain(clientId, domainId) {
    const d = await ownedDomain(clientId, domainId);
    return d ? mapDomain(d) : null;
  },

  async domainNameservers(clientId, domainId) {
    if (!(await ownedDomain(clientId, domainId))) throw new BackendError("Domain not found.");
    try {
      const r = await whmcs<Record<string, unknown>>("DomainGetNameservers", { domainid: domainId }, { timeoutMs: SLOW_MS });
      return [r.ns1, r.ns2, r.ns3, r.ns4, r.ns5].map(s).filter(Boolean);
    } catch (e) {
      domainActionError(e, "read");
    }
  },

  async updateDomainNameservers(clientId, domainId, nameservers) {
    if (!(await ownedDomain(clientId, domainId))) throw new BackendError("Domain not found.");
    const clean = nameservers.map((n) => n.trim().toLowerCase()).filter(Boolean);
    if (clean.length < 2) throw new BackendError("Enter at least two nameservers, like ns1.example.com and ns2.example.com.");
    try {
      await whmcs(
        "DomainUpdateNameservers",
        { domainid: domainId, ns1: clean[0], ns2: clean[1], ns3: clean[2], ns4: clean[3], ns5: clean[4] },
        { timeoutMs: SLOW_MS },
      );
    } catch (e) {
      domainActionError(e, "update");
    }
  },

  async domainLock(clientId, domainId) {
    if (!(await ownedDomain(clientId, domainId))) throw new BackendError("Domain not found.");
    try {
      const r = await whmcs<{ lockstatus?: unknown }>("DomainGetLockingStatus", { domainid: domainId }, { timeoutMs: SLOW_MS });
      const v = s(r.lockstatus).toLowerCase();
      if (/^(locked|true|1|on)$/.test(v)) return "locked";
      if (/^(unlocked|false|0|off)$/.test(v)) return "unlocked";
      return "unknown";
    } catch (e) {
      domainActionError(e, "read");
    }
  },

  async updateDomainLock(clientId, domainId, locked) {
    if (!(await ownedDomain(clientId, domainId))) throw new BackendError("Domain not found.");
    try {
      await whmcs("DomainUpdateLockingStatus", { domainid: domainId, lockstatus: locked ? 1 : 0 }, { timeoutMs: SLOW_MS });
    } catch (e) {
      domainActionError(e, "update");
    }
  },

  async domainContacts(clientId, domainId) {
    if (!(await ownedDomain(clientId, domainId))) throw new BackendError("Domain not found.");
    try {
      const r = await whmcs<Record<string, unknown>>("DomainGetWhoisInfo", { domainid: domainId }, { timeoutMs: SLOW_MS });
      const out: DomainContactSet = {};
      for (const [apiKey, key] of [
        ["Registrant", "registrant"],
        ["Admin", "admin"],
        ["Technical", "technical"],
        ["Tech", "technical"],
        ["Billing", "billing"],
      ] as const) {
        if (r[apiKey] && typeof r[apiKey] === "object") out[key] = mapContact(r[apiKey]);
      }
      return Object.keys(out).length ? out : null;
    } catch (e) {
      domainActionError(e, "read");
    }
  },

  async updateDomainContacts(clientId, domainId, type, contact) {
    if (!(await ownedDomain(clientId, domainId))) throw new BackendError("Domain not found.");
    try {
      await whmcs("DomainUpdateWhoisInfo", { domainid: domainId, xml: contactXml(type, contact) }, { timeoutMs: SLOW_MS });
    } catch (e) {
      domainActionError(e, "update");
    }
  },

  async domainEpp(clientId, domainId) {
    if (!(await ownedDomain(clientId, domainId))) throw new BackendError("Domain not found.");
    try {
      const r = await whmcs<{ eppcode?: unknown }>("DomainRequestEPP", { domainid: domainId }, { timeoutMs: SLOW_MS });
      const code = s(r.eppcode).trim();
      // WHMCS may encode the code for HTML display
      return code
        ? code.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
        : null;
    } catch (e) {
      domainActionError(e, "request");
    }
  },

  async updateDomainAutoRenew(clientId, domainId, autoRenew) {
    if (!(await ownedDomain(clientId, domainId))) throw new BackendError("Domain not found.");
    try {
      await whmcs("UpdateClientDomain", { domainid: domainId, donotrenew: autoRenew ? 0 : 1 });
    } catch (e) {
      domainActionError(e, "update");
    }
  },

  async toggleDomainIdProtect(clientId, domainId, enabled) {
    if (!(await ownedDomain(clientId, domainId))) throw new BackendError("Domain not found.");
    try {
      await whmcs("DomainToggleIdProtect", { domainid: domainId, idprotect: enabled ? 1 : 0 }, { timeoutMs: SLOW_MS });
    } catch (e) {
      domainActionError(e, "update");
    }
  },

  async tickets(clientId) {
    const r = await whmcs<{ tickets?: unknown }>("GetTickets", { clientid: clientId, limitnum: 100, ignore_dept_assignments: true });
    return list<Record<string, unknown>>(r.tickets, "ticket").map((t) => ({
      id: num(t.id),
      tid: s(t.tid),
      subject: s(t.subject),
      status: s(t.status),
      lastReply: s(t.lastreply),
      department: s(t.deptname),
    }));
  },

  async departments() {
    const r = await whmcs<{ departments?: unknown }>("GetSupportDepartments", { ignore_dept_assignments: true }, { revalidate: 300 });
    return list<Record<string, unknown>>(r.departments, "department").map((d) => ({ id: num(d.id), name: s(d.name) }));
  },

  async openTicket(clientId, deptId, subject, message) {
    const known = new Set((await this.tickets(clientId)).map((t) => t.id));
    try {
      const r = await whmcs<{ tid: string }>("OpenTicket", { clientid: clientId, deptid: deptId, subject, message, markdown: true }, { timeoutMs: SLOW_MS });
      return { tid: s(r.tid) };
    } catch (e) {
      // WHMCS can save the ticket and still report an error (eg its notification email failed)
      const first = (await this.tickets(clientId).catch(() => [])).find((t) => !known.has(t.id) && t.subject === subject);
      if (first) return { tid: first.tid };
      if (!isUnknownOutcome(e)) throw e;
      for (let i = 0; i < 4; i++) {
        const created = (await this.tickets(clientId).catch(() => [])).find((t) => !known.has(t.id) && t.subject === subject);
        if (created) return { tid: created.tid };
        await new Promise((r) => setTimeout(r, 2500));
      }
      throw new BackendError("Your ticket is taking longer than usual. Please check your ticket list in a minute before sending it again.", (e as Error).message);
    }
  },

  async ticket(clientId, ticketId) {
    let r: Record<string, unknown>;
    try {
      r = await whmcs("GetTicket", { ticketid: ticketId, repliessort: "ASC" });
    } catch (e) {
      if (isPermissionError(e)) throw new BackendError("Reading tickets on the website is being set up. Our replies still reach you by email.", (e as Error).message);
      return null;
    }
    if (num(r.userid) !== clientId) return null;
    const replies = list<Record<string, unknown>>(r.replies, "reply");
    return {
      id: ticketId,
      tid: s(r.tid),
      subject: s(r.subject),
      status: s(r.status),
      lastReply: s(r.lastreply),
      department: s(r.deptname),
      messages: replies.map((m) => ({
        name: s(m.admin) || s(m.requestor_name) || s(m.name) || "You",
        date: s(m.date),
        message: s(m.message),
        staff: Boolean(s(m.admin)),
      })),
    };
  },

  async replyTicket(clientId, ticketId, message) {
    const t = await this.ticket(clientId, ticketId);
    if (!t) throw new BackendError("Ticket not found.");
    if (t.status === "Closed") throw new BackendError("This ticket is closed. Please open a new one.");
    const before = t.messages.length;
    try {
      await whmcs("AddTicketReply", { ticketid: ticketId, clientid: clientId, message, markdown: true }, { timeoutMs: SLOW_MS });
    } catch (e) {
      // the reply may be saved even though WHMCS reported an error (eg its notification email failed)
      const after = await this.ticket(clientId, ticketId).catch(() => null);
      if (after && after.messages.length > before) return;
      if (isUnknownOutcome(e)) {
        throw new BackendError("Your reply is taking longer than usual and may already be sent. Please refresh the page before sending it again.", (e as Error).message);
      }
      throw new BackendError("We could not send your reply. Please reply to our email instead, or try again later.", (e as Error).message);
    }
  },

  async closeTicket(clientId, ticketId) {
    const t = await this.ticket(clientId, ticketId);
    if (!t) throw new BackendError("Ticket not found.");
    if (t.status === "Closed") return;
    try {
      await whmcs("UpdateTicket", { ticketid: ticketId, status: "Closed" });
    } catch (e) {
      if (isPermissionError(e)) throw new BackendError("Closing tickets on the website is being set up. Reply asking us to close it and we will.", (e as Error).message);
      throw new BackendError("We could not close this ticket. Please try again.", (e as Error).message);
    }
  },

  async updateProfile(clientId, input) {
    try {
      await whmcs("UpdateClient", { clientid: clientId, ...input }, { timeoutMs: SLOW_MS });
    } catch (e) {
      throw new BackendError("We could not save your details. Please check them and try again.", (e as Error).message);
    }
  },

  async resetPassword(email) {
    try {
      await whmcs("ResetPassword", { email }, { timeoutMs: SLOW_MS });
    } catch (e) {
      if (isPermissionError(e) || !(e instanceof WhmcsError)) {
        throw new BackendError("Password reset is not available right now. Please contact support and we will help you.", (e as Error).message);
      }
      // unknown email: say nothing, so the form cannot be used to find out who has an account
      console.warn("ResetPassword:", e.message);
    }
  },

  async changeEmail(clientId, currentEmail, password, newEmail) {
    const ok = await this.login(currentEmail, password).catch(() => null);
    if (!ok || ok.clientId !== clientId) throw new BackendError("Your current password is not right.");
    if (newEmail.toLowerCase() === currentEmail.toLowerCase()) throw new BackendError("That is already your email.");
    if (await clientIdByEmail(newEmail)) throw new BackendError("Another account already uses this email.");
    // the login (WHMCS user) and the billing contact (WHMCS client) each hold an email; both must change together
    const owner = (await this.accountUsers(clientId)).find((u) => u.email.toLowerCase() === currentEmail.toLowerCase());
    if (!owner) throw new BackendError("We could not change your email here. Please open a support ticket and we will change it.");
    let userChanged = false;
    try {
      await whmcs("UpdateUser", { user_id: owner.id, email: newEmail }, { timeoutMs: SLOW_MS });
      userChanged = true;
      await whmcs("UpdateClient", { clientid: clientId, email: newEmail }, { timeoutMs: SLOW_MS });
    } catch (e) {
      // never leave the login and billing emails different: put the login email back
      if (userChanged) await whmcs("UpdateUser", { user_id: owner.id, email: currentEmail }).catch(() => undefined);
      if (isPermissionError(e)) throw new BackendError("Changing your email on the website is being set up. Please open a support ticket and we will change it.", (e as Error).message);
      if (/already|exists|in use/i.test((e as Error).message)) throw new BackendError("Another account already uses this email.", (e as Error).message);
      throw new BackendError("We could not change your email. Please try again or open a support ticket.", (e as Error).message);
    }
  },

  async changePassword(clientId, email, current, next) {
    const ok = await this.login(email, current).catch(() => null);
    if (!ok || ok.clientId !== clientId) throw new BackendError("Your current password is not right.");
    try {
      await whmcs("UpdateClient", { clientid: clientId, password2: next }, { timeoutMs: SLOW_MS });
    } catch (e) {
      throw new BackendError("We could not change your password. Please use the reset link instead.", (e as Error).message);
    }
    // make sure the new password really works for signing in
    const check = await this.login(email, next).catch(() => null);
    if (!check) throw new BackendError("We could not change your password here. Please use the reset link below instead.");
  },

  async accountUsers(clientId) {
    let r: { users?: unknown };
    try {
      r = await whmcs<{ users?: unknown }>("GetUsers", { limitnum: 1000 });
    } catch (e) {
      if (isPermissionError(e)) throw new BackendError("Account users are being set up. Please check back soon.", (e as Error).message);
      throw new BackendError("We could not load the people on this account. Please try again.", (e as Error).message);
    }
    const users = listEither<Record<string, unknown>>(r.users, "user");
    return users
      .map((u) => {
        const links = listEither<Record<string, unknown>>(u.clients as unknown, "client");
        const link = links.find((c) => num(c.id) === clientId);
        if (!link) return null;
        const owner = link.isOwner === true || link.isOwner === 1 || link.isOwner === "1" || link.isOwner === "true";
        return { id: num(u.id), name: `${s(u.firstname)} ${s(u.lastname)}`.trim(), email: s(u.email), owner };
      })
      .filter((u): u is { id: number; name: string; email: string; owner: boolean } => u !== null)
      .sort((a, b) => Number(b.owner) - Number(a.owner));
  },

  async inviteUser(clientId, email, permissions) {
    const users = await this.accountUsers(clientId);
    if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) throw new BackendError("This person already has access.");
    try {
      await whmcs("CreateClientInvite", { client_id: clientId, email, permissions: permissions.join(",") }, { timeoutMs: SLOW_MS });
    } catch (e) {
      if (isPermissionError(e)) throw new BackendError("Inviting users is being set up. Please try again later.", (e as Error).message);
      throw new BackendError("We could not send the invite. Please check the email and try again.", (e as Error).message);
    }
  },

  async removeUser(clientId, userId) {
    const u = (await this.accountUsers(clientId)).find((x) => x.id === userId);
    if (!u) throw new BackendError("User not found.");
    if (u.owner) throw new BackendError("The account owner cannot be removed.");
    try {
      await whmcs("DeleteUserClient", { user_id: userId, client_id: clientId });
    } catch (e) {
      if (isPermissionError(e)) throw new BackendError("Removing users is being set up. Please open a support ticket.", (e as Error).message);
      throw new BackendError("We could not remove this user. Please try again.", (e as Error).message);
    }
  },

  async tldPrice(tld, currencyCode, type = "register") {
    const list = await this.tldPriceList(currencyCode).catch(() => []);
    const row = list.find((t) => t.tld === tld.replace(/^\./, "").toLowerCase());
    const amount = row?.[type];
    return row && amount != null ? { amount, years: row.years[type] } : null;
  },

  async tldPriceList(currencyCode) {
    const currencyid = await currencyIdFor(currencyCode);
    type Row = Partial<Record<"register" | "transfer" | "renew", Record<string, string>>> & { group?: unknown; addons?: { idprotect?: unknown } };
    // same one-minute sync as the plans, and cleared by the admin "sync" button
    const r = await whmcs<{ pricing?: Record<string, Row> }>("GetTLDPricing", { currencyid }, { revalidate: 60, tags: ["catalog"] });
    // shortest term on sale; WHMCS uses -1 (or leaves it out) for terms that are switched off
    const shortest = (v?: Record<string, string>) => {
      const [years, amount] =
        Object.entries(v ?? {})
          .map(([y, a]) => [Number(y), a === "" || a === null ? NaN : Number(a)])
          .filter(([y, a]) => y >= 1 && y <= 10 && a >= 0)
          .sort((a, b) => a[0] - b[0])[0] ?? [];
      return { years: years ?? 1, amount: amount ?? null };
    };
    return Object.entries(r.pricing ?? {}).map(([tld, p]) => ({ tld, p, reg: shortest(p.register), tra: shortest(p.transfer), ren: shortest(p.renew) })).map(({ tld, p, reg, tra, ren }) => ({
      tld: tld.replace(/^\./, "").toLowerCase(),
      register: reg.amount,
      transfer: tra.amount,
      renew: ren.amount,
      years: { register: reg.years, transfer: tra.years, renew: ren.years },
      group: /^(hot|new|sale)$/i.test(s(p.group)) ? s(p.group).toLowerCase() : undefined,
      idProtect: typeof p.addons?.idprotect === "boolean" ? p.addons.idprotect : undefined,
    }));
  },

  async orders(clientId) {
    const r = await whmcs<{ orders?: unknown }>("GetOrders", { userid: clientId, limitnum: 100 });
    return list<Record<string, unknown>>(r.orders, "order")
      .filter((o) => num(o.userid) === clientId)
      .map(
        (o): CustomerOrder => ({
          id: num(o.id),
          ordernum: s(o.ordernum),
          date: s(o.date),
          status: s(o.status),
          total: num(o.amount),
          currencyPrefix: s(o.currencyprefix),
          currencySuffix: s(o.currencysuffix),
          invoiceId: num(o.invoiceid),
          paymentMethodName: s(o.paymentmethodname) || s(o.paymentmethod),
          items: list<Record<string, unknown>>(o.lineitems, "lineitem").map((li) => ({
            type: s(li.type),
            product: s(li.product),
            domain: s(li.domain),
            billingCycle: s(li.billingcycle),
            amount: num(li.amount),
            status: s(li.status),
            relid: num(li.relid),
          })),
        }),
      )
      .filter((o) => o.id > 0)
      .sort((a, b) => b.id - a.id);
  },

  async transactions(clientId) {
    const r = await whmcs<{ transactions?: unknown }>("GetTransactions", { clientid: clientId });
    return list<Record<string, unknown>>(r.transactions, "transaction")
      .filter((t) => num(t.userid) === clientId)
      .map(
        (t): CustomerTransaction => ({
          id: num(t.id),
          date: s(t.date),
          gateway: s(t.gateway),
          description: s(t.description),
          amountIn: num(t.amountin),
          amountOut: num(t.amountout),
          fees: num(t.fees),
          transid: s(t.transid),
          invoiceId: num(t.invoiceid),
        }),
      )
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
  },

  async quotes(clientId) {
    const [r, catalog] = await Promise.all([
      whmcs<{ quotes?: unknown }>("GetQuotes", { userid: clientId, limitnum: 100 }),
      getRawCatalog().catch(() => null),
    ]);
    return list<Record<string, unknown>>(r.quotes, "quote")
      .filter((q) => num(q.userid) === clientId)
      .map((q): CustomerQuote => {
        const currencyId = num(q.currency);
        const prefix = catalog?.currencies.find((c) => c.id === currencyId)?.prefix ?? "";
        const accepted = s(q.dateaccepted);
        return {
          id: num(q.id),
          subject: s(q.subject),
          stage: s(q.stage),
          dateCreated: s(q.datecreated),
          validUntil: s(q.validuntil),
          dateAccepted: accepted && !accepted.startsWith("0000-00-00") ? accepted : "",
          subtotal: num(q.subtotal),
          total: num(q.total),
          currencyPrefix: prefix,
          notes: s(q.customernotes),
          items: list<Record<string, unknown>>(q.items, "item").map((it) => ({
            id: num(it.id),
            description: s(it.description),
            quantity: num(it.quantity),
            unitPrice: num(it.unitprice),
            discount: num(it.discount),
          })),
        };
      })
      .filter((q) => q.id > 0)
      .sort((a, b) => b.id - a.id);
  },

  async acceptQuote(clientId, quoteId) {
    const quote = (await this.quotes(clientId)).find((q) => q.id === quoteId);
    if (!quote) throw new BackendError("That quote could not be found.");
    if (!/delivered/i.test(quote.stage)) {
      throw new BackendError("This quote can no longer be accepted online. Please open a support ticket and we will help.");
    }
    try {
      await whmcs("AcceptQuote", { quoteid: quoteId }, { timeoutMs: SLOW_MS });
    } catch (e) {
      if (isPermissionError(e)) throw new BackendError("Accepting quotes online is being set up. Please contact support.", (e as Error).message);
      throw new BackendError("We could not accept this quote right now. Please try again or contact support.", (e as Error).message);
    }
  },

  async contacts(clientId) {
    const r = await whmcs<{ contacts?: unknown }>("GetContacts", { userid: clientId, limitnum: 100 });
    return list<Record<string, unknown>>(r.contacts, "contact")
      .filter((c) => num(c.userid) === clientId)
      .map((c): CustomerContact => ({
        id: num(c.id),
        firstname: s(c.firstname),
        lastname: s(c.lastname),
        companyname: s(c.companyname),
        email: s(c.email),
        address1: s(c.address1),
        address2: s(c.address2),
        city: s(c.city),
        state: s(c.state),
        postcode: s(c.postcode),
        country: s(c.country),
        phonenumber: s(c.phonenumber),
      }))
      .filter((c) => c.id > 0);
  },

  async addContact(clientId, input: ContactInput) {
    try {
      await whmcs("AddContact", { clientid: clientId, ...input }, { timeoutMs: SLOW_MS });
    } catch (e) {
      const msg = (e as Error).message;
      if (/duplicate|already exists/i.test(msg)) throw new BackendError("A contact with that email address already exists.", msg);
      if (isPermissionError(e)) throw new BackendError("Adding contacts online is being set up. Please open a support ticket.", msg);
      throw new BackendError("We could not save the contact. Check the details and try again.", msg);
    }
  },

  async updateContact(clientId, contactId, input: ContactInput) {
    const owned = (await this.contacts(clientId)).some((c) => c.id === contactId);
    if (!owned) throw new BackendError("Contact not found.");
    try {
      await whmcs("UpdateContact", { contactid: contactId, ...input }, { timeoutMs: SLOW_MS });
    } catch (e) {
      const msg = (e as Error).message;
      if (/duplicate|already exists/i.test(msg)) throw new BackendError("A contact with that email address already exists.", msg);
      if (isPermissionError(e)) throw new BackendError("Editing contacts online is being set up. Please open a support ticket.", msg);
      throw new BackendError("We could not save the contact. Check the details and try again.", msg);
    }
  },

  async deleteContact(clientId, contactId) {
    const owned = (await this.contacts(clientId)).some((c) => c.id === contactId);
    if (!owned) throw new BackendError("Contact not found.");
    try {
      await whmcs("DeleteContact", { contactid: contactId });
    } catch (e) {
      if (isPermissionError(e)) throw new BackendError("Removing contacts online is being set up. Please open a support ticket.", (e as Error).message);
      throw new BackendError("We could not remove this contact. Please try again.", (e as Error).message);
    }
  },

  async announcements(): Promise<Announcement[]> {
    let r: Record<string, unknown>;
    try {
      r = await whmcs<Record<string, unknown>>("GetAnnouncements", { limitnum: 50 });
    } catch (e) {
      if (isPermissionError(e)) throw new BackendError("Announcements are being set up. Please check back soon.", (e as Error).message);
      throw new BackendError("We could not load announcements right now. Please try again in a minute.", (e as Error).message);
    }
    return allRows(r, "announcements", "announcement")
      .filter((a) => {
        const p = s(a.published);
        return p === "" || p === "1" || p === "true";
      })
      .map((a) => ({
        id: num(a.id),
        date: s(a.date) || s(a.created_at),
        title: s(a.title) || "Announcement",
        body: s(a.announcement),
      }))
      .filter((a) => a.id > 0)
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
  },

  async cancelRequest(clientId, serviceId, type: CancelRequestType, reason: string) {
    const owned = (await this.services(clientId)).some((x) => x.id === serviceId);
    if (!owned) throw new BackendError("Service not found.");
    try {
      await whmcs("AddCancelRequest", { serviceid: serviceId, type, reason: reason || undefined }, { timeoutMs: SLOW_MS });
    } catch (e) {
      if (isPermissionError(e)) throw new BackendError("Cancellation requests are being set up. Please open a support ticket.", (e as Error).message);
      throw new BackendError("We could not submit the cancellation request. Please try again or open a ticket.", (e as Error).message);
    }
  },

  async createTopUpInvoice(clientId, amount) {
    let r: { invoiceid?: number | string };
    try {
      r = await whmcs<{ invoiceid?: number | string }>(
        "CreateInvoice",
        {
          userid: clientId,
          status: "Unpaid",
          sendinvoice: 0,
          date: whmcsDate(0),
          duedate: whmcsDate(2),
          itemdescription1: CREDIT_TOPUP_PREFIX,
          itemamount1: amount,
          itemtaxed1: 0,
          autoapplycredit: 0,
        },
        { timeoutMs: SLOW_MS },
      );
    } catch (e) {
      if (isPermissionError(e)) throw new BackendError("Adding funds online is being set up. Please contact support.", (e as Error).message);
      throw new BackendError("We could not create the top-up invoice just now. Please try again in a minute.", (e as Error).message);
    }
    const id = num(r.invoiceid);
    if (!id) throw new BackendError("We could not create the top-up invoice just now. Please try again in a minute.");
    return id;
  },

  async applyTopUpCredit(clientId, invoiceId, amount) {
    const marker = `[topup:${invoiceId}]`;
    try {
      const credits = await whmcs<Record<string, unknown>>("GetCredits", { clientid: clientId });
      if (allRows(credits, "credits", "credit").some((c) => s(c.description).includes(marker))) return;
      await whmcs(
        "AddCredit",
        {
          clientid: clientId,
          description: `Account credit top-up (invoice #${invoiceId}) ${marker}`,
          amount,
          type: "add",
          date: whmcsDate(0),
        },
        { timeoutMs: SLOW_MS },
      );
    } catch (e) {
      throw new BackendError(
        "Your payment is recorded, but adding the account credit is taking longer than usual. It will be added automatically — contact support if it does not appear.",
        (e as Error).message,
      );
    }
  },
};
