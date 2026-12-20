"use client";
import { BackToHall } from "@/components/BackToHall";
import { KeyBridge } from "../KeyBridge";
import { TouchPad } from "../TouchPad";
import { GirderRush } from "./GirderRush";

export function GirderRushPage() {
  return (
    <main className="pe-page">
      <KeyBridge />
      <header className="exhibit-bar">
        <BackToHall />
        <div className="exhibit-bar-title">Girder Rush <span className="muted">· software annex</span></div>
      </header>
      <div className="pe-stage">
        <div className="pe-frame"><GirderRush active /></div>
        <TouchPad game="girder" />
      </div>
      <p className="pe-help">Climb the ladders up five steel girders while Foreman Bolt, a runaway crane robot, rolls oil drums down at you. Hop the drums for bonus points and ring the bell on the top girder to clear the level. Arrow keys or W A S D to walk and climb, space to jump, or use the on-screen buttons. Every level the drums roll faster.</p>
    </main>
  );
}
