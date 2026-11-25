import { NextResponse, type NextRequest } from "next/server";
import { backend } from "@/lib/backend";
import { demoMarkPaid } from "@/lib/backend/demo";
import { getCustomer } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Demo mode only: simulates a successful payment. Disabled when WHMCS is connected. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const customer = await getCustomer();
  if (!customer || backend().kind !== "demo") return NextResponse.redirect(new URL("/account", req.url), 303);
  await demoMarkPaid(customer.clientId, id);
  return NextResponse.redirect(new URL(`/account/invoices/${id}?paid=1`, req.url), 303);
}
