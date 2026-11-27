"use client";
import { useEffect, useRef } from "react";
import { subscribeKeys } from "@/lib/keybus";

/** Crypt Run: an original top-down dungeon crawl. Find the key, open the gate, reach the stairs.
 *  Nests keep hatching slimes until you destroy them. Arrows move, Space throws a spark the way you face. */
const LEVELS = [
  ["####################", "#@...#.......#....>#", "#.##.#.#####.####D##", "#.#..........#.....#", "#.#.####.###.#####.#", "#...#..N...#.......#", "###.#.####.#.#####.#", "#...#....#.#.....#.#", "#.######.#.#####.#.#", "#..P.....#...K...#P#", "####################"],
  ["####################", "#@.#.....N...#....P#", "#..#.#######.#.###.#", "#.##.#.....#.#...#.#", "#....#.###.#.###.#.#", "####.#.#K#.#.....#.#", "#....#.#.#.#####.#.#", "#.####.#.#.......#.#", "#......#.#######D###", "#.####...N.....#..>#", "####################"],
  ["####################", "#@....#...N..#...K.#", "#.###.#.####.#.###.#", "#.#P#.#....#.#.#...#", "#.#.#.####.#.#.#.###", "#.#........#...#...#", "#.########.#######.#", "#....N...#.........#", "####.###.#########D#", "#P.......N.......#>#", "####################"],
];
const T = 16, OY = 24, W = 20, H = 11;
type V = [number, number];
const DIRS: Record<string, V> = { ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0] };

export function CryptRun({ active, onEvent }: { active: boolean; onEvent?: (e: { type: "level"; index: number } | { type: "win"; score: number } | { type: "nest"; total: number }) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const held = useRef<string[]>([]);
  const fire = useRef(false);
  const any = useRef(false);
  const cb = useRef(onEvent); cb.current = onEvent;
  useEffect(() => {
    if (!active) return;
    return subscribeKeys((e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (e.kind === "up") { held.current = held.current.filter((x) => x !== k); return; }
      any.current = true;
      if (DIRS[k] && !held.current.includes(k)) held.current.push(k);
      if (k === " " || k === "Enter") fire.current = true;
    });
  }, [active]);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    let g: string[][] = [], px = 1, py = 1, face: V = [1, 0], hp = 5, key = false, lvl = 0, score = 0, best = 0, nestsDown = 0, moveCd = 0, hurtCd = 0, state: "ready" | "play" | "over" | "won" = "ready", last = performance.now(), raf = 0, time = 0;
    let slimes: { x: number; y: number; cd: number }[] = [], nests: { x: number; y: number; hp: number; cd: number }[] = [], sparks: { x: number; y: number; d: V; cd: number }[] = [];
    const load = (i: number) => {
      g = LEVELS[i].map((r) => [...r]); slimes = []; nests = []; sparks = []; key = false;
      g.forEach((r, y) => r.forEach((ch, x) => { if (ch === "@") { px = x; py = y; r[x] = "."; } if (ch === "N") { nests.push({ x, y, hp: 3, cd: 1.5 }); } }));
    };
    const reset = () => { lvl = 0; hp = 5; score = 0; nestsDown = 0; load(0); state = "ready"; any.current = false; };
    const solid = (x: number, y: number) => { const ch = g[y]?.[x]; return !ch || ch === "#" || ch === "N" || (ch === "D" && !key); };
    reset();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; time += dt;
      if (state !== "play" && any.current) { if (state === "over" || state === "won") reset(); else state = "play"; any.current = false; fire.current = false; }
      if (state === "play") {
        moveCd -= dt; hurtCd -= dt;
        const k = held.current[held.current.length - 1];
        if (k && moveCd <= 0) { const d = DIRS[k]; face = d; if (!solid(px + d[0], py + d[1])) { px += d[0]; py += d[1]; } moveCd = 0.12; }
        const ch = g[py][px];
        if (ch === "K") { key = true; g[py][px] = "."; score += 100; }
        if (ch === "P") { hp = Math.min(5, hp + 2); g[py][px] = "."; score += 25; }
        if (ch === "D" && key) g[py][px] = ".";
        if (ch === ">") { score += 500; cb.current?.({ type: "level", index: lvl }); if (lvl + 1 >= LEVELS.length) { state = "won"; best = Math.max(best, score); cb.current?.({ type: "win", score }); } else { lvl++; load(lvl); } }
        if (fire.current) { fire.current = false; if (sparks.length < 3) sparks.push({ x: px, y: py, d: face, cd: 0 }); }
        for (const s of sparks) { s.cd -= dt; if (s.cd <= 0) { s.cd = 0.05; s.x += s.d[0]; s.y += s.d[1]; } }
        sparks = sparks.filter((s) => {
          const n = nests.find((q) => q.x === s.x && q.y === s.y);
          if (n) { n.hp--; if (n.hp <= 0) { g[n.y][n.x] = "."; nests = nests.filter((q) => q !== n); score += 150; nestsDown++; cb.current?.({ type: "nest", total: nestsDown }); } return false; }
          const i = slimes.findIndex((q) => q.x === s.x && q.y === s.y);
          if (i >= 0) { slimes.splice(i, 1); score += 30; return false; }
          return g[s.y]?.[s.x] !== "#" && g[s.y]?.[s.x] !== "D" && g[s.y]?.[s.x] !== undefined;
        });
        for (const n of nests) { n.cd -= dt; if (n.cd <= 0 && slimes.length < 7) { n.cd = 3.2; const spot = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as V[]).map(([dx, dy]) => [n.x + dx, n.y + dy] as V).find(([x, y]) => !solid(x, y) && !slimes.some((q) => q.x === x && q.y === y)); if (spot) slimes.push({ x: spot[0], y: spot[1], cd: 0.6 }); } }
        for (const s of slimes) {
          s.cd -= dt; if (s.cd > 0) continue; s.cd = 0.42 - lvl * 0.04;
          const opts = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as V[]).filter(([dx, dy]) => !solid(s.x + dx, s.y + dy) && g[s.y + dy][s.x + dx] !== "D" && !slimes.some((q) => q !== s && q.x === s.x + dx && q.y === s.y + dy));
          if (!opts.length) continue;
          const near = Math.abs(s.x - px) + Math.abs(s.y - py) < 9 && Math.random() > 0.2;
          const d = near ? opts.reduce((a, o) => (Math.abs(s.x + o[0] - px) + Math.abs(s.y + o[1] - py) < Math.abs(s.x + a[0] - px) + Math.abs(s.y + a[1] - py) ? o : a)) : opts[(Math.random() * opts.length) | 0];
          s.x += d[0]; s.y += d[1];
        }
        if (hurtCd <= 0 && slimes.some((s) => s.x === px && s.y === py)) { hp--; hurtCd = 0.9; if (hp <= 0) { state = "over"; best = Math.max(best, score); any.current = false; } }
      }
      ctx.fillStyle = "#0d0b12"; ctx.fillRect(0, 0, 320, 200);
      g.forEach((r, y) => r.forEach((ch, x) => {
        const X = x * T, Y = OY + y * T;
        ctx.fillStyle = (x + y) % 2 ? "#1c1826" : "#211c2d"; ctx.fillRect(X, Y, T, T);
        if (ch === "#") { ctx.fillStyle = "#4a4060"; ctx.fillRect(X, Y, T, T); ctx.fillStyle = "#5d5278"; ctx.fillRect(X + 1, Y + 1, T - 2, 6); ctx.fillRect(X + 1, Y + 9, 6, 6); ctx.fillRect(X + 9, Y + 9, 6, 6); }
        if (ch === "D") { ctx.fillStyle = "#8a5a2a"; ctx.fillRect(X + 1, Y, T - 2, T); ctx.fillStyle = "#d9b24a"; ctx.fillRect(X + 10, Y + 7, 3, 3); }
        if (ch === "K") { ctx.fillStyle = "#ffd76a"; ctx.beginPath(); ctx.arc(X + 5, Y + 8, 3, 0, 7); ctx.fill(); ctx.fillRect(X + 7, Y + 7, 7, 2); ctx.fillRect(X + 11, Y + 9, 2, 3); }
        if (ch === "P") { ctx.fillStyle = "#e2506a"; ctx.fillRect(X + 5, Y + 6, 6, 7); ctx.fillStyle = "#fff"; ctx.fillRect(X + 6, Y + 3, 4, 3); }
        if (ch === ">") { ctx.fillStyle = "#7fe0a0"; for (let i = 0; i < 4; i++) ctx.fillRect(X + 2 + i * 3, Y + 12 - i * 3, 12 - i * 3, 2); }
        if (ch === "N") { ctx.fillStyle = "#3b6b2c"; ctx.beginPath(); ctx.arc(X + 8, Y + 9, 7, 0, 7); ctx.fill(); ctx.fillStyle = "#9be06a"; ctx.beginPath(); ctx.arc(X + 8, Y + 9, 3 + Math.sin(time * 5 + x) * 1.2, 0, 7); ctx.fill(); }
      }));
      for (const s of slimes) { const X = s.x * T + 8, Y = OY + s.y * T + 9, sq = Math.sin(time * 8 + s.x) * 1.2; ctx.fillStyle = "#7fd14a"; ctx.beginPath(); ctx.ellipse(X, Y + 1, 6 + sq, 5 - sq, 0, 0, 7); ctx.fill(); ctx.fillStyle = "#12200a"; ctx.fillRect(X - 3, Y - 1, 2, 2); ctx.fillRect(X + 1, Y - 1, 2, 2); }
      for (const s of sparks) { ctx.fillStyle = "#ffe98a"; ctx.fillRect(s.x * T + 6, OY + s.y * T + 6, 4, 4); ctx.fillStyle = "#fff"; ctx.fillRect(s.x * T + 7, OY + s.y * T + 7, 2, 2); }
      if (hurtCd <= 0 || Math.sin(time * 40) > 0) { const X = px * T, Y = OY + py * T; ctx.fillStyle = "#5a8de0"; ctx.fillRect(X + 4, Y + 7, 8, 7); ctx.fillStyle = "#f1c9a0"; ctx.fillRect(X + 5, Y + 2, 6, 5); ctx.fillStyle = "#c9a23a"; ctx.fillRect(X + 4, Y + 1, 8, 2); ctx.fillStyle = "#ffe98a"; ctx.fillRect(X + 7 + face[0] * 6, Y + 9 + face[1] * 6, 2, 2); }
      ctx.fillStyle = "#e6def5"; ctx.font = "bold 10px monospace"; ctx.textAlign = "left"; ctx.textBaseline = "middle";
      ctx.fillText(`CRYPT RUN  ${String(score).padStart(5, "0")}  FLOOR ${lvl + 1}/${LEVELS.length}  ${"♥".repeat(Math.max(0, hp))}${key ? "  KEY" : ""}`, 6, 12);
      if (state !== "play") { ctx.fillStyle = "rgba(8,6,14,.82)"; ctx.fillRect(40, 86, 240, 46); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.fillText(state === "won" ? `YOU ESCAPED!  SCORE ${score}` : state === "over" ? "THE CRYPT KEEPS YOU. PRESS A KEY" : "PRESS A KEY TO ENTER", 160, 98); ctx.fillText("arrows move · space throws a spark", 160, 111); ctx.fillText("find the key, reach the stairs · esc = exit", 160, 123); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} width={320} height={200} className="game-canvas" />;
}
