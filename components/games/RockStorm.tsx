"use client";
import { useEffect, useRef } from "react";
import { subscribeKeys } from "@/lib/keybus";

/**
 * Rock Storm: an original space-rock shooter. Turn, thrust and fire to break drifting rocks into smaller pieces;
 * the edges of space wrap around. Clear a wave to start the next. Glowing crystals from broken rocks give a shield.
 */
const W = 320, H = 200;
type Rock = { x: number; y: number; vx: number; vy: number; r: number; a: number; spin: number; pts: number[]; hue: number };
type Shot = { x: number; y: number; vx: number; vy: number; life: number };
type Bit = { x: number; y: number; vx: number; vy: number; life: number; c: string };
type Gem = { x: number; y: number; vx: number; vy: number; life: number };

const wrap = (v: number, m: number) => (v < 0 ? v + m : v >= m ? v - m : v);
const makeRock = (x: number, y: number, r: number, speed: number): Rock => {
  const a = Math.random() * Math.PI * 2, n = 9 + ((Math.random() * 4) | 0);
  return { x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r, a: 0, spin: (Math.random() - 0.5) * 1.6,
    pts: Array.from({ length: n }, () => 0.72 + Math.random() * 0.34), hue: [28, 200, 280, 140][(Math.random() * 4) | 0] };
};

export function RockStorm({ active, onEvent }: { active: boolean; onEvent?: (e: { type: "wave"; wave: number } | { type: "over"; score: number }) => void }) {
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
    const stars = Array.from({ length: 60 }, () => [Math.random() * W, Math.random() * H, Math.random()]);
    let ship = { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2 };
    let rocks: Rock[] = [], shots: Shot[] = [], bits: Bit[] = [], gems: Gem[] = [];
    let score = 0, best = 0, lives = 3, wave = 0, started = false, over = false, safe = 0, shield = 0, cool = 0, banner = 0, last = performance.now(), raf = 0;
    const nextWave = () => {
      wave++; banner = 1.6;
      rocks = Array.from({ length: 2 + wave }, () => {
        let x = 0, y = 0; do { x = Math.random() * W; y = Math.random() * H; } while (Math.hypot(x - ship.x, y - ship.y) < 70);
        return makeRock(x, y, 22, 14 + wave * 3);
      });
      if (wave > 1) cb.current?.({ type: "wave", wave });
    };
    const reset = () => { ship = { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2 }; shots = []; bits = []; gems = []; score = 0; lives = 3; wave = 0; over = false; safe = 2; shield = 0; nextWave(); keys.current = []; };
    const burst = (x: number, y: number, n: number, c: string) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 20 + Math.random() * 60; bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.5, c }); } };
    const breakRock = (i: number) => {
      const r = rocks[i]; rocks.splice(i, 1);
      score += r.r > 15 ? 20 : r.r > 8 ? 50 : 100;
      burst(r.x, r.y, r.r > 15 ? 14 : 8, `hsl(${r.hue} 70% 70%)`);
      if (r.r > 8) for (let k = 0; k < 2; k++) rocks.push({ ...makeRock(r.x, r.y, r.r > 15 ? 12 : 6, 22 + wave * 4 + Math.random() * 14), hue: r.hue });
      else if (Math.random() < 0.12) gems.push({ x: r.x, y: r.y, vx: r.vx * 0.3, vy: r.vy * 0.3, life: 8 });
    };
    const hit = () => {
      if (safe > 0 || shield > 0) return;
      burst(ship.x, ship.y, 24, "#ffd28a"); lives--;
      if (lives <= 0) { over = true; started = false; best = Math.max(best, score); cb.current?.({ type: "over", score }); return; }
      ship = { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2 }; safe = 2.5;
    };
    reset();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const h = held.current;
      for (const k of keys.current.splice(0)) {
        if (!started) { if (over) reset(); started = true; continue; }
        if ((k === " " || k === "Enter" || k === "f") && cool <= 0 && shots.length < 6) {
          shots.push({ x: ship.x + Math.cos(ship.a) * 7, y: ship.y + Math.sin(ship.a) * 7, vx: ship.vx + Math.cos(ship.a) * 170, vy: ship.vy + Math.sin(ship.a) * 170, life: 0.9 }); cool = 0.14;
        }
      }
      const thrust = started && !over && (h.has("ArrowUp") || h.has("w"));
      if (started && !over) {
        if (h.has("ArrowLeft") || h.has("a")) ship.a -= 4.2 * dt;
        if (h.has("ArrowRight") || h.has("d")) ship.a += 4.2 * dt;
        if (thrust) { ship.vx += Math.cos(ship.a) * 120 * dt; ship.vy += Math.sin(ship.a) * 120 * dt; }
        if ((h.has(" ") || h.has("Enter") || h.has("f")) && cool <= 0 && shots.length < 6) {
          shots.push({ x: ship.x + Math.cos(ship.a) * 7, y: ship.y + Math.sin(ship.a) * 7, vx: ship.vx + Math.cos(ship.a) * 170, vy: ship.vy + Math.sin(ship.a) * 170, life: 0.9 }); cool = 0.22;
        }
        const sp = Math.hypot(ship.vx, ship.vy); if (sp > 140) { ship.vx *= 140 / sp; ship.vy *= 140 / sp; }
        ship.vx *= 1 - 0.35 * dt; ship.vy *= 1 - 0.35 * dt;
        ship.x = wrap(ship.x + ship.vx * dt, W); ship.y = wrap(ship.y + ship.vy * dt, H);
        cool -= dt; safe = Math.max(0, safe - dt); shield = Math.max(0, shield - dt); banner = Math.max(0, banner - dt);
      }
      for (const r of rocks) { r.x = wrap(r.x + r.vx * dt, W); r.y = wrap(r.y + r.vy * dt, H); r.a += r.spin * dt; }
      for (const s of shots) { s.x = wrap(s.x + s.vx * dt, W); s.y = wrap(s.y + s.vy * dt, H); s.life -= dt; }
      for (const b of bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt; }
      for (const g of gems) { g.x = wrap(g.x + g.vx * dt, W); g.y = wrap(g.y + g.vy * dt, H); g.life -= dt; }
      shots = shots.filter((s) => s.life > 0); bits = bits.filter((b) => b.life > 0); gems = gems.filter((g) => g.life > 0);
      if (started && !over) {
        for (let si = shots.length - 1; si >= 0; si--) {
          const s = shots[si]; const ri = rocks.findIndex((r) => Math.hypot(r.x - s.x, r.y - s.y) < r.r * 0.9);
          if (ri >= 0) { shots.splice(si, 1); breakRock(ri); }
        }
        for (const r of rocks) if (Math.hypot(r.x - ship.x, r.y - ship.y) < r.r * 0.85 + 4) { hit(); break; }
        gems = gems.filter((g) => { if (Math.hypot(g.x - ship.x, g.y - ship.y) < 9) { shield = 6; score += 150; return false; } return true; });
        if (!rocks.length) nextWave();
      }
      // draw
      ctx.fillStyle = "#05070f"; ctx.fillRect(0, 0, W, H);
      for (const [x, y, b] of stars) { ctx.fillStyle = `rgba(200,215,255,${0.25 + b * 0.5})`; ctx.fillRect(x, y, 1, 1); }
      ctx.lineWidth = 1.2;
      for (const r of rocks) {
        ctx.strokeStyle = `hsl(${r.hue} 70% 68%)`; ctx.fillStyle = `hsla(${r.hue} 50% 30% / .35)`; ctx.beginPath();
        r.pts.forEach((p, i) => { const a = r.a + (i / r.pts.length) * Math.PI * 2; const x = r.x + Math.cos(a) * r.r * p, y = r.y + Math.sin(a) * r.r * p; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }
      for (const g of gems) { const p = 3 + Math.sin(now / 120) * 0.8; ctx.fillStyle = g.life < 2 && Math.floor(now / 120) % 2 ? "#3a8" : "#7ff5c8"; ctx.beginPath(); ctx.moveTo(g.x, g.y - p); ctx.lineTo(g.x + p, g.y); ctx.lineTo(g.x, g.y + p); ctx.lineTo(g.x - p, g.y); ctx.fill(); }
      ctx.fillStyle = "#ffe9a8"; for (const s of shots) ctx.fillRect(s.x - 1, s.y - 1, 2, 2);
      for (const b of bits) { ctx.globalAlpha = Math.max(0, b.life); ctx.fillStyle = b.c; ctx.fillRect(b.x, b.y, 1.5, 1.5); } ctx.globalAlpha = 1;
      if (!over && (safe <= 0 || Math.floor(now / 100) % 2)) {
        const c = Math.cos(ship.a), s = Math.sin(ship.a), pt = (fx: number, fy: number) => [ship.x + c * fx - s * fy, ship.y + s * fx + c * fy];
        ctx.strokeStyle = "#e8f0ff"; ctx.beginPath(); const p = [pt(8, 0), pt(-6, 5), pt(-3, 0), pt(-6, -5)]; p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke();
        if (thrust && Math.floor(now / 60) % 2) { ctx.strokeStyle = "#ff9a4a"; ctx.beginPath(); const f = [pt(-4, 3), pt(-10, 0), pt(-4, -3)]; f.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); }
        if (shield > 0) { ctx.strokeStyle = `rgba(127,245,200,${shield < 1.5 && Math.floor(now / 100) % 2 ? 0.2 : 0.7})`; ctx.beginPath(); ctx.arc(ship.x, ship.y, 11, 0, 6.29); ctx.stroke(); }
      }
      ctx.fillStyle = "#d8def0"; ctx.font = "bold 9px monospace"; ctx.textBaseline = "top"; ctx.textAlign = "left";
      ctx.fillText(`ROCK STORM  ${String(score).padStart(5, "0")}`, 6, 5);
      ctx.textAlign = "right"; ctx.fillText(`WAVE ${wave}  ${"▲".repeat(Math.max(0, lives))}`, W - 6, 5);
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      if (started && banner > 0) { ctx.fillStyle = "#ffd28a"; ctx.font = "bold 12px monospace"; ctx.fillText(`WAVE ${wave}`, W / 2, H / 2 - 30); }
      if (!started) {
        ctx.fillStyle = "rgba(5,7,15,.75)"; ctx.fillRect(W / 2 - 100, H / 2 - 34, 200, 68);
        ctx.fillStyle = "#fff"; ctx.font = "bold 12px monospace"; ctx.fillText(over ? "SHIP LOST" : "ROCK STORM", W / 2, H / 2 - 20);
        ctx.font = "9px monospace"; ctx.fillStyle = "#aeb9d8";
        ctx.fillText(over ? `score ${score}   best ${best}` : "← → turn   ↑ thrust   space fire", W / 2, H / 2 - 2);
        ctx.fillText(over ? "press a key to fly again" : "crystals give a shield · press a key", W / 2, H / 2 + 14);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} width={W} height={H} className="game-canvas" />;
}
