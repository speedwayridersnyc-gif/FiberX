"use client";
import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";

/**
 * Widescreen factor for the two-screen layout. In "dual" mode the top screen is much wider than a 4:3 monitor,
 * so an exhibit that opts in multiplies its internal screen width by this factor and the rig grows to fill the top half.
 * Measured, not guessed: lay the rig out at 4:3, see how tall the picture and the case around it are, then pick the
 * width that makes the whole rig exactly as tall as the top screen when it spans the full width.
 * Returns 1 in the single-screen layout.
 */
export function useWide(max = 3): number {
  const [f, setF] = useState(1);
  const [tick, setTick] = useState(0);
  const [pass, setPass] = useState(0);
  useEffect(() => {
    const fit = document.querySelector(".machine-fit") as HTMLElement | null;
    const page = fit?.closest(".exhibit-page") as HTMLElement | null;
    if (!fit || !page || Capacitor.isNativePlatform()) return;
    let w = 0, h = 0;
    const again = () => {
      if (fit.clientWidth === w && fit.clientHeight === h && page.dataset.layout === fit.dataset.wideFor) return;
      w = fit.clientWidth; h = fit.clientHeight; fit.dataset.wideFor = page.dataset.layout ?? "";
      fit.style.removeProperty("--rig-aspect"); setF(1); setTick((t) => t + 1);
    };
    const ro = new ResizeObserver(again); ro.observe(fit);
    const mo = new MutationObserver(again); mo.observe(page, { attributes: true, attributeFilter: ["data-layout"] });
    return () => { ro.disconnect(); mo.disconnect(); fit.style.removeProperty("--rig-aspect"); };
  }, []);
  useEffect(() => {
    if (Capacitor.isNativePlatform()) return;
    const id = requestAnimationFrame(() => {
      const fit = document.querySelector(".machine-fit") as HTMLElement | null;
      const page = fit?.closest(".exhibit-page") as HTMLElement | null;
      const ped = fit?.querySelector(".pedestal") as HTMLElement | null;
      const scr = fit?.querySelector(".scaled-screen") as HTMLElement | null;
      const stage = ped?.querySelector(".pedestal-stage") as HTMLElement | null;
      if (!fit || !page || !ped || !scr || !stage || page.dataset.layout !== "dual") return;
      ped.style.removeProperty("width");
      const W = fit.clientWidth, H = fit.clientHeight;
      const w1 = ped.getBoundingClientRect().width;
      const top = stage.getBoundingClientRect().top;
      const rig = Math.max(...Array.from(ped.children).map((c) => { const r = c.getBoundingClientRect(); return r.height > 0 && !c.classList.contains("spotlight") ? r.bottom - top : 0; }));
      const pic = scr.getBoundingClientRect().height;
      if (!W || !H || !w1 || !pic || rig <= pic) return;
      const k = W / w1;
      const room = H - (rig - pic) * k - 2;
      if (room <= 20) return;
      const next = Math.max(1, Math.min(max, Math.floor(((pic * k) / room) * 50) / 50 + 0.02));
      if (next <= 1.02) return;
      fit.style.setProperty("--rig-aspect", "99");
      setF(next);
      setPass((n) => n + 1);
    });
    return () => cancelAnimationFrame(id);
  }, [tick, max]);
  // Second look: if the widened rig still stands taller than the top screen, widen the picture a little more.
  useEffect(() => {
    if (!pass || pass % 4 === 0) return;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => {
      const fit = document.querySelector(".machine-fit") as HTMLElement | null;
      const ped = fit?.querySelector(".pedestal") as HTMLElement | null;
      const stage = ped?.querySelector(".pedestal-stage") as HTMLElement | null;
      const scr = fit?.querySelector(".scaled-screen") as HTMLElement | null;
      if (!fit || !ped || !stage || !scr || fit.style.getPropertyValue("--rig-aspect") !== "99") return;
      const top = stage.getBoundingClientRect().top;
      const rig = Math.max(...Array.from(ped.children).map((c) => { const r = c.getBoundingClientRect(); return r.height > 0 && !c.classList.contains("spotlight") ? r.bottom - top : 0; }));
      const pic = scr.getBoundingClientRect().height, over = rig - fit.clientHeight;
      if (over <= 1 || pic - over < 20) return;
      setF((cur) => Math.min(max, Math.ceil(((cur * pic) / (pic - over - 1)) * 50) / 50));
      setPass((n) => n + 1);
    }));
    return () => cancelAnimationFrame(id);
  }, [pass, max]);
  return f;
}
