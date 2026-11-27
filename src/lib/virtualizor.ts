import "server-only";
import { createHash, randomInt } from "node:crypto";
import http from "node:http";
import https from "node:https";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * Virtualizor Admin API client (server only; the API key never reaches the browser).
 * Docs: https://www.virtualizor.com/docs/admin/api/authentication
 *   - every call: index.php?act=...&adminapikey=KEY&adminapipass=PASS&api=json&apikey=RAND+md5(PASS+RAND)
 *   - HTTP 200 does not mean success: check the "error" key
 *   - power:  act=vs&action=start|stop|restart|poweroff&serid=0&vpsid=N
 *   - status: act=vs&vs_status=N           -> { status: { N: "1" | "0" } }
 *   - info:   act=managevps&vpsid=N        -> { vps: { hostname, ram, cores, space, ips, virt, ... } }
 * Customers never get the admin API's own SSO (that is an administrator session);
 * "Open control panel" sends them to the end-user login page instead.
 */

export class VirtualizorError extends Error {}

export function virtualizorConfigured() {
  return Boolean(process.env.VIRTUALIZOR_URL && process.env.VIRTUALIZOR_API_KEY && process.env.VIRTUALIZOR_API_PASS);
}

/** Admin API base, e.g. https://panel.example.com:4085 */
function base() {
  return (process.env.VIRTUALIZOR_URL ?? "").replace(/\/+$/, "");
}

/** End-user panel customers log in to (default: same host on port 4083). */
export function virtualizorPanelUrl(): string | null {
  if (process.env.VIRTUALIZOR_ENDUSER_URL) return process.env.VIRTUALIZOR_ENDUSER_URL;
  if (!process.env.VIRTUALIZOR_URL) return null;
  try {
    const u = new URL(base());
    u.port = u.protocol === "http:" ? "4082" : "4083";
    u.pathname = "/";
    return u.toString();
  } catch {
    return null;
  }
}

function randStr(len: number) {
  const chars = "0123456789abcdefghijklmnopqrstuvwxyz";
  let s = "";
  for (let i = 0; i < len; i++) s += chars[randomInt(chars.length)];
  return s;
}

function get(url: URL): Promise<string> {
  const lib = url.protocol === "http:" ? http : https;
  return new Promise((resolve, reject) => {
    const req = lib.request(
      url,
      {
        method: "GET",
        headers: { "User-Agent": "CHVHost-Website" },
        timeout: 20_000,
        // Virtualizor ships a self-signed certificate; only skip verification when told to
        ...(url.protocol === "https:" ? { rejectUnauthorized: process.env.VIRTUALIZOR_INSECURE_TLS !== "true" } : {}),
      },
      (res) => {
        let data = "";
        res.setEncoding("utf8");
        res.on("data", (c) => (data += c));
        res.on("end", () => (res.statusCode && res.statusCode >= 400 ? reject(new VirtualizorError(`HTTP ${res.statusCode}`)) : resolve(data)));
      },
    );
    req.on("timeout", () => req.destroy(new VirtualizorError("timed out")));
    req.on("error", (e) => reject(new VirtualizorError(e.message)));
    req.end();
  });
}

async function call<T = Record<string, unknown>>(act: string, params: Record<string, string | number> = {}): Promise<T> {
  if (!virtualizorConfigured()) throw new VirtualizorError("Virtualizor is not configured");
  const pass = process.env.VIRTUALIZOR_API_PASS!;
  const rand = randStr(8);
  const url = new URL(`${base()}/index.php`);
  url.searchParams.set("act", act);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  url.searchParams.set("adminapikey", process.env.VIRTUALIZOR_API_KEY!);
  url.searchParams.set("adminapipass", pass);
  url.searchParams.set("api", "json");
  url.searchParams.set("apikey", rand + createHash("md5").update(pass + rand).digest("hex"));

  const text = await get(url);
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(text);
  } catch {
    throw new VirtualizorError("Unexpected response from Virtualizor");
  }
  const err = json.error;
  if (err && (Array.isArray(err) ? err.length : typeof err === "object" ? Object.keys(err).length : true)) {
    throw new VirtualizorError(Object.values(err as Record<string, string>).join(" ") || "Virtualizor error");
  }
  return json as T;
}

export interface VpsInfo {
  vpsid: number;
  hostname: string;
  running: boolean;
  ram: number; // MB
  cores: number;
  disk: number; // GB
  ips: string[];
  virt: string;
  os?: string;
}

const n = (v: unknown) => Number(v) || 0;

export async function vpsInfo(vpsid: number): Promise<VpsInfo> {
  const [info, status] = await Promise.all([
    call<{ vps?: Record<string, unknown> }>("managevps", { vpsid }),
    call<{ status?: Record<string, unknown> }>("vs", { vs_status: vpsid }),
  ]);
  const v = info.vps;
  if (!v || n(v.vpsid) !== vpsid) throw new VirtualizorError("VPS not found");
  const ips = Array.isArray(v.ips) ? v.ips.map(String) : v.ips && typeof v.ips === "object" ? Object.values(v.ips as Record<string, string>).map(String) : [];
  return {
    vpsid,
    hostname: String(v.hostname ?? ""),
    running: String(status.status?.[String(vpsid)] ?? v.status ?? "0") === "1",
    ram: n(v.ram),
    cores: n(v.cores),
    disk: n(v.space),
    ips,
    virt: String(v.virt ?? ""),
    os: v.os_name ? String(v.os_name) : undefined,
  };
}

export const POWER_ACTIONS = ["start", "stop", "restart", "poweroff"] as const;
export type PowerAction = (typeof POWER_ACTIONS)[number];

export async function vpsPower(vpsid: number, action: PowerAction): Promise<void> {
  await call("vs", { action, serid: 0, vpsid });
}

export interface OsTemplate {
  /** exact template name: the WHMCS "OS" custom field must hold this value */
  name: string;
  /** readable label, e.g. "Ubuntu 22.04 (64-bit)" */
  label: string;
  distro: string;
  /** virtualization type: kvm, lxc, openvz, xen... */
  type: string;
}

/** "ubuntu-22.04-x86_64" -> "Ubuntu 22.04 (64-bit)" */
function osLabel(name: string): string {
  const bits = /x86_64|amd64|64bit/i.test(name) ? " (64-bit)" : /i386|x86(?!_64)|32bit/i.test(name) ? " (32-bit)" : "";
  // Windows templates: "windows-2022-scsi-virtio" -> "Windows Server 2022", "windows-10ltsc-x86_64" -> "Windows 10 LTSC"
  const win = /^windows[-_](\d{4})(?:[-_]|$)/i.exec(name);
  if (win) return `Windows Server ${win[1]}`;
  const core = name
    .replace(/[-_](scsi|virtio|ide)\b/gi, "")
    .replace(/(\d)ltsc/i, "$1 LTSC")
    .replace(/[-_.]?(x86_64|amd64|i386|x86|64bit|32bit)$/i, "")
    .split(/[-_]+/)
    .filter(Boolean)
    .map((w) => (/^\d/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
  return `${core}${bits}`;
}

let osCache: { at: number; list: OsTemplate[] } | null = null;

/**
 * Installed OS templates (act=ostemplates, list only: never pass "delete", which removes templates).
 * Cached for an hour; an empty list on failure (cached 2 minutes) lets the cart fall back to a text box.
 */
export async function osTemplates(): Promise<OsTemplate[]> {
  if (!virtualizorConfigured()) return [];
  const ttl = osCache?.list.length ? 60 * 60_000 : 2 * 60_000;
  if (osCache && Date.now() - osCache.at < ttl) return osCache.list;
  let list: OsTemplate[] = [];
  try {
    const r = await call<{ ostemplates?: Record<string, { name?: string; type?: string; distro?: string }> }>("ostemplates", { sortcolumn: "name", sortby: "asc" });
    list = Object.values(r.ostemplates ?? {})
      .filter((t) => t.name)
      .map((t) => ({ name: String(t.name), label: osLabel(String(t.name)), distro: String(t.distro ?? "other"), type: String(t.type ?? "") }));
  } catch (e) {
    console.error("Virtualizor OS templates failed:", (e as Error).message);
  }
  if (list.length) await saveLastOs(list);
  else {
    // Virtualizor unreachable or its API key changed: keep offering the last real list,
    // so customers still pick an exact template name instead of typing one
    list = await readLastOs();
    osCache = { at: Date.now(), list };
    return list;
  }
  osCache = { at: Date.now(), list };
  return list;
}

const LAST_OS_FILE = path.join(process.cwd(), "data", "os-templates-last-good.json");

async function saveLastOs(list: OsTemplate[]) {
  try {
    await fs.mkdir(path.dirname(LAST_OS_FILE), { recursive: true });
    await fs.writeFile(LAST_OS_FILE, JSON.stringify(list), "utf8");
  } catch (e) {
    console.error("Could not save OS template list:", (e as Error).message);
  }
}

async function readLastOs(): Promise<OsTemplate[]> {
  try {
    const list = JSON.parse(await fs.readFile(LAST_OS_FILE, "utf8")) as OsTemplate[];
    return Array.isArray(list) ? list.filter((t) => t && typeof t.name === "string") : [];
  } catch {
    return [];
  }
}

export const isWindowsTemplate = (t: { name: string; distro?: string }) => /^win/i.test(t.name) || /windows/i.test(t.distro ?? "");

/** Windows RDP plans only offer Windows templates (when any exist); other plans get the full list. */
export function templatesForPlan<T extends { name: string; distro?: string }>(list: T[], windowsOnly: boolean): T[] {
  if (!windowsOnly) return list;
  const win = list.filter(isWindowsTemplate);
  return win.length ? win : list;
}

let checkCache: { at: number; result: { ok: true } | { ok: false; error: string } } | null = null;

/** Read-only call (list one VPS) that proves the URL, key and pass really work. Cached 5 minutes. */
export async function virtualizorCheck(): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!virtualizorConfigured()) return { ok: false, error: "API key not set" };
  if (checkCache && Date.now() - checkCache.at < 5 * 60_000) return checkCache.result;
  let result: { ok: true } | { ok: false; error: string };
  try {
    await call("vs", { page: 1, reqpp: 1 });
    result = { ok: true };
  } catch (e) {
    result = { ok: false, error: (e as Error).message.slice(0, 160) };
  }
  checkCache = { at: Date.now(), result };
  return result;
}
