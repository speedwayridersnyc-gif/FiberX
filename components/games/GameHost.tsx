"use client";
import { useOptionalSecrets } from "@/lib/secrets/SecretsProvider";
import { PalaceEscape, PEEvent } from "./PalaceEscape";
import { JungleRun, JREvent } from "./JungleRun";
import { Snake, SnakeTheme, SNAKE_C64 } from "./Snake";
import { Brickwork, BrickTheme, BRICK_CGA } from "../s500/Brickwork";
import { Paddle, PaddleEvent } from "./Paddle";
import { LunarSiege } from "./LunarSiege";
import { BlockDrop } from "./BlockDrop";
import { BugHunt } from "./BugHunt";
import { CryptRun } from "./CryptRun";
import { RockStorm } from "./RockStorm";
import { PondHop, PondEvent } from "./PondHop";
import { GirderRush } from "./GirderRush";
import { POND_COLOR, POND_MONO, type PondTheme } from "@/lib/pond";
import { useUnlock } from "@/lib/unlock";

export type GameId = "palace" | "jungle" | "snake" | "bricks" | "paddle" | "siege" | "blocks" | "maze" | "crypt" | "rocks" | "pond" | "girder";
/** Games that come with the one-time museum unlock. Pond Hop is on every shelf, including the free machines. */
export const PREMIUM_GAMES = new Set<GameId>(["blocks", "maze", "crypt"]);
export const GAME_TITLES: Record<GameId, string> = { palace: "Palace Escape", jungle: "Jungle Run", snake: "Snake", bricks: "Bricks", paddle: "Paddle", siege: "Lunar Siege", blocks: "Block Drop", maze: "Bug Hunt", crypt: "Crypt Run", rocks: "Rock Storm", pond: "Pond Hop", girder: "Girder Rush" };

export function useGameSecrets() {
  const sec = useOptionalSecrets();
  const u = (id: string) => sec?.unlock(id);
  return {
    palace: (e: PEEvent) => { if (e.type === "level" && e.index === 0) u("pe-level1"); if (e.type === "win") { u("pe-escape"); if (e.timeLeft >= 150) u("pe-swift"); } if (e.type === "parry" && e.total >= 5) u("pe-parry"); },
    jungle: (e: JREvent) => { if (e.type === "treasure") u("jr-treasure"); if (e.type === "win") u("jr-all"); if (e.type === "vine" && e.total >= 5) u("jr-vine"); if (e.type === "croc") u("jr-croc"); },
    snake: (e: { type: "eat"; total: number } | { type: "crash"; score: number }) => { if (e.type === "eat" && e.total >= 10) u("snake-10"); if (e.type === "crash") u("snake-crash"); },
    bricksScore: (s: number) => { if (s >= 500) u("bricks-score"); },
    bricksClear: () => u("bricks-clear"),
    paddle: (e: PaddleEvent) => { if (e.type === "rally" && e.hits >= 20) u("pd-rally"); if (e.type === "win" && e.mode === "1p" && e.diff === "hard" && e.winner === 1) u("pd-hard"); },
    pond: (e: PondEvent) => { if (e.type === "home") u("ph-pad"); if (e.type === "clear") { u("ph-full"); if (e.dry) u("ph-careful"); } },
  };
}

export function GameHost({ game, active, mono = false, snakeTheme = SNAKE_C64, brickTheme = BRICK_CGA, pondTheme }: { game: GameId; active: boolean; mono?: boolean; snakeTheme?: SnakeTheme; brickTheme?: BrickTheme; pondTheme?: PondTheme }) {
  const g = useGameSecrets();
  const u = useUnlock();
  if (PREMIUM_GAMES.has(game) && u.gated && !u.owned) return (
    <div className="game-lock">
      <b>🔒 {GAME_TITLES[game]}</b>
      <span>Comes with the museum unlock, along with every machine.</span>
      <button className="btn btn-brass" onClick={u.buy} disabled={!!u.busy}>{u.busy === "buy" ? "Opening the App Store…" : `Unlock everything · ${u.price}`}</button>
      <button className="btn btn-ghost" onClick={u.restore} disabled={!!u.busy}>Restore purchase</button>
      {u.note && <small>{u.note}</small>}
    </div>
  );
  switch (game) {
    case "palace": return <PalaceEscape mono={mono} active={active} onEvent={g.palace} />;
    case "jungle": return <JungleRun mono={mono} active={active} onEvent={g.jungle} />;
    case "snake": return <Snake active={active} theme={snakeTheme} onEvent={g.snake} />;
    case "paddle": return <Paddle mono={mono} active={active} onEvent={g.paddle} />;
    case "bricks": return <Brickwork active={active} theme={brickTheme} onScore={g.bricksScore} onClear={g.bricksClear} />;
    case "siege": return <LunarSiege active={active} theme={snakeTheme} mono={mono} />;
    case "blocks": return <BlockDrop active={active} />;
    case "maze": return <BugHunt active={active} />;
    case "crypt": return <CryptRun active={active} />;
    case "rocks": return <RockStorm active={active} />;
    case "girder": return <GirderRush active={active} />;
    case "pond": return <PondHop active={active} theme={pondTheme ?? (mono ? POND_MONO : POND_COLOR)} onEvent={g.pond} />;
  }
}
