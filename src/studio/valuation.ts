import { baseline, project } from "./financialEngine";
import { quantile } from "./dataEngine";
import type { FinancialInputs, Scenario } from "./types";

export const defaults = {
  investment: 900000,
  discount: 10,
  tax: 25,
  depreciation: 3,
  capex: 5,
  workingCapital: 10,
  growth: 2,
  spread: 15,
};
export type Assumptions = typeof defaults;

export function presentValue(flows: number[], rate: number) {
  if (
    !Number.isFinite(rate) ||
    rate <= -1 ||
    !flows.length ||
    !flows.every(Number.isFinite)
  )
    throw Error("Check the cash flows and discount rate.");
  return flows.reduceRight((pv, flow) => flow + pv / (1 + rate), 0);
}

// Conventional cash flows only. Reject ambiguous multiple sign changes.
export function irr(flows: number[]) {
  if (
    !(flows[0] < 0) ||
    flows.slice(1).some((x) => x < 0) ||
    !flows.slice(1).some((x) => x > 0)
  )
    return null;
  let lo = -1,
    hi = 1;
  while (presentValue(flows, hi) > 0 && hi < 1e8) hi *= 2;
  if (presentValue(flows, hi) > 0) return null;
  for (let i = 0; i < 90; i++) {
    const mid = (lo + hi) / 2;
    if (mid <= -1) return null;
    const value = presentValue(flows, mid);
    if (value === 0) return mid;
    if (value > 0) lo = mid;
    else hi = mid;
  }
  const rate = (hi + lo) / 2;
  return rate > -1 &&
    Math.abs(presentValue(flows, rate)) <= Math.abs(flows[0]) * 1e-7
    ? rate
    : null;
}

export function valuation(
  input: FinancialInputs,
  scenario: Scenario,
  years: number,
  a: Assumptions,
) {
  if (
    !Object.values(a).every(Number.isFinite) ||
    a.investment <= 0 ||
    a.discount < 0 ||
    a.tax < 0 ||
    a.tax > 100 ||
    a.depreciation < 0 ||
    a.capex < 0 ||
    a.workingCapital < 0 ||
    a.spread < 0 ||
    a.spread > 100 ||
    a.growth <= -100
  )
    throw Error(
      "Check all inputs. Investment must be positive, tax and demand range must be 0–100%, and growth must exceed −100%.",
    );
  if (
    !Number.isInteger(years) ||
    years < 1 ||
    years > 5 ||
    Object.values(input).some(
      (v) => typeof v === "number" && (!Number.isFinite(v) || v < 0),
    )
  )
    throw Error(
      "Use nonnegative annual baseline inputs and one to five years.",
    );
  const rates =
    input.mode === "unit"
      ? [scenario.volumeGrowth, scenario.priceChange]
      : [scenario.revenueGrowth];
  if (
    [...rates, scenario.variableCostChange, scenario.fixedCostChange].some(
      (v) => !Number.isFinite(v) || v < -100,
    )
  )
    throw Error("An annual change cannot be below −100%.");
  const initial = baseline(input).revenue;
  const forecast = project(input, years, scenario);
  const rate = a.discount / 100;
  function schedule(factor: number) {
    let previous = initial;
    return forecast.map((row) => {
      const revenue = row.revenue * factor;
      const ebit = revenue - row.variableCosts * factor - row.fixedCosts;
      const tax = (Math.max(0, ebit) * a.tax) / 100;
      const depreciation = (revenue * a.depreciation) / 100;
      const capex = (revenue * a.capex) / 100;
      const delta = ((revenue - previous) * a.workingCapital) / 100;
      previous = revenue;
      const flow = ebit - tax + depreciation - capex - delta;
      const pv = flow / (1 + rate) ** row.year;
      if (![flow, pv].every(Number.isFinite))
        throw Error("Reduce the size of the input amounts.");
      return {
        year: row.year,
        revenue,
        ebit,
        tax,
        depreciation,
        capex,
        delta,
        flow,
        pv,
      };
    });
  }
  const rows = schedule(1);
  const flows = [-a.investment, ...rows.map((r) => r.flow)];
  const npv = presentValue(flows, rate);
  const last = rows[rows.length - 1];
  const growth = a.growth / 100;
  const terminalBase =
    (last.flow + last.delta) * (1 + growth) -
    (last.revenue * growth * a.workingCapital) / 100;
  const terminal =
    rate > growth && terminalBase > 0 ? terminalBase / (rate - growth) : null;
  const terminalPV = terminal === null ? null : terminal / (1 + rate) ** years;
  const enterprise =
    terminalPV === null
      ? null
      : rows.reduce((sum, r) => sum + r.pv, terminalPV);
  if (
    ![npv, terminal, terminalPV, enterprise].every(
      (v) => v === null || Number.isFinite(v),
    )
  )
    throw Error(
      "Adjust extreme values or the gap between discount and growth.",
    );
  return {
    rows,
    npv,
    irr: irr(flows),
    terminal,
    terminalPV,
    enterprise,
    simulate() {
      let seed = 20261215;
      const random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 2 ** 32;
      };
      const trials = Array.from({ length: 2000 }, () => {
        const factor = 1 + ((random() - random()) * a.spread) / 100;
        const value = presentValue(
          [-a.investment, ...schedule(factor).map((r) => r.flow)],
          rate,
        );
        if (!Number.isFinite(value)) throw Error("Reduce extreme assumptions.");
        return { factor, value };
      });
      const sorted = trials.map((t) => t.value).sort((x, y) => x - y);
      return {
        trials,
        loss: sorted.filter((v) => v < 0).length / sorted.length,
        p10: quantile(sorted, 0.1),
        median: quantile(sorted, 0.5),
        p90: quantile(sorted, 0.9),
      };
    },
  };
}
