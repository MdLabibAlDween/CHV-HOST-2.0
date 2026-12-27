import "server-only";
import { createHmac } from "node:crypto";
import { logError } from "./error-log";
import { epsSettingsComplete, resolveEpsSettings, type EpsSettings } from "./gateway-settings";

/**
 * EPS (Easy Payment System, eps.com.bd) Payment Gateway API client. Server only:
 * the merchant credentials never reach the browser.
 *
 *   POST /v1/Auth/GetToken                                 { userName, password } + x-hash(username)
 *   POST /v1/EPSEngine/InitializeEPS                       body + x-hash(merchantTransactionId) + Bearer token
 *   GET  /v1/EPSEngine/CheckMerchantTransactionStatus?...  + x-hash(merchantTransactionId) + Bearer token
 *
 * x-hash = base64(HMAC-SHA512(hashKey, value)). Amounts are charged in BDT.
 */

export function epsHash(value: string, hashKey: string): string {
  return createHmac("sha512", Buffer.from(hashKey, "utf8")).update(value, "utf8").digest("base64");
}

function epsBase(s: EpsSettings): string {
  if (s.sandbox) return (process.env.EPS_SANDBOX_BASE_URL || "https://sandboxpgapi.eps.com.bd").replace(/\/+$/, "");
  return (process.env.EPS_API_BASE_URL || "https://pgapi.eps.com.bd").replace(/\/+$/, "");
}

const s = (v: unknown) => (v === undefined || v === null ? "" : String(v));

/** True when EPS credentials are saved (admin page or EPS_* env) and the gateway is enabled. */
export async function epsConfigured(): Promise<boolean> {
  const { settings } = await resolveEpsSettings();
  return settings.enabled && epsSettingsComplete(settings);
}

const tokens = new Map<string, { token: string; exp: number }>();
const cacheKey = (st: EpsSettings) => `${epsBase(st)}|${st.username}|${st.password.length}|${st.hashKey.length}`;

async function requestToken(st: EpsSettings): Promise<{ token: string; exp: number } | { error: string }> {
  try {
    const res = await fetch(`${epsBase(st)}/v1/Auth/GetToken`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "x-hash": epsHash(st.username, st.hashKey) },
      body: JSON.stringify({ userName: st.username, password: st.password }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const token = s(json.token);
    if (!res.ok || !token) return { error: s(json.errorMessage) || s(json.message) || `HTTP ${res.status}` };
    const parsed = Date.parse(s(json.expireDate));
    return { token, exp: Number.isFinite(parsed) ? parsed : Date.now() + 5 * 60_000 };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

async function getToken(st: EpsSettings): Promise<string | null> {
  const key = cacheKey(st);
  const hit = tokens.get(key);
  if (hit && hit.exp > Date.now() + 60_000) return hit.token;
  const fresh = await requestToken(st);
  if ("error" in fresh) {
    void logError("pay", "EPS login failed", `EPS GetToken: ${fresh.error}`.slice(0, 300));
    return null;
  }
  tokens.set(key, fresh);
  return fresh.token;
}

/** Admin "Test EPS login": checks the credentials without caching or logging to the error card. */
export async function epsTestLogin(st: EpsSettings): Promise<{ ok: boolean; message: string }> {
  if (!epsSettingsComplete(st)) return { ok: false, message: "Username, password, hash key, merchant ID and store ID are all required." };
  try {
    const res = await fetch(`${epsBase(st)}/v1/Auth/GetToken`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "x-hash": epsHash(st.username, st.hashKey) },
      body: JSON.stringify({ userName: st.username, password: st.password }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (res.ok && s(json.token)) {
      tokens.delete(cacheKey(st));
      return { ok: true, message: "EPS login worked — the credentials are valid." };
    }
    return { ok: false, message: s(json.errorMessage) || s(json.message) || `EPS answered HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, message: `Could not reach EPS: ${(e as Error).message}` };
  }
}

export interface EpsInitInput {
  merchantTransactionId: string;
  customerOrderId: string;
  amount: number;
  ipAddress?: string;
  successUrl: string;
  failUrl: string;
  cancelUrl: string;
  customer: {
    name: string;
    email: string;
    phone: string;
    address1: string;
    address2?: string;
    city: string;
    state: string;
    postcode: string;
    country: string;
  };
  productName: string;
}

export interface EpsInitResult {
  redirectUrl: string;
  transactionId: string;
}

/** Creates an EPS hosted checkout session. Returns the EPS payment page URL. */
export async function epsInitialize(p: EpsInitInput): Promise<EpsInitResult | null> {
  const { settings: st } = await resolveEpsSettings();
  if (!st.enabled || !epsSettingsComplete(st)) return null;
  const token = await getToken(st);
  if (!token) return null;
  const body = {
    merchantId: st.merchantId,
    storeId: st.storeId,
    CustomerOrderId: p.customerOrderId,
    merchantTransactionId: p.merchantTransactionId,
    transactionTypeId: 1,
    financialEntityId: 0,
    transitionStatusId: 0,
    totalAmount: p.amount,
    ipAddress: p.ipAddress || "0.0.0.0",
    version: "1",
    successUrl: p.successUrl,
    failUrl: p.failUrl,
    cancelUrl: p.cancelUrl,
    customerName: p.customer.name,
    customerEmail: p.customer.email,
    CustomerAddress: p.customer.address1,
    CustomerAddress2: p.customer.address2 || "",
    CustomerCity: p.customer.city,
    CustomerState: p.customer.state,
    CustomerPostcode: p.customer.postcode,
    CustomerCountry: p.customer.country || "BD",
    CustomerPhone: p.customer.phone,
    ShipmentName: "",
    ShipmentAddress: "",
    ShipmentAddress2: "",
    ShipmentCity: "",
    ShipmentState: "",
    ShipmentPostcode: "",
    ShipmentCountry: "",
    ValueA: "",
    ValueB: "",
    ValueC: "",
    ValueD: "",
    ShippingMethod: "NO",
    NoOfItem: "1",
    ProductName: p.productName,
    ProductProfile: "general",
    ProductCategory: "general",
    ProductList: [],
  };
  try {
    const res = await fetch(`${epsBase(st)}/v1/EPSEngine/InitializeEPS`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        "x-hash": epsHash(p.merchantTransactionId, st.hashKey),
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const redirect = s(json.RedirectURL);
    if (!res.ok || !redirect || s(json.ErrorMessage) || s(json.ErrorCode)) {
      void logError(
        "pay",
        "payment could not start",
        `EPS InitializeEPS: ${s(json.ErrorMessage) || s(json.message) || `HTTP ${res.status}`}${json.ErrorCode ? ` (${s(json.ErrorCode)})` : ""}`.slice(0, 300),
      );
      return null;
    }
    let url: URL;
    try {
      url = new URL(redirect);
    } catch {
      return null;
    }
    // only ever send customers to EPS's own secure host
    if (url.protocol !== "https:" || !/(?:^|\.)eps\.com\.bd$/i.test(url.hostname)) {
      void logError("pay", "payment could not start", `EPS sent a payment link outside eps.com.bd (${url.hostname}); refused`);
      return null;
    }
    return { redirectUrl: redirect, transactionId: s(json.TransactionId) };
  } catch (e) {
    void logError("pay", "payment could not start", `EPS InitializeEPS: ${(e as Error).message}`);
    return null;
  }
}

export interface EpsVerification {
  status: "Success" | "Failed" | "Pending" | "Unknown";
  amount?: number;
  transactionId?: string;
  method?: string;
}

/** Server-side verification. A redirect from EPS alone never proves payment. */
export async function epsVerify(merchantTransactionId: string): Promise<EpsVerification | null> {
  const { settings: st } = await resolveEpsSettings();
  if (!epsSettingsComplete(st) || !merchantTransactionId) return null;
  const token = await getToken(st);
  if (!token) return null;
  try {
    const url = `${epsBase(st)}/v1/EPSEngine/CheckMerchantTransactionStatus?merchantTransactionId=${encodeURIComponent(merchantTransactionId)}`;
    const res = await fetch(url, {
      headers: { Accept: "application/json", "x-hash": epsHash(merchantTransactionId, st.hashKey), Authorization: `Bearer ${token}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) return { status: "Unknown" };
    const raw = s(json.Status ?? json.status).toLowerCase();
    const status = raw === "success" ? "Success" : raw === "failed" || raw === "fail" ? "Failed" : raw === "pending" ? "Pending" : "Unknown";
    const amountRaw = json.TotalAmount ?? json.totalAmount;
    const amount = amountRaw === undefined || amountRaw === null || amountRaw === "" ? undefined : Number(s(amountRaw).replace(/,/g, ""));
    return {
      status,
      amount: amount !== undefined && Number.isFinite(amount) ? amount : undefined,
      transactionId: s(json.EPSTransactionId) || s(json.EpsTransactionId) || s(json.TransactionId) || undefined,
      method: s(json.FinancialEntity) || undefined,
    };
  } catch {
    return null;
  }
}
