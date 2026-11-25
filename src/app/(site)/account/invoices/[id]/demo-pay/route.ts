import { NextResponse, type NextRequest } from "next/server";
import { redirectTo } from "@/lib/redirect";
import { backend } from "@/lib/backend";
import { demoMarkPaid } from "@/lib/backend/demo";
import { getCustomer } from "@/lib/session";

export const dynamic = "force-dynamic";

/** Demo mode only: simulates a successful payment. Disabled when WHMCS is connected. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const customer = await getCustomer();
  if (!customer || backend().kind !== "demo") return redirectTo("/account");
  await demoMarkPaid(customer.clientId, id);
  return redirectTo(`/account/invoices/${id}?paid=1`);
}
