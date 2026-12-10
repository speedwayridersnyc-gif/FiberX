/** Pond Hop — original road-and-river crossing. Lanes, sprites and timings are ours. */

export type Dir = "up" | "down" | "left" | "right";
export type LaneKind = "safe" | "road" | "river" | "home";
export type MoverKind = "beetle" | "wagon" | "scooter" | "cart" | "log" | "turtle";

export interface Mover { x: number; w: number; kind: MoverKind; sink: boolean }
export interface LaneDef {
  kind: LaneKind;
  dir: 1 | -1;
  speed: number;
  pattern: { w: number; kind: MoverKind; sink?: boolean; gap: number }[];
}

/** Bottom to top. Four traffic lanes, a reed bank, four floating lanes, then five lily homes. */
export const LANES: LaneDef[] = [
  { kind: "safe", dir: 1, speed: 0, pattern: [] },
  { kind: "road", dir: 1, speed: 46, pattern: [{ w: 22, kind: "beetle", gap: 78 }, { w: 22, kind: "beetle", gap: 96 }] },
  { kind: "road", dir: -1, speed: 58, pattern: [{ w: 52, kind: "wagon", gap: 84 }] },
  { kind: "road", dir: 1, speed: 78, pattern: [{ w: 16, kind: "scooter", gap: 64 }, { w: 16, kind: "scooter", gap: 110 }] },
  { kind: "road", dir: -1, speed: 40, pattern: [{ w: 30, kind: "cart", gap: 72 }, { w: 30, kind: "cart", gap: 100 }] },
  { kind: "safe", dir: 1, speed: 0, pattern: [] },
  { kind: "river", dir: 1, speed: 30, pattern: [{ w: 58, kind: "log", gap: 46 }, { w: 40, kind: "log", gap: 62 }] },
  { kind: "river", dir: -1, speed: 36, pattern: [{ w: 26, kind: "turtle", sink: true, gap: 54 }, { w: 26, kind: "turtle", gap: 48 }] },
  { kind: "river", dir: 1, speed: 24, pattern: [{ w: 78, kind: "log", gap: 40 }] },
  { kind: "river", dir: -1, speed: 44, pattern: [{ w: 24, kind: "turtle", gap: 36 }, { w: 24, kind: "turtle", sink: true, gap: 70 }] },
  { kind: "home", dir: 1, speed: 0, pattern: [] },
];

export const HOME_X = [36, 100, 164, 228, 292];
export const HOP_X = 18;
export const PLAYER_W = 14;

export interface Pond {
  level: number;
  lives: number;
  time: number;
  timeMax: number;
  score: number;
  homes: boolean[];
  x: number;
  lane: number;
  phase: "ready" | "play" | "dead" | "cleared" | "over";
  cause: "" | "road" | "water" | "time" | "home";
  wet: number;
  clock: number;
  lanes: Mover[][];
  hops: number;
  dry: boolean;
}

export function speedScale(level: number) { return 1 + level * 0.22; }
export function timeBudget(level: number) { return Math.max(16, 42 - level * 3); }

function layout(): Mover[][] {
  return LANES.map((lane) => {
    const out: Mover[] = [];
    if (!lane.pattern.length) return out;
    let x = 8;
    let i = 0;
    while (x < 360) {
      const p = lane.pattern[i % lane.pattern.length];
      out.push({ x, w: p.w, kind: p.kind, sink: !!p.sink });
      x += p.w + p.gap;
      i++;
    }
    return out;
  });
}

export function createPond(): Pond {
  const t = timeBudget(0);
  return {
    level: 0, lives: 3, time: t, timeMax: t, score: 0,
    homes: [false, false, false, false, false], x: 160, lane: 0,
    phase: "ready", cause: "", wet: 0, clock: 0, lanes: layout(), hops: 0, dry: true,
  };
}

function overlaps(px: number, m: Mover) {
  const a1 = px - PLAYER_W / 2, a2 = px + PLAYER_W / 2;
  return a2 > m.x + 3 && a1 < m.x + m.w - 3;
}

export function moverUnder(p: Pond): { m: Mover; i: number } | null {
  const lane = p.lanes[p.lane] ?? [];
  for (let i = 0; i < lane.length; i++) if (overlaps(p.x, lane[i])) return { m: lane[i], i };
  return null;
}

/** Sinking turtles dip on a four-second cycle, staggered so a row is never all under. */
export function turtleDown(m: Mover, clock: number, index: number) {
  if (!m.sink) return false;
  return (clock + index * 0.65) % 4 > 2.55;
}

function kill(p: Pond, cause: Pond["cause"]): Pond {
  const lives = p.lives - 1;
  return {
    ...p, lives, cause, wet: p.wet + (cause === "water" ? 1 : 0), dry: cause === "water" ? false : p.dry,
    phase: lives <= 0 ? "over" : "dead", x: 160, lane: 0,
  };
}

export function hop(p: Pond, dir: Dir): Pond {
  if (p.phase === "over") p = { ...createPond(), phase: "play" };
  else if (p.phase === "cleared") p = { ...p, phase: "play", x: 160, lane: 0, dry: true };
  else if (p.phase === "ready") p = { ...p, phase: "play" };
  else if (p.phase !== "play") return p;
  let x = p.x, lane = p.lane;
  if (dir === "left") x -= HOP_X;
  if (dir === "right") x += HOP_X;
  if (dir === "up") lane += 1;
  if (dir === "down") lane -= 1;
  x = Math.max(12, Math.min(308, x));
  lane = Math.max(0, Math.min(LANES.length - 1, lane));
  let next: Pond = { ...p, x, lane, hops: p.hops + 1, score: p.score + (dir === "up" ? 10 : 0) };
  const kind = LANES[lane].kind;
  if (kind === "road" && moverUnder(next)) return kill(next, "road");
  if (kind === "river") {
    const hit = moverUnder(next);
    if (!hit || turtleDown(hit.m, next.clock, hit.i)) return kill(next, "water");
  }
  if (kind === "home") {
    const i = HOME_X.findIndex((hx) => Math.abs(hx - x) <= 16);
    if (i < 0) return kill(next, "water");
    if (next.homes[i]) return kill({ ...next, x: HOME_X[i] }, "home");
    const homes = next.homes.slice();
    homes[i] = true;
    next = { ...next, homes, x: HOME_X[i], lane: 0, score: next.score + 50 };
    if (homes.every(Boolean)) {
      const level = next.level + 1;
      const time = timeBudget(level);
      return { ...next, level, homes: [false, false, false, false, false], time, timeMax: time, clock: 0, lanes: layout(), phase: "cleared", score: next.score + 200 };
    }
  }
  return next;
}

export function advance(p: Pond, dt: number): Pond {
  if (p.phase !== "play") return p;
  const sc = speedScale(p.level);
  const lanes = p.lanes.map((movers, li) => {
    const def = LANES[li];
    if (!def.speed) return movers;
    return movers.map((m) => {
      let x = m.x + def.dir * def.speed * sc * dt;
      if (x > 360) x = -m.w - 4;
      if (x < -m.w - 12) x = 348;
      return { ...m, x };
    });
  });
  let next: Pond = { ...p, lanes, clock: p.clock + dt, time: p.time - dt };
  if (next.time <= 0) return kill({ ...next, time: 0 }, "time");
  const kind = LANES[next.lane].kind;
  if (kind === "river") {
    const hit = moverUnder(next);
    if (!hit) return kill(next, "water");
    if (turtleDown(hit.m, next.clock, hit.i)) return kill(next, "water");
    const nx = next.x + LANES[next.lane].dir * LANES[next.lane].speed * sc * dt;
    if (nx < 8 || nx > 312) return kill({ ...next, x: nx }, "water");
    next = { ...next, x: nx };
  } else if (kind === "road" && moverUnder(next)) return kill(next, "road");
  return next;
}

export function resume(p: Pond): Pond {
  if (p.phase === "dead") return { ...p, phase: "play", cause: "", x: 160, lane: 0 };
  if (p.phase === "cleared") return { ...p, phase: "play", x: 160, lane: 0, dry: true };
  if (p.phase === "over" || p.phase === "ready") return p.phase === "over" ? createPond() : { ...p, phase: "play" };
  return p;
}

export interface PondTheme {
  sky: string; meadow: string; reeds: string; road: string; water: string;
  hopper: string; belly: string; eye: string; log: string; turtle: string;
  beetle: string; wagon: string; scooter: string; cart: string; lily: string; text: string; line: string;
}

export const POND_COLOR: PondTheme = {
  sky: "#8ec6ea", meadow: "#3e8f45", reeds: "#2f6b34", road: "#3a3d44", water: "#2f78b8",
  hopper: "#7dce4a", belly: "#e7f6c8", eye: "#1b1b1b", log: "#8a5a2b", turtle: "#2f8f62",
  beetle: "#3a6fd8", wagon: "#c4553a", scooter: "#e0b43a", cart: "#d47a2a", lily: "#49b36a", text: "#f4f7ef", line: "#f2e27a",
};

/** Sixteen colours in the spirit of a 1984 home-computer text palette. */
export const POND_T16: PondTheme = {
  sky: "#5555ff", meadow: "#00aa00", reeds: "#00aa00", road: "#000000", water: "#0000aa",
  hopper: "#55ff55", belly: "#ffff55", eye: "#000000", log: "#aa5500", turtle: "#00aa00",
  beetle: "#5555ff", wagon: "#aa0000", scooter: "#ffff55", cart: "#ff5555", lily: "#55ff55", text: "#ffffff", line: "#ffff55",
};

export const POND_MONO: PondTheme = {
  sky: "#000", meadow: "#000", reeds: "#000", road: "#000", water: "#000",
  hopper: "#fff", belly: "#fff", eye: "#000", log: "#fff", turtle: "#fff",
  beetle: "#fff", wagon: "#fff", scooter: "#fff", cart: "#fff", lily: "#fff", text: "#fff", line: "#fff",
};
