"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin-auth";
import { epsTestLogin } from "@/lib/eps";
import { readEpsSettingsFile, resolveEpsSettings, saveEpsSettings, type EpsSettings } from "@/lib/gateway-settings";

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

/** Calls EPS GetToken with the saved credentials and reports whether EPS accepts them. */
export async function testEpsGatewayAction(): Promise<void> {
  await requireAdmin();
  const { settings, source } = await resolveEpsSettings();
  if (source === "none") backWith("err", "Save the EPS credentials first, then test the login.");
  const r = await epsTestLogin(settings);
  backWith(r.ok ? "ok" : "err", r.ok ? "EPS login succeeded — the saved credentials are valid." : `EPS login failed: ${r.message}`);
}
