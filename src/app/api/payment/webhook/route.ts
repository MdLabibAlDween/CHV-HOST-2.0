import { NextResponse, type NextRequest } from "next/server";
import { logError } from "@/lib/error-log";
import { settlePayment } from "@/lib/payments";

export const dynamic = "force-dynamic";

/**
 * ZiniPay webhook: { invoice_id, status } as JSON, form or query string.
 * The callback is unsigned, so it is only a hint: settlePayment re-verifies with
 * ZiniPay and only an amount-matched COMPLETED payment is recorded, once.
 */
async function handle(req: NextRequest) {
  let id = req.nextUrl.searchParams.get("invoice_id") ?? "";
  if (!id && req.method === "POST") {
    const type = req.headers.get("content-type") ?? "";
    try {
      if (type.includes("json")) id = String(((await req.json()) as Record<string, unknown>).invoice_id ?? "");
      else id = String((await req.formData()).get("invoice_id") ?? "");
    } catch {
      id = "";
    }
  }
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(id)) return NextResponse.json({ error: "invalid invoice_id" }, { status: 400 });

  try {
    const r = await settlePayment({ zinipayId: id });
    if (r.state === "unknown") return NextResponse.json({ error: "unknown invoice" }, { status: 404 });
    if (r.state === "error") return NextResponse.json({ error: "verification failed" }, { status: 502 });
    // paid at ZiniPay but WHMCS has not confirmed yet: ask ZiniPay to call again later
    if (r.retry) return NextResponse.json({ error: "recording in progress" }, { status: 503 });
    return NextResponse.json({ ok: true, state: r.state });
  } catch (e) {
    void logError("payment webhook", "payment not recorded yet (ZiniPay will retry)", e instanceof Error ? e.message : String(e));
    return NextResponse.json({ error: "could not record payment" }, { status: 502 });
  }
}

export const POST = handle;
export const GET = handle;
