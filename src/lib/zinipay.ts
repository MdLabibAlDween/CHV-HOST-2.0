import "server-only";
import { logError } from "./error-log";

/**
 * ZiniPay gateway client (bKash, Nagad, Rocket, cards). Server only: the API key
 * never reaches the browser.
 *   POST /v1/payment/create -> { status: true, payment_url: "https://secure.zinipay.com/payment/<invoice id>" }
 *   POST /v1/payment/verify -> { invoice_id, amount, transaction_id, payment_method, status }
 */

export type ZinipayStatus = "PENDING" | "COMPLETED" | "FAILED";

export interface ZinipayVerify {
  invoiceId: string;
  status: ZinipayStatus;
  amount: number;
  transactionId?: string;
  method?: string;
}

export function zinipayConfigured() {
  return Boolean(process.env.ZINIPAY_API_KEY);
}

async function call(endpoint: string, body: unknown): Promise<{ ok: boolean; status: number; json: Record<string, unknown> }> {
  const base = (process.env.ZINIPAY_BASE_URL || "https://api.zinipay.com").replace(/\/+$/, "");
  try {
    const res = await fetch(`${base}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "zini-api-key": process.env.ZINIPAY_API_KEY ?? "" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    const text = await res.text();
    let json: Record<string, unknown> = {};
    try {
      json = text ? JSON.parse(text) : {};
    } catch {
      /* non-JSON error page */
    }
    return { ok: res.ok, status: res.status, json };
  } catch {
    return { ok: false, status: 0, json: {} };
  }
}

/** Creates a hosted ZiniPay invoice. Returns its id and the secure payment page URL. */
export async function zinipayCreate(p: {
  amount: number;
  name?: string;
  email?: string;
  metadata?: Record<string, string>;
  redirectUrl: string;
  cancelUrl: string;
  webhookUrl: string;
}): Promise<{ invoiceId: string; paymentUrl: string } | null> {
  if (!zinipayConfigured()) return null;
  const { ok, json } = await call("/v1/payment/create", {
    cus_name: p.name || undefined,
    cus_email: p.email || undefined,
    amount: p.amount,
    metadata: p.metadata,
    redirect_url: p.redirectUrl,
    cancel_url: p.cancelUrl,
    webhook_url: p.webhookUrl,
  });
  if (!ok || json.status !== true || typeof json.payment_url !== "string") {
    // ZiniPay's own reason (e.g. "Domain mismatch") goes to the admin error card
    void logError("pay", "payment could not start", `ZiniPay: ${String(json.message ?? "no answer")}`);
    return null;
  }
  const paymentUrl = json.payment_url;
  // only ever send customers to ZiniPay's own secure host
  let url: URL;
  try {
    url = new URL(paymentUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !/(^|\.)(zinipay\.com|zinibox\.cloud)$/i.test(url.hostname)) {
    void logError("pay", "payment could not start", `ZiniPay sent a payment link outside zinipay.com / zinibox.cloud (${url.hostname}); refused`);
    return null;
  }
  const invoiceId = (typeof json.invoice_id === "string" && json.invoice_id) || url.pathname.split("/").filter(Boolean).pop() || "";
  if (!invoiceId) return null;
  return { invoiceId, paymentUrl };
}

/** Server-side verification. A redirect or callback alone never proves payment. */
export async function zinipayVerify(invoiceId: string): Promise<ZinipayVerify | null> {
  if (!zinipayConfigured()) return null;
  const { ok, json } = await call("/v1/payment/verify", { invoice_id: invoiceId });
  if (!ok) return null;
  const status = json.status;
  if (status !== "PENDING" && status !== "COMPLETED" && status !== "FAILED") return null;
  if (typeof json.invoice_id !== "string") return null;
  return {
    invoiceId: json.invoice_id,
    status,
    amount: Number(json.amount),
    transactionId: typeof json.transaction_id === "string" ? json.transaction_id : undefined,
    method: typeof json.payment_method === "string" ? json.payment_method : undefined,
  };
}
