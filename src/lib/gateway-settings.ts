import "server-only";
import fs from "node:fs/promises";
import path from "node:path";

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

/** The saved EPS section only (for the admin form to know whether secrets exist). */
export async function readEpsSettingsFile(): Promise<Partial<EpsSettings> | null> {
  try {
    const doc = JSON.parse(await fs.readFile(FILE, "utf8")) as { eps?: Partial<EpsSettings> };
    return doc?.eps && typeof doc.eps === "object" ? doc.eps : null;
  } catch {
    return null;
  }
}

export async function saveEpsSettings(next: EpsSettings): Promise<void> {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  let doc: Record<string, unknown> = {};
  try {
    doc = JSON.parse(await fs.readFile(FILE, "utf8")) as Record<string, unknown>;
  } catch {
    /* first save */
  }
  const tmp = `${FILE}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ ...doc, eps: next }, null, 2), "utf8");
  await fs.rename(tmp, FILE);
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
