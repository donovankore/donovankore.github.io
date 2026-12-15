import test from "node:test";
test("decimal contributions respect exact unit thresholds", () => {
  const input = {
    mode: "unit" as const,
    units: 0,
    price: 0.3,
    variableCostPerUnit: 0.2,
    fixedCosts: 0,
  };
  assert.equal(profitTarget(input, 0.3)?.required, 3);
  assert.equal(profitTarget(input, 0.301)?.required, 4);
});
import assert from "node:assert/strict";
import { quality, profitTarget, relationship, csv } from "./insights";
test("quality review sorts by missing counts without mutating the profile", () => {
  const p = {
    rows: 4,
    columnProfiles: [
      { name: "A", missing: 0 },
      { name: "B", missing: 2 },
    ],
  };
  assert.equal(quality(p)[0].rate, 0.5);
  assert.equal(p.columnProfiles[0].name, "A");
});
test("pairwise exclusion precedes ranking and preserves row positions", () => {
  const r = relationship(
    [
      { x: 1, y: 5 },
      { x: null, y: 2 },
      { x: 2, y: 3 },
      { x: 3, y: 1 },
    ],
    "x",
    "y",
  );
  if ("error" in r) assert.fail(r.error);
  assert.equal(r.n, 3);
  assert.equal(r.points[1].row, 3);
  assert.ok(Math.abs(r.rank + 1) < 1e-12);
  assert.equal(r.fit.slope, -2);
  assert.equal(r.rmse, 0);
});
test("constant and insufficient samples are flagged", () => {
  assert.ok(
    "error" in
      relationship(
        [
          { x: 1, y: 1 },
          { x: 2, y: 1 },
          { x: 3, y: 1 },
        ],
        "x",
        "y",
      ),
  );
  assert.ok("error" in relationship([], "a", "b"));
});
test("profit target uses baseline cost share or rounds units upward", () => {
  const input = {
    mode: "unit" as const,
    units: 10,
    price: 12,
    variableCostPerUnit: 5,
    fixedCosts: 30,
  };
  assert.equal(profitTarget(input, 41)?.required, 11);
  assert.equal(profitTarget({ ...input, price: 4 }, 41), null);
  assert.equal(
    profitTarget(
      { mode: "revenue", revenue: 100, variableCosts: 50, fixedCosts: 20 },
      50,
    )?.gap,
    40,
  );
});
test("exports preserve negative numbers and escape formula text", () => {
  assert.equal(csv([[-1, "=A1"]]), "-1,'=A1");
});
