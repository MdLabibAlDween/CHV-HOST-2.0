import { CREDIT_TOPUP_PREFIX } from "./backend/types";

/**
 * Gateway fee rules mirrored from the WHMCS "Gateway Fees" addon
 * (Addons -> Gateway Fees). The addon stores its rules in WHMCS; the API does
 * not expose them, so the admin page keeps an editable copy in
 * data/gateway-settings.json for checkout estimates and invoice sync checks.
 *
 * Invoice totals themselves always come from WHMCS — this module only mirrors
 * the addon's arithmetic so the website matches it exactly.
 */

export interface GatewayFeeRule {
  enabled: boolean;
  /** fixed fee in the invoice currency (negative values are discounts) */
  fixed: number;
  /** percentage of the invoice subtotal */
  percent: number;
  /** only apply when the invoice base is at least this amount (0 = always) */
  minAmount: number;
  /** cap the fee at this amount (0 = no cap) */
  maxFee: number;
}

export type GatewayFeeRules = Record<"zinipay" | "eps", GatewayFeeRule>;

/** Matches the live WHMCS Gateway Fees addon: EPS 3% enabled, ZiniPay disabled. */
export const DEFAULT_GATEWAY_FEES: GatewayFeeRules = {
  eps: { enabled: true, fixed: 0, percent: 3, minAmount: 0, maxFee: 0 },
  zinipay: { enabled: false, fixed: 0, percent: 1, minAmount: 0, maxFee: 0 },
};

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Same arithmetic as gatewayfees_calculate() in the WHMCS addon (rounded to 2 decimals). */
export function calcGatewayFee(rule: GatewayFeeRule | undefined | null, base: number): number {
  if (!rule?.enabled || !Number.isFinite(base) || base <= 0) return 0;
  const minAmount = Number(rule.minAmount) || 0;
  if (minAmount > 0 && base < minAmount) return 0;
  let fee = (Number(rule.fixed) || 0) + (base * (Number(rule.percent) || 0)) / 100;
  const maxFee = Number(rule.maxFee) || 0;
  if (maxFee > 0 && Math.abs(fee) > maxFee) fee = (fee < 0 ? -1 : 1) * maxFee;
  return round2(fee);
}

/** Line items inserted by the WHMCS Gateway Fees addon have type "Fee". */
export function isGatewayFeeItem(item: { type?: string; description?: string }): boolean {
  const type = String(item.type ?? "").trim().toLowerCase();
  if (type === "fee") return true;
  return /gateway fees?\s*\(/i.test(String(item.description ?? ""));
}

export function gatewayFeeBase(items: { description?: string; amount?: number; type?: string }[]): number {
  return round2(items.reduce((sum, it) => (isGatewayFeeItem(it) ? sum : sum + (Number(it.amount) || 0)), 0));
}

/** Sum of the addon's fee line(s); 0 when no fee line exists. */
export function gatewayFeeTotal(items: { description?: string; amount?: number; type?: string }[]): number {
  return round2(items.reduce((sum, it) => (isGatewayFeeItem(it) ? sum + (Number(it.amount) || 0) : sum), 0));
}

/**
 * Account-credit top-up amount for an Add funds invoice, ignoring gateway fee
 * lines added by the WHMCS addon. Returns null when this is not a top-up invoice.
 */
export function topUpCreditAmount(items: { description?: string; amount?: number; type?: string }[]): number | null {
  const regular = items.filter((it) => !isGatewayFeeItem(it));
  if (!regular.length) return null;
  if (!regular.every((it) => String(it.description ?? "").startsWith(CREDIT_TOPUP_PREFIX))) return null;
  return round2(regular.reduce((sum, it) => sum + (Number(it.amount) || 0), 0));
}
