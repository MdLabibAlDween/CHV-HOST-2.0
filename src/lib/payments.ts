import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { backend } from "./backend";
import { zinipayCreate, zinipayVerify } from "./zinipay";
import { epsInitialize, epsVerify } from "./eps";
import { isUnknownOutcome } from "./whmcs";
import { logError } from "./error-log";
import { getRawCatalog } from "./catalog";

/**
 * On-site invoice payments through ZiniPay and EPS, recorded in WHMCS with AddInvoicePayment.
 * The customer never sees WHMCS: pay button -> payment provider's secure page -> back to /account.
 *
 * Every payment is re-verified with the provider on the server, the amount is checked
 * against what we asked for, and the ledger makes sure one payment is credited at most
 * once (webhook and return redirect can both arrive).
 * File-backed for a single server; swap for a database when running several.
 */

export interface PaymentEntry {
  ref: string;
  /** which gateway started this payment; older ledger rows have no value and are ZiniPay */
  gateway?: "zinipay" | "eps";
  /** ZiniPay hosted invoice id */
  zinipayId?: string;
  /** EPS merchant transaction id (sent to EPS, also the verification key) */
  merchantTxnId?: string;
  /** EPS transaction id returned by InitializeEPS */
  epsTransactionId?: string;
  invoiceId: number;
  clientId: number;
  /** what the gateway charges, in BDT */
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
  /** the top-up credit amount in the invoice currency (excludes any gateway fee) */
  creditAmount?: number;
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

/** BDT amount to charge for an invoice balance (USD and other currencies convert at WHMCS rates). */
async function bdtCharge(currencyCode: string, balance: number): Promise<{ charge: number; invoiceAmount?: number } | null> {
  if (currencyCode === "BDT") return { charge: balance };
  const { currencies } = await getRawCatalog();
  const from = currencies.find((c) => c.code === currencyCode)?.rate;
  const to = currencies.find((c) => c.code === "BDT")?.rate;
  if (!from || !to) return null;
  return { charge: Math.ceil(((balance * to) / from) * 100) / 100, invoiceAmount: balance };
}

/** Creates a ZiniPay invoice for the balance of a WHMCS invoice the customer owns. */
export async function startPayment(clientId: number, invoiceId: number, origin: string): Promise<StartResult> {
  const b = backend();
  try {
    const synced = await b.setInvoiceGateway(clientId, invoiceId, "zinipay");
    if (!synced) return { ok: false, reason: "not-found" };
  } catch (e) {
    void logError("pay", "payment could not start", `invoice ${invoiceId}: gateway sync failed: ${e instanceof Error ? e.message : String(e)}`);
    return { ok: false, reason: "unavailable" };
  }
  const inv = await b.invoiceForPayment(invoiceId);
  if (!inv || inv.clientId !== clientId) return { ok: false, reason: "not-found" };
  if (inv.status !== "Unpaid" || inv.balance <= 0) return { ok: false, reason: "not-unpaid" };
  const conv = await bdtCharge(inv.currencyCode, inv.balance);
  if (!conv) return { ok: false, reason: "currency" };

  const base = paymentBaseUrl(origin);
  const ref = randomBytes(12).toString("base64url");
  const created = await zinipayCreate({
    amount: conv.charge,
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
      gateway: "zinipay",
      zinipayId: created.invoiceId,
      invoiceId,
      clientId,
      amount: conv.charge,
      invoiceAmount: conv.invoiceAmount,
      status: "created",
      createdAt: new Date().toISOString(),
      creditTopUp: inv.creditTopUp || undefined,
      creditAmount: inv.creditAmount,
    });
    await write(entries);
  });
  return { ok: true, url: created.paymentUrl };
}

/** Digits-only phone in the 01XXXXXXXXX format EPS expects. */
function epsPhone(v?: string): string {
  let d = (v || "").replace(/\D/g, "");
  if (d.startsWith("880")) d = "0" + d.slice(3);
  if (d.length === 10 && !d.startsWith("0")) d = "0" + d;
  return /^01[3-9]\d{8}$/.test(d) ? d : "01700000000";
}

/** Starts an EPS hosted payment for the balance of a WHMCS invoice the customer owns. */
export async function startEpsPayment(clientId: number, invoiceId: number, origin: string, ip?: string): Promise<StartResult> {
  const b = backend();
  try {
    const synced = await b.setInvoiceGateway(clientId, invoiceId, "eps");
    if (!synced) return { ok: false, reason: "not-found" };
  } catch (e) {
    void logError("pay", "EPS payment could not start", `invoice ${invoiceId}: gateway sync failed: ${e instanceof Error ? e.message : String(e)}`);
    return { ok: false, reason: "unavailable" };
  }
  const inv = await b.invoiceForPayment(invoiceId);
  if (!inv || inv.clientId !== clientId) return { ok: false, reason: "not-found" };
  if (inv.status !== "Unpaid" || inv.balance <= 0) return { ok: false, reason: "not-unpaid" };
  const conv = await bdtCharge(inv.currencyCode, inv.balance);
  if (!conv) return { ok: false, reason: "currency" };

  const base = paymentBaseUrl(origin);
  const ref = randomBytes(12).toString("base64url");
  // EPS wants a unique numeric merchantTransactionId (at least 10 digits)
  const merchantTxnId = `${Date.now()}${String(Math.floor(Math.random() * 900) + 100)}`;
  const back = `${base}/payment/eps/return/${ref}`;
  const created = await epsInitialize({
    merchantTransactionId: merchantTxnId,
    customerOrderId: `INV-${invoiceId}`,
    amount: conv.charge,
    ipAddress: ip || "0.0.0.0",
    successUrl: back,
    failUrl: back,
    cancelUrl: back,
    customer: {
      name: inv.name || "CHV Host customer",
      email: inv.email || "customer@chvhost.com",
      phone: epsPhone(inv.phone),
      address1: inv.address1 || "Dhaka",
      address2: inv.address2 || "",
      city: inv.city || "Dhaka",
      state: inv.state || "Dhaka",
      postcode: inv.postcode || "1000",
      country: inv.country || "BD",
    },
    productName: `Invoice #${invoiceId} - CHV Host`,
  });
  if (!created) return { ok: false, reason: "unavailable" };

  await locked(async () => {
    const entries = await read();
    entries.push({
      ref,
      gateway: "eps",
      merchantTxnId,
      epsTransactionId: created.transactionId || undefined,
      invoiceId,
      clientId,
      amount: conv.charge,
      invoiceAmount: conv.invoiceAmount,
      status: "created",
      createdAt: new Date().toISOString(),
      creditTopUp: inv.creditTopUp || undefined,
      creditAmount: inv.creditAmount,
    });
    await write(entries);
  });
  return { ok: true, url: created.redirectUrl };
}

/** retry: the payment is real but not yet recorded in WHMCS; webhooks should answer "try again later" */
export type SettleResult = { state: "paid" | "pending" | "failed" | "unknown" | "error"; invoiceId?: number; retry?: boolean };

const RECORDING_GRACE_MS = 10 * 60_000;

type GatewayCheck = { state: "paid" | "pending" | "failed" | "error"; amount?: number; transactionId?: string; method?: string };

async function checkZiniPay(entry: PaymentEntry): Promise<GatewayCheck> {
  if (!entry.zinipayId) return { state: "error" };
  const v = await zinipayVerify(entry.zinipayId);
  if (!v || v.invoiceId !== entry.zinipayId) return { state: "error" };
  if (v.status === "PENDING") return { state: "pending" };
  if (v.status === "FAILED") return { state: "failed" };
  return { state: "paid", amount: v.amount, transactionId: v.transactionId || `zinipay-${entry.zinipayId}`, method: v.method };
}

async function checkEps(entry: PaymentEntry): Promise<GatewayCheck> {
  if (!entry.merchantTxnId) return { state: "error" };
  const v = await epsVerify(entry.merchantTxnId);
  if (!v || v.status === "Unknown") return { state: "error" };
  if (v.status === "Pending") return { state: "pending" };
  if (v.status === "Failed") return { state: "failed" };
  return { state: "paid", amount: v.amount, transactionId: v.transactionId || entry.merchantTxnId, method: v.method };
}

type SettleFind = { ref?: string; zinipayId?: string; merchantTxnId?: string };

/** Verifies the payment with its gateway and, when completed, records it in WHMCS exactly once. */
function settle(find: SettleFind, check: (entry: PaymentEntry) => Promise<GatewayCheck>): Promise<SettleResult> {
  return locked(async () => {
    const entries = await read();
    const entry = entries.find((e) =>
      find.ref ? e.ref === find.ref : find.zinipayId ? e.zinipayId === find.zinipayId : find.merchantTxnId ? e.merchantTxnId === find.merchantTxnId : false,
    );
    if (!entry) return { state: "unknown" };
    if (entry.status === "paid") return { state: "paid", invoiceId: entry.invoiceId };

    const v = await check(entry);
    if (v.state === "error") return { state: "error", invoiceId: entry.invoiceId };
    if (v.state === "pending") return { state: "pending", invoiceId: entry.invoiceId };
    if (v.state === "failed") {
      entry.status = "failed";
      await write(entries);
      return { state: "failed", invoiceId: entry.invoiceId };
    }

    if (!Number.isFinite(v.amount) || Math.abs((v.amount as number) - entry.amount) > 0.01) {
      void logError("payment", "payment not recorded", `${entry.gateway === "eps" ? "EPS" : "ZiniPay"} amount mismatch on invoice ${entry.invoiceId}: expected ${entry.amount}, paid ${v.amount}`);
      return { state: "error", invoiceId: entry.invoiceId };
    }

    const b = backend();
    const inv = await b.invoiceForPayment(entry.invoiceId);
    if (!inv) return { state: "error", invoiceId: entry.invoiceId };
    const gatewayModule = entry.gateway === "eps" ? process.env.EPS_WHMCS_GATEWAY || "eps" : process.env.ZINIPAY_WHMCS_GATEWAY || "zinipay";
    const transactionId = v.transactionId || (entry.gateway === "eps" ? entry.merchantTxnId : `zinipay-${entry.zinipayId}`) || entry.ref;
    if (inv.status !== "Paid") {
      // an earlier attempt may still be running inside WHMCS (it provisions the service first)
      if (entry.recordingAt && Date.now() - Date.parse(entry.recordingAt) < RECORDING_GRACE_MS) {
        return { state: "pending", invoiceId: entry.invoiceId, retry: true };
      }
      entry.recordingAt = new Date().toISOString();
      await write(entries);
      try {
        await b.addPayment(entry.invoiceId, transactionId, entry.invoiceAmount ?? (v.amount as number), gatewayModule);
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
      // invoice is paid in WHMCS; add the top-up amount (not the gateway fee) to account credit
      await b.applyTopUpCredit(entry.clientId, entry.invoiceId, entry.creditAmount ?? entry.invoiceAmount ?? entry.amount);
      entry.creditApplied = true;
      await write(entries);
    }
    delete entry.recordingAt;
    entry.status = "paid";
    entry.transactionId = transactionId;
    entry.method = v.method;
    entry.paidAt = new Date().toISOString();
    await write(entries);
    return { state: "paid", invoiceId: entry.invoiceId };
  });
}

/** ZiniPay: verifies the ZiniPay invoice and records the payment in WHMCS. */
export function settlePayment(find: { ref?: string; zinipayId?: string }): Promise<SettleResult> {
  return settle(find, checkZiniPay);
}

/** EPS: verifies the EPS transaction and records the payment in WHMCS. */
export function settleEpsPayment(find: { ref?: string; merchantTxnId?: string }): Promise<SettleResult> {
  return settle(find, checkEps);
}

export async function listPayments(limit = 100) {
  return (await read()).slice(-limit).reverse();
}
