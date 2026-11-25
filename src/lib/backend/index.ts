import "server-only";
import { whmcsConfigured } from "../whmcs";
import { whmcsBackend } from "./whmcs";
import { demoBackend } from "./demo";
import type { Backend } from "./types";

export * from "./types";

/** WHMCS when API credentials are set; the local demo store otherwise (development only). */
export function backend(): Backend {
  if (whmcsConfigured()) return whmcsBackend;
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_BACKEND !== "true") {
    throw new Error("WHMCS API credentials are required in production");
  }
  return demoBackend;
}
