"use client";
import React, { useCallback, useRef, useState } from "react";
import { SecretsProvider, useSecrets } from "@/lib/secrets/SecretsProvider";
import { ORBIT_SECRETS } from "@/lib/secrets/orbit";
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
import { Paint } from "../classic/Paint";
import { ClassicWindow, WinState } from "../classic/Window";
import { Terminal, TerminalFlavor } from "../classic/Terminal";

const SW = 640, SH = 400;
const GAMES: [GameId, string][] = [["pond", "Pond Hop"], ["palace", "Palace Escape"], ["jungle", "Jungle Run"], ["paddle", "Paddle"], ["snake", "Snake"], ["bricks", "Bricks"], ["siege", "Lunar Siege"], ["blocks", "Block Drop"], ["maze", "Bug Hunt"], ["crypt", "Crypt Run"], ["rocks", "Rock Storm"], ["girder", "Girder Rush"]];
const PALETTE = ["#e8eef6", "#1c2430", "#c23b3b", "#d8a21a", "#2f6f4e", "#3d6cb5", "#7a4e8a", "#c47b4a", "#5aa0c8", "#e7e2d4", "#8aa0b8", "#f2f5f8", "#ff7a59", "#7dffa0", "#ffd23f", "#c77dff"];

function flavor(): TerminalFlavor {
  return {
    banner: ["Silicon Hall OS/2-style command window", "Type 'help'."],
    prompt: "[C:\\]",
    diskName: "Orbit",
    hdFiles: { readme: "Folders live on the desk. The strip on the left launches tools." },
    diskFiles: {},
    extra: (cmd, arg, api) => {
      switch (cmd) {
        case "help": return ["help  dir  ver  run", "run pages|paint|pond|palace|jungle|blocks|rocks|girder"];
        case "dir": api.unlock("orbit-dir"); return ["  WORK       <DIR>", "  GAMES      <DIR>", "  README"];
        case "ver": case "version": api.unlock("orbit-ver"); return ["Silicon Hall object desktop, museum build 1994"];
        case "run": {
          const map: Record<string, string> = Object.fromEntries(GAMES.map(([id]) => [id, id]));
          map.pages = "pages"; map.paint = "paint";
          const a = map[arg.toLowerCase()]; if (!a) return ["usage: run pages|paint|pond"];
          api.openApp(a); return [`Opened ${arg}`];
        }
        default: return null;
      }
    },
  };
}

function Inner() {
  const { unlock, found, catalog } = useSecrets();
  const [on, setOn] = useState(false);
  const [wins, setWins] = useState<WinState[]>([]);
  const [focus, setFocus] = useState<string | null>(null);
  const z = useRef(10);
  const winsRef = useRef(wins); winsRef.current = wins;
  const colors = useRef(new Set<number>());
  const fl = useRef(flavor()).current;
  const last = useRef<{ id: string; t: number } | null>(null);
  const tap = (id: string, fn: () => void) => { const n = Date.now(); if (last.current?.id === id && n - last.current.t < 450) { last.current = null; fn(); } else last.current = { id, t: n }; };

  const openApp = useCallback((app: string, title?: string) => {
    const ex = winsRef.current.find((w) => w.app === app); z.current++;
    if (ex) { setWins((ws) => ws.map((w) => (w.id === ex.id ? { ...w, z: z.current } : w))); setFocus(ex.id); return; }
    const n = winsRef.current.length;
    const w: WinState = { id: `${app}-${Date.now()}`, app, title: title ?? app, x: 78 + (n % 5) * 18, y: 24 + (n % 4) * 20, z: z.current };
    setWins((ws) => { const next = [...ws, w]; if (next.length >= 4) unlock("orbit-windows"); return next; });
    setFocus(w.id);
    if (app === "work") unlock("orbit-folder");
    if (app === "cmd") unlock("orbit-cmd");
    if (app === "games" || GAMES.some(([id]) => id === app)) unlock("orbit-games");
    unlock("orbit-launch");
  }, [unlock]);

  const render = (w: WinState) => {
    const focused = focus === w.id && on;
    if (w.app === "work") return <div className="folder orbit-folder"><button className="ficon" onClick={() => openApp("pages", "Pages")}><span className="orbit-glyph">✎</span><span>Pages</span></button><button className="ficon" onClick={() => openApp("paint", "Paint")}><span className="orbit-glyph">◉</span><span>Paint</span></button><button className="ficon" onClick={() => openApp("readme", "Read me")}><span className="orbit-glyph">▤</span><span>Read me</span></button></div>;
    if (w.app === "games") return <div className="folder orbit-folder">{GAMES.map(([id, label]) => <button key={id} className="ficon" onClick={() => openApp(id, label)}><span className="orbit-glyph">▶</span><span>{label}</span></button>)}</div>;
    if (w.app === "readme") return <div className="doc">OS/2 Warp exhibit, 1994.<br /><br />Folders sit on the desk. The strip along the left edge launches tools and games. Drag a window by its title.<br /><br />Secrets: {Object.keys(found).length}/{catalog.secrets.length}</div>;
    if (w.app === "cmd") return <div className="s500-term"><Terminal flavor={fl} focused={focused} diskIn={false} unlock={unlock} openApp={(a) => openApp(a, a)} eject={() => {}} foundCount={Object.keys(found).length} totalSecrets={catalog.secrets.length} /></div>;
    if (w.app === "pages") return <Editor theme="win" disk="silicon-orbit" focused={focused} width={400} height={220} unlock={(k) => unlock(k === "save" ? "orbit-ed-save" : k === "print" ? "orbit-ed-print" : "orbit-ed")} />;
    if (w.app === "paint") return <Paint theme="win" palette={PALETTE} width={300} height={150} onPaint={(i) => { if (i.color !== undefined) { colors.current.add(i.color); if (colors.current.size >= 3) unlock("orbit-paint"); } }} />;
    if (GAMES.some(([id]) => id === w.app)) return <div className="pe-in-classic"><GameHost game={w.app as GameId} active={focused} /></div>;
    return null;
  };
  const focusApp = wins.find((w) => w.id === focus)?.app;
  const strip: [string, string, string][] = [["work", "Work", "▣"], ["games", "Games", "▶"], ["pages", "Pages", "✎"], ["paint", "Paint", "◉"], ["cmd", "Cmd", ">"], ["pond", "Pond", "🐸"], ["palace", "Palace", "🏰"], ["blocks", "Blocks", "🟧"]];
  const desk: [string, string, string][] = [["work", "Work", "▣"], ["games", "Games", "▶"], ["pages", "Pages", "✎"], ["paint", "Paint", "◉"], ["pond", "Pond Hop", "🐸"], ["rocks", "Rock Storm", "☄"]];

  return (
    <>
      <KeyBridge enabled={on} />
      <ExhibitShell aspect={1.2} title="OS/2 Warp" subtitle="Object desktop · 1994" year="1994 · folders and a launch strip" theme="orbit" wide
        machine={
          <div className="s4000-stage">
            <CRT material="beige" on={on} glow="#8aa0c8" label="SILICON ORBIT">
              <ScaledScreen w={SW} h={SH} className="orbit-screen">
                {!on ? <div className="screen-off" /> : (
                  <div className="orbit" onPointerDown={(e) => { if (e.target === e.currentTarget) unlock("orbit-shade"); }}>
                    <div className="orbit-strip">
                      {strip.map(([id, label, glyph]) => (
                        <button key={id} onClick={() => openApp(id, label === "Cmd" ? "Command" : label === "Blocks" ? "Block Drop" : label === "Pond" ? "Pond Hop" : label)}><b>{glyph}</b><span>{label}</span></button>
                      ))}
                    </div>
                    <div className="orbit-desk">
                      {desk.map(([id, label, glyph], i) => (
                        <button key={id} className="orbit-folder-icon" style={{ top: 12 + i * 58 }} onClick={() => tap("desk-" + id, () => openApp(id, label === "Pond Hop" ? "Pond Hop" : label))}><b>{glyph}</b><span>{label}</span></button>
                      ))}
                    </div>
                    {wins.map((w) => (
                      <ClassicWindow key={w.id} win={w} focused={focus === w.id} bounds={{ w: SW, h: SH }}
                        onFocus={() => { z.current++; setWins((ws) => ws.map((q) => (q.id === w.id ? { ...q, z: z.current } : q))); setFocus(w.id); }}
                        onClose={() => { setWins((ws) => ws.filter((q) => q.id !== w.id)); setFocus((f) => (f === w.id ? null : f)); }}
                        onMove={(x, y) => setWins((ws) => ws.map((q) => (q.id === w.id ? { ...q, x, y } : q)))}>
                        {render(w)}
                      </ClassicWindow>
                    ))}
                  </div>
                )}
              </ScaledScreen>
            </CRT>
          </div>
        }
        keyboard={<div className="modelm-wrap"><PhysicalKeyboard layout="orbit" /></div>}
        controls={
          <div className="controls">
            <button className={`power-btn ${on ? "on" : ""}`} onClick={() => { if (on) { setOn(false); setWins([]); } else { setOn(true); unlock("orbit-boot"); } }}><span className="power-led" /> {on ? "Power off" : "Power on"}</button>
            {!on && <p className="hint">Folders and games on the desk, a launch strip down the left edge, a command window, an editor and paint. Double-click the desk icons.</p>}
            {focusApp === "paddle" ? <PaddleStrip /> : focusApp && GAMES.some(([id]) => id === focusApp) ? <TouchPad game={focusApp as GameId} /> : on && <Trackpad label="Mouse pad" />}
          </div>
        } />
    </>
  );
}
export function OrbitExhibit() { return <SecretsProvider catalog={ORBIT_SECRETS}><Inner /></SecretsProvider>; }
