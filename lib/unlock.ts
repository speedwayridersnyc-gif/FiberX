"use client";
/** Silicon Hall is a paid app with every machine and game included, so nothing is locked.
 *  Kept as a tiny stub so screens that ask "is this locked?" keep working. */
export const FREE_MACHINES = new Set<string>();
export const isGated = () => false;
export function useUnlock() {
  return { gated: false, owned: true, price: "", busy: "" as "" | "buy" | "restore", note: "", buy: async () => {}, restore: async () => {}, locked: (_id: string) => false };
}
