import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { backend } from "./backend";
import { zinipayCreate, zinipayVerify } from "./zinipay";
import { isUnknownOutcome } from "./whmcs";
import { logError } from "./error-log";
import { getRawCatalog } from "./catalog";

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
  /** what ZiniPay charges, in BDT */
  amount: number;
  /** invoice amount in the invoice's own currency when it is not BDT (recorded in WHMCS) */
  invoiceAmount?: number;
  status: "created" | "paid" | "failed";
  transactionId?: string;
  method?: string;
  createdAt: string;
  paidAt?: string;
  /** set while AddInvoicePayment runs; stops a second recording if WHMCS answers slowly */
  recordingAt?: string;
  /** true for invoices created by the "Add funds" page: paying them adds account credit */
  creditTopUp?: boolean;
  /** set once the top-up credit has been added to the client account */
  creditApplied?: boolean;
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
  let charge = inv.balance;
  let invoiceAmount: number | undefined;
  if (inv.currencyCode !== "BDT") {
    // USD (and other) invoices: charge the BDT equivalent at WHMCS's own exchange rates
    const { currencies } = await getRawCatalog();
    const from = currencies.find((c) => c.code === inv.currencyCode)?.rate;
    const to = currencies.find((c) => c.code === "BDT")?.rate;
    if (!from || !to) return { ok: false, reason: "currency" };
    charge = Math.ceil(((inv.balance * to) / from) * 100) / 100;
    invoiceAmount = inv.balance;
  }

  const base = paymentBaseUrl(origin);
  const ref = randomBytes(12).toString("base64url");
  const created = await zinipayCreate({
    amount: charge,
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
      amount: charge,
      invoiceAmount,
      status: "created",
      createdAt: new Date().toISOString(),
      creditTopUp: inv.creditTopUp || undefined,
    });
    await write(entries);
  });
  return { ok: true, url: created.paymentUrl };
}

/** retry: the payment is real but not yet recorded in WHMCS; webhooks should answer "try again later" */
export type SettleResult = { state: "paid" | "pending" | "failed" | "unknown" | "error"; invoiceId?: number; retry?: boolean };

const RECORDING_GRACE_MS = 10 * 60_000;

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
      void logError("payment", "payment not recorded", `ZiniPay amount mismatch on invoice ${entry.invoiceId}: expected ${entry.amount}, paid ${v.amount}`);
      return { state: "error", invoiceId: entry.invoiceId };
    }

    const b = backend();
    const inv = await b.invoiceForPayment(entry.invoiceId);
    if (!inv) return { state: "error", invoiceId: entry.invoiceId };
    if (inv.status !== "Paid") {
      // an earlier attempt may still be running inside WHMCS (it provisions the service first)
      if (entry.recordingAt && Date.now() - Date.parse(entry.recordingAt) < RECORDING_GRACE_MS) {
        return { state: "pending", invoiceId: entry.invoiceId, retry: true };
      }
      entry.recordingAt = new Date().toISOString();
      await write(entries);
      try {
        await b.addPayment(entry.invoiceId, v.transactionId || `zinipay-${entry.zinipayId}`, entry.invoiceAmount ?? v.amount, process.env.ZINIPAY_WHMCS_GATEWAY || "zinipay");
      } catch (e) {
        if (!isUnknownOutcome(e)) {
          delete entry.recordingAt;
          await write(entries);
          throw e;
        }
        // WHMCS did not answer in time: it may still record the payment, so never send it twice
        let recorded = false;
        for (let i = 0; i < 12 && !recorded; i++) {
          await new Promise((r) => setTimeout(r, 5000));
          recorded = (await b.invoiceForPayment(entry.invoiceId).catch(() => null))?.status === "Paid";
        }
        if (!recorded) {
          void logError("payment", "payment recording delayed", `AddInvoicePayment for invoice ${entry.invoiceId} timed out; will check again after ${RECORDING_GRACE_MS / 60_000} min`);
          return { state: "pending", invoiceId: entry.invoiceId, retry: true };
        }
      }
    }
    if (entry.creditTopUp && !entry.creditApplied) {
      // invoice is paid in WHMCS; now add the same amount to the client's account credit
      await b.applyTopUpCredit(entry.clientId, entry.invoiceId, entry.invoiceAmount ?? entry.amount);
      entry.creditApplied = true;
      await write(entries);
    }
    delete entry.recordingAt;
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
