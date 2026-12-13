import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { seedCatalog } from "../seed-catalog";
import { CYCLE_LABEL, type Cycle } from "../types";
import { BackendError, type Backend, type ClientDetails, type Invoice, type Service, type Ticket } from "./types";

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
}

const FILE = path.join(process.cwd(), "data", "demo-store.json");

async function load(): Promise<Store> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as Store;
  } catch {
    return { seq: 1000, clients: [], invoices: [], services: [], tickets: [] };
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
    for (const line of input.products) {
      const p = seedCatalog.products.find((x) => x.pid === line.pid);
      const price = p?.pricing[input.currencyCode]?.[line.cycle as Cycle];
      if (!p || !price) throw new BackendError("One of the plans in your cart is no longer available.");
      const label = `${p.name} (${CYCLE_LABEL[line.cycle as Cycle] ?? line.cycle})${line.domain ? ` - ${line.domain}` : ""}`;
      items.push({ description: label, amount: price.amount + price.setup });
      store.services.push({
        id: ++store.seq,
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
    }
    for (const d of input.domains) {
      items.push({ description: `Domain ${d.type === "transfer" ? "transfer" : "registration"} - ${d.domain} (${d.years} year) [demo: price comes from WHMCS]`, amount: 0 });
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

  async invoiceForPayment(invoiceId) {
    const store = await load();
    const inv = store.invoices.find((i) => i.id === invoiceId);
    if (!inv) return null;
    const c = store.clients.find((x) => x.id === inv.clientId);
    return {
      id: inv.id,
      clientId: inv.clientId,
      status: inv.status,
      balance: inv.balance,
      currencyCode: c?.currencyCode ?? "BDT",
      name: c ? `${c.firstname} ${c.lastname}`.trim() : "",
      email: c?.email ?? "",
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
};

/** Demo only: mark an invoice paid and activate its services. */
export async function demoMarkPaid(clientId: number, invoiceId: number) {
  const store = await load();
  const inv = store.invoices.find((i) => i.id === invoiceId && i.clientId === clientId);
  if (!inv) return false;
  inv.status = "Paid";
  inv.balance = 0;
  for (const s of store.services) if (s.invoiceId === invoiceId) s.status = "Active";
  await save(store);
  return true;
}
