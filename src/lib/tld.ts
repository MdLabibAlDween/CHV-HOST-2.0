import type { TldPrice } from "./backend/types";

/**
 * Extensions to promote, controlled in WHMCS (Domain Pricing): those tagged Hot, New or Sale
 * first, then the top of the list in the order set there.
 */
export function featuredTlds(list: TldPrice[], count = 8): TldPrice[] {
  const sold = list.filter((t) => t.register != null);
  return [...new Set([...sold.filter((t) => t.group), ...sold])].slice(0, count);
}
