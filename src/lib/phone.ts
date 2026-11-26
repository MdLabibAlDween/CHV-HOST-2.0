/**
 * WHMCS rejects Bangladeshi numbers in international form ("Your phone number is
 * not valid"), so always store the local 11-digit form. Accepts +8801…, 8801…,
 * 008801…, 01… and common separators.
 */
export function normalizeBdPhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.startsWith("880")) digits = digits.slice(3);
  if (/^1[3-9]\d{8}$/.test(digits)) digits = `0${digits}`;
  return /^01[3-9]\d{8}$/.test(digits) ? digits : null;
}
