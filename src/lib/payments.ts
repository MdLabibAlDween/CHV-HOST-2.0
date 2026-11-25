import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { backend } from "./backend";
import { zinipayCreate, zinipayVerify } from "./zinipay";

/**
 * On-site invoice payments through ZiniPay, recorded in WHMCS with AddInvoicePayment.
 * The customer never sees WHMCS: pay button -> ZiniPay secure page -> back to /account.
 *
 * Every payment is re-verified with ZiniPay on the server, the amount is checked
 * against what we asked for, and the ledger makes sure one ZiniPay invoice is
 * credited at most once (webhook and return redirect can both arrive).
 * File-backed for a single server; swap for a database when running several.
 */

export interface PaymentEntry {
  ref: string;
  zinipayId: string;
  invoiceId: number;
  clientId: number;
  amount: number;
  status: "created" | "paid" | "failed";
  transactionId?: string;
  method?: string;
  createdAt: string;
  paidAt?: string;
}

const FILE = path.join(process.cwd(), "data", "payment-ledger.json");

async function read(): Promise<PaymentEntry[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as PaymentEntry[];
  } catch {
    return [];
  }
}

async function write(entries: PaymentEntry[]) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(entries, null, 2), "utf8");
  await fs.rename(tmp, FILE);
}

/* one at a time: settling reads, calls WHMCS and writes, so two callbacks must not interleave */
let chain: Promise<unknown> = Promise.resolve();
function locked<T>(fn: () => Promise<T>): Promise<T> {
  const run = chain.then(fn, fn);
  chain = run.catch(() => undefined);
  return run;
}

export function paymentBaseUrl(fallbackOrigin: string) {
  return (process.env.APP_BASE_URL || fallbackOrigin).replace(/\/+$/, "");
}

export type StartResult = { ok: true; url: string } | { ok: false; reason: "not-found" | "not-unpaid" | "currency" | "unavailable" };

/** Creates a ZiniPay invoice for the balance of a WHMCS invoice the customer owns. */
export async function startPayment(clientId: number, invoiceId: number, origin: string): Promise<StartResult> {
  const b = backend();
  const inv = await b.invoiceForPayment(invoiceId);
  if (!inv || inv.clientId !== clientId) return { ok: false, reason: "not-found" };
  if (inv.status !== "Unpaid" || inv.balance <= 0) return { ok: false, reason: "not-unpaid" };
  if (inv.currencyCode !== "BDT") return { ok: false, reason: "currency" };

  const base = paymentBaseUrl(origin);
  const ref = randomBytes(12).toString("base64url");
  const created = await zinipayCreate({
    amount: inv.balance,
    name: inv.name,
    email: inv.email,
    metadata: { whmcs_invoice_id: String(invoiceId), ref },
    redirectUrl: `${base}/payment/return?ref=${ref}`,
    cancelUrl: `${base}/payment/return?ref=${ref}&cancelled=1`,
    webhookUrl: `${base}/api/payment/webhook`,
  });
  if (!created) return { ok: false, reason: "unavailable" };

  await locked(async () => {
    const entries = await read();
    entries.push({
      ref,
      zinipayId: created.invoiceId,
      invoiceId,
      clientId,
      amount: inv.balance,
      status: "created",
      createdAt: new Date().toISOString(),
    });
    await write(entries);
  });
  return { ok: true, url: created.paymentUrl };
}

export type SettleResult = { state: "paid" | "pending" | "failed" | "unknown" | "error"; invoiceId?: number };

/** Verifies a ZiniPay invoice and, when completed, records the payment in WHMCS exactly once. */
export function settlePayment(find: { ref?: string; zinipayId?: string }): Promise<SettleResult> {
  return locked(async () => {
    const entries = await read();
    const entry = entries.find((e) => (find.ref ? e.ref === find.ref : e.zinipayId === find.zinipayId));
    if (!entry) return { state: "unknown" };
    if (entry.status === "paid") return { state: "paid", invoiceId: entry.invoiceId };

    const v = await zinipayVerify(entry.zinipayId);
    if (!v || v.invoiceId !== entry.zinipayId) return { state: "error", invoiceId: entry.invoiceId };
    if (v.status === "PENDING") return { state: "pending", invoiceId: entry.invoiceId };
    if (v.status === "FAILED") {
      entry.status = "failed";
      await write(entries);
      return { state: "failed", invoiceId: entry.invoiceId };
    }

    if (!Number.isFinite(v.amount) || Math.abs(v.amount - entry.amount) > 0.01) {
      console.error("ZiniPay amount mismatch", { invoice: entry.invoiceId, expected: entry.amount, paid: v.amount });
      return { state: "error", invoiceId: entry.invoiceId };
    }

    const b = backend();
    const inv = await b.invoiceForPayment(entry.invoiceId);
    if (!inv) return { state: "error", invoiceId: entry.invoiceId };
    if (inv.status !== "Paid") {
      await b.addPayment(entry.invoiceId, v.transactionId || `zinipay-${entry.zinipayId}`, v.amount, process.env.ZINIPAY_WHMCS_GATEWAY || "zinipay");
    }
    entry.status = "paid";
    entry.transactionId = v.transactionId;
    entry.method = v.method;
    entry.paidAt = new Date().toISOString();
    await write(entries);
    return { state: "paid", invoiceId: entry.invoiceId };
  });
}

export async function listPayments(limit = 100) {
  return (await read()).slice(-limit).reverse();
}
