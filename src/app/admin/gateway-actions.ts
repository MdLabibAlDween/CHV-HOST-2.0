"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { epsTestLogin } from "@/lib/eps";
import { readEpsSettingsFile, resolveEpsSettings, saveEpsSettings, saveGatewayFees, type EpsSettings } from "@/lib/gateway-settings";
import type { GatewayFeeRule } from "@/lib/gateway-fees";

const BACK = "/admin/gateways";
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const checked = (f: FormData, k: string) => {
  const v = f.get(k);
  return v === "on" || v === "1" || v === "true";
};

function backWith(key: "ok" | "err", message: string): never {
  const p = new URLSearchParams({ [key]: message.slice(0, 500) });
  redirect(`${BACK}?${p.toString()}`);
}

/** Saves EPS merchant credentials in data/gateway-settings.json (never committed to git). */
export async function saveEpsSettingsAction(form: FormData): Promise<void> {
  await requireAdmin();
  const saved = await readEpsSettingsFile();
  const passwordRaw = String(form.get("password") ?? "");
  const next: EpsSettings = {
    enabled: checked(form, "enabled"),
    sandbox: checked(form, "sandbox"),
    username: str(form, "username"),
    password: passwordRaw.length ? passwordRaw : (saved?.password ?? ""),
    hashKey: str(form, "hashKey") || (saved?.hashKey ?? ""),
    merchantId: str(form, "merchantId"),
    storeId: str(form, "storeId"),
  };
  if (next.enabled) {
    const missing: string[] = [];
    if (!next.username) missing.push("Username");
    if (!next.password) missing.push("Password");
    if (!next.hashKey) missing.push("Hash key");
    if (!next.merchantId) missing.push("Merchant ID");
    if (!next.storeId) missing.push("Store ID");
    if (missing.length) backWith("err", `Please fill in: ${missing.join(", ")}.`);
  }
  try {
    await saveEpsSettings(next);
  } catch (e) {
    backWith("err", `Could not save the EPS settings: ${(e as Error).message}`);
  }
  revalidatePath("/admin/gateways");
  revalidatePath("/checkout");
  backWith("ok", next.enabled ? "EPS settings saved. EPS is now available at checkout and on invoices." : "EPS settings saved (EPS is turned off).");
}

/** Saves the fee rules mirrored from the WHMCS Gateway Fees addon. */
export async function saveGatewayFeesAction(form: FormData): Promise<void> {
  await requireAdmin();
  const readNumber = (key: string, label: string, min?: number): number => {
    const raw = str(form, key);
    const n = raw === "" ? 0 : Number(raw);
    if (!Number.isFinite(n)) backWith("err", `${label} must be a number.`);
    if (min !== undefined && n < min) backWith("err", `${label} cannot be below ${min}.`);
    return Math.round(n * 10000) / 10000;
  };
  const readRule = (key: "eps" | "zinipay", label: string): GatewayFeeRule => ({
    enabled: checked(form, `${key}_enabled`),
    fixed: readNumber(`${key}_fixed`, `${label} fixed fee`),
    percent: readNumber(`${key}_percent`, `${label} percentage fee`),
    minAmount: readNumber(`${key}_minAmount`, `${label} minimum amount`, 0),
    maxFee: readNumber(`${key}_maxFee`, `${label} maximum fee`, 0),
  });
  const next = { eps: readRule("eps", "EPS"), zinipay: readRule("zinipay", "ZiniPay") };
  try {
    await saveGatewayFees(next);
  } catch (e) {
    backWith("err", `Could not save the gateway fee settings: ${(e as Error).message}`);
  }
  revalidatePath("/admin/gateways");
  revalidatePath("/checkout");
  backWith("ok", "Gateway fee settings saved. They now mirror the WHMCS Gateway Fees addon.");
}

/** Calls EPS GetToken with the saved credentials and reports whether EPS accepts them. */
export async function testEpsGatewayAction(): Promise<void> {
  await requireAdmin();
  const { settings, source } = await resolveEpsSettings();
  if (source === "none") backWith("err", "Save the EPS credentials first, then test the login.");
  const r = await epsTestLogin(settings);
  backWith(r.ok ? "ok" : "err", r.ok ? "EPS login succeeded — the saved credentials are valid." : `EPS login failed: ${r.message}`);
}
