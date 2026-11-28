"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { GameHost, GameId, GAME_TITLES } from "./GameHost";
import { BRICK_WIN } from "../s500/Brickwork";
import { SNAKE_C64 } from "./Snake";
import { subscribeKeys } from "@/lib/keybus";

/** Plays a game across the whole display area (the top screen in two-screen mode), outside the monitor's bezel.
 *  The keyboard, touch pad and mouse pad stay where they are. Esc or the button returns to the desktop. */
export function BigGame({ game, onExit }: { game: GameId; onExit: () => void }) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  useEffect(() => { setHost((document.querySelector(".half-machine") as HTMLElement | null) ?? (document.querySelector(".machine-fit") as HTMLElement | null)); }, []);
  useEffect(() => subscribeKeys((e) => { if (e.kind === "down" && e.key === "Escape") onExit(); }), [onExit]);
  // Size the game's canvas to the largest box with its own shape that fits the stage.
  useEffect(() => {
    if (!host) return;
    let raf = 0;
    const fit = () => {
      const stage = host.querySelector(".big-game-stage") as HTMLElement | null;
      const c = stage?.querySelector("canvas") as HTMLCanvasElement | null;
      if (!stage || !c) { raf = requestAnimationFrame(fit); return; }
      const k = Math.min((stage.clientWidth - 16) / c.width, (stage.clientHeight - 8) / c.height);
      c.style.setProperty("width", `${Math.floor(c.width * k)}px`, "important");
      c.style.setProperty("height", `${Math.floor(c.height * k)}px`, "important");
    };
    fit();
    const ro = new ResizeObserver(fit); const t = setTimeout(fit, 300);
    const stage = host.querySelector(".big-game-stage"); if (stage) ro.observe(stage);
    return () => { ro.disconnect(); cancelAnimationFrame(raf); clearTimeout(t); };
  }, [host, game]);
  if (!host) return null;
  return createPortal(
    <div className="big-game" role="dialog" aria-label={`${GAME_TITLES[game]}, big screen`}>
      <div className="big-game-bar"><b>{GAME_TITLES[game]}</b><button className="btn btn-ghost small" onClick={onExit}>⤡ Back to the desktop</button></div>
      <div className="big-game-stage"><GameHost game={game} active brickTheme={BRICK_WIN} snakeTheme={SNAKE_C64} /></div>
    </div>,
    host,
  );
}
