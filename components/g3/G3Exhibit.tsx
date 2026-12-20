"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { SecretsProvider, useSecrets } from "@/lib/secrets/SecretsProvider";
import { G3_SECRETS } from "@/lib/secrets/g3";
import { ExhibitShell } from "../ExhibitShell";
import { ScaledScreen } from "../ScaledScreen";
import { KeyBridge } from "../KeyBridge";
import { TouchPad, PadGame } from "../TouchPad";
import { Trackpad } from "../hw/Trackpad";
import { PaddleStrip } from "../games/Paddle";
import { PhysicalKeyboard } from "../hw/PhysicalKeyboard";
import { MuseumMark } from "../MuseumMark";
import { useScreenScale } from "../classic/screenScale";
import { Paint } from "../classic/Paint";
import { Minefield } from "../classic/Minefield";
import { GameHost, GameId } from "../games/GameHost";
import { BigGame } from "../games/BigGame";
import { BRICK_WIN } from "../s500/Brickwork";
import { SNAKE_C64 } from "../games/Snake";
import { Editor } from "../editor/Editor";
import { useWide } from "../hw/useWide";

const BAR = 20;
const FLAVORS: { id: string; name: string; c: string; desk: string }[] = [
  { id: "bondi", name: "Bondi Blue", c: "#1f9aa6", desk: "#3f8f9a" },
  { id: "strawberry", name: "Strawberry", c: "#e0355a", desk: "#b8506a" },
  { id: "blueberry", name: "Blueberry", c: "#2f6fe0", desk: "#4a72b8" },
  { id: "grape", name: "Grape", c: "#7a4bc8", desk: "#7460a8" },
  { id: "tangerine", name: "Tangerine", c: "#f08a1c", desk: "#c98a4a" },
  { id: "lime", name: "Lime", c: "#7cc81e", desk: "#7fa650" },
];
const GAMES: [GameId, string, string][] = [["jungle", "Jungle Run", "🌴"], ["palace", "Palace Escape", "🏰"], ["bricks", "Bricks", "🧱"], ["snake", "Snake", "🐍"], ["paddle", "Paddle", "🏓"], ["siege", "Lunar Siege", "🌙"], ["blocks", "Block Drop", "🟧"], ["maze", "Bug Hunt", "🐞"], ["crypt", "Crypt Run", "🗝"], ["rocks", "Rock Storm", "☄"], ["pond", "Pond Hop", "🐸"], ["girder", "Girder Rush", "🏗"]];
type App = "hd" | "cd" | "trash" | "text" | "paint" | "mine" | "flavors" | "about" | "note" | GameId;
interface Win { id: number; app: App; title: string; x: number; y: number; z: number; data?: string }
const TITLES: Record<string, string> = { hd: "Hall HD", cd: "Museum CD", trash: "Trash", text: "untitled", paint: "Paint", mine: "Minefield", flavors: "Flavours", about: "About This Computer", note: "Note" };
const PALETTE = ["#ffffff", "#000000", "#888888", "#dd0000", "#ff7a00", "#ffd800", "#1fb000", "#00a0a8", "#0044dd", "#7a2fd0", "#e040a0", "#8a5a2a"];

function G3Window({ win, sw, sh: SH, focused, onFocus, onClose, onMove, onBig, children }: { win: Win; sw: number; sh: number; onBig?: () => void; focused: boolean; onFocus: () => void; onClose: () => void; onMove: (x: number, y: number) => void; children: React.ReactNode }) {
  const scale = useScreenScale();
  const drag = useRef<{ sx: number; sy: number; x: number; y: number } | null>(null);
  return (
    <div className={`g3-win ${focused ? "focused" : ""}`} style={{ left: win.x, top: win.y, zIndex: win.z }} onPointerDown={onFocus} data-app={win.app}>
      <div className="g3-title"
        onPointerDown={(e) => { drag.current = { sx: e.clientX, sy: e.clientY, x: win.x, y: win.y }; try { (e.target as HTMLElement).setPointerCapture(e.pointerId); } catch {} }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; onMove(Math.max(-160, Math.min(sw - 60, d.x + (e.clientX - d.sx) / scale)), Math.max(BAR, Math.min(SH - 30, d.y + (e.clientY - d.sy) / scale))); }}
        onPointerUp={() => (drag.current = null)}>
        <button className="g3-close" aria-label="Close" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onClose(); }} />
        <span className="g3-stripes" /><span className="g3-title-text">{win.title}</span><span className="g3-stripes" />
        {onBig && <button className="g3-big" aria-label="Play on the big screen" title="Big screen" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onBig(); }}>⤢</button>}
      </div>
      <div className="g3-body">{children}</div>
    </div>
  );
}

function FIcon({ glyph, label, onOpen }: { glyph: string; label: string; onOpen: () => void }) {
  const [sel, setSel] = useState(false);
  return <button className={`g3-icon ${sel ? "sel" : ""}`} onClick={() => setSel(true)} onBlur={() => setSel(false)} onDoubleClick={onOpen} onKeyDown={(e) => e.key === "Enter" && onOpen()}><span className="g3-glyph">{glyph}</span><span className="g3-label">{label}</span></button>;
}

function Inner() {
  const { unlock, found, catalog } = useSecrets();
  const wide = useWide();
  const isWide = wide > 1.3;
  const SH = isWide ? 340 : 480;
  const SW = Math.round((640 * wide * SH) / 480 / 2) * 2;
  const [phase, setPhase] = useState<"off" | "boot" | "desktop" | "sleep">("off");
  const [wins, setWins] = useState<Win[]>([]);
  const [focus, setFocus] = useState<number | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [flavor, setFlavor] = useState(0);
  const [cd, setCd] = useState<"out" | "moving" | "in">("out");
  const [strip, setStrip] = useState(true);
  const [puck, setPuck] = useState(0);
  const [clock, setClock] = useState("");
  const [big, setBig] = useState<number | null>(null);
  const tried = useRef(new Set<number>([0]));
  const colors = useRef(new Set<number>());
  const stripMoves = useRef(0);
  const z = useRef(10); const nid = useRef(1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
  const fl = FLAVORS[flavor];

  useEffect(() => { const t = () => setClock(new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })); t(); const i = setInterval(t, 10000); return () => clearInterval(i); }, []);

  const open = useCallback((app: App, data?: string, title?: string) => {
    setMenu(null);
    setWins((ws) => {
      const existing = ws.find((w) => w.app === app && app !== "note");
      z.current++;
      if (existing) { setFocus(existing.id); return ws.map((w) => (w.id === existing.id ? { ...w, z: z.current } : w)); }
      const id = nid.current++; const n = ws.length;
      const next = [...ws, { id, app, title: title ?? TITLES[app] ?? GAMES.find((g) => g[0] === app)?.[1] ?? app, x: isWide && GAMES.some((g) => g[0] === app) ? Math.round(SW / 2) - 230 : 60 + (n % 6) * 26, y: isWide && GAMES.some((g) => g[0] === app) ? BAR + 2 : Math.max(BAR + 4, Math.min(BAR + 14 + (n % 6) * 20, SH - 292)), z: z.current, data }];
      setFocus(id);
      if (next.length >= 4) unlock("g3-windows");
      return next;
    });
    if (app === "about") unlock("g3-about");
    if (GAMES.some((g) => g[0] === app)) unlock("g3-game");
  }, [unlock, SH, SW, isWide]);
  const close = (id: number) => { setWins((ws) => ws.filter((w) => w.id !== id)); setFocus((f) => (f === id ? null : f)); };
  const raise = (id: number) => { z.current++; setFocus(id); setMenu(null); setWins((ws) => ws.map((w) => (w.id === id ? { ...w, z: z.current } : w))); };
  const retitle = (id: number, t: string) => setWins((ws) => ws.map((w) => (w.id === id && w.title !== t ? { ...w, title: t } : w)));

  const powerOn = () => { if (phase !== "off") return; setPhase("boot"); later(2600, () => { setPhase("desktop"); unlock("g3-boot"); }); };
  const powerOff = () => { timers.current.forEach(clearTimeout); timers.current = []; setPhase("off"); setWins([]); setMenu(null); };
  const pick = (i: number) => { setFlavor(i); if (i !== 0 || tried.current.size > 1) unlock("g3-flavor"); tried.current.add(i); if (tried.current.size >= FLAVORS.length) unlock("g3-all-flavors"); };
  const toggleCd = () => {
    if (cd === "moving") return;
    const to = cd === "in" ? "out" : "in"; setCd("moving");
    setTimeout(() => { setCd(to); if (to === "in") unlock("g3-cd"); else setWins((ws) => ws.filter((w) => w.app !== "cd" && !GAMES.some((g) => g[0] === w.app))); }, 900);
  };
  const toggleStrip = () => { setStrip((s) => !s); if (++stripMoves.current >= 2) unlock("g3-strip"); };

  const menus: Record<string, { label: string; action: () => void; disabled?: boolean }[]> = {
    mark: [{ label: "About This Computer…", action: () => open("about") }, { label: "Flavours…", action: () => open("flavors") }],
    File: [{ label: "New Document", action: () => open("text") }, { label: "Open Hall HD", action: () => open("hd") }, { label: "Close Window", action: () => focus !== null && close(focus), disabled: focus === null }],
    Special: [
      { label: "Empty Trash…", action: () => { unlock("g3-trash"); open("note", "The Trash is now empty. It was empty before, too.", "Trash"); } },
      { label: cd === "in" ? "Eject CD" : "Insert CD", action: toggleCd, disabled: cd === "moving" },
      { label: "Sleep", action: () => { setMenu(null); setPhase("sleep"); } },
      { label: "Restart", action: () => { unlock("g3-restart"); powerOff(); setTimeout(powerOn, 500); } },
      { label: "Shut Down", action: powerOff },
    ],
  };

  const focused = wins.find((w) => w.id === focus);
  const gameFocused = !!focused && GAMES.some((g) => g[0] === focused.app);
  const body = (w: Win) => {
    const f = focus === w.id && phase === "desktop";
    switch (w.app) {
      case "hd": return <div className="g3-folder"><FIcon glyph="📝" label="SimpleText" onOpen={() => open("text")} /><FIcon glyph="🎨" label="Paint" onOpen={() => open("paint")} /><FIcon glyph="💣" label="Minefield" onOpen={() => open("mine")} /><FIcon glyph="🍬" label="Flavours" onOpen={() => open("flavors")} /><FIcon glyph="📄" label="Read Me" onOpen={() => open("note", "Welcome to the iMac.\n\nThere is no floppy drive. That is not a mistake.\nThe Museum CD goes in the slot under the screen.\n\nTry Flavours in the menu under the museum mark.", "Read Me")} /></div>;
      case "cd": return <div className="g3-folder">{GAMES.map(([id, label, glyph]) => <FIcon key={id} glyph={glyph} label={label} onOpen={() => open(id)} />)}</div>;
      case "trash": return <div className="g3-note">The Trash is empty.<br /><small>(Special → Empty Trash still works.)</small></div>;
      case "note": return <div className="g3-note">{(w.data ?? "").split("\n").map((l, i) => <div key={i}>{l || " "}</div>)}</div>;
      case "about": return <div className="g3-about"><MuseumMark size={44} /><div><b>Silicon OS 9</b><br />Built-in memory: 64 MB<br />Processor: G3, 233 MHz<br />Case: {fl.name}<br />Secrets: {Object.keys(found).length}/{catalog.secrets.length}</div></div>;
      case "flavors": return <div className="g3-flavors"><p>Pick a flavour. The whole computer changes.</p><div className="g3-swatches">{FLAVORS.map((x, i) => <button key={x.id} className={i === flavor ? "sel" : ""} onClick={() => pick(i)}><i style={{ background: x.c }} /><span>{x.name}</span></button>)}</div></div>;
      case "text": return <Editor theme="win" disk="silicon-gumdrop" focused={f} width={420} height={260} onTitle={(t) => retitle(w.id, t.replace(" - WritePad", ""))} unlock={(k) => unlock(`g3-write-${k}`)} />;
      case "paint": return <div className="w95-paintwrap"><Paint width={360} height={220} theme="win" palette={PALETTE} onPaint={(i) => { if (i.color !== undefined) { colors.current.add(i.color); if (colors.current.size >= 3) unlock("g3-paint"); } }} /></div>;
      case "mine": return <div className="w95-minewrap"><Minefield onEvent={(e) => e === "win" && unlock("g3-mine")} /></div>;
      default: return <div className="w95-game">{big === w.id ? <div className="big-game-note">Playing on the big screen</div> : <GameHost game={w.app as GameId} active={f} brickTheme={BRICK_WIN} snakeTheme={SNAKE_C64} />}</div>;
    }
  };

  const screen = (
    <ScaledScreen w={SW} h={SH} className="g3-screen">
      {phase === "off" && <div className="screen-off" />}
      {phase === "sleep" && <button className="g3-sleep" aria-label="Asleep. Tap to wake." onClick={() => { setPhase("desktop"); unlock("g3-sleep"); }}><span>z z z</span><small>Tap the screen to wake</small></button>}
      {phase === "boot" && <div className="g3-boot"><div className="g3-boot-face"><MuseumMark size={72} /></div><div className="g3-boot-text">Welcome to Silicon OS</div><div className="g3-boot-bar"><i /></div><div className="g3-boot-ext">{["🧩", "🎵", "🖨", "🌐", "🕹", "🍬"].map((g, i) => <span key={i} style={{ animationDelay: `${i * 0.32}s` }}>{g}</span>)}</div></div>}
      {phase === "desktop" && (
        <div className={`g3-desk ${isWide ? "is-wide" : ""}`} style={{ ["--desk" as string]: fl.desk, ["--flv" as string]: fl.c }} onPointerDown={(e) => { if (e.target === e.currentTarget) { setMenu(null); setFocus(null); } }}>
          <div className="g3-menubar">
            <button className={`g3-menu mark ${menu === "mark" ? "open" : ""}`} aria-label="Museum menu" onClick={() => setMenu(menu === "mark" ? null : "mark")}><MuseumMark size={14} /></button>
            {["File", "Special"].map((m) => <button key={m} className={`g3-menu ${menu === m ? "open" : ""}`} onClick={() => setMenu(menu === m ? null : m)}>{m}</button>)}
            <span className="g3-menu-right">{clock} <b>{focused ? focused.title : "Finder"}</b></span>
            {menu && <div className={`g3-drop drop-${menu}`}>{menus[menu].map((it) => <button key={it.label} disabled={it.disabled} onClick={() => { setMenu(null); it.action(); }}>{it.label}</button>)}</div>}
          </div>
          <div className="g3-desk-icons">
            <FIcon glyph="🗄" label="Hall HD" onOpen={() => open("hd")} />
            {cd === "in" && <FIcon glyph="💿" label="Museum CD" onOpen={() => open("cd")} />}
            <FIcon glyph="🍬" label="Flavours" onOpen={() => open("flavors")} />
            <FIcon glyph="🗑" label="Trash" onOpen={() => open("trash")} />
          </div>
          {wins.map((w) => (
            <G3Window key={w.id} win={w} sw={SW} sh={SH} onBig={GAMES.some((g) => g[0] === w.app) ? () => setBig(w.id) : undefined} focused={focus === w.id} onFocus={() => focus !== w.id && raise(w.id)} onClose={() => close(w.id)} onMove={(x, y) => setWins((ws) => ws.map((q) => (q.id === w.id ? { ...q, x, y } : q)))}>{body(w)}</G3Window>
          ))}
          <div className={`g3-strip ${strip ? "" : "tucked"}`}>
            {strip && <><button title="Next flavour" onClick={() => pick((flavor + 1) % FLAVORS.length)}>🍬</button><button title={cd === "in" ? "Eject CD" : "Insert CD"} onClick={toggleCd}>💿</button><button title="New document" onClick={() => open("text")}>📝</button></>}
            <button className="g3-strip-tab" aria-label="Control strip" onClick={toggleStrip}>{strip ? "◀" : "▶"}</button>
          </div>
        </div>
      )}
    </ScaledScreen>
  );

  const on = phase !== "off";
  const machine = (
    <div className="g3-rig" style={{ ["--flv" as string]: fl.c }}>
      <div className="g3-handle" aria-hidden />
      <div className="g3-case">
        <div className="g3-bezel"><div className={`g3-glass ${on ? "is-on" : ""}`}>{screen}<div className="g3-glare" aria-hidden /></div></div>
        <div className="g3-chin">
          <span className="g3-grill" aria-hidden />
          <button className={`g3-cd ${cd}`} aria-label={cd === "in" ? "Eject the Museum CD" : "Insert the Museum CD"} onClick={toggleCd}><span className="g3-disc" /></button>
          <span className="g3-grill" aria-hidden />
        </div>
        <button className={`g3-power ${on ? "on" : ""}`} aria-label="Power" onClick={() => (on ? powerOff() : powerOn())} />
      </div>
    </div>
  );
  const controls = (
    <div className="controls">
      <div className="control-row">
        <button className={`power-btn ${on ? "on" : ""}`} onClick={() => (on ? powerOff() : powerOn())}><span className="power-led" /> {on ? "Power off" : "Power on"}</button>
        <button className="btn btn-ghost small" onClick={toggleCd} disabled={cd === "moving"}>{cd === "in" ? "⏏ Eject CD" : "💿 Insert Museum CD"}</button>
        <button className="btn btn-ghost small" onClick={() => { unlock("g3-nofloppy"); if (on && phase === "desktop") open("note", "There is no floppy drive.\n\nIn 1998 that was a scandal.", "Floppy?"); }}>💾 Insert floppy</button>
        <button className="g3-puck" style={{ transform: `rotate(${puck * 60}deg)`, ["--flv" as string]: fl.c }} aria-label="Round mouse" title="The round mouse" onClick={() => setPuck((p) => { if (p + 1 >= 3) unlock("g3-puck"); return p + 1; })}><span /></button>
      </div>
      {!on && <p className="hint">Press <b>Power on</b>. Double-click (or double-tap) icons to open them. Change the case colour from <b>Flavours</b>.</p>}
      {focused?.app === "paddle" ? <PaddleStrip /> : gameFocused ? <TouchPad game={focused!.app as PadGame} /> : phase === "desktop" && <Trackpad label="Mouse pad" />}
    </div>
  );
  return (
    <>
      {big !== null && (() => { const bw = wins.find((x) => x.id === big); return bw && GAMES.some((g) => g[0] === bw.app) ? <BigGame game={bw.app as GameId} onExit={() => setBig(null)} /> : null; })()}
      <KeyBridge enabled={phase === "desktop"} />
      <ExhibitShell aspect={1.12} title="iMac G3" subtitle="Apple translucent all-in-one · 1998" year="1998 · translucent all-in-one" theme="g3" machine={machine} controls={controls}
        keyboard={<div className="classic-kb-wrap"><PhysicalKeyboard layout="classic" /></div>} />
    </>
  );
}
export function G3Exhibit() { return <SecretsProvider catalog={G3_SECRETS}><Inner /></SecretsProvider>; }
