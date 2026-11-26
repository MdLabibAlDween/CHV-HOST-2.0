import "server-only";
import fs from "node:fs/promises";
import path from "node:path";

/**
 * Small log of customer-facing failures (sign-up, login, orders, tickets) with the
 * technical reason, shown on the admin dashboard so problems are visible without SSH.
 * Never pass passwords or payment details in here.
 */
export interface ErrorEntry {
  at: string;
  where: string;
  shown: string;
  reason: string;
}

const FILE = path.join(process.cwd(), "data", "error-log.json");
const KEEP = 200;

async function read(): Promise<ErrorEntry[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as ErrorEntry[];
  } catch {
    return [];
  }
}

let queue: Promise<unknown> = Promise.resolve();

export function logError(where: string, shown: string, reason: string) {
  console.error(`[${where}] ${reason}`);
  const run = queue.then(async () => {
    const all = await read();
    all.unshift({ at: new Date().toISOString(), where, shown: shown.slice(0, 200), reason: reason.slice(0, 500) });
    await fs.mkdir(path.dirname(FILE), { recursive: true });
    const tmp = `${FILE}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(all.slice(0, KEEP), null, 2), "utf8");
    await fs.rename(tmp, FILE);
  });
  queue = run.catch(() => undefined);
  return run.catch(() => undefined);
}

export async function recentErrors(limit = 20): Promise<ErrorEntry[]> {
  return (await read()).slice(0, limit);
}

export async function clearErrors() {
  await fs.rm(FILE, { force: true });
}
