"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { SecretsProvider, useSecrets } from "@/lib/secrets/SecretsProvider";
import { W95_SECRETS } from "@/lib/secrets/win95";
import { W98_SECRETS, WXP_SECRETS } from "@/lib/secrets/win98";
import { W98Browser } from "./W98Browser";
import { useWide } from "../hw/useWide";
import { subscribeKeys } from "@/lib/keybus";
import { ExhibitShell } from "../ExhibitShell";
import { ScaledScreen } from "../ScaledScreen";
import { KeyBridge } from "../KeyBridge";
import { TouchPad, PadGame } from "../TouchPad";
import { Trackpad } from "../hw/Trackpad";
import { PaddleStrip } from "../games/Paddle";
import { CRT } from "../hw/CRT";
import { PhysicalKeyboard } from "../hw/PhysicalKeyboard";
import { MuseumMark } from "../MuseumMark";
import { useScreenScale } from "../classic/screenScale";
import { Paint } from "../classic/Paint";
import { Minefield } from "../classic/Minefield";
import { GameHost, GameId } from "../games/GameHost";
import { BigGame } from "../games/BigGame";
import { BRICK_WIN } from "../s500/Brickwork";
import { SNAKE_C64 } from "../games/Snake";
import { W95Cmd } from "./W95Cmd";
import { Editor } from "../editor/Editor";
import type { DosProgram } from "@/lib/dos";

const TASK = 28;
interface Variant { id: string; ver: string; os: string; is98: boolean; xp?: boolean; title: string; subtitle: string; year: string; monitor: string; tower: string; mem: string }
const V95: Variant = { id: "silicon-95", ver: "95", os: "Silicon 95", is98: false, title: "Windows 95", subtitle: "Microsoft 32-bit desktop · 1995", year: "1995 · 90s-class tower", monitor: 'SILICON 15" SVGA', tower: "SILICON 586", mem: "16384K" };
const V98: Variant = { id: "silicon-98", ver: "98", os: "Silicon 98", is98: true, title: "Windows 98", subtitle: "Microsoft web-era desktop · 1998", year: "1998 · Internet-ready tower", monitor: 'SILICON 17" XGA', tower: "SILICON PII-350", mem: "65536K" };
const VXP: Variant = { id: "silicon-meadow", ver: "XP", os: "Silicon XP", is98: true, xp: true, title: "Windows XP", subtitle: "Microsoft rolling-hills desktop · 2001", year: "2001 · glossy tower", monitor: 'SILICON 17" FLAT', tower: "SILICON P4", mem: "262144K" };
const WALLPAPERS: [string, string][] = [["bliss", "Green hill"], ["clouds", "Clouds"], ["teal", "Plain teal"], ["tiles", "Tiles"], ["forest", "Forest"], ["space", "Space"]];
type App = "writepad" | "notepad" | "paint" | "mine" | "cmd" | "jungle" | "palace" | "bricks" | "snake" | "paddle" | "siege" | "blocks" | "maze" | "crypt" | "rocks" | "pond" | "girder" | "mycomp" | "drivea" | "drivec" | "recycle" | "msg" | "run" | "readme" | "clock" | "browser" | "display";
interface Win { id: number; app: App; title: string; x: number; y: number; z: number; min: boolean; data?: string }
const META: Record<App, { title: string; icon: string; w?: number }> = {
  notepad: { title: "Untitled - Notepad", icon: "📝" }, writepad: { title: "Document - WritePad", icon: "📄" }, paint: { title: "untitled - Paint", icon: "🎨" }, mine: { title: "Minefield", icon: "💣" },
  cmd: { title: "Command Prompt", icon: "▪" }, jungle: { title: "Jungle Run", icon: "🌴" }, palace: { title: "Palace Escape", icon: "🏰" },
  bricks: { title: "Bricks", icon: "🧱" }, snake: { title: "Snake", icon: "🐍" }, paddle: { title: "Paddle", icon: "🏓" }, siege: { title: "Lunar Siege", icon: "🌙" }, blocks: { title: "Block Drop", icon: "🟧" }, maze: { title: "Bug Hunt", icon: "🐞" }, crypt: { title: "Crypt Run", icon: "🗝" }, rocks: { title: "Rock Storm", icon: "☄" }, pond: { title: "Pond Hop", icon: "🐸" }, girder: { title: "Girder Rush", icon: "🏗" }, mycomp: { title: "My Computer", icon: "🖥" },
  drivea: { title: "3½ Floppy (A:)", icon: "💾" }, drivec: { title: "(C:)", icon: "🗄" }, recycle: { title: "Recycle Bin", icon: "🗑" },
  msg: { title: "Error", icon: "⚠" }, run: { title: "Run", icon: "▶" }, readme: { title: "README.TXT - Notepad", icon: "📝" }, clock: { title: "Date/Time Properties", icon: "🕓" },
  browser: { title: "Silicon Hall Home Page - Hall Navigator", icon: "🌐" }, display: { title: "Display Properties", icon: "🖼" },
};
const GAME_APPS: App[] = ["jungle", "palace", "bricks", "snake", "paddle", "siege", "blocks", "maze", "crypt", "rocks", "pond", "girder"];

function Icon({ glyph, label, onOpen, small }: { glyph: string; label: string; onOpen: () => void; small?: boolean }) {
  const [sel, setSel] = useState(false);
  return (
    <button className={`w95-icon ${sel ? "sel" : ""} ${small ? "small" : ""}`} onClick={() => setSel(true)} onBlur={() => setSel(false)} onDoubleClick={onOpen} onKeyDown={(e) => e.key === "Enter" && onOpen()}>
      <span className="w95-glyph">{glyph}</span><span className="w95-label">{label}</span>
    </button>
  );
}

function W95Window({ win, sw: SW, sh: SH, focused, onFocus, onClose, onMin, onMove, onBig, children }: { win: Win; sw: number; sh: number; onBig?: () => void; focused: boolean; onFocus: () => void; onClose: () => void; onMin: () => void; onMove: (x: number, y: number) => void; children: React.ReactNode }) {
  const scale = useScreenScale();
  const drag = useRef<{ sx: number; sy: number; x: number; y: number } | null>(null);
  return (
    <div className={`w95-win ${focused ? "focused" : ""}`} style={{ left: win.x, top: win.y, zIndex: win.z, display: win.min ? "none" : undefined }} onPointerDown={onFocus} data-app={win.app}>
      <div className="w95-title"
        onPointerDown={(e) => { drag.current = { sx: e.clientX, sy: e.clientY, x: win.x, y: win.y }; try { (e.target as HTMLElement).setPointerCapture(e.pointerId); } catch {} }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; onMove(Math.max(-200, Math.min(SW - 60, d.x + (e.clientX - d.sx) / scale)), Math.max(0, Math.min(SH - TASK - 20, d.y + (e.clientY - d.sy) / scale))); }}
        onPointerUp={() => (drag.current = null)}>
        <span className="w95-title-icon">{META[win.app].icon}</span><span className="w95-title-text">{win.title}</span>
        <span className="w95-title-btns">
          {win.app !== "msg" && win.app !== "run" && <button className="w95-tbtn" aria-label="Minimize" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onMin(); }}>_</button>}
          {onBig && <button className="w95-tbtn" aria-label="Play on the big screen" title="Big screen" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onBig(); }}>□</button>}
          <button className="w95-tbtn" aria-label="Close" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); onClose(); }}>✕</button>
        </span>
      </div>
      <div className="w95-body">{children}</div>
    </div>
  );
}

function Inner({ v }: { v: Variant }) {
  const { unlock } = useSecrets();
  const wide = useWide();
  // On a widened screen the desktop is drawn at a lower resolution, so icons, text and windows all come out bigger.
  const isWide = wide > 1.3;
  const SH = isWide ? 340 : 480;
  const SW = Math.round((640 * wide * SH) / 480 / 2) * 2;
  const [wallpaper, setWallpaper] = useState(v.xp ? "bliss" : v.is98 ? "clouds" : "teal");
  const [balloon, setBalloon] = useState(!!v.xp);
  const [pipes, setPipes] = useState(false);
  const [big, setBig] = useState<number | null>(null);
  const [power, setPower] = useState(false);
  const [phase, setPhase] = useState<"off" | "bios" | "splash" | "desktop" | "closing" | "safe">("off");
  const [wins, setWins] = useState<Win[]>([]);
  const [focus, setFocus] = useState<number | null>(null);
  const [start, setStart] = useState(false);
  const [sub, setSub] = useState<"" | "programs" | "games" | "accessories">("");
  const [floppy, setFloppy] = useState(false);
  const [anim, setAnim] = useState<"" | "inserting" | "ejecting">("");
  const [shutdownDlg, setShutdownDlg] = useState(false);
  const [runText, setRunText] = useState("");
  const [now, setNow] = useState("");
  const zTop = useRef(10); const nid = useRef(1);
  const minimized = useRef(new Set<number>());
  const floppyRef = useRef(floppy); floppyRef.current = floppy;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));

  useEffect(() => { const t = () => setNow(new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })); t(); const i = setInterval(t, 10000); return () => clearInterval(i); }, []);

  const open = useCallback((app: App, data?: string, title?: string) => {
    setStart(false); setSub("");
    setWins((ws) => {
      const existing = ws.find((w) => w.app === app && !["msg", "readme"].includes(app) && !(app === "notepad" && data));
      if (existing) { zTop.current++; setFocus(existing.id); return ws.map((w) => (w.id === existing.id ? { ...w, min: false, z: zTop.current } : w)); }
      const id = nid.current++; zTop.current++;
      const n = ws.length;
      const nw: Win = { id, app, title: title ?? META[app].title, x: app === "msg" ? Math.round(SW / 2) - 120 : isWide && GAME_APPS.includes(app) ? Math.round(SW / 2) - 234 + (n % 4) * 16 : 96 + (n % 6) * 24, y: isWide && GAME_APPS.includes(app) ? 2 : app === "msg" ? Math.round(SH / 3) : Math.max(2, Math.min(12 + (n % 6) * 20, SH - TASK - (GAME_APPS.includes(app) ? 284 : 250))), z: zTop.current, min: false, data };
      setFocus(id);
      const next = [...ws, nw];
      if (next.length >= 5) unlock("w95-multitask");
      return next;
    });
    if (app === "cmd") unlock("w95-cmd");
    if (app === "recycle") unlock("w95-recycle");
    if (app === "clock") unlock("w95-clock");
    if (app === "browser") unlock("w98-browser");
  }, [unlock, SW, SH, isWide]);
  const retitle = (id: number, t: string) => setWins((ws) => ws.map((w) => (w.id === id && w.title !== t ? { ...w, title: t } : w)));
  const close = (id: number) => setWins((ws) => ws.filter((w) => w.id !== id));
  const minimize = (id: number) => { minimized.current.add(id); setWins((ws) => ws.map((w) => (w.id === id ? { ...w, min: true } : w))); setFocus(null); };
  const raise = (id: number) => { zTop.current++; setFocus(id); setWins((ws) => ws.map((w) => (w.id === id ? { ...w, z: zTop.current, min: false } : w))); };
  const taskClick = (w: Win) => {
    if (w.min) { if (minimized.current.has(w.id)) unlock("w95-minimize"); raise(w.id); }
    else if (focus === w.id) minimize(w.id); else raise(w.id);
  };
  const errorBox = (msg: string) => open("msg", msg, "Error");

  const launchDos = (p: DosProgram) => open(p === "minefield" ? "mine" : p);
  const openDrive = (d: "a" | "c") => {
    if (d === "a" && !floppyRef.current) { unlock("w95-floppy"); errorBox("A:\\ is not accessible.\n\nThe device is not ready."); return; }
    open(d === "a" ? "drivea" : "drivec");
  };

  const powerOn = () => {
    if (power) return; setPower(true); setPhase("bios"); setWins([]);
    later(1400, () => setPhase("splash"));
    later(3600, () => { setPhase("desktop"); unlock("w95-boot"); });
  };
  const powerOff = () => { timers.current.forEach(clearTimeout); timers.current = []; setPower(false); setPhase("off"); setWins([]); setStart(false); setShutdownDlg(false); };
  const shutDown = () => { setShutdownDlg(false); setStart(false); setWins([]); setPhase("closing"); later(1800, () => { setPhase("safe"); unlock("w95-shutdown"); }); };

  useEffect(() => subscribeKeys((e) => {
    if (e.kind !== "down" || phase !== "desktop") return;
    if (e.key === "Meta") { setStart((s) => { if (!s) unlock("w95-start"); return !s; }); setSub(""); }
    if (e.key === "Escape") { setStart(false); }
  }), [phase, unlock]);

  const doRun = () => {
    const t = runText.trim().toLowerCase().replace(/\.exe$/, "");
    const map: Record<string, App> = { writepad: "writepad", write: "writepad", notepad: "notepad", edit: "notepad", pbrush: "paint", paint: "paint", command: "cmd", cmd: "cmd", minefld: "mine", minefield: "mine", winmine: "mine", jungle: "jungle", palace: "palace", bricks: "bricks", snake: "snake", paddle: "paddle", siege: "siege", lunar: "siege", blocks: "blocks", bughunt: "maze", crypt: "crypt", rocks: "rocks", rockstorm: "rocks", pond: "pond", "a:": "drivea", "c:": "drivec" };
    setWins((ws) => ws.filter((w) => w.app !== "run"));
    const app = map[t];
    if (!app) { errorBox(`Cannot find the file '${runText}' (or one of its components).`); return; }
    unlock("w95-run");
    if (app === "drivea") openDrive("a"); else open(app);
    setRunText("");
  };

  const insert = () => { if (anim) return; if (floppy) { setAnim("ejecting"); setTimeout(() => { setAnim(""); setFloppy(false); }, 900); } else { setAnim("inserting"); setTimeout(() => { setAnim(""); setFloppy(true); }, 900); } };

  const gameFocused = wins.some((w) => w.id === focus && GAME_APPS.includes(w.app) && !w.min);

  const body = (w: Win) => {
    const f = focus === w.id && phase === "desktop";
    switch (w.app) {
      case "notepad": return <Editor theme="notepad" disk={v.id} focused={f} logMode file={w.data ?? null} width={380} height={230} onTitle={(t) => retitle(w.id, t)} unlock={(k) => unlock(k === "log" ? "w95-log" : k === "type" ? "w95-notepad" : `w95-notepad-${k}`)} />;
      case "writepad": return <Editor theme="win" disk={v.id} focused={f} width={440} height={270} onTitle={(t) => retitle(w.id, t)} unlock={(k) => unlock(`w95-writepad-${k}`)} />;
      case "readme": return <Editor theme="notepad" disk={v.id} focused={f} initialText={w.data} width={380} height={200} />;
      case "paint": return <div className="w95-paintwrap"><Paint width={360} height={220} theme="win" palette={["#ffffff", "#000000", "#808080", "#c0c0c0", "#800000", "#ff0000", "#808000", "#ffff00", "#008000", "#00ff00", "#008080", "#00ffff", "#000080", "#0000ff", "#800080", "#ff00ff"]} onPaint={(i) => { if (i.color !== undefined) { colors.current.add(i.color); if (colors.current.size >= 3) unlock("w95-paint"); } }} /></div>;
      case "mine": return <div className="w95-minewrap"><Minefield onEvent={(e) => e === "win" && unlock("w95-mine")} /></div>;
      case "cmd": return <W95Cmd focused={f} unlock={unlock} hasFloppy={() => floppyRef.current} launch={launchDos} onEdit={(file) => open("notepad", file)} onExit={() => close(w.id)} />;
      case "jungle": case "palace": case "bricks": case "snake": case "paddle": case "siege": case "blocks": case "maze": case "crypt": case "rocks": case "pond": case "girder":
        return <div className="w95-game">{big === w.id ? <div className="big-game-note">Playing on the big screen</div> : <GameHost game={w.app} active={f} brickTheme={BRICK_WIN} snakeTheme={SNAKE_C64} />}</div>;
      case "mycomp": return <div className="w95-folder w95-sunken"><Icon glyph="💾" label="3½ Floppy (A:)" onOpen={() => openDrive("a")} /><Icon glyph="🗄" label="(C:)" onOpen={() => openDrive("c")} /><Icon glyph="🖨" label="Printers" onOpen={() => errorBox("No printers are installed. This is a museum.")} /><Icon glyph="⚙" label="Control Panel" onOpen={() => open("clock")} /></div>;
      case "drivea": return <div className="w95-folder w95-sunken">
        <Icon glyph="📄" label="README.TXT" onOpen={() => { unlock("w95-readme"); open("readme", "SILICON HALL MUSEUM FLOPPY\r\n\r\nIf you can read this, drive A: works.\nThe treasure is behind the third vine in Jungle Run.", "README.TXT - Notepad"); }} />
        <Icon glyph="📄" label="TREASURE.MAP" onOpen={() => { unlock("w95-readme"); open("readme", "  X marks the spot\n  ~~~~~ /\\/\\ ~~~~ X ~~~~", "TREASURE.MAP - Notepad"); }} />
      </div>;
      case "drivec": return <div className="w95-folder w95-sunken">
        <Icon glyph="📁" label="GAMES" onOpen={() => open("mycomp")} /><Icon glyph="📁" label="SYS95" onOpen={() => errorBox("Access to the system folder is closed for conservation.")} />
        <Icon glyph="🌴" label="JUNGLE.EXE" onOpen={() => open("jungle")} /><Icon glyph="🏰" label="PALACE.EXE" onOpen={() => open("palace")} /><Icon glyph="🧱" label="BRICKS.EXE" onOpen={() => open("bricks")} /><Icon glyph="🐍" label="SNAKE.EXE" onOpen={() => open("snake")} /><Icon glyph="🏓" label="PADDLE.EXE" onOpen={() => open("paddle")} /><Icon glyph="🌙" label="SIEGE.EXE" onOpen={() => open("siege")} /><Icon glyph="🟧" label="BLOCKS.EXE" onOpen={() => open("blocks")} /><Icon glyph="🐞" label="BUGHUNT.EXE" onOpen={() => open("maze")} /><Icon glyph="🗝" label="CRYPT.EXE" onOpen={() => open("crypt")} /><Icon glyph="☄" label="ROCKS.EXE" onOpen={() => open("rocks")} /><Icon glyph="🐸" label="POND.EXE" onOpen={() => open("pond")} /><Icon glyph="🏗" label="GIRDER.EXE" onOpen={() => open("girder")} />
      </div>;
      case "recycle": return <div className="w95-folder w95-sunken w95-empty">The Recycle Bin is empty.<br /><small>(Someone already threw out the floppy labels.)</small></div>;
      case "clock": return <div className="w95-clockdlg"><div className="w95-bigclock">{new Date().toLocaleTimeString("en-US")}</div><div>{new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</div><button className="w95-btn" onClick={() => close(w.id)}>OK</button></div>;
      case "msg": return <div className="w95-msg"><span className="w95-msg-icon">✖</span><div className="w95-msg-text">{(w.data ?? "").split("\n").map((l, i) => <div key={i}>{l || "\u00a0"}</div>)}</div><button className="w95-btn" onClick={() => close(w.id)}>OK</button></div>;
      case "browser": return <W98Browser unlock={unlock} />;
      case "display": return <div className="w98-display"><div className={`w98-preview w95-desk wp-${wallpaper}`} /><div className="w98-wplist w95-sunken">{WALLPAPERS.map(([id, label]) => <button key={id} className={wallpaper === id ? "sel" : ""} onClick={() => { setWallpaper(id); if (id !== (v.xp ? "bliss" : "clouds")) unlock("w98-wallpaper"); }}>{label}</button>)}</div><div className="w95-row"><button className="w95-btn" onClick={() => { setPipes(true); unlock("w98-pipes"); }}>Preview Pipes screen saver</button><button className="w95-btn" onClick={() => close(w.id)}>OK</button></div></div>;
      case "run": return <div className="w95-run"><p>Type the name of a program, folder, or document, and {v.os} will open it for you.</p><label>Open: <input className="w95-input" value={runText} onChange={(e) => setRunText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && doRun()} autoFocus placeholder="notepad" /></label><div className="w95-row"><button className="w95-btn" onClick={doRun}>OK</button><button className="w95-btn" onClick={() => close(w.id)}>Cancel</button></div></div>;
    }
  };
  const colors = useRef(new Set<number>());

  const startItem = (label: string, glyph: string, onClick: () => void, arrow?: boolean, onHover?: () => void) => (
    <button className="w95-sitem" onClick={onClick} onMouseEnter={onHover}><span className="w95-sglyph">{glyph}</span><span>{label}</span>{arrow && <span className="w95-arrow">▸</span>}</button>
  );

  const screen = (
    <ScaledScreen w={SW} h={SH} className="w95-screen">
      {phase === "off" && <div className="screen-off" />}
      {phase === "bios" && <div className="w95-bios">SILICON HALL BIOS v4.51PG<br />Memory Test : {v.mem} OK<br /><br />Detecting IDE Primary Master ... SH-HD 850<br />Detecting Floppy A: ... 1.44M<br /><br />Starting {v.os}...</div>}
      {phase === "splash" && <div className="w95-splash"><div className="w95-splash-mark"><MuseumMark size={96} /></div><div className="w95-splash-title">Silicon<span>{v.ver}</span></div><div className="w95-splash-bar" /></div>}
      {phase === "closing" && <div className="w95-splash closing"><div className="w95-splash-mark"><MuseumMark size={80} /></div><div className="w95-splash-sub">Please wait while your computer shuts down.</div></div>}
      {phase === "safe" && <div className="w95-safe">It&apos;s now safe to turn off<br />your computer.</div>}
      {phase === "desktop" && (
        <div className={`w95-desk wp-${wallpaper} ${isWide ? "is-wide" : ""}`} onPointerDown={(e) => { if (e.target === e.currentTarget) { setStart(false); setFocus(null); } }}>
          <div className="w95-desk-icons">
            <Icon glyph="🖥" label="My Computer" onOpen={() => open("mycomp")} />
            <Icon glyph="🗑" label="Recycle Bin" onOpen={() => open("recycle")} />
            <Icon glyph="📄" label="WritePad" onOpen={() => open("writepad")} />
            <Icon glyph="📝" label="Notepad" onOpen={() => open("notepad")} />
            <Icon glyph="▪" label="Command Prompt" onOpen={() => open("cmd")} />
            <Icon glyph="🌴" label="Jungle Run" onOpen={() => open("jungle")} />
            <Icon glyph="🏰" label="Palace Escape" onOpen={() => open("palace")} />
            {v.is98 && <Icon glyph="🌐" label="Hall Navigator" onOpen={() => open("browser")} />}
          </div>
          {pipes && <button className="w98-pipes" aria-label="Screen saver. Tap to stop." onClick={() => setPipes(false)}>{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ ["--i" as string]: i }} />)}</button>}
          {wins.map((w) => (
            <W95Window key={w.id} win={w} sw={SW} sh={SH} onBig={GAME_APPS.includes(w.app) ? () => setBig(w.id) : undefined} focused={focus === w.id} onFocus={() => focus !== w.id && raise(w.id)} onClose={() => close(w.id)} onMin={() => minimize(w.id)} onMove={(x, y) => setWins((ws) => ws.map((v) => (v.id === w.id ? { ...v, x, y } : v)))}>
              {body(w)}
            </W95Window>
          ))}
          {shutdownDlg && (
            <div className="w95-modal"><div className="w95-win focused" style={{ position: "relative" }}>
              <div className="w95-title"><span className="w95-title-text">Shut Down {v.os}</span></div>
              <div className="w95-body w95-shutdlg"><MuseumMark size={40} /><div><p>Are you sure you want to:</p><label><input type="radio" defaultChecked readOnly /> Shut down the computer?</label><div className="w95-row"><button className="w95-btn" onClick={shutDown}>Yes</button><button className="w95-btn" onClick={() => setShutdownDlg(false)}>No</button></div></div></div>
            </div></div>
          )}
          {start && (
            <div className="w95-start-menu">
              <div className="w95-start-side"><span>Silicon<b>{v.ver}</b></span></div>
              <div className="w95-start-items">
                {startItem("Programs", "📂", () => setSub(sub === "programs" ? "" : "programs"), true, () => setSub("programs"))}
                {startItem("Documents", "📄", () => open("notepad"), false, () => setSub(""))}
                {startItem("Settings", "⚙", () => open(v.is98 ? "display" : "clock"), false, () => setSub(""))}
                {startItem("Find", "🔍", () => errorBox("Find is closed for restoration."), false, () => setSub(""))}
                {startItem("Help", "❓", () => open("readme", v.os.toUpperCase() + " HELP\n\n- Double-click icons to open them.\n- Click a taskbar button to minimise or restore.\n- Start > Programs > Games has Jungle Run and Palace Escape.\n- Start > Run… accepts notepad, pbrush, command, minefld, jungle, palace, bricks, snake, siege.\n- There are 50 secrets on this machine.", "Help"), false, () => setSub(""))}
                {startItem("Run…", "▶", () => open("run"), false, () => setSub(""))}
                <div className="w95-sep" />
                {startItem("Shut Down…", "⏻", () => { setStart(false); setShutdownDlg(true); }, false, () => setSub(""))}
              </div>
              {sub && (
                <div className="w95-submenu" style={{ top: 0 }}>
                  {startItem("Accessories", "📂", () => setSub("accessories"), true, () => setSub(sub === "games" || sub === "accessories" ? sub : "programs"))}
                  {startItem("Games", "📂", () => setSub("games"), true)}
                  {startItem("Command Prompt", "▪", () => open("cmd"))}
                  {startItem("Silicon Explorer", "🖥", () => open("mycomp"))}
                  {v.is98 && startItem("Hall Navigator", "🌐", () => open("browser"))}
                  {sub === "accessories" && <div className="w95-submenu nested">{startItem("WritePad", "📄", () => open("writepad"))}{startItem("Notepad", "📝", () => open("notepad"))}{startItem("Paint", "🎨", () => open("paint"))}{startItem("Clock", "🕓", () => open("clock"))}</div>}
                  {sub === "games" && <div className="w95-submenu nested" style={{ top: 22 }}>{startItem("Minefield", "💣", () => open("mine"))}{startItem("Jungle Run", "🌴", () => open("jungle"))}{startItem("Palace Escape", "🏰", () => open("palace"))}{startItem("Bricks", "🧱", () => open("bricks"))}{startItem("Snake", "🐍", () => open("snake"))}{startItem("Paddle", "🏓", () => open("paddle"))}{startItem("Lunar Siege", "🌙", () => open("siege"))}{startItem("Block Drop", "🟧", () => open("blocks"))}{startItem("Bug Hunt", "🐞", () => open("maze"))}{startItem("Crypt Run", "🗝", () => open("crypt"))}{startItem("Rock Storm", "☄", () => open("rocks"))}{startItem("Pond Hop", "🐸", () => open("pond"))}{startItem("Girder Rush", "🏗", () => open("girder"))}</div>}
                </div>
              )}
            </div>
          )}
          {v.xp && balloon && <button className="wxp-balloon" onClick={() => { setBalloon(false); unlock("wxp-balloon"); open("readme", "TAKE A TOUR OF SILICON XP\n\n1. The Start button is green now.\n2. The hill is real. Somewhere.\n3. Hall Navigator still needs the phone line.\n4. Everything else is where Windows 98 left it.", "Tour"); }}><b>ⓘ Take a tour of Silicon XP</b><span>Click here to see what is new.</span></button>}
          <div className="w95-taskbar">
            <button className={`w95-startbtn ${start ? "down" : ""}`} onClick={() => { setStart((s) => { if (!s) unlock("w95-start"); return !s; }); setSub(""); }}><MuseumMark size={16} /> <b>Start</b></button>
            {v.is98 && <div className="w98-quick"><button title="Show Desktop" aria-label="Show Desktop" onClick={() => { setWins((ws) => ws.map((w) => ({ ...w, min: true }))); setFocus(null); unlock("w98-showdesk"); }}>🗔</button><button title="Hall Navigator" aria-label="Hall Navigator" onClick={() => { open("browser"); unlock("w98-quick"); }}>🌐</button><button title="Notepad" aria-label="Notepad" onClick={() => { open("notepad"); unlock("w98-quick"); }}>📝</button></div>}
            <div className="w95-tasks">
              {wins.filter((w) => w.app !== "msg").map((w) => <button key={w.id} className={`w95-task ${focus === w.id && !w.min ? "down" : ""}`} onClick={() => taskClick(w)}><span>{META[w.app].icon}</span> {w.title}</button>)}
            </div>
            <div className="w95-tray" onDoubleClick={() => open("clock")} title="Double-click for date and time">{floppy ? "💾 " : ""}🔊 {now}</div>
          </div>
        </div>
      )}
    </ScaledScreen>
  );

  const machine = (
    <div className="rig rig-w95" style={{ position: "relative" }}>
      <div className="w95-mini-tower" title="Tower (moved aside on small screens)"><span className="bay" /><span className="bay" /><span className={`led green ${power ? "on" : ""}`} /><span className={`led ${anim ? "on" : ""}`} /></div>
      <div className="rig-monitor w95-monitor"><CRT material="beige" variant="monitor" on={power} glow="#7fd0d0" label={v.monitor}>{screen}</CRT></div>
      <div className="w95-tower mat-beige"><div className="case plastic w95-tower-body">
        <div className="tower-bay"><div className="drive-525 cdrom"><div className="slot" /><span className="latch" /></div></div>
        <div className="tower-bay"><div className="drive-35"><div className="slot"><div className={`media-anim ${anim} media-floppy35`} /></div><button className="latch" aria-label="Eject floppy" onClick={insert} /><span className={`led ${anim ? "on" : ""}`} /></div></div>
        <div className="tower-mid"><span className="case-label">{v.tower}</span><span className={`led green ${power ? "on" : ""}`} /><span className={`led ${phase === "bios" || phase === "splash" ? "on blink" : ""}`} /></div>
        <button className={`tower-power ${power ? "on" : ""}`} aria-label="Power" onClick={() => (power ? powerOff() : powerOn())} />
        <div className="vent tower-vent" />
      </div></div>
    </div>
  );
  const keyboard = <div className="modelm-wrap"><PhysicalKeyboard layout="win95" /></div>;
  const controls = (
    <div className="controls">
      <div className="control-row">
        <button className={`power-btn ${power ? "on" : ""}`} onClick={() => (power ? powerOff() : powerOn())}><span className="power-led" /> {power ? "Power off" : "Power on"}</button>
        {phase === "safe" && <span className="hint">Now press Power off — or power on again.</span>}
      </div>
      <div className="media-shelf">
        <span className="media-shelf-label">Floppy disks</span>
        <button className={`media-item floppy ${floppy ? "in" : ""}`} style={{ ["--mc" as string]: "#1f3b8a" }} onClick={insert} disabled={!!anim}>
          <span className="media-art"><span className="media-label">MUSEUM 3½&quot;</span></span><span className="media-cap">{floppy ? "⏏ Eject" : "Insert in A:"}</span>
        </button>
      </div>
      {!power && <p className="hint">Press <b>Power on</b> (or the tower&apos;s power button). The ◆/▣ key opens Start.</p>}
      {wins.some((w) => w.id === focus && w.app === "paddle" && !w.min) ? <PaddleStrip /> : gameFocused ? <TouchPad game={(wins.find((w) => w.id === focus)?.app ?? "palace") as PadGame} /> : phase === "desktop" && <Trackpad label="Mouse pad" buttons={2} />}
    </div>
  );
  return (
    <>
      {big !== null && (() => { const bw = wins.find((x) => x.id === big); return bw && GAME_APPS.includes(bw.app) ? <BigGame game={bw.app as GameId} onExit={() => setBig(null)} /> : null; })()}
      <KeyBridge enabled={power} />
      <ExhibitShell aspect={1.45} title={v.title} subtitle={v.subtitle} year={v.year} theme={v.xp ? "silicon-95 w98 wxp" : v.is98 ? "silicon-95 w98" : "silicon-95"} machine={machine} controls={controls} keyboard={keyboard} wide />
    </>
  );
}
export function W95Exhibit() { return <SecretsProvider catalog={W95_SECRETS}><Inner v={V95} /></SecretsProvider>; }
export function WXPExhibit() { return <SecretsProvider catalog={WXP_SECRETS}><Inner v={VXP} /></SecretsProvider>; }
export function W98Exhibit() { return <SecretsProvider catalog={W98_SECRETS}><Inner v={V98} /></SecretsProvider>; }
