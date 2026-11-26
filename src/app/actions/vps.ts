"use server";

import { logError } from "@/lib/error-log";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { backend } from "@/lib/backend";
import { requireCustomer } from "@/lib/session";
import { allow, clientIp } from "@/lib/rate-limit";
import { POWER_ACTIONS, type PowerAction, virtualizorConfigured, vpsPower } from "@/lib/virtualizor";

export type VpsActionState = { ok?: string; error?: string } | null;

const DONE: Record<PowerAction, string> = {
  start: "Start command sent. The server will be up in a few seconds.",
  stop: "Shutdown command sent.",
  restart: "Restart command sent. The server will be back in a minute.",
  poweroff: "Server powered off.",
};

/**
 * Power control for a customer's own VPS. Ownership is checked on every call: the VPS id
 * comes from the WHMCS service of the signed-in client, never from the browser.
 */
export async function vpsPowerAction(_prev: VpsActionState, form: FormData): Promise<VpsActionState> {
  const customer = await requireCustomer("/account/services");
  const serviceId = Number(form.get("serviceId"));
  const action = String(form.get("action")) as PowerAction;
  if (!Number.isInteger(serviceId) || !POWER_ACTIONS.includes(action)) return { error: "Unknown action." };
  if (!virtualizorConfigured()) return { error: "Server controls are not available right now." };
  if (!allow(`vps:${customer.clientId}:${clientIp(await headers())}`, 12, 5 * 60_000)) return { error: "Too many actions. Please wait a few minutes." };

  const service = (await backend().services(customer.clientId)).find((s) => s.id === serviceId);
  if (!service?.vpsid) return { error: "This service has no server to control." };
  if (service.status !== "Active") return { error: `This service is ${service.status.toLowerCase()}, so it cannot be controlled.` };

  try {
    await vpsPower(service.vpsid, action);
  } catch (e) {
    void logError("vps " + action, "VPS action failed", `service ${serviceId}: ${(e as Error).message}`);
    return { error: "The server did not accept the command. Please try again or open a ticket." };
  }
  revalidatePath(`/account/services/${serviceId}`);
  return { ok: DONE[action] };
}
