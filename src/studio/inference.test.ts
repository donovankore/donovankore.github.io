import test from "node:test";
import assert from "node:assert/strict";
import { infer, twoSided, type Method } from "./inference";
import { relationship } from "./insights";
const close = (a: number, b: number, tol = 1e-8) =>
  assert.ok(Math.abs(a - b) < tol, a + " vs " + b);
function run(method: Method, values: (number | null)[][], level = 95) {
  const rows = values.map(([x, y]) => ({ x, y }));
  return infer(rows, "x", "y", relationship(rows, "x", "y"), method, level);
}
test("Student tails match standard critical values and symmetry", () => {
  for (const [df, t] of [
    [1, 12.706204736],
    [2, 4.30265273],
    [10, 2.228138852],
    [30, 2.042272456],
    [100000, 1.959987707],
  ]) {
    close(twoSided(t, df), 0.05);
    close(twoSided(-t, df), 0.05);
  }
  close(twoSided(0, 20), 1);
  close(twoSided(1, 1), 0.5);
});
test("paired differences use complete subjects and preserve sign", () => {
  const r = run("paired", [
    [1, 2],
    [2, 4],
    [3, 6],
    [null, 7],
  ]);
  if (typeof r === "string") assert.fail(r);
  close(r.estimate, 2);
  close(r.df, 2);
  close(r.p, 1 - Math.sqrt(6 / 7));
  close(r.lower, 2 - 4.30265273 / Math.sqrt(3));
});
test("Welch uses separate counts and fractional degrees of freedom", () => {
  const r = run("welch", [
    [1, 2],
    [2, 4],
    [3, 6],
    [null, 8],
  ]);
  if (typeof r === "string") assert.fail(r);
  close(r.estimate, 3);
  close(r.se, Math.sqrt(2));
  close(r.df, 216 / 53);
  assert.deepEqual([r.nx, r.ny], [3, 4]);
});
test("slope standard error and confidence levels", () => {
  const rows = [
    [1, 1],
    [2, 3],
    [3, 2],
    [4, 4],
  ];
  for (const [level, critical] of [
    [90, 2.91998558],
    [95, 4.30265273],
    [99, 9.9248432],
  ]) {
    const r = run("slope", rows, level);
    if (typeof r === "string") assert.fail(r);
    close(r.estimate, 0.8);
    close(r.se, Math.sqrt(0.18));
    close(r.upper, 0.8 + critical * r.se);
  }
});
test("degenerate tests do not report false certainty", () => {
  for (const mode of ["paired", "welch", "slope"] as const)
    assert.equal(
      typeof run(mode, [
        [1, 2],
        [1, 2],
        [1, 2],
      ]),
      "string",
    );
  assert.equal(
    typeof run("slope", [
      [1, 2],
      [2, 4],
      [3, 6],
    ]),
    "string",
  );
});
