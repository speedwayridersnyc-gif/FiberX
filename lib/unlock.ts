"use client";
import { useCallback, useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";

/** One purchase opens every machine. These three are free to play. */
export const FREE_MACHINES = new Set(["silicon-classic", "silicon-64", "silicon-95"]);
export const UNLOCK_PRODUCT = "com.siliconhall.museum.unlock";
export const FALLBACK_PRICE = "$1.99";
const KEY = "silicon-hall:unlocked";
const EVT = "silicon-hall:unlock";

/** The museum is only gated inside the iOS app; the website and other builds stay fully open. */
export const isGated = () => typeof window !== "undefined" && Capacitor.getPlatform() === "ios";
const cached = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };

/** Silicon Hall used to be a paid download with everything included. Anyone who opened that version
 *  already has "silicon-hall:" data saved on this device, so the first launch of the free version keeps
 *  the whole museum open for them. Called once per launch, before anything else saves (see StorageMigrate). */
const ERA = "silicon-hall:free-era";
export function keepPaidCustomers() {
  if (!isGated()) return;
  try {
    if (localStorage.getItem(ERA)) return;
    const paidEra = Object.keys(localStorage).some((k) => k.startsWith("silicon-hall:") && k !== KEY);
    if (paidEra) localStorage.setItem(KEY, "1");
    localStorage.setItem(ERA, "1");
  } catch { /* storage unavailable: nothing to keep */ }
}
const remember = (owned: boolean) => { try { if (owned) localStorage.setItem(KEY, "1"); else localStorage.removeItem(KEY); } catch {} window.dispatchEvent(new Event(EVT)); };
/** Return the module, not the plugin: a Capacitor plugin returned from an async function gets probed for .then(). */
const plugin = () => import("@capgo/native-purchases");

async function ownsUnlock(): Promise<boolean> {
  const { NativePurchases: NP } = await plugin();
  const { purchases } = await NP.getPurchases();
  return purchases.some((p) => p.productIdentifier === UNLOCK_PRODUCT);
}

let checking: Promise<string | null> | null = null;
/** Ask the App Store once per launch for the local price and whether the unlock is already owned. */
function storeCheck(): Promise<string | null> {
  checking ??= (async () => {
    try {
      const { NativePurchases: NP } = await plugin();
      const { products } = await NP.getProducts({ productIdentifiers: [UNLOCK_PRODUCT] });
      if (await ownsUnlock()) remember(true);
      return products[0]?.priceString ?? null;
    } catch { return null; /* store unreachable: keep the cached answer */ }
  })();
  return checking;
}

export function useUnlock() {
  const [gated, setGated] = useState(false);
  const [owned, setOwned] = useState(false);
  const [price, setPrice] = useState(FALLBACK_PRICE);
  const [busy, setBusy] = useState<"" | "buy" | "restore">("");
  const [note, setNote] = useState("");

  useEffect(() => {
    const g = isGated(); setGated(g); setOwned(cached());
    const on = () => setOwned(cached());
    window.addEventListener(EVT, on);
    if (g) void storeCheck().then((p) => { if (p) setPrice(p); });
    return () => window.removeEventListener(EVT, on);
  }, []);

  const buy = useCallback(async () => {
    setBusy("buy"); setNote("");
    try {
      const { NativePurchases: NP } = await plugin();
      const t = await NP.purchaseProduct({ productIdentifier: UNLOCK_PRODUCT, quantity: 1 });
      if (t?.productIdentifier === UNLOCK_PRODUCT || (await ownsUnlock())) remember(true);
      else setNote("The purchase did not complete. You have not been charged.");
    } catch (e) {
      const msg = String((e as Error)?.message ?? e);
      setNote(/cancel/i.test(msg) ? "" : "The purchase could not be completed. Please try again.");
    } finally { setBusy(""); }
  }, []);

  const restore = useCallback(async () => {
    setBusy("restore"); setNote("");
    try {
      const { NativePurchases: NP } = await plugin();
      await NP.restorePurchases();
      if (await ownsUnlock()) { remember(true); setNote(""); } else setNote("No earlier purchase was found for this Apple Account.");
    } catch { setNote("Could not reach the App Store. Please try again."); }
    finally { setBusy(""); }
  }, []);

  const locked = (id: string) => gated && !owned && !FREE_MACHINES.has(id);
  return { gated, owned, price, busy, note, buy, restore, locked };
}
