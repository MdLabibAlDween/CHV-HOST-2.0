/**
 * Next.js server instrumentation: records uncaught Node.js server errors (with their digest)
 * in the admin error list, so failures that show the generic "Application error" page are
 * visible from the dashboard instead of being lost in the server logs.
 *
 * Uses process.getBuiltinModule so the edge bundle never tries to bundle node:fs.
 */
export async function register() {}

type FsPromises = {
  readFile(p: string, enc: string): Promise<string>;
  mkdir(p: string, o: { recursive: boolean }): Promise<void>;
  writeFile(p: string, data: string, enc: string): Promise<void>;
  rename(a: string, b: string): Promise<void>;
};

export async function onRequestError(
  err: unknown,
  request: { path: string; method: string },
  context: { routerKind: string; routePath: string; routeType: string },
) {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const get = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule;
    if (typeof get !== "function") return;
    const fs = get("node:fs/promises") as FsPromises | undefined;
    const path = get("node:path") as { join(...p: string[]): string } | undefined;
    if (!fs || !path) return;

    const e = err as { message?: string; digest?: string } | undefined;
    const message = (e?.message || String(err)).slice(0, 260);
    const digest = e?.digest ? ` [digest ${e.digest}]` : "";
    const file = path.join(process.cwd(), "data", "error-log.json");
    let all: { at: string; where: string; shown: string; reason: string }[] = [];
    try {
      const parsed = JSON.parse(await fs.readFile(file, "utf8")) as unknown;
      if (Array.isArray(parsed)) all = parsed as typeof all;
    } catch {
      /* no file yet */
    }
    all.unshift({
      at: new Date().toISOString(),
      where: `server ${request.method} ${request.path}`.slice(0, 120),
      shown: "Server error",
      reason: `${message}${digest} @ ${context.routePath}`.slice(0, 500),
    });
    await fs.mkdir(path.join(process.cwd(), "data"), { recursive: true });
    const tmp = `${file}.${process.pid}.tmp`;
    await fs.writeFile(tmp, JSON.stringify(all.slice(0, 200), null, 2), "utf8");
    await fs.rename(tmp, file);
  } catch {
    // never let logging break a request
  }
}
