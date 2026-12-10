"use client";
import { BackToHall } from "@/components/BackToHall";
import { KeyBridge } from "../KeyBridge";
import { TouchPad } from "../TouchPad";
import { SecretsProvider } from "@/lib/secrets/SecretsProvider";
import { S800_SECRETS } from "@/lib/secrets/s800";
import { useGameSecrets } from "./GameHost";
import { PondHop } from "./PondHop";

function Inner() {
  const g = useGameSecrets();
  return (
    <main className="pe-page">
      <KeyBridge />
      <header className="exhibit-bar">
        <BackToHall />
        <div className="exhibit-bar-title">Pond Hop <span className="muted">· software annex</span></div>
      </header>
      <div className="pe-stage">
        <div className="pe-frame"><PondHop active onEvent={g.pond} /></div>
        <TouchPad game="pond" />
      </div>
      <p className="pe-help">Hop across the traffic, then across the floating logs and turtles, and settle on all five lily pads. The timer runs down and every pond after the first is quicker. Arrow keys, W A S D, or the on-screen buttons. Secrets found here count toward the Atari 800 exhibit.</p>
    </main>
  );
}
export function PondHopPage() { return <SecretsProvider catalog={S800_SECRETS}><Inner /></SecretsProvider>; }
