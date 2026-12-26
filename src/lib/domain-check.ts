import "server-only";
import net from "node:net";

/**
 * Domain availability straight from the registries. WHMCS's own WHOIS client reports free names
 * as taken for many newer extensions (.cloud, .dev, .life, ...), so it is only the last resort.
 */

export type Availability = "available" | "unavailable";

/** IANA's official list of RDAP servers per extension, so newly sold extensions work by themselves. */
async function rdapServers(): Promise<Map<string, string>> {
  const res = await fetch("https://data.iana.org/rdap/dns.json", { next: { revalidate: 86_400 }, signal: AbortSignal.timeout(6_000) });
  if (!res.ok) throw new Error(`IANA RDAP list: HTTP ${res.status}`);
  const data = (await res.json()) as { services: [string[], string[]][] };
  const map = new Map<string, string>();
  for (const [tlds, urls] of data.services) {
    const url = urls.find((u) => u.startsWith("https://"));
    if (url) for (const t of tlds) map.set(t.toLowerCase(), url.endsWith("/") ? url : `${url}/`);
  }
  return map;
}

/** Country extensions without RDAP: WHOIS server, reply for a free name, reply for a registered one. */
const WHOIS: Record<string, { host: string; free: RegExp; taken: RegExp }> = {
  co: { host: "whois.registry.co", free: /domain not found|queried object does not exist|no match/i, taken: /^domain name\s*:/im },
  me: { host: "whois.nic.me", free: /^domain not found/im, taken: /^domain name\s*:/im },
  io: { host: "whois.nic.io", free: /^domain not found/im, taken: /^domain name\s*:/im },
  us: { host: "whois.nic.us", free: /^no data found/im, taken: /^domain name\s*:/im },
  de: { host: "whois.denic.de", free: /^status:\s*free/im, taken: /^status:\s*connect/im },
  eu: { host: "whois.eu", free: /^status:\s*available/im, taken: /^registrar\s*:/im },
  im: { host: "whois.nic.im", free: /^the domain \S+ was not found/im, taken: /^domain managers/im },
  my: { host: "whois.mynic.my", free: /is available for registration/i, taken: /^\s*domain name\s*:/im },
};

/** Minimal WHOIS client: connect, ask, read until close. */
function whois(domain: string, host: string, timeoutMs: number): Promise<string | null> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host, port: 43 });
    let data = "";
    let settled = false;
    const finish = (value: string | null) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(value);
    };
    socket.setEncoding("utf8");
    socket.setTimeout(timeoutMs, () => finish(null));
    socket.on("connect", () => socket.write(`${domain}\r\n`));
    socket.on("data", (chunk) => {
      data += chunk;
      if (data.length > 64 * 1024) finish(data);
    });
    socket.on("end", () => finish(data));
    socket.on("error", () => finish(null));
  });
}

/**
 * Ask the registry. `status` is null when it gave no clear answer; `known` says whether we have
 * a registry to ask at all for this extension.
 */
export async function registryStatus(domain: string): Promise<{ status: Availability | null; known: boolean }> {
  const tld = domain.slice(domain.lastIndexOf(".") + 1);
  const server = WHOIS[tld];
  if (server) {
    const reply = await whois(domain, server.host, 7_000);
    if (reply && server.free.test(reply)) return { status: "available", known: true };
    if (reply && server.taken.test(reply)) return { status: "unavailable", known: true };
    return { status: null, known: true };
  }
  let base: string | undefined;
  try {
    base = (await rdapServers()).get(tld);
  } catch (e) {
    console.error("RDAP server list unavailable:", (e as Error).message);
    // not knowing the registry is not the same as there being none
    return { status: null, known: true };
  }
  if (!base) return { status: null, known: false };
  try {
    const res = await fetch(`${base}domain/${encodeURIComponent(domain)}`, {
      headers: { accept: "application/rdap+json, application/json" },
      signal: AbortSignal.timeout(8_000),
      cache: "no-store",
    });
    if (res.status === 404) return { status: "available", known: true };
    if (res.ok) return { status: "unavailable", known: true };
  } catch {
    // no clear answer
  }
  return { status: null, known: true };
}
