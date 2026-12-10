import { test } from "node:test";
import assert from "node:assert/strict";
import { advance, createPond, hop, LANES, speedScale, timeBudget } from "./pond.ts";

test("a hop onto an empty stretch of road survives, and speed rises each level", () => {
  const p = hop({ ...createPond(), phase: "play" }, "up");
  assert.equal(p.phase, "play");
  assert.equal(p.lane, 1);
  assert.equal(LANES.filter((l) => l.kind === "road").length, 4);
  assert.equal(LANES.filter((l) => l.kind === "river").length, 4);
  assert.ok(speedScale(1) > speedScale(0));
  assert.ok(timeBudget(2) < timeBudget(0));
});

test("missing a floating log is a splash, and the timer can run out", () => {
  const start = { ...createPond(), phase: "play" as const, lane: 5, x: 80 };
  const wet = hop(start, "up");
  assert.equal(wet.cause, "water");
  assert.equal(wet.phase, "dead");
  assert.equal(wet.lives, 2);
  const timed = advance({ ...createPond(), phase: "play", time: 0.2 }, 1);
  assert.equal(timed.cause, "time");
  assert.equal(timed.phase, "dead");
});

test("filling five homes starts the next, faster level and keeps three lives until then", () => {
  let p = { ...createPond(), phase: "play" as const, lane: 9, homes: [true, true, true, true, false], x: 292 };
  p = hop(p, "up");
  assert.equal(p.phase, "cleared");
  assert.equal(p.level, 1);
  assert.equal(p.lives, 3);
  assert.ok(p.homes.every((h) => !h));
  assert.equal(p.timeMax, timeBudget(1));
});
