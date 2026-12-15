import assert from "node:assert/strict";
import test from "node:test";
import {
  aggregate,
  numericStats,
  parseCsv,
  parseCsvRows,
  pearson,
  profileDataset,
  regression,
  safeCsvValue,
  spearman,
} from "./dataEngine";
import { applyScenario, baseline, project, sensitivity } from "./financialEngine";
import { executeSql } from "./sqlEngine";
import { compatibleHeaders, detectHeaderRow } from "./importHeuristics";
import { mappingIsComplete, suggestFinancialMap } from "./workflow";
import type { Scenario } from "./types";

const scenario: Scenario = {
  id: "case",
  name: "Case",
  revenueGrowth: 10,
  volumeGrowth: 10,
  priceChange: 5,
  variableCostChange: 2,
  fixedCostChange: 3,
};

test("CSV parser handles quoted delimiters, escaped quotes and alternate separators", () => {
  assert.deepEqual(parseCsvRows('name,note\nA,"hello, world"\nB,"a ""quote"""'), [
    ["name", "note"],
    ["A", "hello, world"],
    ["B", 'a "quote"'],
  ]);
  assert.deepEqual(parseCsvRows("a;b\n1;2"), [["a", "b"], ["1", "2"]]);
});

test("header detection defaults to conventional headers and skips title rows", () => {
  assert.equal(detectHeaderRow([["name", "value"], ["A", 1], ["B", 2]]), 0);
  assert.equal(
    detectHeaderRow([["Quarterly report", ""], ["region", "revenue"], ["North", 10], ["South", 20]]),
    1,
  );
  assert.equal(compatibleHeaders(["A", "B"], ["A", "B"]), true);
  assert.equal(compatibleHeaders(["A", "B"], ["A", "C"]), false);
});

test("profiling calculates missing values, duplicates and sample statistics", () => {
  const dataset = parseCsv("category,value\nA,1\nB,2\nB,\nB,2");
  const profile = profileDataset(dataset);
  const stats = profile.columnProfiles.find((column) => column.name === "value")?.numeric;
  assert.equal(profile.missing, 1);
  assert.equal(profile.duplicates, 1);
  assert.equal(stats?.mean, 5 / 3);
  assert.equal(stats?.median, 2);
  assert.equal(stats?.variance, 1 / 3);
  assert.equal(stats?.q1, 1.5);
  assert.equal(stats?.q3, 2);
});

test("missing numeric cells are excluded from aggregations instead of becoming zero", () => {
  const dataset = parseCsv("group,value\nA,10\nA,\nA,20");
  assert.deepEqual(aggregate(dataset.rows, "group", "value", "mean"), [{ label: "A", value: 15 }]);
  assert.deepEqual(aggregate(dataset.rows, "group", "value", "min"), [{ label: "A", value: 10 }]);
});

test("statistics return exact known relationships", () => {
  assert.ok(Math.abs((pearson([1, 2, 3], [2, 4, 6]) ?? 0) - 1) < 1e-12);
  assert.ok(Math.abs((spearman([3, 1, 2], [30, 10, 20]) ?? 0) - 1) < 1e-12);
  const model = regression([1, 2, 3], [3, 5, 7]);
  assert.equal(model?.slope, 2);
  assert.equal(model?.intercept, 1);
  assert.equal(model?.rSquared, 1);
  assert.equal(numericStats([]), null);
});

test("CSV export neutralizes spreadsheet formula injection", () => {
  assert.equal(safeCsvValue("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  assert.equal(safeCsvValue("@command"), "'@command");
});

test("read-only SQL filters and aggregates the active dataset", () => {
  const dataset = parseCsv("group,value\nA,10\nA,20\nB,4");
  assert.deepEqual(
    executeSql(
      "SELECT group, SUM(value) AS total FROM data GROUP BY group",
      dataset.rows,
      dataset.columns,
    ),
    [
      { group: "A", total: 30 },
      { group: "B", total: 4 },
    ],
  );
  assert.throws(
    () => executeSql("DELETE FROM data", dataset.rows, dataset.columns),
    /Only read-only SELECT/,
  );
});

test("revenue/cost baseline and scenario formulas reconcile", () => {
  const input = { mode: "revenue" as const, revenue: 1000, variableCosts: 400, fixedCosts: 300 };
  const result = baseline(input);
  assert.equal(result.contributionMargin, 600);
  assert.equal(result.operatingProfit, 300);
  assert.equal(result.operatingMargin, 0.3);
  const changed = applyScenario(input, scenario);
  assert.equal(changed.revenue, 1100);
  assert.equal(changed.totalVariableCosts, 408);
  assert.equal(changed.fixedCosts, 309);
  assert.equal(changed.operatingProfit, 383);
});

test("unit economics handles break-even and impossible contribution", () => {
  const result = baseline({
    mode: "unit",
    units: 100,
    price: 20,
    variableCostPerUnit: 12,
    fixedCosts: 400,
  });
  assert.equal(result.contributionPerUnit, 8);
  assert.equal(result.breakEvenUnits, 50);
  assert.equal(result.breakEvenRevenue, 1000);
  assert.equal(
    baseline({ mode: "unit", units: 10, price: 5, variableCostPerUnit: 6, fixedCosts: 10 })
      .breakEvenUnits,
    null,
  );
});

test("projection compounds assumptions and sensitivity returns full matrix", () => {
  const input = { mode: "revenue" as const, revenue: 1000, variableCosts: 400, fixedCosts: 300 };
  const rows = project(input, 2, { ...scenario, variableCostChange: 0, fixedCostChange: 0 });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].revenue, 1100);
  assert.equal(rows[1].revenue, 1210);
  assert.equal(rows[1].cumulativeProfit, rows[0].operatingProfit + rows[1].operatingProfit);
  const matrix = sensitivity(input, [-10, 0, 10], [-5, 0, 5]);
  assert.equal(matrix.length, 3);
  assert.equal(matrix.every((row) => row.length === 3), true);
});

test("financial handoff suggests only evidence-backed column mappings", () => {
  const mapped = suggestFinancialMap(
    parseCsv(
      "Month,Revenue,Variable Operating Costs,Fixed Operating Costs\n2026-01,100,40,20",
    ),
  );
  assert.deepEqual(mapped, {
    revenue: "Revenue",
    variable: "Variable Operating Costs",
    fixed: "Fixed Operating Costs",
  });
  assert.equal(mappingIsComplete(mapped), true);

  const ambiguous = suggestFinancialMap(
    parseCsv("Month,Amount,Count\n2026-01,100,2"),
  );
  assert.deepEqual(ambiguous, { revenue: "", variable: "", fixed: "" });
  assert.equal(mappingIsComplete(ambiguous), false);
});

test("financial mapping respects explicit choices and prevents double counting", () => {
  const d = parseCsv("Sales,Fuel,Other\n100,12,60");
  const selected = { revenue: "Sales", variable: "Fuel", fixed: "Other" };
  assert.deepEqual(suggestFinancialMap({...d, financialMap: selected}), selected);
  assert.equal(mappingIsComplete({...selected, fixed: "Fuel"}), false);
});
