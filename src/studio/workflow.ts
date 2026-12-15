import type { StudioDataset } from "./types";

export type FinancialColumnMap = {
  revenue: string;
  variable: string;
  fixed: string;
};

const normalize = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const scoreColumn = (column: string, phrases: string[]) => {
  const normalized = normalize(column);
  return phrases.reduce((score, phrase) => {
    if (normalized === phrase) return Math.max(score, 100);
    if (normalized.includes(phrase)) return Math.max(score, 60 + phrase.length);
    return score;
  }, 0);
};

export const numericColumns = (dataset: StudioDataset) =>
  dataset.columns.filter((column) =>
    dataset.rows.some(
      (row) =>
        typeof row[column] === "number" && Number.isFinite(row[column]),
    ),
  );

export const suggestFinancialMap = (
  dataset: StudioDataset,
): FinancialColumnMap => {
  const numeric = numericColumns(dataset);
  const selected = dataset.financialMap;
  if (selected && mappingIsComplete(selected) &&
      Object.values(selected).every(c => numeric.includes(c))) return selected;
  const choose = (phrases: string[], excluded: string[] = []) =>
    numeric
      .filter((column) => !excluded.includes(column))
      .map((column) => ({ column, score: scoreColumn(column, phrases) }))
      .sort((left, right) => right.score - left.score)[0];

  const revenue = choose([
    "revenue",
    "sales revenue",
    "net sales",
    "sales",
    "turnover",
    "chiffre affaires",
  ]);
  const variable = choose(
    [
      "variable operating costs",
      "variable costs",
      "cost of goods sold",
      "cogs",
      "direct costs",
      "couts variables",
    ],
    revenue?.score ? [revenue.column] : [],
  );
  const fixed = choose(
    [
      "fixed operating costs",
      "fixed costs",
      "operating expenses",
      "opex",
      "couts fixes",
    ],
    [revenue?.column, variable?.column].filter(Boolean),
  );

  return {
    revenue: revenue && revenue.score > 0 ? revenue.column : "",
    variable: variable && variable.score > 0 ? variable.column : "",
    fixed: fixed && fixed.score > 0 ? fixed.column : "",
  };
};

export const mappingIsComplete = (map: FinancialColumnMap) =>
  Boolean(map.revenue && map.variable && map.fixed) &&
  new Set([map.revenue, map.variable, map.fixed]).size === 3;
