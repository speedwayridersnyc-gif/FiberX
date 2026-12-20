"use client";
import { useEffect, useRef } from "react";
import { subscribeKeys } from "@/lib/keybus";

/**
 * Girder Rush: an original construction-site climbing game. Rivet, a site worker in a yellow hard hat, climbs
 * ladders up five steel girders while Foreman Bolt, a runaway crane robot, rolls oil drums down at him.
 * Hop the drums and ring the bell at the top to clear the level. Every level the drums roll a little faster.
 */
const W = 320, H = 200;
/** Girders from the bottom (0) to the top (4): height at the middle, the way drums roll, and where each girder starts and ends. */
const BASE = [184, 148, 112, 76, 40];
const ROLL = [1, -1, 1, -1, 1];
const SPAN: [number, number][] = [[0, 320], [32, 320], [0, 288], [32, 320], [0, 288]];
const SLOPE = 0.045;
/** `lo` is the girder the ladder climbs up from. */
const LADDERS = [
  { lo: 0, x: 240 }, { lo: 0, x: 110 }, { lo: 1, x: 64 }, { lo: 1, x: 190 },
  { lo: 2, x: 250 }, { lo: 2, x: 120 }, { lo: 3, x: 90 }, { lo: 3, x: 200 },
];
const BELL_X = 250;
const TOP = 4;
const fy = (f: number, x: number) => BASE[f] + ROLL[f] * SLOPE * (x - 160);
const inSpan = (f: number, x: number, pad = 0) => x >= SPAN[f][0] - pad && x <= SPAN[f][1] + pad;

type Drum = { x: number; y: number; f: number; dir: number; vy: number; mode: "roll" | "fall" | "ladder"; ang: number; hopped: boolean; target: number; seen: number[] };
type Man = { x: number; y: number; f: number; vx: number; vy: number; mode: "ground" | "air" | "climb"; face: number; lad: number; walk: number };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; c: string };

export function GirderRush({ active, onEvent }: { active: boolean; onEvent?: (e: { type: "clear"; level: number } | { type: "over"; score: number }) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const keys = useRef<string[]>([]);
  const held = useRef(new Set<string>());
  const cb = useRef(onEvent); cb.current = onEvent;
  useEffect(() => {
    if (!active) { held.current.clear(); return; }
    return subscribeKeys((e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (e.kind === "up") { held.current.delete(k); return; }
      if (!held.current.has(k)) keys.current.push(k);
      held.current.add(k);
    });
  }, [active]);
  useEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    const windows = Array.from({ length: 46 }, () => [Math.random() * W, 8 + Math.random() * 150, Math.random()] as const);
    const newMan = (): Man => ({ x: 24, y: fy(0, 24), f: 0, vx: 0, vy: 0, mode: "ground", face: 1, lad: -1, walk: 0 });
    let man = newMan();
    let drums: Drum[] = [], sparks: Spark[] = [];
    let score = 0, best = 0, lives = 3, level = 1, elapsed = 0, spawn = 1.2, throwT = 0, dead = 0, ring = 0, banner = 0;
    let started = false, over = false, last = performance.now(), raf = 0;
    const speed = () => Math.min(82, 36 + level * 6);
    const burst = (x: number, y: number, n: number, c: string) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 20 + Math.random() * 50; sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, life: 0.5 + Math.random() * 0.4, c }); } };
    const startLevel = () => { man = newMan(); drums = []; elapsed = 0; spawn = 1.2; throwT = 0; dead = 0; banner = 1.5; };
    const reset = () => { score = 0; lives = 3; level = 1; over = false; sparks = []; ring = 0; startLevel(); keys.current = []; };
    const bonus = () => Math.max(0, 2000 - Math.floor(elapsed * 25 / 10) * 10);
    const nearLadder = (f: number, x: number, up: boolean) => LADDERS.findIndex((l) => (up ? l.lo === f : l.lo === f - 1) && Math.abs(l.x - x) < 6);
    const hurt = () => {
      if (dead > 0) return;
      dead = 1.3; lives--; burst(man.x, man.y - 6, 22, "#ffd28a");
    };
    reset();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const h = held.current;
      const jumpKeys = new Set([" ", "Enter", "j"]);
      let jump = false;
      for (const k of keys.current.splice(0)) {
        if (!started) { if (over) reset(); started = true; continue; }
        if (jumpKeys.has(k)) jump = true;
      }
      const L = h.has("ArrowLeft") || h.has("a"), R = h.has("ArrowRight") || h.has("d");
      const U = h.has("ArrowUp") || h.has("w"), D = h.has("ArrowDown") || h.has("s");
      const live = started && !over;
      if (live) {
        const wasRinging = ring > 0;
        banner = Math.max(0, banner - dt); ring = Math.max(0, ring - dt); throwT = Math.max(0, throwT - dt);
        if (wasRinging && ring <= 0) { level++; cb.current?.({ type: "clear", level: level - 1 }); startLevel(); }
        else if (ring > 0) { /* the bell is ringing: everything holds still for a moment */ }
        else if (dead > 0) {
          dead -= dt;
          if (dead <= 0) {
            if (lives <= 0) { over = true; started = false; best = Math.max(best, score); cb.current?.({ type: "over", score }); }
            else { man = newMan(); drums = []; spawn = 1.2; }
          }
        } else {
          elapsed += dt;
          // --- Rivet
          const m = man;
          if (m.mode === "ground") {
            const dx = (R ? 1 : 0) - (L ? 1 : 0);
            if (dx) { m.face = dx; m.walk += dt * 9; m.x = Math.max(4, Math.min(W - 4, m.x + dx * 56 * dt)); }
            m.y = fy(m.f, m.x);
            if (!inSpan(m.f, m.x, 2)) { m.mode = "air"; m.vx = dx * 20; m.vy = 0; }
            else if (jump) { m.mode = "air"; m.vx = dx * 56; m.vy = -150; }
            else if (U) { const i = nearLadder(m.f, m.x, true); if (i >= 0) { m.mode = "climb"; m.lad = i; m.x = LADDERS[i].x; } }
            else if (D) { const i = nearLadder(m.f, m.x, false); if (i >= 0) { m.mode = "climb"; m.lad = i; m.x = LADDERS[i].x; m.f = LADDERS[i].lo; m.y = fy(m.f + 1, m.x) + 1; } }
          } else if (m.mode === "climb") {
            const l = LADDERS[m.lad], top = fy(l.lo + 1, l.x), bot = fy(l.lo, l.x);
            const dy = (D ? 1 : 0) - (U ? 1 : 0);
            if (dy) m.walk += dt * 8;
            m.y += dy * 42 * dt;
            if (m.y <= top) { m.mode = "ground"; m.f = l.lo + 1; m.y = top; }
            else if (m.y >= bot) { m.mode = "ground"; m.f = l.lo; m.y = bot; }
          } else {
            const px = m.x, py = m.y;
            m.x = Math.max(4, Math.min(W - 4, m.x + m.vx * dt)); m.vy += 450 * dt; m.y += m.vy * dt;
            if (m.vy > 0) for (let i = TOP; i >= 0; i--) {
              if (inSpan(i, m.x, 1) && py <= fy(i, px) + 1.5 && m.y >= fy(i, m.x)) { m.mode = "ground"; m.f = i; m.y = fy(i, m.x); m.vy = 0; break; }
            }
            if (m.y > H + 30) { m.mode = "ground"; m.f = 0; m.x = Math.max(4, Math.min(W - 4, m.x)); m.y = fy(0, m.x); }
          }
          // --- the bell on the top girder
          if (m.mode === "ground" && m.f === TOP && Math.abs(m.x - BELL_X) < 8) {
            score += 500 + bonus(); ring = 1.4; burst(BELL_X, fy(TOP, BELL_X) - 10, 26, "#ffe08a");
          }
          // --- the Foreman rolls drums
          spawn -= dt;
          if (spawn <= 0) { drums.push({ x: 44, y: fy(TOP, 44) - 4, f: TOP, dir: 1, vy: 0, mode: "roll", ang: 0, hopped: false, target: TOP, seen: [] }); spawn = Math.max(0.9, 2.5 - level * 0.22) + Math.random() * 0.7; throwT = 0.35; }
          // --- drums
          const sp = speed();
          for (const b of drums) {
            if (b.mode === "roll") {
              const px = b.x; b.x += b.dir * sp * dt; b.ang += b.dir * sp * dt / 4; b.y = fy(b.f, b.x) - 4;
              if (b.f > 0) LADDERS.forEach((l, i) => {
                if (l.lo === b.f - 1 && !b.seen.includes(i) && (px - l.x) * (b.x - l.x) <= 0) { b.seen.push(i); if (Math.random() < 0.28) { b.mode = "ladder"; b.x = l.x; b.target = b.f - 1; } }
              });
              if (b.mode === "roll" && !inSpan(b.f, b.x)) { b.mode = "fall"; b.target = b.f - 1; b.vy = 0; }
            } else if (b.mode === "fall") {
              b.x += b.dir * sp * 0.35 * dt; b.vy += 330 * dt; b.y += b.vy * dt; b.ang += b.dir * dt * 6;
              if (b.target >= 0 && inSpan(b.target, b.x) && b.vy > 0 && b.y >= fy(b.target, b.x) - 4) { b.f = b.target; b.mode = "roll"; b.dir = ROLL[b.f]; b.vy = 0; b.seen = []; b.y = fy(b.f, b.x) - 4; }
            } else {
              b.y += 78 * dt;
              if (b.y >= fy(b.target, b.x) - 4) { b.f = b.target; b.mode = "roll"; b.dir = ROLL[b.f]; b.seen = []; b.y = fy(b.f, b.x) - 4; }
            }
            // collision with Rivet, or a clean hop over the drum
            const dx = Math.abs(b.x - m.x);
            if (dx < 6.5 && b.y + 4 > m.y - 13 && b.y - 4 < m.y - 1) hurt();
            else if (dx < 5 && m.mode === "air" && !b.hopped && b.mode === "roll" && m.y < b.y - 5) { b.hopped = true; score += 100; burst(b.x, b.y - 6, 4, "#fff4b0"); }
          }
          drums = drums.filter((b) => b.x > -8 && b.x < W + 8 && b.y < H + 12);
        }
      }
      for (const s of sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 120 * dt; s.life -= dt; }
      sparks = sparks.filter((s) => s.life > 0);
      // ---------------- draw
      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#0a0f20"); bg.addColorStop(1, "#1a2140");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      for (const [x, y, b] of windows) { ctx.fillStyle = b > 0.7 ? "rgba(255,214,120,.35)" : "rgba(120,150,220,.14)"; ctx.fillRect(x, y, 3, 4); }
      // ladders
      ctx.strokeStyle = "#5fd0e8"; ctx.lineWidth = 1;
      for (const l of LADDERS) {
        const top = fy(l.lo + 1, l.x), bot = fy(l.lo, l.x);
        ctx.beginPath(); ctx.moveTo(l.x - 3, top); ctx.lineTo(l.x - 3, bot); ctx.moveTo(l.x + 3, top); ctx.lineTo(l.x + 3, bot);
        for (let y = top + 4; y < bot; y += 5) { ctx.moveTo(l.x - 3, y); ctx.lineTo(l.x + 3, y); }
        ctx.stroke();
      }
      // girders
      for (let f = 0; f <= TOP; f++) {
        const [a, z] = SPAN[f];
        ctx.fillStyle = "#c2502a"; ctx.beginPath(); ctx.moveTo(a, fy(f, a)); ctx.lineTo(z, fy(f, z)); ctx.lineTo(z, fy(f, z) + 6); ctx.lineTo(a, fy(f, a) + 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#e8814f"; ctx.beginPath(); ctx.moveTo(a, fy(f, a)); ctx.lineTo(z, fy(f, z)); ctx.lineTo(z, fy(f, z) + 1.4); ctx.lineTo(a, fy(f, a) + 1.4); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "#7d2f14"; ctx.lineWidth = 1; ctx.beginPath();
        for (let x = a; x < z; x += 10) { ctx.moveTo(x, fy(f, x) + 6); ctx.lineTo(x + 5, fy(f, x + 5) + 2); ctx.lineTo(x + 10, fy(f, x + 10) + 6); }
        ctx.stroke();
        ctx.fillStyle = "#ffd9a8"; for (let x = a + 4; x < z; x += 12) ctx.fillRect(x, fy(f, x) + 2, 1.5, 1.5);
      }
      // the bell
      const bx = BELL_X, by = fy(TOP, bx);
      ctx.fillStyle = ring > 0 && Math.floor(now / 80) % 2 ? "#fff3b8" : "#f2c14e";
      ctx.beginPath(); ctx.moveTo(bx - 7, by - 2); ctx.quadraticCurveTo(bx - 7, by - 14, bx, by - 15); ctx.quadraticCurveTo(bx + 7, by - 14, bx + 7, by - 2); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#b58a1f"; ctx.fillRect(bx - 8, by - 3, 16, 2); ctx.fillRect(bx - 1, by - 18, 2, 4);
      // Foreman Bolt
      const fx = 22, fyy = fy(TOP, fx);
      ctx.fillStyle = "#7c869c"; ctx.fillRect(fx - 8, fyy - 19, 16, 17); ctx.fillStyle = "#9aa5bd"; ctx.fillRect(fx - 8, fyy - 19, 16, 3);
      ctx.fillStyle = "#6a7389"; ctx.fillRect(fx - 6, fyy - 28, 12, 9);
      ctx.fillStyle = Math.floor(now / 300) % 2 ? "#ff5a4a" : "#ff9a8a"; ctx.fillRect(fx - 3, fyy - 25, 3, 3); ctx.fillRect(fx + 1, fyy - 25, 3, 3);
      ctx.fillStyle = "#6a7389"; ctx.fillRect(fx - 1, fyy - 33, 2, 5); ctx.fillStyle = "#ff5a4a"; ctx.fillRect(fx - 2, fyy - 35, 4, 3);
      ctx.fillStyle = "#555e72"; ctx.fillRect(fx - 11, fyy - 15, 3, 10); ctx.fillRect(fx + 8, throwT > 0 ? fyy - 22 : fyy - 15, 3, throwT > 0 ? 14 : 10);
      ctx.fillStyle = "#3d4558"; ctx.fillRect(fx - 7, fyy - 2, 5, 2); ctx.fillRect(fx + 2, fyy - 2, 5, 2);
      ctx.fillStyle = "#8a5a2b"; ctx.fillRect(1, fyy - 8, 8, 8); ctx.fillRect(2, fyy - 16, 8, 8); ctx.fillStyle = "#3b2410"; ctx.fillRect(1, fyy - 5, 8, 1); ctx.fillRect(2, fyy - 13, 8, 1);
      // drums
      for (const b of drums) {
        ctx.fillStyle = "#8a5a2b"; ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, 6.29); ctx.fill();
        ctx.strokeStyle = "#3b2410"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, 6.29); ctx.moveTo(b.x - Math.cos(b.ang) * 4, b.y - Math.sin(b.ang) * 4); ctx.lineTo(b.x + Math.cos(b.ang) * 4, b.y + Math.sin(b.ang) * 4); ctx.stroke();
      }
      // Rivet
      if (!over && (dead <= 0 || Math.floor(now / 90) % 2)) {
        const m = man, x = Math.round(m.x), y = Math.round(m.y), step = Math.floor(m.walk) % 2;
        const climb = m.mode === "climb";
        ctx.fillStyle = "#2d5fd0"; ctx.fillRect(x - 3, y - 5, 2, 5 - (step && !climb ? 1 : 0)); ctx.fillRect(x + 1, y - 5, 2, 5 - (!step && !climb ? 1 : 0));
        ctx.fillStyle = "#2d5fd0"; ctx.fillRect(x - 3, y - 8, 6, 4);
        ctx.fillStyle = "#ff9a3c"; ctx.fillRect(x - 3, y - 11, 6, 4);
        ctx.fillRect(climb ? x - 5 : x + (m.face > 0 ? 3 : -5), climb ? y - (step ? 13 : 9) : y - 10, 2, 4);
        ctx.fillRect(climb ? x + 3 : x + (m.face > 0 ? -5 : 3), climb ? y - (step ? 9 : 13) : y - 10, 2, 4);
        ctx.fillStyle = "#f3c9a0"; ctx.fillRect(x - 2, y - 14, 4, 3);
        ctx.fillStyle = "#ffd21f"; ctx.fillRect(x - 3, y - 17, 6, 3); ctx.fillRect(x - 4, y - 15, 8, 1);
        if (!climb) { ctx.fillStyle = "#222"; ctx.fillRect(x + (m.face > 0 ? 1 : -2), y - 13, 1, 1); }
      }
      for (const s of sparks) { ctx.globalAlpha = Math.max(0, Math.min(1, s.life * 2)); ctx.fillStyle = s.c; ctx.fillRect(s.x, s.y, 1.5, 1.5); } ctx.globalAlpha = 1;
      // HUD
      ctx.fillStyle = "#d8def0"; ctx.font = "bold 9px monospace"; ctx.textBaseline = "top"; ctx.textAlign = "left";
      ctx.fillText(`GIRDER RUSH  ${String(score).padStart(6, "0")}`, 6, 4);
      ctx.textAlign = "center"; ctx.fillStyle = "#ffd28a"; ctx.fillText(`BONUS ${String(bonus()).padStart(4, "0")}`, W / 2 + 10, 4);
      ctx.textAlign = "right"; ctx.fillStyle = "#d8def0"; ctx.fillText(`LVL ${level}  ${"♥".repeat(Math.max(0, lives))}`, W - 6, 4);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (started && banner > 0 && ring <= 0) { ctx.fillStyle = "#ffd28a"; ctx.font = "bold 12px monospace"; ctx.fillText(`LEVEL ${level}`, W / 2, H / 2 - 40); }
      if (ring > 0) { ctx.fillStyle = "#fff3b8"; ctx.font = "bold 13px monospace"; ctx.fillText("DING! LEVEL CLEAR", W / 2, H / 2 - 40); }
      if (!started) {
        ctx.fillStyle = "rgba(5,7,15,.78)"; ctx.fillRect(W / 2 - 112, H / 2 - 36, 224, 76);
        ctx.fillStyle = "#fff"; ctx.font = "bold 12px monospace"; ctx.fillText(over ? "SHIFT OVER" : "GIRDER RUSH", W / 2, H / 2 - 22);
        ctx.font = "9px monospace"; ctx.fillStyle = "#aeb9d8";
        ctx.fillText(over ? `score ${score}   best ${best}` : "← → walk   ↑ ↓ climb   space jump", W / 2, H / 2 - 5);
        ctx.fillText(over ? "press a key to climb again" : "hop the drums, ring the bell on top", W / 2, H / 2 + 10);
        ctx.fillText(over ? "" : "press a key to start", W / 2, H / 2 + 25);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} width={W} height={H} className="game-canvas" />;
}
