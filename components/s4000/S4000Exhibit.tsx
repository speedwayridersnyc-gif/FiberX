"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { SecretsProvider, useSecrets } from "@/lib/secrets/SecretsProvider";
import { S4000_SECRETS } from "@/lib/secrets/s4000";
import { subscribeKeys } from "@/lib/keybus";
import { ExhibitShell } from "../ExhibitShell";
import { ScaledScreen } from "../ScaledScreen";
import { KeyBridge } from "../KeyBridge";
import { PhysicalKeyboard } from "../hw/PhysicalKeyboard";
import { CRT } from "../hw/CRT";
import { GameHost, type GameId } from "../games/GameHost";
import { TouchPad } from "../TouchPad";
import { Trackpad } from "../hw/Trackpad";
import { Editor } from "../editor/Editor";
import { PaddleStrip } from "../games/Paddle";
import { ClassicWindow, WinState } from "../classic/Window";
import { Terminal, TerminalFlavor } from "../classic/Terminal";
import { Paint } from "../classic/Paint";
import { S4000Icon } from "./S4000Icons";

const SW = 640, SH = 400;
const PALETTE = ["#10243a", "#fff8ea", "#ff5a36", "#ffb703", "#7b5cff", "#2ec4b6", "#8be05a", "#3a86ff", "#ff7ad9", "#f4d35e", "#e85d4c", "#1b2430", "#c77dff", "#fb8500", "#80ed99", "#4cc9f0"];
const GAMES: GameId[] = ["pond", "palace", "jungle", "paddle", "snake", "bricks", "siege", "blocks", "maze", "crypt", "rocks", "girder"];
const TITLES: Record<string, string> = { work: "Work", games: "Games", shell: "Shell", paint: "Pigment", note: "Notes", pond: "Pond Hop", palace: "Palace Escape", jungle: "Jungle Run", paddle: "Paddle", snake: "Snake", bricks: "Bricks", siege: "Lunar Siege", blocks: "Block Drop", maze: "Bug Hunt", crypt: "Crypt Run", rocks: "Rock Storm", girder: "Girder Rush", about: "About" };
const DESK: [string, string, string][] = [["work", "Work", "work"], ["games", "Games", "games"], ["note", "Notes", "note"], ["paint", "Pigment", "paint"], ["shell", "Shell", "shell"], ["pond", "Pond Hop", "pond"], ["palace", "Palace", "palace"], ["jungle", "Jungle", "jungle"]];
const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

function flavor(guru: () => void): TerminalFlavor {
  return {
    banner: ["Silicon Hall Shell · Tower 3.0", "Type 'help'."],
    prompt: "3>",
    diskName: "Tower",
    hdFiles: { readme: "Tower 3.0 museum edition.\nTry: avail, version, guru." },
    diskFiles: {},
    extra: (cmd, arg, api) => {
      switch (cmd) {
        case "help": api.unlock("s4000-shell"); return ["Commands: help dir avail version guru run", "run note|paint|pond|palace|jungle|paddle|snake|bricks|siege|blocks|maze|crypt|rocks|girder"];
        case "dir": case "list": return ["  Work (drawer)   Games (drawer)", "  Notes           Pigment", "  Shell           Pond Hop"];
        case "avail": api.unlock("s4000-avail"); return ["chip   1,800,000   fast  8,000,000", "A tower's worth of imaginary memory."];
        case "version": return ["Tower ROM 3.0 (museum reconstruction)"];
        case "guru": case "meditate": api.unlock("s4000-guru"); setTimeout(guru, 150); return ["The tower goes quiet…"];
        case "run": {
          const map: Record<string, string> = { note: "note", notes: "note", paint: "paint", pigment: "paint", shell: "shell", pond: "pond", palace: "palace", jungle: "jungle", paddle: "paddle", snake: "snake", bricks: "bricks", siege: "siege", blocks: "blocks", maze: "maze", crypt: "crypt", rocks: "rocks", girder: "girder" };
          const a = map[arg.toLowerCase()]; if (!a) return ["usage: run note|paint|pond"];
          api.openApp(a); return [`[started] ${arg}`];
        }
        default: return null;
      }
    },
  };
}

function useDoubleTap() {
  const last = useRef<{ id: string; t: number } | null>(null);
  return (id: string, fn: () => void) => { const now = Date.now(); if (last.current?.id === id && now - last.current.t < 450) { last.current = null; fn(); } else last.current = { id, t: now }; };
}

function Inner() {
  const { unlock, catalog, found } = useSecrets();
  const [on, setOn] = useState(false);
  const [wins, setWins] = useState<WinState[]>([]);
  const [focus, setFocus] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [guru, setGuru] = useState(false);
  const z = useRef(10); const depthN = useRef(0); const colors = useRef(new Set<number>()); const konami = useRef<string[]>([]);
  const winsRef = useRef(wins); winsRef.current = wins;
  const tap = useDoubleTap();
  const fl = useRef(flavor(() => setGuru(true))).current;

  useEffect(() => subscribeKeys((e) => {
    if (e.kind !== "down" || e.key === "Shift") return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    konami.current = [...konami.current, k].slice(-10);
    if (KONAMI.every((x, i) => konami.current[i] === x)) { unlock("konami"); konami.current = []; }
  }), [unlock]);

  const openApp = useCallback((app: string) => {
    const ex = winsRef.current.find((w) => w.app === app); z.current++;
    if (ex) { setWins((ws) => ws.map((w) => (w.id === ex.id ? { ...w, z: z.current } : w))); setFocus(ex.id); return; }
    const n = winsRef.current.length;
    const w: WinState = { id: `${app}-${Date.now()}`, app, title: TITLES[app] ?? app, x: 28 + (n % 6) * 22, y: 28 + (n % 4) * 18, z: z.current };
    setWins((ws) => { const next = [...ws, w]; if (next.length >= 4) unlock("s4000-windows"); return next; });
    setFocus(w.id);
    if (app === "work") unlock("s4000-drawer");
    if (app === "games") unlock("s4000-games");
  }, [unlock]);

  const render = (w: WinState) => {
    const focused = focus === w.id && on;
    if (w.app === "work" || w.app === "games") {
      const items: [string, string, string][] = w.app === "work"
        ? [["note", "Notes", "note"], ["paint", "Pigment", "paint"], ["shell", "Shell", "shell"], ["about", "About", "drawer"]]
        : GAMES.map((g) => [g, TITLES[g], g === "pond" ? "pond" : g === "palace" ? "palace" : g === "jungle" ? "jungle" : g === "girder" ? "girder" : "games"]);
      return (
        <div className="folder s4000-folder">
          {items.map(([app, label, icon]) => (
            <button key={app} className={`ficon ${selected === "f-" + app ? "sel" : ""}`} onClick={() => { setSelected("f-" + app); tap("f-" + app, () => openApp(app)); }}><S4000Icon name={icon} /><span>{label}</span></button>
          ))}
        </div>
      );
    }
    if (w.app === "about") return <div className="doc">Silicon Hall 4000 exhibit<br />A 1992-style colour desktop<br />Secrets: {Object.keys(found).length}/{catalog.secrets.length}</div>;
    if (w.app === "shell") return <div className="s500-term"><Terminal flavor={fl} focused={focused} diskIn={false} unlock={unlock} openApp={openApp} eject={() => {}} foundCount={Object.keys(found).length} totalSecrets={catalog.secrets.length} /></div>;
    if (w.app === "paint") return <Paint theme="s500" palette={PALETTE} onPaint={(i) => { if (i.x < 8 && i.y < 8) unlock("s4000-corner"); if (i.color !== undefined) { colors.current.add(i.color); if (colors.current.size >= 8) unlock("s4000-paint"); } }} />;
    if (w.app === "note") return <Editor theme="s500" disk="silicon-4000" focused={focused} width={420} height={220} unlock={(k) => unlock(k === "save" ? "s4000-ed-save" : k === "print" ? "s4000-ed-print" : "s4000-note")} />;
    if ((GAMES as string[]).includes(w.app)) return <div className="pe-in-classic"><GameHost game={w.app as GameId} active={focused} /></div>;
    return null;
  };
  const focusApp = wins.find((w) => w.id === focus)?.app;
  const pad = focusApp === "bricks" || focusApp === "siege" || focusApp === "pond" || focusApp === "snake" || focusApp === "palace" || focusApp === "jungle" || focusApp === "blocks" || focusApp === "maze" || focusApp === "crypt" || focusApp === "rocks" || focusApp === "girder";

  return (
    <>
      <KeyBridge enabled={on} />
      <ExhibitShell aspect={1.2} title="Amiga 4000" subtitle="32-bit color tower · 1992" year="1992 · high-color desktop" theme="s4000" wide
        machine={
          <div className="s4000-stage">
            <CRT material="beige" on={on} glow="#ffb703" label="SILICON HALL COLOUR">
              <ScaledScreen w={SW} h={SH} className="s4000-screen">
                {!on ? <div className="screen-off" /> : (
                  <div className="desk4" onPointerDown={(e) => { if (e.target === e.currentTarget) { setSelected(null); unlock("s4000-pattern"); } }}>
                    <div className="desk4-bar"><span>Tower 3.0 · Silicon Hall · 8 MB fast</span><button onClick={() => openApp("about")}>?</button></div>
                    <div className="desk4-icons">
                      {DESK.map(([id, label, icon]) => (
                        <button key={id} className={`dicon ${selected === id ? "sel" : ""}`} onClick={() => { setSelected(id); tap(id, () => openApp(id)); }}><S4000Icon name={icon} /><span>{label}</span></button>
                      ))}
                    </div>
                    {wins.map((w) => (
                      <ClassicWindow key={w.id} win={w} focused={focus === w.id} bounds={{ w: SW, h: SH }}
                        onDepth={() => { setWins((ws) => { const min = Math.min(...ws.map((q) => q.z)); return ws.map((q) => (q.id === w.id ? { ...q, z: min - 1 } : q)); }); if (++depthN.current >= 5) unlock("s4000-depth"); }}
                        onFocus={() => { z.current++; setWins((ws) => ws.map((q) => (q.id === w.id ? { ...q, z: z.current } : q))); setFocus(w.id); }}
                        onClose={() => { setWins((ws) => ws.filter((q) => q.id !== w.id)); setFocus((f) => (f === w.id ? null : f)); }}
                        onMove={(x, y) => setWins((ws) => ws.map((q) => (q.id === w.id ? { ...q, x, y } : q)))}>
                        {render(w)}
                      </ClassicWindow>
                    ))}
                    {guru && <div className="guru" onClick={() => setGuru(false)}><div>The tower is meditating. Click to wake it.</div><div>Quiet code #00004000</div></div>}
                  </div>
                )}
              </ScaledScreen>
            </CRT>
          </div>
        }
        keyboard={<div className="modelm-wrap"><PhysicalKeyboard layout="s4000" /></div>}
        controls={
          <div className="controls">
            <button className={`power-btn ${on ? "on" : ""}`} onClick={() => { if (on) { setOn(false); setWins([]); } else { setOn(true); unlock("s4000-boot"); } }}><span className="power-led" /> {on ? "Power off" : "Power on"}</button>
            {!on && <p className="hint">A later, more colourful desktop: icons along the right, drawers, paint, notes, and the full games shelf. Double-click to open.</p>}
            {focusApp === "paddle" ? <PaddleStrip /> : pad ? <TouchPad game={focusApp as GameId} /> : on && <Trackpad label="Mouse pad" buttons={2} />}
          </div>
        } />
    </>
  );
}

export function S4000Exhibit() { return <SecretsProvider catalog={S4000_SECRETS}><Inner /></SecretsProvider>; }
