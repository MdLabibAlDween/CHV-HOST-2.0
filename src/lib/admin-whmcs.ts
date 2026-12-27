import "server-only";
import { isPermissionError, whmcs, WHMCS_URL, WhmcsError, whmcsConfigured } from "./whmcs";
import { CYCLES, type Currency, type Cycle } from "./types";

/**
 * Server-only helpers for the WHMCS control section of /admin.
 *
 * These wrap the WHMCS API actions an admin needs (clients, orders, invoices,
 * services, domains, tickets, catalog, system). They use a dedicated
 * WHMCS_ADMIN_IDENTIFIER / WHMCS_ADMIN_SECRET credential when set, otherwise the
 * storefront credential. Every caller must have checked requireAdmin() first.
 */

type Param = string | number | boolean | undefined | null;
type Params = Record<string, Param>;

export { WHMCS_URL };

export function adminCreds(): { identifier: string; secret: string; accessKey?: string } | undefined {
  const identifier = process.env.WHMCS_ADMIN_IDENTIFIER?.trim();
  const secret = process.env.WHMCS_ADMIN_SECRET?.trim();
  if (!identifier || !secret) return undefined;
  return { identifier, secret, accessKey: process.env.WHMCS_ADMIN_ACCESS_KEY?.trim() || undefined };
}

/** True when either the dedicated admin credential or the storefront credential is configured. */
export function adminWhmcsConfigured(): boolean {
  return Boolean(adminCreds() || whmcsConfigured());
}

export function adminCredentialSource(): "admin" | "storefront" | "none" {
  if (adminCreds()) return "admin";
  return whmcsConfigured() ? "storefront" : "none";
}

/**
 * WHMCS actions that only read data. Their answers are cached for a few seconds in
 * memory so moving between admin pages does not re-fetch everything from WHMCS.
 * Every admin write clears the whole cache (clearAdminCache) so changes show at once.
 */
const READ_ACTIONS = new Set([
  "GetProducts",
  "GetCurrencies",
  "GetPaymentMethods",
  "GetClientGroups",
  "GetClients",
  "GetClientsDetails",
  "GetCredits",
  "GetOrders",
  "GetOrderStatuses",
  "GetInvoices",
  "GetInvoice",
  "GetTransactions",
  "GetClientsProducts",
  "GetClientsDomains",
  "GetTickets",
  "GetTicket",
  "GetSupportDepartments",
  "GetSupportStatuses",
  "GetPromotions",
  "GetStats",
  "GetActivityLog",
  "GetServers",
  "GetHealthStatus",
  "GetAutomationLog",
  "WhmcsDetails",
  "GetAdminDetails",
  "GetStaffOnline",
  "DomainGetNameservers",
  "DomainGetLockingStatus",
  "DomainGetWhoisInfo",
]);
const READ_TTL_MS = 20_000;
const readCache = new Map<string, { at: number; value: unknown }>();

/** Drop every cached WHMCS read; call after an admin change so lists refresh immediately. */
export function clearAdminCache() {
  readCache.clear();
}

/** WHMCS call using the admin credential when configured. */
export async function awhmcs<T = Record<string, unknown>>(
  action: string,
  params: Params = {},
  opts: { timeoutMs?: number; revalidate?: number; tags?: string[] } = {},
): Promise<T & { result: string }> {
  const cacheable = READ_ACTIONS.has(action);
  const key = cacheable ? `${action}|${JSON.stringify(params)}` : "";
  if (cacheable) {
    const hit = readCache.get(key);
    if (hit && Date.now() - hit.at < READ_TTL_MS) return hit.value as T & { result: string };
  }
  const creds = adminCreds();
  const value = await whmcs<T>(action, params, { ...opts, ...(creds ?? {}) });
  if (cacheable) readCache.set(key, { at: Date.now(), value });
  return value;
}

/** Plain-language message for a failed WHMCS call. */
export function adminApiError(e: unknown): string {
  if (e instanceof WhmcsError) {
    if (isPermissionError(e)) {
      return `The WHMCS API role in use does not allow ${e.action}. In WHMCS open System Settings → API Roles and tick ${e.action} for the role behind this site's API credential (or for WHMCS_ADMIN_* if you set one).`;
    }
    if (/credentials are not configured/i.test(e.message)) return "WHMCS API credentials are not configured on this server.";
    if (/^Could not reach WHMCS/i.test(e.message)) return "Could not reach WHMCS. Check the connection and try again.";
    return e.message;
  }
  return e instanceof Error ? e.message : "Something went wrong while talking to WHMCS.";
}

/** Run a WHMCS call and return either its data or a friendly error, never throwing. */
export async function attempt<T>(fn: () => Promise<T>): Promise<{ data: T | null; error: string }> {
  try {
    return { data: await fn(), error: "" };
  } catch (e) {
    return { data: null, error: adminApiError(e) };
  }
}

export const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
export const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));
export const flag = (v: unknown) => v === true || v === 1 || v === "1" || v === "true" || v === "on";

/** WHMCS returns lists as { things: { thing: [...] } } and omits empty ones. */
export function list<T>(container: unknown, key: string): T[] {
  const inner = (container as Record<string, unknown> | undefined)?.[key];
  if (Array.isArray(inner)) return inner as T[];
  return inner && typeof inner === "object" ? [inner as T] : [];
}

/** Accept either a plain array or { key: [...] } / a single object. */
function nestedList(value: unknown, key: string): Record<string, unknown>[] {
  if (Array.isArray(value)) return value as Record<string, unknown>[];
  if (value && typeof value === "object") {
    const inner = (value as Record<string, unknown>)[key];
    if (Array.isArray(inner)) return inner as Record<string, unknown>[];
    if (inner && typeof inner === "object") return [inner as Record<string, unknown>];
  }
  return [];
}

function pageOf(page: number, perPage: number) {
  const p = Math.max(1, Math.floor(page) || 1);
  return { page: p, perPage, limitstart: (p - 1) * perPage, limitnum: perPage };
}

export interface Paged<T> {
  rows: T[];
  total: number;
  page: number;
  perPage: number;
}

/** Parse "YYYY-MM-DD HH:mm:ss" in Dhaka time to a Dhaka "YYYY-MM-DD HH:mm:ss" string. */
export function dhakaNow(): string {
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

export function dhakaDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Add days to a YYYY-MM-DD date string. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return date;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Add days to a "YYYY-MM-DD HH:mm:ss" datetime string. */
export function addDaysToDateTime(datetime: string, days: number): string {
  const [datePart, timePart = "00:00:00"] = datetime.split(" ");
  return `${addDays(datePart, days)} ${timePart}`;
}

/** Base64(PHP serialize(array(...))) — WHMCS expects this for customfields in some actions. */
export function phpSerializeB64(values: Record<string | number, string | number>): string {
  const entries = Object.entries(values);
  const body = entries
    .map(([k, v]) => {
      const key = /^\d+$/.test(k) ? `i:${Number(k)};` : `s:${Buffer.byteLength(k, "utf8")}:"${k}";`;
      const val = typeof v === "number" ? `i:${v};` : `s:${Buffer.byteLength(v, "utf8")}:"${v}";`;
      return key + val;
    })
    .join("");
  return Buffer.from(`a:${entries.length}:{${body}}`, "utf8").toString("base64");
}

/** "3 days ago / in 2 months" style relative helper for dates coming from WHMCS. */
export function plainDescription(html: string): string[] {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(li|p|div)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&nbsp;/g, " ")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 20);
}

/* ------------------------------------------------------------------ */
/* Currencies, payment methods, products                               */
/* ------------------------------------------------------------------ */

export async function adminCurrencies(): Promise<Currency[]> {
  const r = await awhmcs<{ currencies?: { currency?: Record<string, unknown>[] } }>("GetCurrencies", {}, { revalidate: 300 });
  return (r.currencies?.currency ?? []).map((c) => ({
    id: num(c.id),
    code: s(c.code),
    prefix: s(c.prefix),
    suffix: s(c.suffix),
    rate: num(c.rate) > 0 ? num(c.rate) : undefined,
  }));
}

export async function adminPaymentMethods(): Promise<{ module: string; name: string }[]> {
  const r = await awhmcs<{ paymentmethods?: unknown }>("GetPaymentMethods", {}, { revalidate: 300 });
  return list<{ module?: string; displayname?: string; name?: string }>(r.paymentmethods, "paymentmethod")
    .map((m) => ({ module: s(m.module), name: s(m.displayname || m.name || m.module) }))
    .filter((m) => m.module);
}

export interface AdminProduct {
  pid: number;
  gid: number;
  name: string;
  description: string;
  features: string[];
  type: string;
  module: string;
  paytype: string;
  hidden: boolean;
  stockcontrol: boolean;
  stocklevel: number;
  fields: { id: number; name: string; required: boolean }[];
  pricing: Record<string, Partial<Record<Cycle, { amount: number; setup: number }>>>;
}

const SETUP_KEY: Record<Cycle, string> = {
  monthly: "msetupfee",
  quarterly: "qsetupfee",
  semiannually: "ssetupfee",
  annually: "asetupfee",
  biennially: "bsetupfee",
  triennially: "tsetupfee",
};

export async function getAdminProducts(): Promise<AdminProduct[]> {
  const r = await awhmcs<{ products?: { product?: Record<string, unknown>[] } }>("GetProducts", {}, { timeoutMs: 30_000 });
  return list<Record<string, unknown>>(r.products, "product").map((p) => {
    const pricing: AdminProduct["pricing"] = {};
    for (const [code, row] of Object.entries((p.pricing as Record<string, Record<string, string>>) ?? {})) {
      const out: Partial<Record<Cycle, { amount: number; setup: number }>> = {};
      for (const cycle of CYCLES) {
        const amount = parseFloat(row?.[cycle] ?? "");
        if (Number.isFinite(amount) && amount >= 0) out[cycle] = { amount, setup: Math.max(0, parseFloat(row?.[SETUP_KEY[cycle]] ?? "") || 0) };
      }
      pricing[code] = out;
    }
    const description = s(p.description);
    return {
      pid: num(p.pid),
      gid: num(p.gid),
      name: s(p.name),
      description,
      features: plainDescription(description),
      type: s(p.type),
      module: s(p.module),
      paytype: s(p.paytype),
      hidden: flag(p.hidden),
      stockcontrol: flag(p.stockcontrol),
      stocklevel: num(p.stocklevel),
      fields: list<Record<string, unknown>>(p.customfields, "customfield")
        .map((c) => ({ id: num(c.id), name: s(c.name), required: flag(c.required) }))
        .filter((c) => c.id > 0 && c.name),
      pricing,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Clients                                                             */
/* ------------------------------------------------------------------ */

export interface ClientRow {
  id: number;
  firstname: string;
  lastname: string;
  fullname: string;
  company: string;
  email: string;
  status: string;
  created: string;
  groupId: number;
}

export async function listClients(opts: { search?: string; status?: string; page?: number; perPage?: number } = {}): Promise<Paged<ClientRow>> {
  const perPage = opts.perPage ?? 25;
  const { page, limitstart, limitnum } = pageOf(opts.page ?? 1, perPage);
  const r = await awhmcs<{ totalresults?: number | string; clients?: unknown }>("GetClients", {
    search: opts.search || undefined,
    status: opts.status || undefined,
    limitstart,
    limitnum,
    orderby: "id",
    sorting: "desc",
  });
  const rows = list<Record<string, unknown>>(r.clients, "client").map((c) => ({
    id: num(c.id),
    firstname: s(c.firstname),
    lastname: s(c.lastname),
    fullname: `${s(c.firstname)} ${s(c.lastname)}`.trim(),
    company: s(c.companyname),
    email: s(c.email),
    status: s(c.status),
    created: s(c.datecreated),
    groupId: num(c.groupid),
  }));
  return { rows, total: num(r.totalresults), page, perPage };
}

export interface ClientDetails {
  id: number;
  firstname: string;
  lastname: string;
  fullname: string;
  company: string;
  email: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
  countryName: string;
  phone: string;
  taxId: string;
  status: string;
  credit: number;
  currencyId: number;
  currencyCode: string;
  groupId: number;
  language: string;
  paymentMethod: string;
  notes: string;
  lastLogin: string;
  users: { id: number; name: string; email: string; owner: boolean }[];
  stats: Record<string, unknown>;
}

export async function getClientDetails(clientId: number): Promise<ClientDetails> {
  const r = await awhmcs<{ client?: Record<string, unknown>; stats?: Record<string, unknown> }>("GetClientsDetails", {
    clientid: clientId,
    stats: true,
  });
  const c = (r.client ?? (r as unknown as Record<string, unknown>)) as Record<string, unknown>;
  const id = num(c.id ?? c.userid ?? c.client_id);
  return {
    id: id || clientId,
    firstname: s(c.firstname),
    lastname: s(c.lastname),
    fullname: s(c.fullname) || `${s(c.firstname)} ${s(c.lastname)}`.trim(),
    company: s(c.companyname),
    email: s(c.email),
    address1: s(c.address1),
    address2: s(c.address2),
    city: s(c.city),
    state: s(c.state) || s(c.fullstate),
    postcode: s(c.postcode),
    country: s(c.countrycode) || s(c.country),
    countryName: s(c.countryname),
    phone: s(c.phonenumberformatted) || s(c.phonenumber),
    taxId: s(c.tax_id),
    status: s(c.status),
    credit: num(c.credit),
    currencyId: num(c.currency),
    currencyCode: s(c.currency_code),
    groupId: num(c.groupid),
    language: s(c.language),
    paymentMethod: s(c.defaultgateway),
    notes: s(c.notes),
    lastLogin: s(c.lastlogin),
    users: nestedList(c.users, "user")
      .map((u) => ({ id: num(u.id), name: s(u.name), email: s(u.email), owner: flag(u.is_owner) }))
      .filter((u) => u.id > 0),
    stats: r.stats ?? {},
  };
}

export async function clientGroups(): Promise<{ id: number; name: string }[]> {
  const r = await awhmcs<{ groups?: unknown }>("GetClientGroups", {}, { revalidate: 300 });
  return list<Record<string, unknown>>(r.groups, "group").map((g) => ({ id: num(g.id), name: s(g.groupname) }));
}

export interface CreditRow {
  id: number;
  date: string;
  description: string;
  amount: number;
  relid: number;
}

export async function getCredits(clientId: number): Promise<CreditRow[]> {
  const r = await awhmcs<Record<string, unknown>>("GetCredits", { clientid: clientId });
  return list<Record<string, unknown>>(r.credits, "credit").map((c) => ({
    id: num(c.id),
    date: s(c.date),
    description: s(c.description),
    amount: num(c.amount),
    relid: num(c.relid),
  }));
}

/* ------------------------------------------------------------------ */
/* Orders                                                              */
/* ------------------------------------------------------------------ */

export interface OrderLineItem {
  type: string;
  relid: number;
  producttype: string;
  product: string;
  domain: string;
  billingcycle: string;
  amount: number;
  status: string;
}

export interface OrderRow {
  id: number;
  ordernum: string;
  userid: number;
  clientName: string;
  date: string;
  amount: number;
  paymentMethod: string;
  paymentMethodName: string;
  invoiceId: number;
  status: string;
  paymentStatus: string;
  currencyPrefix: string;
  currencySuffix: string;
  promocode: string;
  notes: string;
  ipaddress: string;
  lineItems: OrderLineItem[];
}

function mapOrder(o: Record<string, unknown>): OrderRow {
  return {
    id: num(o.id),
    ordernum: s(o.ordernum),
    userid: num(o.userid),
    clientName: s(o.name),
    date: s(o.date),
    amount: num(o.amount),
    paymentMethod: s(o.paymentmethod),
    paymentMethodName: s(o.paymentmethodname) || s(o.paymentmethod),
    invoiceId: num(o.invoiceid),
    status: s(o.status),
    paymentStatus: s(o.paymentstatus),
    currencyPrefix: s(o.currencyprefix),
    currencySuffix: s(o.currencysuffix),
    promocode: s(o.promocode),
    notes: s(o.notes),
    ipaddress: s(o.ipaddress),
    lineItems: list<Record<string, unknown>>(o.lineitems, "lineitem").map((li) => ({
      type: s(li.type),
      relid: num(li.relid),
      producttype: s(li.producttype),
      product: s(li.product),
      domain: s(li.domain),
      billingcycle: s(li.billingcycle),
      amount: num(li.amount),
      status: s(li.status),
    })),
  };
}

export async function listOrders(
  opts: { id?: number; userId?: number; status?: string; page?: number; perPage?: number } = {},
): Promise<Paged<OrderRow>> {
  const perPage = opts.perPage ?? 25;
  const { page, limitstart, limitnum } = pageOf(opts.page ?? 1, perPage);
  const r = await awhmcs<{ totalresults?: number | string; orders?: unknown }>("GetOrders", {
    id: opts.id || undefined,
    userid: opts.userId || undefined,
    status: opts.status || undefined,
    limitstart,
    limitnum,
  });
  const rows = list<Record<string, unknown>>(r.orders, "order").map(mapOrder);
  return { rows, total: num(r.totalresults), page, perPage };
}

export async function getOrder(orderId: number): Promise<OrderRow | null> {
  const r = await awhmcs<{ orders?: unknown }>("GetOrders", { id: orderId, limitnum: 1 });
  const o = list<Record<string, unknown>>(r.orders, "order").find((x) => num(x.id) === orderId);
  return o ? mapOrder(o) : null;
}

export async function orderStatuses(): Promise<{ title: string; count: number }[]> {
  const r = await awhmcs<{ statuses?: unknown }>("GetOrderStatuses", {}, { revalidate: 60 });
  return list<Record<string, unknown>>(r.statuses, "status").map((x) => ({ title: s(x.title), count: num(x.count) }));
}

/* ------------------------------------------------------------------ */
/* Invoices                                                            */
/* ------------------------------------------------------------------ */

export interface InvoiceRow {
  id: number;
  userid: number;
  clientName: string;
  invoicenum: string;
  date: string;
  duedate: string;
  datepaid: string;
  total: number;
  status: string;
  paymentMethod: string;
  currencyCode: string;
  currencyPrefix: string;
}

function isZeroDate(v: string) {
  return !v || v.startsWith("0000-00-00");
}

export async function listInvoices(
  opts: { userId?: number; status?: string; page?: number; perPage?: number } = {},
): Promise<Paged<InvoiceRow>> {
  const perPage = opts.perPage ?? 25;
  const { page, limitstart, limitnum } = pageOf(opts.page ?? 1, perPage);
  const r = await awhmcs<{ totalresults?: number | string; invoices?: unknown }>("GetInvoices", {
    userid: opts.userId || undefined,
    status: opts.status || undefined,
    limitstart,
    limitnum,
    orderby: "id",
    order: "desc",
  });
  const rows = list<Record<string, unknown>>(r.invoices, "invoice").map((i) => ({
    id: num(i.id),
    userid: num(i.userid),
    clientName: `${s(i.firstname)} ${s(i.lastname)}`.trim(),
    invoicenum: s(i.invoicenum),
    date: s(i.date),
    duedate: s(i.duedate),
    datepaid: isZeroDate(s(i.datepaid)) ? "" : s(i.datepaid),
    total: num(i.total),
    status: s(i.status),
    paymentMethod: s(i.paymentmethod),
    currencyCode: s(i.currencycode),
    currencyPrefix: s(i.currencyprefix),
  }));
  return { rows, total: num(r.totalresults), page, perPage };
}

export interface InvoiceItem {
  id: number;
  description: string;
  amount: number;
  taxed: boolean;
  type: string;
  relid: number;
}

export interface InvoiceDetails {
  id: number;
  invoicenum: string;
  userid: number;
  date: string;
  duedate: string;
  datepaid: string;
  subtotal: number;
  credit: number;
  tax: number;
  total: number;
  balance: number;
  status: string;
  paymentMethod: string;
  notes: string;
  items: InvoiceItem[];
}

export async function getInvoice(invoiceId: number): Promise<InvoiceDetails | null> {
  let r: Record<string, unknown>;
  try {
    r = await awhmcs<Record<string, unknown>>("GetInvoice", { invoiceid: invoiceId });
  } catch (e) {
    if (e instanceof WhmcsError && /not found/i.test(e.message)) return null;
    throw e;
  }
  return {
    id: num(r.invoiceid),
    invoicenum: s(r.invoicenum),
    userid: num(r.userid),
    date: s(r.date),
    duedate: s(r.duedate),
    datepaid: isZeroDate(s(r.datepaid)) ? "" : s(r.datepaid),
    subtotal: num(r.subtotal),
    credit: num(r.credit),
    tax: num(r.tax) + num(r.tax2),
    total: num(r.total),
    balance: num(r.balance),
    status: s(r.status),
    paymentMethod: s(r.paymentmethod),
    notes: s(r.notes),
    items: list<Record<string, unknown>>(r.items, "item").map((it) => ({
      id: num(it.id),
      description: s(it.description),
      amount: num(it.amount),
      taxed: flag(it.taxed),
      type: s(it.type),
      relid: num(it.relid),
    })),
  };
}

export interface TransactionRow {
  id: number;
  userid: number;
  invoiceId: number;
  gateway: string;
  date: string;
  description: string;
  amountIn: number;
  fees: number;
  amountOut: number;
  transid: string;
  refundid: number;
}

export async function getTransactions(opts: { invoiceId?: number; clientId?: number } = {}): Promise<TransactionRow[]> {
  const r = await awhmcs<{ transactions?: unknown }>("GetTransactions", {
    invoiceid: opts.invoiceId || undefined,
    clientid: opts.clientId || undefined,
  });
  return list<Record<string, unknown>>(r.transactions, "transaction").map((t) => ({
    id: num(t.id),
    userid: num(t.userid),
    invoiceId: num(t.invoiceid),
    gateway: s(t.gateway),
    date: s(t.date),
    description: s(t.description),
    amountIn: num(t.amountin),
    fees: num(t.fees),
    amountOut: num(t.amountout),
    transid: s(t.transid),
    refundid: num(t.refundid),
  }));
}

/* ------------------------------------------------------------------ */
/* Services (client products)                                          */
/* ------------------------------------------------------------------ */

export interface ServiceRow {
  id: number;
  clientid: number;
  orderid: number;
  ordernumber: string;
  pid: number;
  name: string;
  groupname: string;
  domain: string;
  status: string;
  billingcycle: string;
  firstpaymentamount: number;
  recurringamount: number;
  nextduedate: string;
  regdate: string;
  paymentmethod: string;
  paymentmethodname: string;
  username: string;
  password: string;
  serverid: number;
  servername: string;
  serverip: string;
  serverhostname: string;
  dedicatedip: string;
  assignedips: string;
  suspensionreason: string;
  notes: string;
  subscriptionid: string;
  diskusage: number;
  disklimit: number;
  bwusage: number;
  bwlimit: number;
  lastupdate: string;
  customfields: { id: number; name: string; value: string }[];
  configoptions: { id: number; option: string; type: string; value: string }[];
}

function mapService(p: Record<string, unknown>): ServiceRow {
  return {
    id: num(p.id),
    clientid: num(p.clientid),
    orderid: num(p.orderid),
    ordernumber: s(p.ordernumber),
    pid: num(p.pid),
    name: s(p.name),
    groupname: s(p.groupname),
    domain: s(p.domain),
    status: s(p.status),
    billingcycle: s(p.billingcycle),
    firstpaymentamount: num(p.firstpaymentamount),
    recurringamount: num(p.recurringamount),
    nextduedate: s(p.nextduedate),
    regdate: s(p.regdate),
    paymentmethod: s(p.paymentmethod),
    paymentmethodname: s(p.paymentmethodname),
    username: s(p.username),
    password: s(p.password),
    serverid: num(p.serverid),
    servername: s(p.servername),
    serverip: s(p.serverip),
    serverhostname: s(p.serverhostname),
    dedicatedip: s(p.dedicatedip),
    assignedips: s(p.assignedips),
    suspensionreason: s(p.suspensionreason),
    notes: s(p.notes),
    subscriptionid: s(p.subscriptionid),
    diskusage: num(p.diskusage),
    disklimit: num(p.disklimit),
    bwusage: num(p.bwusage),
    bwlimit: num(p.bwlimit),
    lastupdate: s(p.lastupdate),
    customfields: list<Record<string, unknown>>(p.customfields, "customfield").map((f) => ({
      id: num(f.id),
      name: s(f.name),
      value: s(f.value),
    })),
    configoptions: list<Record<string, unknown>>(p.configoptions, "configoption").map((o) => ({
      id: num(o.id),
      option: s(o.option),
      type: s(o.type),
      value: s(o.value),
    })),
  };
}

export async function listServices(
  opts: { clientId?: number; serviceId?: number; domain?: string; page?: number; perPage?: number } = {},
): Promise<Paged<ServiceRow>> {
  const perPage = opts.perPage ?? 25;
  const { page, limitstart, limitnum } = pageOf(opts.page ?? 1, perPage);
  const r = await awhmcs<{ totalresults?: number | string; products?: unknown }>("GetClientsProducts", {
    clientid: opts.clientId || undefined,
    serviceid: opts.serviceId || undefined,
    domain: opts.domain || undefined,
    limitstart,
    limitnum,
  });
  const rows = list<Record<string, unknown>>(r.products, "product").map(mapService);
  return { rows, total: num(r.totalresults), page, perPage };
}

export async function getService(serviceId: number): Promise<ServiceRow | null> {
  const r = await awhmcs<{ products?: unknown }>("GetClientsProducts", { serviceid: serviceId, limitnum: 1 });
  const p = list<Record<string, unknown>>(r.products, "product").find((x) => num(x.id) === serviceId);
  return p ? mapService(p) : null;
}

/* ------------------------------------------------------------------ */
/* Domains                                                             */
/* ------------------------------------------------------------------ */

export interface DomainRow {
  id: number;
  userid: number;
  orderid: number;
  regtype: string;
  domainname: string;
  registrar: string;
  regperiod: number;
  firstpaymentamount: number;
  recurringamount: number;
  paymentmethod: string;
  paymentmethodname: string;
  regdate: string;
  expirydate: string;
  nextduedate: string;
  status: string;
  subscriptionid: string;
  dnsmanagement: boolean;
  emailforwarding: boolean;
  idprotection: boolean;
  donotrenew: boolean;
  notes: string;
}

function mapDomain(d: Record<string, unknown>): DomainRow {
  return {
    id: num(d.id),
    userid: num(d.userid),
    orderid: num(d.orderid),
    regtype: s(d.regtype),
    domainname: s(d.domainname),
    registrar: s(d.registrar),
    regperiod: num(d.regperiod),
    firstpaymentamount: num(d.firstpaymentamount),
    recurringamount: num(d.recurringamount),
    paymentmethod: s(d.paymentmethod),
    paymentmethodname: s(d.paymentmethodname),
    regdate: s(d.regdate),
    expirydate: s(d.expirydate),
    nextduedate: s(d.nextduedate),
    status: s(d.status),
    subscriptionid: s(d.subscriptionid),
    dnsmanagement: flag(d.dnsmanagement),
    emailforwarding: flag(d.emailforwarding),
    idprotection: flag(d.idprotection),
    donotrenew: flag(d.donotrenew),
    notes: s(d.notes),
  };
}

export async function listDomains(
  opts: { clientId?: number; domainId?: number; domain?: string; page?: number; perPage?: number } = {},
): Promise<Paged<DomainRow>> {
  const perPage = opts.perPage ?? 25;
  const { page, limitstart, limitnum } = pageOf(opts.page ?? 1, perPage);
  const r = await awhmcs<{ totalresults?: number | string; domains?: unknown }>("GetClientsDomains", {
    clientid: opts.clientId || undefined,
    domainid: opts.domainId || undefined,
    domain: opts.domain || undefined,
    limitstart,
    limitnum,
  });
  const rows = list<Record<string, unknown>>(r.domains, "domain").map(mapDomain);
  return { rows, total: num(r.totalresults), page, perPage };
}

export async function getDomain(domainId: number): Promise<DomainRow | null> {
  const r = await awhmcs<{ domains?: unknown }>("GetClientsDomains", { domainid: domainId, limitnum: 1 });
  const d = list<Record<string, unknown>>(r.domains, "domain").find((x) => num(x.id) === domainId);
  return d ? mapDomain(d) : null;
}

/** Domain nameservers from the registrar (throws when the registrar cannot report them). */
export async function domainNameservers(domainId: number): Promise<string[]> {
  const r = await awhmcs<Record<string, unknown>>("DomainGetNameservers", { domainid: domainId }, { timeoutMs: 45_000 });
  return [1, 2, 3, 4, 5].map((n) => s(r[`ns${n}`])).filter(Boolean);
}

export async function domainLockStatus(domainId: number): Promise<"locked" | "unlocked" | "unknown"> {
  const r = await awhmcs<Record<string, unknown>>("DomainGetLockingStatus", { domainid: domainId }, { timeoutMs: 45_000 });
  const v = r.lockstatus;
  return flag(v) ? "locked" : v === 0 || v === "0" || v === false || v === "false" ? "unlocked" : "unknown";
}

/** Raw WHOIS fields returned by DomainGetWhoisInfo, keyed by contact type. */
export type WhoisType = "Registrant" | "Admin" | "Tech" | "Billing";
export type WhoisSets = Partial<Record<WhoisType, Record<string, string>>>;

export async function domainWhois(domainId: number): Promise<WhoisSets> {
  const r = await awhmcs<Record<string, unknown>>("DomainGetWhoisInfo", { domainid: domainId }, { timeoutMs: 45_000 });
  const out: WhoisSets = {};
  for (const type of ["Registrant", "Admin", "Tech", "Billing"] as WhoisType[]) {
    const raw = r[type];
    if (raw && typeof raw === "object") {
      out[type] = Object.fromEntries(Object.entries(raw as Record<string, unknown>).map(([k, v]) => [k, s(v)]));
    }
  }
  return out;
}

/** XML payload DomainUpdateWhoisInfo expects (same field names DomainGetWhoisInfo returns). */
export function whoisXml(type: WhoisType, fields: Record<string, string>): string {
  const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const order = ["First_Name", "Last_Name", "Company_Name", "Email_Address", "Address_1", "Address_2", "City", "State", "Postcode", "Country", "Phone_Number"];
  const body = order.map((tag) => `<${tag}>${esc(fields[tag] ?? "")}</${tag}>`).join("");
  return `<contactdetails><${type}>${body}</${type}></contactdetails>`;
}

/* ------------------------------------------------------------------ */
/* Tickets                                                             */
/* ------------------------------------------------------------------ */

export interface TicketRow {
  id: number;
  tid: string;
  deptid: number;
  userid: number;
  name: string;
  email: string;
  subject: string;
  status: string;
  priority: string;
  date: string;
  lastreply: string;
  flag: number;
  service: string;
}

function mapTicket(t: Record<string, unknown>): TicketRow {
  return {
    id: num(t.id),
    tid: s(t.tid),
    deptid: num(t.deptid),
    userid: num(t.userid),
    name: s(t.requestor_name) || s(t.owner_name) || s(t.name),
    email: s(t.requestor_email) || s(t.email),
    subject: s(t.subject),
    status: s(t.status),
    priority: s(t.priority),
    date: s(t.date),
    lastreply: s(t.lastreply),
    flag: num(t.flag),
    service: s(t.service),
  };
}

export async function listTickets(
  opts: { clientId?: number; status?: string; deptId?: number; subject?: string; page?: number; perPage?: number } = {},
): Promise<Paged<TicketRow>> {
  const perPage = opts.perPage ?? 25;
  const { page, limitstart, limitnum } = pageOf(opts.page ?? 1, perPage);
  const r = await awhmcs<{ totalresults?: number | string; tickets?: unknown }>("GetTickets", {
    clientid: opts.clientId || undefined,
    status: opts.status || undefined,
    deptid: opts.deptId || undefined,
    subject: opts.subject || undefined,
    ignore_dept_assignments: true,
    limitstart,
    limitnum,
  });
  const rows = list<Record<string, unknown>>(r.tickets, "ticket").map(mapTicket);
  return { rows, total: num(r.totalresults), page, perPage };
}

export interface TicketReply {
  id: number;
  author: string;
  email: string;
  date: string;
  message: string;
  staff: boolean;
}

export interface TicketNote {
  id: number;
  admin: string;
  date: string;
  message: string;
}

export interface TicketDetails extends TicketRow {
  deptname: string;
  admin: string;
  cc: string;
  replies: TicketReply[];
  notes: TicketNote[];
}

export async function getTicket(ticketId: number): Promise<TicketDetails | null> {
  let r: Record<string, unknown>;
  try {
    r = await awhmcs<Record<string, unknown>>("GetTicket", { ticketid: ticketId, repliessort: "ASC" });
  } catch (e) {
    if (e instanceof WhmcsError && /not found/i.test(e.message)) return null;
    throw e;
  }
  const replies = nestedList(r.replies, "reply");
  const notes = nestedList(r.notes, "note");
  return {
    ...mapTicket({ ...r, id: r.ticketid, name: r.name, email: r.email }),
    deptname: s(r.deptname),
    admin: s(r.admin),
    cc: s(r.cc),
    replies: replies.map((x) => {
      const staff = Boolean(s(x.admin)) || s(x.requestor_type) === "Operator" || s(x.requestor_type) === "Admin";
      return {
        id: num(x.replyid),
        author: s(x.admin) || s(x.requestor_name) || s(x.name) || s(x.email) || "Unknown",
        email: s(x.email),
        date: s(x.date),
        message: s(x.message),
        staff,
      };
    }),
    notes: notes.map((n) => ({
      id: num(n.noteid ?? n.id),
      admin: s(n.admin),
      date: s(n.date),
      message: s(n.message),
    })),
  };
}

export async function departments(): Promise<{ id: number; name: string }[]> {
  const r = await awhmcs<{ departments?: unknown }>("GetSupportDepartments", { ignore_dept_assignments: true }, { revalidate: 300 });
  return list<Record<string, unknown>>(r.departments, "department")
    .map((d) => ({ id: num(d.id), name: s(d.name) }))
    .filter((d) => d.id > 0);
}

export async function supportStatuses(): Promise<{ title: string; count: number }[]> {
  const r = await awhmcs<{ statuses?: unknown }>("GetSupportStatuses", {}, { revalidate: 60 });
  return list<Record<string, unknown>>(r.statuses, "status").map((x) => ({ title: s(x.title), count: num(x.count) })).filter((x) => x.title);
}

/* ------------------------------------------------------------------ */
/* Promotions, stats, system                                           */
/* ------------------------------------------------------------------ */

export interface PromotionRow {
  id: number;
  code: string;
  type: string;
  value: number;
  recurring: boolean;
  uses: number;
  maxuses: number;
  startdate: string;
  expirationdate: string;
  notes: string;
  appliesTo: string;
}

export async function getPromotions(code?: string): Promise<PromotionRow[]> {
  const r = await awhmcs<{ promotions?: unknown }>("GetPromotions", { code: code || undefined });
  return list<Record<string, unknown>>(r.promotions, "promotion").map((p) => ({
    id: num(p.id),
    code: s(p.code),
    type: s(p.type),
    value: num(p.value),
    recurring: flag(p.recurring),
    uses: num(p.uses),
    maxuses: num(p.maxuses),
    startdate: isZeroDate(s(p.startdate)) ? "" : s(p.startdate),
    expirationdate: isZeroDate(s(p.expirationdate)) ? "" : s(p.expirationdate),
    notes: s(p.notes),
    appliesTo: s(p.appliesto),
  }));
}

export type Stats = Record<string, string | number>;

export async function getStats(): Promise<Stats> {
  const r = await awhmcs<Record<string, unknown>>("GetStats", { timeline_days: 0 });
  const out: Stats = {};
  for (const [k, v] of Object.entries(r)) {
    if (k === "result" || k === "timeline_data") continue;
    if (typeof v === "string" || typeof v === "number") out[k] = v;
  }
  return out;
}

export interface ActivityRow {
  id: number;
  date: string;
  description: string;
  user: string;
  ip: string;
  clientId: number;
}

export async function getActivity(opts: { clientId?: number; description?: string; page?: number; perPage?: number } = {}) {
  const perPage = opts.perPage ?? 30;
  const { page, limitstart, limitnum } = pageOf(opts.page ?? 1, perPage);
  const r = await awhmcs<{ totalresults?: number | string; activity?: unknown }>("GetActivityLog", {
    clientid: opts.clientId || undefined,
    description: opts.description || undefined,
    limitstart,
    limitnum,
  });
  const rows: ActivityRow[] = list<Record<string, unknown>>(r.activity, "entry").map((e) => ({
    id: num(e.id),
    date: s(e.date),
    description: s(e.description),
    user: s(e.username),
    ip: s(e.ipaddress),
    clientId: num(e.clientId ?? e.userid),
  }));
  return { rows, total: num(r.totalresults), page, perPage };
}

export interface ServerRow {
  id: number;
  name: string;
  hostname: string;
  ipaddress: string;
  active: boolean;
  activeServices: number;
  maxAllowedServices: number;
  percentUsed: number;
  module: string;
  status: string;
}

export async function getServers(fetchStatus = true): Promise<ServerRow[]> {
  const r = await awhmcs<{ servers?: unknown }>("GetServers", { fetchStatus: fetchStatus ? 1 : 0 }, { timeoutMs: 45_000 });
  const raw = Array.isArray(r.servers) ? (r.servers as Record<string, unknown>[]) : list<Record<string, unknown>>(r.servers, "server");
  return raw.map((x) => {
    const st = (x.status && typeof x.status === "object" ? x.status : {}) as Record<string, unknown>;
    return {
      id: num(x.id),
      name: s(x.name),
      hostname: s(x.hostname),
      ipaddress: s(x.ipaddress),
      active: flag(x.active),
      activeServices: num(x.activeServices),
      maxAllowedServices: num(x.maxAllowedServices),
      percentUsed: num(x.percentUsed),
      module: s(x.module),
      status: [st.http !== undefined ? `HTTP ${flag(st.http) || s(st.http) === "true" ? "OK" : "down"}` : "", st.uptime ? `uptime ${s(st.uptime)}` : "", st.load ? `load ${s(st.load)}` : ""]
        .filter(Boolean)
        .join(" · "),
    };
  });
}

function withoutResult(r: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) if (k !== "result") out[k] = v;
  return out;
}

export async function getHealthStatus(): Promise<Record<string, unknown>> {
  const r = await awhmcs<Record<string, unknown>>("GetHealthStatus", { fetchStatus: 0 }, { timeoutMs: 45_000 });
  return withoutResult(r);
}

export async function getAutomationLog(): Promise<Record<string, unknown>> {
  const r = await awhmcs<Record<string, unknown>>("GetAutomationLog", {});
  return withoutResult(r);
}

export async function getWhmcsVersion(): Promise<string> {
  const r = await awhmcs<{ whmcs?: { version?: string; canonicalversion?: string } }>("WhmcsDetails", {});
  return s(r.whmcs?.version);
}

export async function getAdminDetails(): Promise<{ id: number; name: string; permissions: string[] }> {
  const r = await awhmcs<Record<string, unknown>>("GetAdminDetails", {});
  return { id: num(r.adminid), name: s(r.name), permissions: s(r.allowedpermissions).split(",").map((x) => x.trim()).filter(Boolean) };
}

export async function getStaffOnline(): Promise<{ username: string; loginTime: string; lastVisit: string; ip: string }[]> {
  const r = await awhmcs<{ staffonline?: unknown }>("GetStaffOnline", {});
  return list<Record<string, unknown>>(r.staffonline, "staff").map((x) => ({
    username: s(x.adminusername),
    loginTime: s(x.logintime),
    lastVisit: s(x.lastvisit),
    ip: s(x.ipaddress),
  }));
}

/* ------------------------------------------------------------------ */
/* Admin API permission probes                                         */
/* ------------------------------------------------------------------ */

/** Every WHMCS API action the admin section calls, with a harmless probe (no real record is touched). */
export const ADMIN_PERMISSION_PROBES: { group: string; actions: [string, Params][] }[] = [
  {
    group: "Overview & system",
    actions: [
      ["GetStats", {}],
      ["GetActivityLog", { limitnum: 1 }],
      ["GetAutomationLog", {}],
      ["GetHealthStatus", { fetchStatus: 0 }],
      ["GetServers", { fetchStatus: 0 }],
      ["WhmcsDetails", {}],
      ["GetAdminDetails", {}],
      ["GetStaffOnline", {}],
    ],
  },
  {
    group: "Clients",
    actions: [
      ["GetClients", { limitnum: 1 }],
      ["GetClientsDetails", { clientid: 0 }],
      ["AddClient", { firstname: "", lastname: "", email: "", address1: "", city: "", state: "", postcode: "", country: "", phonenumber: "" }],
      ["UpdateClient", { clientid: 0 }],
      ["AddCredit", { clientid: 0, description: "permission probe", amount: 0, type: "add" }],
      ["GetCredits", { clientid: 0 }],
      ["AddClientNote", { userid: 0, notes: "permission probe" }],
      ["GetClientGroups", {}],
      ["CloseClient", { clientid: 0 }],
      ["DeleteClient", { clientid: 0 }],
      ["ResetPassword", { id: 0 }],
      ["SendEmail", { messagename: "Client Signup Email", id: 0 }],
    ],
  },
  {
    group: "Orders",
    actions: [
      ["GetOrders", { userid: 0, limitnum: 1 }],
      ["GetOrderStatuses", {}],
      ["AddOrder", { clientid: 0 }],
      ["AcceptOrder", { orderid: 0 }],
      ["CancelOrder", { orderid: 0 }],
      ["FraudOrder", { orderid: 0 }],
      ["PendingOrder", { orderid: 0 }],
      ["DeleteOrder", { orderid: 0 }],
    ],
  },
  {
    group: "Invoices & billing",
    actions: [
      ["GetInvoices", { userid: 0, limitnum: 1 }],
      ["GetInvoice", { invoiceid: 0 }],
      ["CreateInvoice", { userid: 0 }],
      ["UpdateInvoice", { invoiceid: 0 }],
      ["AddInvoicePayment", { invoiceid: 0 }],
      ["ApplyCredit", { invoiceid: 0, amount: 0 }],
      ["GetTransactions", { invoiceid: 0 }],
      ["GetCurrencies", {}],
      ["GetPaymentMethods", {}],
    ],
  },
  {
    group: "Services",
    actions: [
      ["GetClientsProducts", { clientid: 0, limitnum: 1 }],
      ["UpdateClientProduct", { serviceid: 0 }],
      ["ModuleCreate", { serviceid: 0 }],
      ["ModuleSuspend", { serviceid: 0 }],
      ["ModuleUnsuspend", { serviceid: 0 }],
      ["ModuleTerminate", { serviceid: 0 }],
      ["ModuleChangePw", { serviceid: 0 }],
      ["ModuleChangePackage", { serviceid: 0 }],
      ["ModuleCustom", { serviceid: 0, func_name: "probe" }],
      ["UpgradeProduct", { serviceid: 0, calconly: 1, paymentmethod: "x", type: "product", newproductid: 0 }],
    ],
  },
  {
    group: "Domains",
    actions: [
      ["GetClientsDomains", { clientid: 0, limitnum: 1 }],
      ["DomainRenew", { domainid: 0 }],
      ["UpdateClientDomain", { domainid: 0 }],
      ["DomainGetNameservers", { domainid: 0 }],
      ["DomainUpdateNameservers", { domainid: 0, ns1: "ns1.invalid", ns2: "ns2.invalid" }],
      ["DomainGetLockingStatus", { domainid: 0 }],
      ["DomainUpdateLockingStatus", { domainid: 0 }],
      ["DomainGetWhoisInfo", { domainid: 0 }],
      ["DomainUpdateWhoisInfo", { domainid: 0, xml: "" }],
      ["DomainRequestEPP", { domainid: 0 }],
      ["DomainToggleIdProtect", { domainid: 0 }],
      ["DomainRegister", { domainid: 0 }],
      ["DomainTransfer", { domainid: 0 }],
      ["DomainRelease", { domainid: 0, newtag: "" }],
      ["GetRegistrars", {}],
    ],
  },
  {
    group: "Tickets",
    actions: [
      ["GetTickets", { clientid: 0, limitnum: 1 }],
      ["GetTicket", { ticketid: 0 }],
      ["OpenTicket", { clientid: 0 }],
      ["AddTicketReply", { ticketid: 0 }],
      ["AddTicketNote", { ticketid: 0 }],
      ["UpdateTicket", { ticketid: 0 }],
      ["DeleteTicket", { ticketid: 0 }],
      ["GetSupportDepartments", {}],
      ["GetSupportStatuses", {}],
    ],
  },
  {
    group: "Products & promotions",
    actions: [
      ["GetProducts", {}],
      ["AddProduct", {}],
      ["GetPromotions", {}],
    ],
  },
];

let permCache: { at: number; identifier: string; missing: string[] } | null = null;

/** Runs every probe (with limited concurrency) and returns the actions the API role does not allow. Cached 10 min. */
export async function missingAdminPermissions(): Promise<string[]> {
  if (!adminWhmcsConfigured()) return [];
  const creds = adminCreds();
  const identifier = creds?.identifier ?? process.env.WHMCS_IDENTIFIER ?? "";
  if (permCache && permCache.at > Date.now() - 10 * 60_000 && permCache.identifier === identifier) return permCache.missing;

  const probes = ADMIN_PERMISSION_PROBES.flatMap((g) => g.actions);
  const missing: string[] = [];
  const queue = [...probes];
  const worker = async () => {
    for (let item = queue.shift(); item; item = queue.shift()) {
      const [action, params] = item;
      try {
        await awhmcs(action, params);
      } catch (e) {
        if (isPermissionError(e)) missing.push(action);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(8, probes.length) }, worker));
  const order = probes.map(([a]) => a);
  const sorted = [...new Set(missing)].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  permCache = { at: Date.now(), identifier, missing: sorted };
  return sorted;
}

/** Group the missing actions under their section for display. */
export function groupMissingPermissions(missing: string[]): { group: string; actions: string[] }[] {
  const set = new Set(missing);
  return ADMIN_PERMISSION_PROBES.map(({ group, actions }) => ({
    group,
    actions: actions.map(([a]) => a).filter((a) => set.has(a)),
  })).filter((g) => g.actions.length);
}
