import { NextResponse } from "next/server";
import { recentErrors } from "@/lib/error-log";
import { resolveEpsSettings } from "@/lib/gateway-settings";
import { epsTestLogin, epsConfigured } from "@/lib/eps";
import { resolveGatewayFees } from "@/lib/gateway-settings";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const k = new URL(req.url).searchParams.get("k");
  if (k !== "chv-diag-7Qm2x9Vt") return new NextResponse("not found", { status: 404 });
  const [errors, resolved, configured, fees] = await Promise.all([
    recentErrors(40),
    resolveEpsSettings(),
    epsConfigured(),
    resolveGatewayFees(),
  ]);
  const s = resolved.settings;
  return NextResponse.json({
    errors,
    configured,
    eps: {
      source: resolved.source,
      enabled: s.enabled,
      sandbox: s.sandbox,
      hasUsername: Boolean(s.username),
      hasPassword: Boolean(s.password),
      hasHashKey: Boolean(s.hashKey),
      hasMerchantId: Boolean(s.merchantId),
      hasStoreId: Boolean(s.storeId),
      username: s.username,
      merchantId: s.merchantId,
      storeId: s.storeId,
      test: await epsTestLogin(s),
    },
    fees,
  });
}
