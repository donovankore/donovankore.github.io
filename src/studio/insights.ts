import { pearson, regression, spearman, safeCsvValue } from "./dataEngine";
import type { DataRow, FinancialInputs } from "./types";

export function quality(profile: {
  rows: number;
  columnProfiles: { name: string; missing: number }[];
}) {
  return profile.columnProfiles
    .map(({ name, missing }) => ({
      name,
      missing,
      rows: profile.rows,
      rate: profile.rows ? missing / profile.rows : null,
    }))
    .sort((a, b) => b.missing - a.missing);
}

export function relationship(rows: DataRow[], x: string, y: string) {
  const points: { row: number; x: number; y: number }[] = [];
  rows.forEach((row, i) => {
    const a = row[x],
      b = row[y];
    if (
      typeof a === "number" &&
      typeof b === "number" &&
      Number.isFinite(a) &&
      Number.isFinite(b)
    )
      points.push({ row: i + 1, x: a, y: b });
  });
  const n = points.length;
  if (x === y) return { n, error: "Choose two different measures." } as const;
  if (n < 3)
    return {
      n,
      error: "At least three complete numeric pairs are needed.",
    } as const;
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const r = pearson(xs, ys),
    fit = regression(xs, ys);
  if (r === null || !fit)
    return {
      n,
      error: "Both measures must vary across the complete pairs.",
    } as const;
  const rank = spearman(xs, ys);
  const residuals = points.map((p, i) => p.y - fit.predicted[i]);
  const rmse = Math.sqrt(residuals.reduce((sum, v) => sum + v * v, 0) / n);
  if (
    rank === null ||
    ![r, rank, fit.slope, fit.intercept, fit.rSquared, rmse].every(
      Number.isFinite,
    )
  )
    return {
      n,
      error: "Rescale the measures to a smaller numeric range.",
    } as const;
  return { n, points, r, rank, fit, residuals, rmse } as const;
}

export function profitTarget(input: FinancialInputs, target: number) {
  const unit = input.mode === "unit";
  const values = unit
    ? [input.units, input.price, input.variableCostPerUnit]
    : [input.revenue, input.variableCosts];
  if (
    ![...values, input.fixedCosts, target].every(
      (v) => Number.isFinite(v) && v >= 0,
    )
  )
    return null;
  const contribution = unit
    ? input.price - input.variableCostPerUnit
    : input.revenue > 0
      ? (input.revenue - input.variableCosts) / input.revenue
      : 0;
  if (contribution <= 0) return null;
  const raw = (target + input.fixedCosts) / contribution;
  // Decimal prices can put an exact unit threshold just above an integer.
  const nearest = Math.round(raw);
  const tolerance = Math.min(1e-7, 8 * Number.EPSILON * Math.abs(raw));
  const required = unit
    ? Math.abs(raw - nearest) <= tolerance
      ? nearest
      : Math.ceil(raw)
    : raw;
  const current = unit ? input.units : input.revenue;
  const revenue = unit ? required * input.price : required;
  if (!Number.isFinite(revenue) || (unit && !Number.isSafeInteger(required)))
    return null;
  return { required, current, revenue, gap: Math.max(0, required - current) };
}

// Preserve signed numeric cells for spreadsheets while escaping user-supplied text.
export function csv(rows: (string | number | null)[][]) {
  return rows
    .map((row) =>
      row
        .map((v) =>
          typeof v === "number" && Number.isFinite(v)
            ? String(v)
            : safeCsvValue(v),
        )
        .join(","),
    )
    .join("\r\n");
}
