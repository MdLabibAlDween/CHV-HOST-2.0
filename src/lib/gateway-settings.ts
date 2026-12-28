import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { DEFAULT_GATEWAY_FEES, type GatewayFeeRule, type GatewayFeeRules } from "./gateway-fees";

/**
 * Payment gateway credentials entered in /admin/gateways. Stored in data/ (the
 * persistent shared folder that survives deploys) and never committed to git.
 * EPS_* environment variables are used when nothing is saved / as fallback.
 */

export interface EpsSettings {
  enabled: boolean;
  sandbox: boolean;
  username: string;
  password: string;
  hashKey: string;
  merchantId: string;
  storeId: string;
}

const FILE = path.join(process.cwd(), "data", "gateway-settings.json");

export function epsSettingsComplete(s: EpsSettings): boolean {
  return Boolean(s.username && s.password && s.hashKey && s.merchantId && s.storeId);
}

function envEpsSettings(): EpsSettings {
  return {
    enabled: process.env.EPS_ENABLED !== "false",
    sandbox: process.env.EPS_SANDBOX === "true",
    username: process.env.EPS_USERNAME?.trim() ?? "",
    password: process.env.EPS_PASSWORD ?? "",
    hashKey: process.env.EPS_HASH_KEY?.trim() ?? "",
    merchantId: process.env.EPS_MERCHANT_ID?.trim() ?? "",
    storeId: process.env.EPS_STORE_ID?.trim() ?? "",
  };
}

async function readSettingsDoc(): Promise<Record<string, unknown>> {
  try {
    const doc = JSON.parse(await fs.readFile(FILE, "utf8")) as unknown;
    return doc && typeof doc === "object" ? (doc as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function writeSettingsDoc(doc: Record<string, unknown>): Promise<void> {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(doc, null, 2), "utf8");
  await fs.rename(tmp, FILE);
}

/** The saved EPS section only (for the admin form to know whether secrets exist). */
export async function readEpsSettingsFile(): Promise<Partial<EpsSettings> | null> {
  const doc = await readSettingsDoc();
  const eps = doc.eps as Partial<EpsSettings> | undefined;
  return eps && typeof eps === "object" ? eps : null;
}

export async function saveEpsSettings(next: EpsSettings): Promise<void> {
  const doc = await readSettingsDoc();
  await writeSettingsDoc({ ...doc, eps: next });
}

/** Saved admin settings win; env vars fill any field the saved file leaves blank. */
export async function resolveEpsSettings(): Promise<{ settings: EpsSettings; source: "admin" | "env" | "none" }> {
  const saved = await readEpsSettingsFile();
  const env = envEpsSettings();
  if (saved) {
    const merged: EpsSettings = {
      enabled: saved.enabled ?? true,
      sandbox: saved.sandbox ?? env.sandbox,
      username: saved.username || env.username,
      password: saved.password || env.password,
      hashKey: saved.hashKey || env.hashKey,
      merchantId: saved.merchantId || env.merchantId,
      storeId: saved.storeId || env.storeId,
    };
    const savedComplete = epsSettingsComplete(merged) && Boolean(saved.username && saved.password && saved.hashKey && saved.merchantId && saved.storeId);
    return { settings: merged, source: epsSettingsComplete(merged) ? (savedComplete ? "admin" : "env") : "none" };
  }
  return { settings: env, source: epsSettingsComplete(env) ? "env" : "none" };
}

function normalizeFeeRule(saved: unknown, fallback: GatewayFeeRule): GatewayFeeRule {
  const r = saved && typeof saved === "object" ? (saved as Record<string, unknown>) : {};
  const num = (v: unknown, def: number) => {
    const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
    return Number.isFinite(n) ? n : def;
  };
  return {
    enabled: typeof r.enabled === "boolean" ? r.enabled : fallback.enabled,
    fixed: num(r.fixed, fallback.fixed),
    percent: num(r.percent, fallback.percent),
    minAmount: Math.max(0, num(r.minAmount, fallback.minAmount)),
    maxFee: Math.max(0, num(r.maxFee, fallback.maxFee)),
  };
}

/** Fee rules saved on /admin/gateways, or the live WHMCS defaults when not saved yet. */
export async function resolveGatewayFees(): Promise<GatewayFeeRules> {
  const doc = await readSettingsDoc();
  const fees = doc.fees && typeof doc.fees === "object" ? (doc.fees as Record<string, unknown>) : {};
  return {
    eps: normalizeFeeRule(fees.eps, DEFAULT_GATEWAY_FEES.eps),
    zinipay: normalizeFeeRule(fees.zinipay, DEFAULT_GATEWAY_FEES.zinipay),
  };
}

export async function saveGatewayFees(next: GatewayFeeRules): Promise<void> {
  const doc = await readSettingsDoc();
  await writeSettingsDoc({ ...doc, fees: next });
}
