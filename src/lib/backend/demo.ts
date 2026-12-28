import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { seedCatalog } from "../seed-catalog";
import { CYCLE_LABEL, type Cycle } from "../types";
import { calcGatewayFee, gatewayFeeBase, isGatewayFeeItem, topUpCreditAmount } from "../gateway-fees";
import { resolveGatewayFees } from "../gateway-settings";
import {
  BackendError,
  CREDIT_TOPUP_PREFIX,
  type Backend,
  type ClientDetails,
  type ContactInput,
  type CustomerContact,
  type CustomerOrder,
  type CustomerOrderItem,
  type CustomerQuote,
  type CustomerTransaction,
  type Invoice,
  type Service,
  type Ticket,
} from "./types";

/**
 * Local demo store, used ONLY when WHMCS API credentials are not configured,
 * so sign-up, cart, checkout and the portal can be tested before go-live.
 * Data lives in data/demo-store.json. Never used once WHMCS is connected.
 */

interface Store {
  seq: number;
  clients: (ClientDetails & { passwordHash: string })[];
  invoices: (Invoice & { clientId: number })[];
  services: (Service & { clientId: number; invoiceId: number })[];
  tickets: (Ticket & { clientId: number; message: string; replies?: { name: string; date: string; message: string; staff: boolean }[] })[];
  orders: (CustomerOrder & { clientId: number })[];
  transactions: (CustomerTransaction & { clientId: number })[];
  quotes: (CustomerQuote & { clientId: number })[];
  contacts: (CustomerContact & { clientId: number })[];
  topups: { invoiceId: number; clientId: number; amount: number }[];
}

const FILE = path.join(process.cwd(), "data", "demo-store.json");

const emptyStore = (): Store => ({ seq: 1000, clients: [], invoices: [], services: [], tickets: [], orders: [], transactions: [], quotes: [], contacts: [], topups: [] });

async function load(): Promise<Store> {
  try {
    const parsed = JSON.parse(await fs.readFile(FILE, "utf8")) as Partial<Store>;
    return { ...emptyStore(), ...parsed };
  } catch {
    return emptyStore();
  }
}

async function save(store: Store) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(store, null, 2), "utf8");
}

function hash(pw: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pw, salt, 32).toString("hex")}`;
}

function verify(pw: string, stored: string) {
  const [salt, h] = stored.split(":");
  const a = Buffer.from(h, "hex");
  const b = scryptSync(pw, salt, 32);
  return a.length === b.length && timingSafeEqual(a, b);
}

const today = () => new Date().toISOString().slice(0, 10);

export const demoBackend: Backend = {
  kind: "demo",

  async register(input) {
    const store = await load();
    if (store.clients.some((c) => c.email.toLowerCase() === input.email.toLowerCase())) {
      throw new BackendError("An account with this email already exists. Please log in instead.");
    }
    const id = ++store.seq;
    const { password, ...rest } = input;
    store.clients.push({ ...rest, id, credit: 0, currencyCode: "BDT", passwordHash: hash(password) });
    await save(store);
    return { clientId: id, email: input.email, name: `${input.firstname} ${input.lastname}`.trim() };
  },

  async login(email, password) {
    const store = await load();
    const c = store.clients.find((x) => x.email.toLowerCase() === email.toLowerCase());
    if (!c || !verify(password, c.passwordHash)) return null;
    return { clientId: c.id, email: c.email, name: `${c.firstname} ${c.lastname}`.trim() };
  },

  async getClient(clientId) {
    const c = (await load()).clients.find((x) => x.id === clientId);
    if (!c) throw new BackendError("Account not found.");
    const { passwordHash: _ph, ...rest } = c;
    void _ph;
    return rest;
  },

  async paymentMethods() {
    return [
      { module: "bkash", name: "bKash" },
      { module: "nagad", name: "Nagad" },
      { module: "rocket", name: "Rocket" },
      { module: "zinipay", name: "Card (Visa / Mastercard)" },
    ];
  },

  async addOrder(input) {
    const store = await load();
    const orderId = ++store.seq;
    const invoiceId = ++store.seq;
    const items: Invoice["items"] = [];
    const orderItems: CustomerOrderItem[] = [];
    for (const line of input.products) {
      const p = seedCatalog.products.find((x) => x.pid === line.pid);
      const price = p?.pricing[input.currencyCode]?.[line.cycle as Cycle];
      if (!p || !price) throw new BackendError("One of the plans in your cart is no longer available.");
      const label = `${p.name} (${CYCLE_LABEL[line.cycle as Cycle] ?? line.cycle})${line.domain ? ` - ${line.domain}` : ""}`;
      items.push({ description: label, amount: price.amount + price.setup });
      const serviceId = ++store.seq;
      store.services.push({
        id: serviceId,
        clientId: input.clientId,
        invoiceId,
        name: p.name,
        group: "Hosting",
        domain: line.domain ?? "",
        status: "Pending",
        nextDueDate: today(),
        amount: price.amount,
        cycle: CYCLE_LABEL[line.cycle as Cycle] ?? line.cycle,
      });
      orderItems.push({
        type: "product",
        product: p.name,
        domain: line.domain ?? "",
        billingCycle: CYCLE_LABEL[line.cycle as Cycle] ?? line.cycle,
        amount: price.amount + price.setup,
        status: "Pending",
        relid: serviceId,
      });
    }
    for (const d of input.domains) {
      items.push({ description: `Domain ${d.type === "transfer" ? "transfer" : "registration"} - ${d.domain} (${d.years} year) [demo: price comes from WHMCS]`, amount: 0 });
      orderItems.push({
        type: "domain",
        product: `Domain ${d.type === "transfer" ? "transfer" : "registration"}`,
        domain: d.domain,
        billingCycle: `${d.years} year`,
        amount: 0,
        status: "Pending",
        relid: 0,
      });
    }
    const total = items.reduce((a, b) => a + b.amount, 0);
    store.invoices.push({
      id: invoiceId,
      clientId: input.clientId,
      date: today(),
      dueDate: today(),
      subtotal: total,
      tax: 0,
      credit: 0,
      total,
      balance: total,
      status: "Unpaid",
      paymentMethod: input.paymentMethod,
      currencyPrefix: "৳",
      items,
    });
    store.orders.push({
      id: orderId,
      clientId: input.clientId,
      ordernum: String(orderId),
      date: today(),
      status: "Active",
      total,
      currencyPrefix: "৳",
      currencySuffix: "",
      invoiceId,
      paymentMethodName: input.paymentMethod,
      items: orderItems,
    });
    await save(store);
    return { orderId, invoiceId };
  },

  async invoices(clientId) {
    return (await load()).invoices
      .filter((i) => i.clientId === clientId)
      .sort((a, b) => b.id - a.id)
      .map(({ id, date, dueDate, total, status, currencyPrefix }) => ({ id, date, dueDate, total, status, currencyPrefix }));
  },

  async invoice(clientId, invoiceId) {
    const inv = (await load()).invoices.find((i) => i.id === invoiceId && i.clientId === clientId);
    if (!inv) return null;
    const { clientId: _c, ...rest } = inv;
    void _c;
    return rest;
  },

  async setInvoiceGateway(clientId, invoiceId, gateway) {
    const store = await load();
    const inv = store.invoices.find((i) => i.id === invoiceId && i.clientId === clientId);
    if (!inv) return null;
    if (inv.status === "Unpaid") {
      inv.paymentMethod = gateway;
      const rules = await resolveGatewayFees();
      const rule = gateway === "eps" ? rules.eps : gateway === "zinipay" ? rules.zinipay : undefined;
      const base = gatewayFeeBase(inv.items);
      const fee = calcGatewayFee(rule, base);
      inv.items = inv.items.filter((it) => !isGatewayFeeItem(it));
      if (fee !== 0 && base > 0 && rule) {
        const percent = rule.percent ? `${Number(rule.percent.toFixed(4))}%` : "";
        const fixed = rule.fixed ? rule.fixed.toFixed(2) : "";
        const breakdown = [fixed, percent].filter(Boolean).join(" + ");
        const name = gateway === "eps" ? "EPS" : "ZiniPay (bKash)";
        inv.items.push({ description: `${name} Gateway Fee${breakdown ? ` (${breakdown})` : ""}`, amount: fee, type: "Fee" });
      }
      const subtotal = Math.round(inv.items.reduce((a, it) => a + it.amount, 0) * 100) / 100;
      inv.subtotal = subtotal;
      inv.total = Math.max(0, Math.round((subtotal - inv.credit) * 100) / 100);
      inv.balance = inv.total;
      await save(store);
    }
    const { clientId: _c, ...rest } = inv;
    void _c;
    return rest;
  },

  async invoiceForPayment(invoiceId) {
    const store = await load();
    const inv = store.invoices.find((i) => i.id === invoiceId);
    if (!inv) return null;
    const c = store.clients.find((x) => x.id === inv.clientId);
    const creditAmount = topUpCreditAmount(inv.items);
    const creditTopUp = creditAmount !== null && creditAmount > 0;
    return {
      id: inv.id,
      clientId: inv.clientId,
      status: inv.status,
      balance: inv.balance,
      currencyCode: c?.currencyCode ?? "BDT",
      name: c ? `${c.firstname} ${c.lastname}`.trim() : "",
      email: c?.email ?? "",
      creditTopUp: creditTopUp || undefined,
      creditAmount: creditTopUp ? creditAmount : undefined,
      phone: c?.phonenumber ?? "",
      address1: c?.address1 ?? "",
      city: c?.city ?? "",
      state: c?.state ?? "",
      postcode: c?.postcode ?? "",
      country: c?.country ?? "BD",
    };
  },

  async addPayment(invoiceId) {
    const inv = (await load()).invoices.find((i) => i.id === invoiceId);
    if (inv) await demoMarkPaid(inv.clientId, invoiceId);
  },

  async services(clientId) {
    return (await load()).services.filter((x) => x.clientId === clientId);
  },

  async servicePassword() {
    return null;
  },

  async hostingAccess() {
    return null;
  },

  async updateServicePassword() {
    throw new BackendError("Password changes need the billing system. Please try again later.");
  },

  async domains() {
    return [];
  },

  async domain() {
    return null;
  },

  async domainNameservers() {
    return [];
  },

  async updateDomainNameservers() {
    throw new BackendError("Domain management needs the billing system. Please try again later.");
  },

  async domainLock() {
    return "unknown" as const;
  },

  async updateDomainLock() {
    throw new BackendError("Domain management needs the billing system. Please try again later.");
  },

  async domainContacts() {
    return null;
  },

  async updateDomainContacts() {
    throw new BackendError("Domain management needs the billing system. Please try again later.");
  },

  async domainEpp() {
    throw new BackendError("Domain management needs the billing system. Please try again later.");
  },

  async updateDomainAutoRenew() {
    throw new BackendError("Domain management needs the billing system. Please try again later.");
  },

  async toggleDomainIdProtect() {
    throw new BackendError("Domain management needs the billing system. Please try again later.");
  },

  async tickets(clientId) {
    return (await load()).tickets.filter((t) => t.clientId === clientId).sort((a, b) => b.id - a.id);
  },

  async departments() {
    return [
      { id: 1, name: "Technical support" },
      { id: 2, name: "Billing" },
      { id: 3, name: "Sales" },
    ];
  },

  async openTicket(clientId, deptId, subject, message) {
    const store = await load();
    const id = ++store.seq;
    const tid = `DEMO-${id}`;
    const dept = (await this.departments()).find((d) => d.id === deptId)?.name ?? "Support";
    store.tickets.push({ id, tid, clientId, subject, message, status: "Open", lastReply: new Date().toISOString(), department: dept });
    await save(store);
    return { tid };
  },

  async ticket(clientId, ticketId) {
    const t = (await load()).tickets.find((x) => x.id === ticketId && x.clientId === clientId);
    if (!t) return null;
    const { message, replies = [], clientId: _c, ...rest } = t;
    void _c;
    return { ...rest, messages: [{ name: "You", date: rest.lastReply, message, staff: false }, ...replies] };
  },

  async replyTicket(clientId, ticketId, message) {
    const store = await load();
    const t = store.tickets.find((x) => x.id === ticketId && x.clientId === clientId);
    if (!t) throw new BackendError("Ticket not found.");
    const date = new Date().toISOString();
    (t.replies ??= []).push({ name: "You", date, message, staff: false });
    t.lastReply = date;
    t.status = "Customer-Reply";
    await save(store);
  },

  async closeTicket(clientId, ticketId) {
    const store = await load();
    const t = store.tickets.find((x) => x.id === ticketId && x.clientId === clientId);
    if (!t) throw new BackendError("Ticket not found.");
    t.status = "Closed";
    await save(store);
  },

  async updateProfile(clientId, input) {
    const store = await load();
    const c = store.clients.find((x) => x.id === clientId);
    if (!c) throw new BackendError("Account not found.");
    Object.assign(c, input);
    await save(store);
  },

  async changeEmail() {
    throw new BackendError("Changing your email is not available in the demo.");
  },

  async changePassword() {
    throw new BackendError("Changing your password is not available in the demo.");
  },

  async accountUsers() {
    return [];
  },

  async inviteUser() {
    throw new BackendError("Inviting users is not available in the demo.");
  },

  async removeUser() {
    throw new BackendError("Not available in the demo.");
  },

  async resetPassword() {
    // demo store has no email; nothing to send
  },

  async tldPrice() {
    return null;
  },

  async tldPriceList() {
    return [];
  },

  async orders(clientId) {
    return (await load()).orders.filter((o) => o.clientId === clientId).sort((a, b) => b.id - a.id);
  },

  async transactions(clientId) {
    return (await load()).transactions.filter((t) => t.clientId === clientId).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : b.id - a.id));
  },

  async quotes(clientId) {
    return (await load()).quotes.filter((q) => q.clientId === clientId).sort((a, b) => b.id - a.id);
  },

  async acceptQuote(clientId, quoteId) {
    const store = await load();
    const q = store.quotes.find((x) => x.id === quoteId && x.clientId === clientId);
    if (!q) throw new BackendError("That quote could not be found.");
    if (!/delivered/i.test(q.stage)) throw new BackendError("This quote can no longer be accepted online. Please open a support ticket and we will help.");
    q.stage = "Accepted";
    q.dateAccepted = today();
    const invoiceId = ++store.seq;
    const total = q.items.reduce((n, it) => n + Math.max(0, it.unitPrice * it.quantity - it.discount), 0);
    store.invoices.push({
      id: invoiceId,
      clientId,
      date: today(),
      dueDate: today(),
      subtotal: total,
      tax: 0,
      credit: 0,
      total,
      balance: total,
      status: "Unpaid",
      paymentMethod: "zinipay",
      currencyPrefix: q.currencyPrefix || "৳",
      items: q.items.map((it) => ({ description: it.description, amount: Math.max(0, it.unitPrice * it.quantity - it.discount) })),
    });
    await save(store);
  },

  async contacts(clientId) {
    return (await load()).contacts.filter((c) => c.clientId === clientId);
  },

  async addContact(clientId, input: ContactInput) {
    const store = await load();
    if (store.contacts.some((c) => c.clientId === clientId && c.email.toLowerCase() === input.email.toLowerCase())) {
      throw new BackendError("A contact with that email address already exists.");
    }
    store.contacts.push({ id: ++store.seq, clientId, ...input });
    await save(store);
  },

  async updateContact(clientId, contactId, input: ContactInput) {
    const store = await load();
    const c = store.contacts.find((x) => x.id === contactId && x.clientId === clientId);
    if (!c) throw new BackendError("Contact not found.");
    if (store.contacts.some((x) => x.id !== contactId && x.clientId === clientId && x.email.toLowerCase() === input.email.toLowerCase())) {
      throw new BackendError("A contact with that email address already exists.");
    }
    Object.assign(c, input);
    await save(store);
  },

  async deleteContact(clientId, contactId) {
    const store = await load();
    const before = store.contacts.length;
    store.contacts = store.contacts.filter((x) => !(x.id === contactId && x.clientId === clientId));
    if (store.contacts.length === before) throw new BackendError("Contact not found.");
    await save(store);
  },

  async announcements() {
    return [
      {
        id: 1,
        date: today(),
        title: "Welcome to CHV Host",
        body: "<p>Thanks for hosting with us. This is a demo announcement; real announcements are written in WHMCS.</p>",
      },
    ];
  },

  async cancelRequest(clientId, serviceId) {
    const store = await load();
    if (!store.services.some((x) => x.id === serviceId && x.clientId === clientId)) throw new BackendError("Service not found.");
  },

  async createTopUpInvoice(clientId, amount) {
    const store = await load();
    const invoiceId = ++store.seq;
    store.invoices.push({
      id: invoiceId,
      clientId,
      date: today(),
      dueDate: today(),
      subtotal: amount,
      tax: 0,
      credit: 0,
      total: amount,
      balance: amount,
      status: "Unpaid",
      paymentMethod: "zinipay",
      currencyPrefix: "৳",
      items: [{ description: CREDIT_TOPUP_PREFIX, amount }],
    });
    await save(store);
    return invoiceId;
  },

  async applyTopUpCredit(clientId, invoiceId, amount) {
    const store = await load();
    if (store.topups.some((t) => t.invoiceId === invoiceId)) return;
    const c = store.clients.find((x) => x.id === clientId);
    if (!c) return;
    c.credit = (c.credit || 0) + amount;
    store.topups.push({ invoiceId, clientId, amount });
    await save(store);
  },
};

/** Demo only: mark an invoice paid and activate its services. */
export async function demoMarkPaid(clientId: number, invoiceId: number) {
  const store = await load();
  const inv = store.invoices.find((i) => i.id === invoiceId && i.clientId === clientId);
  if (!inv) return false;
  inv.status = "Paid";
  inv.balance = 0;
  for (const s of store.services) if (s.invoiceId === invoiceId) s.status = "Active";
  if (!store.transactions.some((t) => t.invoiceId === invoiceId)) {
    store.transactions.push({
      id: ++store.seq,
      clientId,
      date: new Date().toISOString(),
      gateway: inv.paymentMethod || "zinipay",
      description: "Invoice Payment",
      amountIn: inv.total,
      amountOut: 0,
      fees: 0,
      transid: `DEMO-${invoiceId}`,
      invoiceId,
    });
  }
  await save(store);
  return true;
}
