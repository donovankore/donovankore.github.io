import test from "node:test";
import assert from "node:assert/strict";
import { valuation, irr, presentValue, defaults } from "./valuation";
const input = {
  mode: "revenue" as const,
  revenue: 1000,
  variableCosts: 600,
  fixedCosts: 200,
};
const scenario = {
  name: "Base",
  id: "base",
  revenueGrowth: 0,
  priceChange: 0,
  volumeGrowth: 0,
  variableCostChange: 0,
  fixedCostChange: 0,
};
const a = { ...defaults, investment: 100, discount: 10, growth: 0 };
const near = (x: number, y: number) =>
  assert.ok(Math.abs(x - y) < 1e-8, x + " != " + y);
test("NPV counts initial cash at t0, and annual IRR reprices inflows", () => {
  near(presentValue([-100, 110], 0.1), 0);
  near(irr([-100, 60, 60])!, 0.1306623862918075);
  near(irr([-100, 50])!, -0.5);
  assert.equal(irr([-100, 230, -132]), null);
  assert.equal(irr([-10, 0]), null);
});
test("project cash flows and going-concern enterprise value remain separate", () => {
  const r = valuation(input, scenario, 2, a);
  near(r.rows[0].flow, 130);
  near(r.npv, -100 + 130 / 1.1 + 130 / 1.21);
  near(r.enterprise!, 1300);
  near(
    valuation(input, scenario, 2, { ...a, investment: 800 }).enterprise!,
    1300,
  );
});
test("growth consumes working capital and resets at terminal growth", () => {
  const r = valuation(input, { ...scenario, revenueGrowth: 10 }, 1, a);
  near(r.rows[0].delta, 10);
  near(r.rows[0].flow, 193);
  near(r.terminal!, 2030);
});
test("loss years, invalid rates and invalid assumptions", () => {
  const r = valuation({ ...input, fixedCosts: 500 }, scenario, 2, a);
  assert.equal(r.rows[0].tax, 0);
  assert.equal(r.enterprise, null);
  assert.equal(r.irr, null);
  assert.equal(
    valuation(input, scenario, 1, { ...a, growth: 10 }).enterprise,
    null,
  );
  assert.throws(() => valuation(input, scenario, 1, { ...a, tax: 101 }));
});
test("fixed-seed simulations reproduce and zero spread matches baseline", () => {
  const r = valuation(input, scenario, 3, a);
  const s = r.simulate();
  assert.deepEqual(s, r.simulate());
  assert.equal(s.trials.length, 2000);
  assert.ok(s.p10 < s.median && s.median < s.p90);
  const flat = valuation(input, scenario, 3, { ...a, spread: 0 }).simulate();
  near(flat.p10, r.npv);
  near(flat.p90, r.npv);
});
test("equivalent volume and revenue models reconcile", () => {
  const u = {
    mode: "unit" as const,
    units: 100,
    price: 10,
    variableCostPerUnit: 6,
    fixedCosts: 200,
  };
  near(valuation(u, scenario, 3, a).npv, valuation(input, scenario, 3, a).npv);
});
