"use client";
import React, { useEffect, useRef, useState } from "react";
import { SecretsProvider, useSecrets } from "@/lib/secrets/SecretsProvider";
import { S1000_SECRETS } from "@/lib/secrets/s1000";
import { subscribeKeys } from "@/lib/keybus";
import { ExhibitShell } from "../ExhibitShell";
import { ScaledScreen } from "../ScaledScreen";
import { KeyBridge } from "../KeyBridge";
import { PhysicalKeyboard } from "../hw/PhysicalKeyboard";
import { CRT } from "../hw/CRT";
import { GameHost, GAME_TITLES, type GameId } from "../games/GameHost";
import { TouchPad } from "../TouchPad";
import { PaddleStrip } from "../games/Paddle";
import { Editor } from "../editor/Editor";
import { RetroConsole } from "../console/RetroConsole";
import { useConsole, useConsoleKeys } from "../console/useConsole";
import { createDos } from "@/lib/dos";
import { Basic, type Dialect } from "@/lib/basic";
import { POND_T16 } from "@/lib/pond";
import { BRICK_CGA } from "../s500/Brickwork";

const T = ["#000", "#0000aa", "#00aa00", "#00aaaa", "#aa0000", "#aa00aa", "#aa5500", "#aaaaaa", "#555", "#5555ff", "#55ff55", "#55ffff", "#ff5555", "#ff55ff", "#ffff55", "#fff"];
const DIALECT: Dialect = { name: "s800", ready: "Ok", error: (m, l) => `${m}${l !== undefined ? ` in ${l}` : ""}` };
const MENU: { label: string; game?: GameId; mode?: "dos" | "basic" | "edit" }[] = [
  { label: "DOS prompt", mode: "dos" }, { label: "BASIC", mode: "basic" }, { label: "Text editor", mode: "edit" },
  { label: "Pond Hop", game: "pond" }, { label: "Palace Escape", game: "palace" }, { label: "Jungle Run", game: "jungle" },
  { label: "Paddle", game: "paddle" }, { label: "Snake", game: "snake" }, { label: "Bricks", game: "bricks" },
  { label: "Lunar Siege", game: "siege" }, { label: "Block Drop", game: "blocks" }, { label: "Bug Hunt", game: "maze" },
  { label: "Crypt Run", game: "crypt" }, { label: "Rock Storm", game: "rocks" }, { label: "Girder Rush", game: "girder" },
];
type Mode = "off" | "menu" | "dos" | "basic" | "edit" | "game";
const COLS = 40, ROWS = 18;

function Inner() {
  const { unlock } = useSecrets();
  const con = useConsole(COLS, ROWS, { fg: T[14], bg: T[1], border: T[1] });
  const [mode, setMode] = useState<Mode>("off");
  const [sel, setSel] = useState(0);
  const [game, setGame] = useState<GameId | null>(null);
  const modeRef = useRef(mode); modeRef.current = mode;
  const inputRef = useRef(con.input); inputRef.current = con.input;
  const caretRef = useRef(con.caret); caretRef.current = con.caret;
  const dosRef = useRef<ReturnType<typeof createDos> | null>(null);
  const basicRef = useRef<Basic | null>(null);
  const ready = (b: Basic) => { con.api.fresh(); con.api.print(DIALECT.ready); con.api.setPrompt("]"); con.api.setBusy(false); void b; };

  const bootDos = () => {
    con.reset();
    const dos = createDos(con.api, {
      prefix: "s1000", unlock, hasFloppy: () => false, disk: "silicon-1000", version: "SH-DOS 16-colour 2.11 (Silicon Hall reconstruction)",
      edit: () => setMode("edit"),
      launch: (p) => {
        const games: string[] = ["pond", "palace", "jungle", "paddle", "snake", "bricks", "siege", "blocks", "maze", "crypt", "rocks", "girder"];
        if (games.includes(p)) { setGame(p as GameId); setMode("game"); }
        else { con.api.print("That program is not on this disk."); dos.resume(); }
      },
    });
    dosRef.current = dos;
    con.api.print("SH-DOS 16-colour 2.11");
    con.api.print("Type HELP. MENU returns to the colour desk.");
    con.api.print("");
    dos.banner();
    unlock("s1000-dos");
  };
  const bootBasic = () => {
    con.reset();
    con.api.colors({ fg: T[15], bg: T[1], border: T[1] });
    const basic = new Basic({ print: (s, nl) => { con.api.print(s, nl); basic.printed += s; }, clear: () => con.api.clear() }, DIALECT);
    basicRef.current = basic;
    con.api.print("SILICON BASIC 16");
    con.api.print("Type COLOR 14 to change the ink.");
    ready(basic);
    unlock("s1000-basic");
  };
  const pick = (i: number) => {
    const item = MENU[i]; if (!item) return;
    if (item.game) { setGame(item.game); setMode("game"); return; }
    if (item.mode === "dos") { setMode("dos"); bootDos(); }
    else if (item.mode === "basic") { setMode("basic"); bootBasic(); }
    else if (item.mode === "edit") { setMode("edit"); unlock("s1000-edit"); }
  };

  useEffect(() => subscribeKeys((e) => {
    if (e.kind !== "down" || modeRef.current !== "menu") return;
    if (e.key === "ArrowUp") setSel((s) => (s + MENU.length - 1) % MENU.length);
    else if (e.key === "ArrowDown") setSel((s) => (s + 1) % MENU.length);
    else if (e.key === "Enter") setSel((s) => { pick(s); return s; });
  }), []);

  useConsoleKeys({
    active: mode === "dos" || mode === "basic", busy: con.busy,
    setInput: con.setInput, getInput: () => inputRef.current, setCaret: con.setCaret, getCaret: () => caretRef.current,
    onLine: (line) => {
      con.api.print((mode === "dos" ? con.view.prompt : "]") + line);
      if (mode === "dos") {
        if (/^MENU$/i.test(line.trim())) { unlock("s1000-menu"); setMode("menu"); return; }
        dosRef.current?.line(line);
        return;
      }
      const basic = basicRef.current; if (!basic) return;
      const raw = line.trim();
      const color = raw.match(/^COLOR\s+(\d+)/i);
      if (color) { con.api.colors({ fg: T[parseInt(color[1], 10) & 15] }); unlock("s1000-color"); ready(basic); return; }
      if (basic.waiting) { basic.supplyInput(raw); return; }
      if (/^LIST/i.test(raw)) { basic.list(raw.replace(/^LIST/i, "").trim()); ready(basic); return; }
      if (/^NEW$/i.test(raw)) { basic.newProgram(); ready(basic); return; }
      if (basic.enter(raw) === "stored") { ready(basic); return; }
      if (/^RUN/i.test(raw)) {
        if (!basic.start()) { ready(basic); return; }
        if (basic.program.size >= 3) unlock("s1000-run");
        con.api.setBusy(true);
        con.api.run(() => basic.step(20), (broken) => {
          if (basic.printed.toUpperCase().includes("HELLO")) unlock("s1000-hello");
          if (broken) { con.api.print("Break"); unlock("s1000-break"); }
          ready(basic);
        });
        return;
      }
      if (/PRINT\s+"HELLO/i.test(raw)) unlock("s1000-hello");
      if (basic.execDirect(raw)) { con.api.setBusy(true); con.api.run(() => basic.step(20), () => ready(basic)); }
      else ready(basic);
    },
    onBreak: () => { if (mode === "basic" && basicRef.current) { basicRef.current.stop(); con.api.stop(true); unlock("s1000-break"); } else con.api.stop(true); },
  });

  const W = Math.round(COLS * 13 * 0.6 + 16), H = ROWS * 16 + 12;
  const screen = (
    <ScaledScreen w={W} h={H} className="s1000-screen font-dos">
      {mode === "off" && <div className="screen-off" />}
      {mode === "menu" && (
        <div className="s1000-menu">
          <div className="s1000-title">SILICON 1000 COLOR DESK</div>
          <div className="s1000-sub">16 colours · pick a line</div>
          {MENU.map((item, i) => <button key={item.label} className={i === sel ? "on" : ""} onClick={() => { setSel(i); pick(i); }}>{i + 1}  {item.label}</button>)}
        </div>
      )}
      {(mode === "dos" || mode === "basic") && <RetroConsole view={con.view} cols={COLS} rows={ROWS} fontSize={13} lineHeight={16} borderX={8} borderY={6} cursor="block" />}
      {mode === "edit" && <Editor theme="dos" disk="silicon-1000" focused width={W - 8} height={H - 8} onExit={() => setMode("menu")} unlock={(k) => { if (k === "save") unlock("s1000-edit-save"); }} />}
      {mode === "game" && game && <div className="game-overlay"><GameHost game={game} active pondTheme={POND_T16} brickTheme={BRICK_CGA} /></div>}
    </ScaledScreen>
  );

  return (
    <>
      <KeyBridge enabled={mode !== "off"} />
      <ExhibitShell aspect={1.15} title="Tandy 1000" subtitle="16-color home desktop · 1984" year="1984 · 16-color DOS" theme="s1000" wide
        machine={<div className="rig rig-pc"><div className="rig-monitor pc-monitor"><CRT material="beige" variant="monitor" on={mode !== "off"} glow="#5555ff" label="SILICON 1000 COLOR">{screen}</CRT></div></div>}
        keyboard={<div className="modelm-wrap"><PhysicalKeyboard layout="s1000" /></div>}
        controls={
          <div className="controls">
            <div className="control-row">
              <button className={`power-btn ${mode !== "off" ? "on" : ""}`} onClick={() => { if (mode === "off") { setMode("menu"); unlock("s1000-boot"); } else { setMode("off"); setGame(null); } }}><span className="power-led" /> {mode === "off" ? "Power on" : "Power off"}</button>
              {mode !== "off" && mode !== "menu" && <button className="btn btn-ghost small" onClick={() => { setGame(null); setMode("menu"); unlock("s1000-menu"); }}>{mode === "game" && game ? `Exit ${GAME_TITLES[game]}` : "Colour menu"}</button>}
            </div>
            {mode === "game" && game === "paddle" ? <PaddleStrip /> : mode === "game" && game ? <TouchPad game={game} /> : null}
            {mode === "off" && <p className="hint">A 16-colour text menu, a DOS-style prompt, BASIC, and the full games shelf.</p>}
          </div>
        } />
    </>
  );
}
export function S1000Exhibit() { return <SecretsProvider catalog={S1000_SECRETS}><Inner /></SecretsProvider>; }
