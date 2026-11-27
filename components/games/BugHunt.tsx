"use client";
import { useEffect, useRef } from "react";
import { subscribeKeys } from "@/lib/keybus";

/** Bug Hunt: an original maze chase. The night guard gathers every floppy disk while software bugs roam the halls.
 *  A can of bug spray turns the tables for a few seconds. */
const MAP = [
  "####################",
  "#o......#..#......o#",
  "#.##.##.#..#.##.##.#",
  "#..................#",
  "#.##.#.######.#.##.#",
  "#....#...##...#....#",
  "####.###.##.###.####",
  "#........  ........#",
  "#.##.#.######.#.##.#",
  "#o...#........#...o#",
  "####################",
];
const T = 16, OY = 24, W = 20, H = 11;
type V = [number, number];
const DIRS: Record<string, V> = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };

export function BugHunt({ active, onEvent }: { active: boolean; onEvent?: (e: { type: "clear"; level: number } | { type: "squash"; total: number } | { type: "over"; score: number }) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const want = useRef<V | null>(null);
  const go = useRef(false);
  const cb = useRef(onEvent); cb.current = onEvent;
  useEffect(() => {
    if (!active) return;
    return subscribeKeys((e) => { if (e.kind !== "down") return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (DIRS[k]) { want.current = DIRS[k]; go.current = true; } if (k === " " || k === "Enter") go.current = true; });
  }, [active]);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    const wall = (x: number, y: number) => MAP[y]?.[x] === "#" || x < 0 || y < 0 || x >= W || y >= H;
    type Mover = { x: number; y: number; d: V; t: number; home: V; col: string };
    let dots = new Set<string>(), sprays = new Set<string>(), p: Mover, bugs: Mover[] = [], score = 0, best = 0, lives = 3, level = 1, spray = 0, squashed = 0, state: "ready" | "play" | "dead" | "over" = "ready", pause = 0, last = performance.now(), raf = 0, time = 0;
    const fill = () => { dots = new Set(); sprays = new Set(); MAP.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === ".") dots.add(`${x},${y}`); if (ch === "o") sprays.add(`${x},${y}`); })); };
    const place = () => { p = { x: 9, y: 7, d: [0, 0], t: 0, home: [9, 7], col: "" }; bugs = ([[9, 3, "#e2725b"], [10, 3, "#7fc8a9"], [10, 9, "#c58be0"]] as [number, number, string][]).map(([x, y, col]) => ({ x, y, d: [0, 0] as V, t: 0, home: [x, y] as V, col })); want.current = null; spray = 0; };
    const reset = () => { score = 0; lives = 3; level = 1; squashed = 0; fill(); place(); state = "ready"; go.current = false; };
    reset();
    const step = (m: Mover, speed: number, dt: number, choose: () => V) => {
      if (m.d[0] === 0 && m.d[1] === 0) { m.d = choose(); m.t = 0; if (m.d[0] === 0 && m.d[1] === 0) return; }
      m.t += dt * speed;
      while (m.t >= 1) { m.t -= 1; m.x += m.d[0]; m.y += m.d[1]; const nd = choose(); m.d = nd; if (nd[0] === 0 && nd[1] === 0) { m.t = 0; break; } }
    };
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
      if (state === "ready" && go.current) state = "play";
      if (state === "over" && go.current) reset();
      if (state === "dead") { pause -= dt; if (pause <= 0) { if (lives <= 0) { state = "over"; best = Math.max(best, score); go.current = false; cb.current?.({ type: "over", score }); } else { place(); state = "ready"; go.current = false; } } }
      if (state === "play") {
        spray = Math.max(0, spray - dt);
        step(p, 6.2, dt, () => { const w = want.current; if (w && !wall(p.x + w[0], p.y + w[1])) return w; return wall(p.x + p.d[0], p.y + p.d[1]) ? [0, 0] : p.d; });
        const here = `${p.x},${p.y}`;
        if (dots.delete(here)) score += 10;
        if (sprays.delete(here)) { score += 50; spray = 6; }
        bugs.forEach((b, i) => step(b, (spray > 0 ? 2.6 : 3.6 + level * 0.25) + i * 0.2, dt, () => {
          const opts = (Object.values(DIRS).slice(0, 8).filter((_, k) => k % 2 === 0) as V[]).filter((d) => !wall(b.x + d[0], b.y + d[1]) && !(d[0] === -b.d[0] && d[1] === -b.d[1] && (b.d[0] || b.d[1])));
          if (!opts.length) return [-b.d[0], -b.d[1]] as V;
          const tx = i === 2 ? p.x + p.d[0] * 3 : p.x, ty = i === 2 ? p.y + p.d[1] * 3 : p.y;
          const dist = (d: V) => Math.abs(b.x + d[0] - tx) + Math.abs(b.y + d[1] - ty);
          if (Math.random() < (i === 1 ? 0.45 : 0.18)) return opts[(Math.random() * opts.length) | 0];
          return opts.reduce((a, d) => ((spray > 0 ? dist(d) > dist(a) : dist(d) < dist(a)) ? d : a));
        }));
        const px = p.x + p.d[0] * p.t, py = p.y + p.d[1] * p.t;
        for (const b of bugs) {
          const bx = b.x + b.d[0] * b.t, by = b.y + b.d[1] * b.t;
          if (Math.abs(bx - px) + Math.abs(by - py) < 0.7) {
            if (spray > 0) { score += 200; squashed++; cb.current?.({ type: "squash", total: squashed }); b.x = b.home[0]; b.y = b.home[1]; b.d = [0, 0]; b.t = 0; }
            else { lives--; state = "dead"; pause = 1.1; break; }
          }
        }
        if (dots.size === 0 && state === "play") { cb.current?.({ type: "clear", level }); level++; score += 500; fill(); place(); state = "ready"; go.current = false; }
      }
      ctx.fillStyle = "#0b0f1c"; ctx.fillRect(0, 0, 320, 200);
      MAP.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === "#") { ctx.fillStyle = "#23345e"; ctx.fillRect(x * T, OY + y * T, T, T); ctx.fillStyle = "#34508f"; ctx.fillRect(x * T + 2, OY + y * T + 2, T - 4, T - 4); } }));
      dots.forEach((k) => { const [x, y] = k.split(",").map(Number); ctx.fillStyle = "#e9d9a6"; ctx.fillRect(x * T + 6, OY + y * T + 6, 4, 4); ctx.fillStyle = "#444"; ctx.fillRect(x * T + 7, OY + y * T + 6, 2, 1); });
      sprays.forEach((k) => { const [x, y] = k.split(",").map(Number); if (Math.sin(time * 6) > -0.4) { ctx.fillStyle = "#7fe0ff"; ctx.fillRect(x * T + 5, OY + y * T + 4, 6, 9); ctx.fillStyle = "#fff"; ctx.fillRect(x * T + 6, OY + y * T + 2, 4, 2); } });
      for (const b of bugs) {
        const bx = (b.x + b.d[0] * b.t) * T + 8, by = OY + (b.y + b.d[1] * b.t) * T + 8, scared = spray > 0 && (spray > 1.5 || Math.sin(time * 18) > 0);
        ctx.strokeStyle = scared ? "#9fb4ff" : b.col; ctx.lineWidth = 1; const wig = Math.sin(time * 14 + b.home[0]) * 1.5;
        for (const s of [-1, 1]) for (const o of [-3, 0, 3]) { ctx.beginPath(); ctx.moveTo(bx, by + o); ctx.lineTo(bx + s * 7, by + o + wig * (o ? 1 : -1)); ctx.stroke(); }
        ctx.fillStyle = scared ? "#4a5fd0" : b.col; ctx.beginPath(); ctx.ellipse(bx, by, 4.5, 6, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#0b0f1c"; ctx.fillRect(bx - 2, by - 4, 1.5, 1.5); ctx.fillRect(bx + 0.5, by - 4, 1.5, 1.5);
      }
      if (state !== "dead" || Math.sin(time * 30) > 0) {
        const gx = (p.x + p.d[0] * p.t) * T + 8, gy = OY + (p.y + p.d[1] * p.t) * T + 8, fx = p.d[0] || 1;
        ctx.fillStyle = "rgba(255,240,170,.16)"; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + (p.d[0] || (p.d[1] ? 0 : 1)) * 22 - (p.d[1] ? 9 : 0), gy + p.d[1] * 22 - (p.d[1] ? 0 : 9)); ctx.lineTo(gx + (p.d[0] || (p.d[1] ? 0 : 1)) * 22 + (p.d[1] ? 9 : 0), gy + p.d[1] * 22 + (p.d[1] ? 0 : 9)); ctx.fill();
        ctx.fillStyle = "#2f5fd0"; ctx.fillRect(gx - 4, gy - 1, 8, 7); ctx.fillStyle = "#f1c9a0"; ctx.fillRect(gx - 3, gy - 6, 6, 5); ctx.fillStyle = "#1a2a5a"; ctx.fillRect(gx - 4, gy - 7, 8, 2); ctx.fillRect(gx + (fx > 0 ? 2 : -5), gy - 6, 3, 1); ctx.fillStyle = "#ffd76a"; ctx.fillRect(gx + (fx > 0 ? 4 : -6), gy + 1, 2, 2);
      }
      ctx.fillStyle = "#d8def0"; ctx.font = "bold 10px monospace"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(`BUG HUNT  ${String(score).padStart(5, "0")}  BEST ${String(best).padStart(5, "0")}  HALL ${level}  ${"♥".repeat(Math.max(0, lives))}`, 6, 12);
      if (state === "ready" || state === "over") { ctx.fillStyle = "rgba(8,10,20,.8)"; ctx.fillRect(60, 92, 200, 34); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.fillText(state === "over" ? "THE BUGS WIN. PRESS A KEY" : "PRESS AN ARROW TO START", 160, 103); ctx.fillText("collect every disk · esc = exit", 160, 117); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} width={320} height={200} className="game-canvas" />;
}
