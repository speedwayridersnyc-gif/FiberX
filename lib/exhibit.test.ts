import { test } from "node:test";
import assert from "node:assert/strict";
import { FALLBACK_PRICE, FREE_MACHINES, UNLOCK_PRODUCT } from "./unlock.ts";

test("the iOS unlock contract is unchanged", () => {
  assert.equal(FALLBACK_PRICE, "$1.99");
  assert.equal(UNLOCK_PRODUCT, "com.siliconhall.museum.unlock");
  assert.deepEqual([...FREE_MACHINES].sort(), ["silicon-64", "silicon-95", "silicon-classic"]);
  for (const id of ["silicon-4000", "silicon-1000", "silicon-orbit", "silicon-98", "silicon-meadow", "silicon-gumdrop"]) {
    assert.equal(FREE_MACHINES.has(id), false);
  }
});
