"use client";
import React, { useEffect, useRef } from "react";
import { subscribeKeys } from "@/lib/keybus";
import { HOME_X, LANES, POND_COLOR, Pond, PondTheme, advance, createPond, hop, resume, type Dir } from "@/lib/pond";

export type PondEvent =
  | { type: "home"; filled: number }
  | { type: "clear"; level: number; timeLeft: number; dry: boolean }
  | { type: "death"; cause: string };

let ac: AudioContext | null = null;
function tone(freq: number, ms: number, type: OscillatorType = "triangle", gain = 0.05) {
  try {
    ac = ac ?? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.value = freq; g.gain.value = gain;
    o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + ms / 1000);
  } catch { /* audio unavailable */ }
}
function hopSound() { tone(540, 45, "triangle", 0.04); }
function splash() { tone(180, 120, "sawtooth", 0.04); tone(90, 160, "square", 0.03); }
function bump() { tone(130, 90, "square", 0.05); }
function lily() { tone(660, 70); tone(880, 90); }
function fanfare() { tone(523, 90); setTimeout(() => tone(659, 90), 90); setTimeout(() => tone(784, 140), 180); }

const W = 320, H = 200;
const laneY = (i: number) => H - 18 - i * 16;

function drawHopper(ctx: CanvasRenderingContext2D, x: number, y: number, theme: PondTheme, face: number) {
  ctx.fillStyle = theme.hopper;
  ctx.beginPath(); ctx.ellipse(x, y, 7, 5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = theme.belly;
  ctx.beginPath(); ctx.ellipse(x, y + 1, 3.5, 2.2, 0, 0, 7); ctx.fill();
  ctx.fillStyle = theme.eye;
  ctx.fillRect(x - 3, y - 3, 2, 2); ctx.fillRect(x + 1, y - 3, 2, 2);
  ctx.strokeStyle = theme.hopper; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x - 9, y + face); ctx.moveTo(x + 6, y); ctx.lineTo(x + 9, y + face); ctx.stroke();
}

export function PondHop({ active = true, theme = POND_COLOR, onEvent }: { active?: boolean; theme?: PondTheme; onEvent?: (e: PondEvent) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const ev = useRef(onEvent); ev.current = onEvent;
  const act = useRef(active); act.current = active;
  useEffect(() => {
    const c = ref.current!; const ctx = c.getContext("2d")!;
    let p: Pond = createPond();
    let wait = 0;
    const keys = new Set<string>();
    const lastEdge = { t: 0 };
    const dirOf = (k: string): Dir | null => {
      if (k === "ArrowUp" || k === "w") return "up";
      if (k === "ArrowDown" || k === "s") return "down";
      if (k === "ArrowLeft" || k === "a") return "left";
      if (k === "ArrowRight" || k === "d") return "right";
      return null;
    };
    const unsub = subscribeKeys((e) => {
      if (!act.current) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (e.kind === "up") { keys.delete(k); return; }
      if (keys.has(k)) return;
      keys.add(k);
      const d = dirOf(k);
      if (!d) return;
      const now = performance.now();
      if (now - lastEdge.t < 90) return;
      lastEdge.t = now;
      const before = p.homes.filter(Boolean).length;
      const prev = p.phase;
      p = hop(p, d);
      if (p.phase === "play" && prev !== "dead") hopSound();
      if (p.homes.filter(Boolean).length > before) { lily(); ev.current?.({ type: "home", filled: p.homes.filter(Boolean).length }); }
      if (p.phase === "cleared" && prev !== "cleared") { fanfare(); ev.current?.({ type: "clear", level: p.level, timeLeft: p.time, dry: p.dry }); }
      if ((p.phase === "dead" || p.phase === "over") && prev === "play") {
        if (p.cause === "water") splash(); else bump();
        ev.current?.({ type: "death", cause: p.cause });
        wait = p.phase === "over" ? 0 : 0.7;
      }
    });
    let last = performance.now(), raf = 0;
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (act.current && p.phase === "play") p = advance(p, dt);
      if (p.phase === "dead") { wait -= dt; if (wait <= 0) p = resume(p); }
      const y0 = laneY(0);
      ctx.fillStyle = theme.sky; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < LANES.length; i++) {
        const y = laneY(i);
        const kind = LANES[i].kind;
        ctx.fillStyle = kind === "road" ? theme.road : kind === "river" || kind === "home" ? theme.water : i === 0 ? theme.meadow : theme.reeds;
        ctx.fillRect(0, y - 8, W, 16);
        if (kind === "road" && i % 2 === 0) { ctx.fillStyle = theme.line; for (let x = (now / 40) % 24; x < W; x += 24) ctx.fillRect(x, y - 1, 10, 2); }
        if (kind === "river") { ctx.fillStyle = "rgba(255,255,255,.25)"; for (let x = 0; x < W; x += 28) ctx.fillRect(x + ((i * 7) % 14), y + 2, 12, 1); }
      }
      HOME_X.forEach((hx, i) => {
        ctx.fillStyle = p.homes[i] ? theme.hopper : theme.lily;
        ctx.beginPath(); ctx.ellipse(hx, laneY(LANES.length - 1), 14, 6, 0, 0, 7); ctx.fill();
        if (!p.homes[i]) { ctx.strokeStyle = theme.text; ctx.stroke(); }
      });
      p.lanes.forEach((movers, li) => movers.forEach((m, mi) => {
        const y = laneY(li);
        const sunk = m.sink && ((p.clock + mi * 0.65) % 4 > 2.55);
        if (m.kind === "log") {
          ctx.fillStyle = theme.log; ctx.fillRect(m.x, y - 4, m.w, 8);
          ctx.fillStyle = "#5a3414"; ctx.fillRect(m.x + 4, y - 1, 3, 3); ctx.fillRect(m.x + m.w - 10, y - 1, 3, 3);
        } else if (m.kind === "turtle") {
          ctx.globalAlpha = sunk ? 0.25 : 1;
          ctx.fillStyle = theme.turtle; ctx.beginPath(); ctx.ellipse(m.x + m.w / 2, y, m.w / 2, 5, 0, 0, 7); ctx.fill();
          ctx.strokeStyle = theme.eye; ctx.stroke();
          ctx.globalAlpha = 1;
        } else if (m.kind === "beetle") {
          ctx.fillStyle = theme.beetle; ctx.beginPath(); ctx.ellipse(m.x + m.w / 2, y, m.w / 2, 5, 0, 0, 7); ctx.fill();
          ctx.fillStyle = theme.line; ctx.fillRect(m.x + 4, y - 1, 3, 2); ctx.fillRect(m.x + 12, y - 1, 3, 2);
        } else if (m.kind === "wagon") {
          ctx.fillStyle = theme.wagon; ctx.fillRect(m.x, y - 5, m.w, 8);
          ctx.fillStyle = theme.eye; ctx.fillRect(m.x + 4, y + 3, 4, 3); ctx.fillRect(m.x + m.w - 8, y + 3, 4, 3);
        } else if (m.kind === "scooter") {
          ctx.fillStyle = theme.scooter; ctx.beginPath(); ctx.moveTo(m.x, y + 3); ctx.lineTo(m.x + m.w, y); ctx.lineTo(m.x + m.w, y + 4); ctx.fill();
        } else {
          ctx.fillStyle = theme.cart; ctx.fillRect(m.x, y - 5, m.w, 9);
          ctx.fillStyle = theme.lily; ctx.fillRect(m.x + 2, y - 8, m.w - 8, 4);
        }
      }));
      if (p.phase !== "over") drawHopper(ctx, p.x, laneY(p.lane), theme, Math.sin(now / 120) * 2);
      ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(0, 0, W, 14);
      ctx.fillStyle = theme.text; ctx.font = "bold 9px monospace"; ctx.textBaseline = "middle"; ctx.textAlign = "left";
      ctx.fillText(`POND HOP  ${String(p.score).padStart(4, "0")}`, 6, 7);
      ctx.textAlign = "center"; ctx.fillText(`L${p.level + 1}  ${p.time.toFixed(0)}s`, 168, 7);
      ctx.textAlign = "right"; ctx.fillText(`${"●".repeat(Math.max(0, p.lives))}  ${p.homes.filter(Boolean).length}/5`, 314, 7);
      const barW = 80 * Math.max(0, p.time) / p.timeMax;
      ctx.fillStyle = theme.line; ctx.fillRect(120, 11, barW, 2);
      const banner = p.phase === "ready" ? ["POND HOP", "Hop the lanes, then the floating logs", "↑↓←→   or the buttons"]
        : p.phase === "cleared" ? [`Level ${p.level} — the pond gets quicker`, "Hop to continue"]
        : p.phase === "over" ? ["The pond wins this round", "Hop to try again"]
        : p.phase === "dead" ? [p.cause === "water" ? "Splash!" : p.cause === "time" ? "Too slow!" : p.cause === "home" ? "That lily is taken" : "Squish!"] : null;
      if (banner) {
        ctx.fillStyle = "rgba(8,16,28,.72)"; ctx.fillRect(36, 70, 248, 16 * banner.length + 12);
        ctx.strokeStyle = theme.line; ctx.strokeRect(36.5, 70.5, 247, 16 * banner.length + 11);
        ctx.fillStyle = theme.text; ctx.textAlign = "center";
        banner.forEach((line, i) => { ctx.font = i === 0 ? "bold 12px monospace" : "9px monospace"; ctx.fillText(line, 160, 84 + i * 16); });
      }
      void y0;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); unsub(); };
  }, [theme]);
  return <canvas ref={ref} width={W} height={H} className="game-canvas" />;
}
