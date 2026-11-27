"use client";
import { useEffect, useRef } from "react";
import { subscribeKeys } from "@/lib/keybus";

/** Block Drop: an original falling-blocks puzzle. Pieces come in three, four and five squares; fill a row to clear it. */
type Shape = [number, number][];
const SHAPES: { cells: Shape; color: string }[] = [
  { cells: [[0, 0], [1, 0], [2, 0]], color: "#f2b84b" },
  { cells: [[0, 0], [0, 1], [1, 1]], color: "#e2725b" },
  { cells: [[0, 0], [1, 0], [0, 1], [1, 1]], color: "#7fc8a9" },
  { cells: [[0, 0], [1, 0], [2, 0], [3, 0]], color: "#6aa9e9" },
  { cells: [[0, 0], [0, 1], [1, 1], [2, 1]], color: "#c58be0" },
  { cells: [[1, 0], [0, 1], [1, 1], [2, 1]], color: "#e98bb0" },
  { cells: [[1, 0], [2, 0], [0, 1], [1, 1]], color: "#9ad15b" },
  { cells: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], color: "#f08a4b" },
  { cells: [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], color: "#5bd1c8" },
];
const GW = 12, GH = 18, C = 10, OX = 20, OY = 14;
const rot = (s: Shape): Shape => { const r = s.map(([x, y]) => [-y, x] as [number, number]); const mx = Math.min(...r.map((p) => p[0])), my = Math.min(...r.map((p) => p[1])); return r.map(([x, y]) => [x - mx, y - my]); };

export function BlockDrop({ active, onEvent }: { active: boolean; onEvent?: (e: { type: "lines"; total: number } | { type: "over"; score: number }) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const keys = useRef<string[]>([]);
  const held = useRef(new Set<string>());
  const cb = useRef(onEvent); cb.current = onEvent;
  useEffect(() => {
    if (!active) return;
    return subscribeKeys((e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (e.kind === "up") { held.current.delete(k); return; }
      held.current.add(k); keys.current.push(k);
    });
  }, [active]);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    let grid: (string | null)[][] = [], piece: { cells: Shape; color: string; x: number; y: number } | null = null, next = 0, score = 0, lines = 0, best = 0, over = false, started = false, fall = 0, last = performance.now(), raf = 0, flash = 0;
    const fits = (cells: Shape, x: number, y: number) => cells.every(([cx, cy]) => { const gx = x + cx, gy = y + cy; return gx >= 0 && gx < GW && gy < GH && (gy < 0 || !grid[gy][gx]); });
    const spawn = () => { const s = SHAPES[next]; next = (Math.random() * SHAPES.length) | 0; piece = { cells: s.cells, color: s.color, x: 4, y: -1 }; if (!fits(piece.cells, piece.x, piece.y + 1)) { over = true; started = false; best = Math.max(best, score); cb.current?.({ type: "over", score }); } };
    const reset = () => { grid = Array.from({ length: GH }, () => Array(GW).fill(null)); score = 0; lines = 0; over = false; next = (Math.random() * SHAPES.length) | 0; spawn(); keys.current = []; };
    const lock = () => {
      if (!piece) return;
      for (const [cx, cy] of piece.cells) { const gy = piece.y + cy; if (gy >= 0) grid[gy][piece.x + cx] = piece.color; }
      const full = grid.filter((r) => r.every(Boolean)).length;
      if (full) { grid = [...Array.from({ length: full }, () => Array(GW).fill(null)), ...grid.filter((r) => !r.every(Boolean))]; lines += full; score += [0, 100, 250, 450, 700, 1000][full] ?? 1000; flash = 0.25; cb.current?.({ type: "lines", total: lines }); }
      spawn();
    };
    reset();
    const frame = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now; flash = Math.max(0, flash - dt);
      for (const k of keys.current.splice(0)) {
        if (!started) { if (over) reset(); started = true; continue; }
        if (!piece) continue;
        if ((k === "ArrowLeft" || k === "a") && fits(piece.cells, piece.x - 1, piece.y)) piece.x--;
        if ((k === "ArrowRight" || k === "d") && fits(piece.cells, piece.x + 1, piece.y)) piece.x++;
        if (k === "ArrowUp" || k === "w") { const r = rot(piece.cells); for (const dx of [0, -1, 1, -2, 2]) if (fits(r, piece.x + dx, piece.y)) { piece.cells = r; piece.x += dx; break; } }
        if (k === " " || k === "Enter") { while (fits(piece.cells, piece.x, piece.y + 1)) { piece.y++; score += 1; } lock(); fall = 0; }
      }
      if (started && !over && piece) {
        const soft = held.current.has("ArrowDown") || held.current.has("s");
        fall += dt;
        const step = soft ? 0.04 : Math.max(0.08, 0.6 - lines * 0.018);
        while (fall > step && piece) { fall -= step; if (fits(piece.cells, piece.x, piece.y + 1)) piece.y++; else { lock(); break; } }
      }
      ctx.fillStyle = "#10131c"; ctx.fillRect(0, 0, 320, 200);
      ctx.fillStyle = flash > 0 ? "#2a3550" : "#181d2b"; ctx.fillRect(OX, OY, GW * C, GH * C);
      ctx.strokeStyle = "#5b6a8f"; ctx.strokeRect(OX - 0.5, OY - 0.5, GW * C + 1, GH * C + 1);
      const cell = (x: number, y: number, col: string) => { ctx.fillStyle = col; ctx.fillRect(OX + x * C + 1, OY + y * C + 1, C - 1, C - 1); ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.fillRect(OX + x * C + 1, OY + y * C + 1, C - 1, 2); };
      grid.forEach((r, y) => r.forEach((col, x) => col && cell(x, y, col)));
      if (piece && !over) {
        let gy = piece.y; while (fits(piece.cells, piece.x, gy + 1)) gy++;
        ctx.globalAlpha = 0.22; for (const [cx, cy] of piece.cells) if (gy + cy >= 0) cell(piece.x + cx, gy + cy, piece.color); ctx.globalAlpha = 1;
        for (const [cx, cy] of piece.cells) if (piece.y + cy >= 0) cell(piece.x + cx, piece.y + cy, piece.color);
      }
      ctx.fillStyle = "#d8def0"; ctx.font = "bold 10px monospace"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText("BLOCK DROP", 160, 24); ctx.fillText(`SCORE ${String(score).padStart(5, "0")}`, 160, 48); ctx.fillText(`ROWS  ${String(lines).padStart(5, "0")}`, 160, 62); ctx.fillText(`BEST  ${String(best).padStart(5, "0")}`, 160, 76);
      ctx.fillText("NEXT", 160, 100);
      for (const [cx, cy] of SHAPES[next].cells) { ctx.fillStyle = SHAPES[next].color; ctx.fillRect(162 + cx * C, 110 + cy * C, C - 1, C - 1); }
      ctx.fillStyle = "#8f9bbd"; ctx.font = "9px monospace"; ctx.fillText("← → move   ↑ turn", 160, 160); ctx.fillText("↓ faster   space drop", 160, 172); ctx.fillText("esc exit", 160, 184);
      if (!started) { ctx.fillStyle = "rgba(10,12,20,.78)"; ctx.fillRect(OX, OY + 70, GW * C, 40); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.font = "bold 10px monospace"; ctx.fillText(over ? "STACKED OUT" : "PRESS A KEY", OX + GW * C / 2, OY + 84); ctx.fillText(over ? "press a key" : "to start", OX + GW * C / 2, OY + 98); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} width={320} height={200} className="game-canvas" />;
}
