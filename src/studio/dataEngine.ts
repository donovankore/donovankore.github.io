import type {
  CellValue,
  ColumnProfile,
  ColumnType,
  DataRow,
  DatasetProfile,
  NumericStats,
  StudioDataset,
} from "./types";

export const LIMITS = {
  maxBytes: 10 * 1024 * 1024,
  maxRows: 100000,
  maxColumns: 250,
  previewRows: 100,
};
const nullTokens = new Set(["", "null", "n/a", "na", "undefined"]);
export const isMissing = (v: CellValue) =>
  v === null ||
  (typeof v === "string" && nullTokens.has(v.trim().toLowerCase()));
export function detectDelimiter(text: string): string {
  const first =
    text
      .replace(/^\uFEFF/, "")
      .split(/\r?\n/)
      .find(Boolean) || "";
  const scores: { d: string; n: number }[] = [",", ";", "\t", "|"].map((d) => ({
    d,
    n: parseCsvRows(first, d).flat().length,
  }));
  return scores.sort((a, b) => b.n - a.n)[0].d;
}
export function parseCsvRows(
  text: string,
  delimiter: string = detectDelimiter(text),
): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "",
    quoted = false;
  const source = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delimiter) {
      row.push(cell);
      cell = "";
    } else if (c === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (c !== "\r") cell += c;
  }
  row.push(cell);
  if (row.some((v) => v !== "")) rows.push(row);
  return rows;
}
const dedupeHeaders = (headers: string[]) => {
  const seen = new Map<string, number>();
  return headers.map((raw, i) => {
    const base = raw.trim() || `Column ${i + 1}`;
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    return count ? `${base} (${count + 1})` : base;
  });
};
export function parseNumberish(raw: string) {
  const s = raw.trim();
  if (!s || !/^\(?[-+]?[$€£]?\s*[\d,.]+\s*%?\)?$/.test(s)) return null;
  const negative = s.startsWith("(") && s.endsWith(")");
  const percent = s.endsWith("%");
  const n = Number(s.replace(/[()$€£,%\s]/g, ""));
  return Number.isFinite(n) ? (negative ? -n : n) / (percent ? 100 : 1) : null;
}
export function inferValue(raw: unknown): CellValue {
  if (raw === null || raw === undefined) return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  if (typeof raw === "number" || typeof raw === "boolean") return raw;
  const text = String(raw).trim();
  if (nullTokens.has(text.toLowerCase())) return null;
  if (/^(true|false)$/i.test(text)) return text.toLowerCase() === "true";
  const num = parseNumberish(text);
  if (num !== null) return num;
  if (/^\d{4}-\d{2}-\d{2}(?:[T ].*)?$/.test(text)) {
    const d = new Date(text);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return text;
}
export function rowsToDataset(
  matrix: unknown[][],
  name: string,
  fileSize = 0,
  sheetName?: string,
  headerRow = 0,
): StudioDataset {
  if (!matrix.length) throw new Error("The file contains no rows.");
  const headers = dedupeHeaders(matrix[headerRow].map((v) => String(v ?? "")));
  if (headers.length > LIMITS.maxColumns)
    throw new Error(
      `The dataset exceeds the ${LIMITS.maxColumns}-column limit.`,
    );
  const data = matrix
    .slice(headerRow + 1)
    .filter((r) => r.some((v) => !isMissing(inferValue(v))));
  if (data.length > LIMITS.maxRows)
    throw new Error(
      `The dataset exceeds the ${LIMITS.maxRows.toLocaleString()}-row limit.`,
    );
  const rows = data.map((values) =>
    Object.fromEntries(headers.map((h, i) => [h, inferValue(values[i])])),
  );
  return {
    name,
    columns: headers,
    rows,
    originalRows: structuredClone(rows),
    fileSize,
    sheetName,
  };
}
export function parseCsv(
  text: string,
  name = "dataset.csv",
  fileSize = new Blob([text]).size,
  headerRow = 0,
) {
  return rowsToDataset(
    parseCsvRows(text),
    name,
    fileSize,
    undefined,
    headerRow,
  );
}
export function inferType(values: CellValue[]): ColumnType {
  const present = values.filter((v) => !isMissing(v));
  if (!present.length) return "empty";
  const types = new Set(
    present.map((v) => (v instanceof Date ? "date" : typeof v)),
  );
  if (types.size > 1) return "mixed";
  const t = [...types][0];
  return t === "number"
    ? "number"
    : t === "boolean"
      ? "boolean"
      : t === "date"
        ? "date"
        : "text";
}
export function quantile(sorted: number[], p: number) {
  if (!sorted.length) return NaN;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx),
    hi = Math.ceil(idx);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}
export function numericStats(values: number[]): NumericStats | null {
  const clean = values.filter(Number.isFinite);
  if (!clean.length) return null;
  const sorted = [...clean].sort((a, b) => a - b);
  const sum = clean.reduce((a, b) => a + b, 0),
    mean = sum / clean.length;
  const variance =
    clean.length > 1
      ? clean.reduce((s, v) => s + (v - mean) ** 2, 0) / (clean.length - 1)
      : 0;
  const q1 = quantile(sorted, 0.25),
    q3 = quantile(sorted, 0.75);
  return {
    count: clean.length,
    sum,
    mean,
    median: quantile(sorted, 0.5),
    min: sorted[0],
    max: sorted.at(-1)!,
    range: sorted.at(-1)! - sorted[0],
    variance,
    standardDeviation: Math.sqrt(variance),
    q1,
    q3,
    iqr: q3 - q1,
  };
}
export function duplicateCount(rows: DataRow[], columns: string[]) {
  const seen = new Set<string>();
  let duplicates = 0;
  for (const row of rows) {
    const key = JSON.stringify(
      columns.map((c) =>
        row[c] instanceof Date ? (row[c] as Date).toISOString() : row[c],
      ),
    );
    if (seen.has(key)) duplicates++;
    else seen.add(key);
  }
  return duplicates;
}
export function profileDataset(dataset: StudioDataset): DatasetProfile {
  let missing = 0;
  const columnProfiles: ColumnProfile[] = dataset.columns.map((name) => {
    const values = dataset.rows.map((r) => r[name]);
    const type = inferType(values);
    const miss = values.filter(isMissing).length;
    missing += miss;
    const counts = new Map<string, number>();
    values
      .filter((v) => !isMissing(v))
      .forEach((v) => {
        const key = v instanceof Date ? v.toISOString() : String(v);
        counts.set(key, (counts.get(key) || 0) + 1);
      });
    const base: ColumnProfile = {
      name,
      type,
      missing: miss,
      unique: counts.size,
      topValues: [...counts]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([value, count]) => ({ value, count })),
    };
    if (type === "number")
      base.numeric =
        numericStats(values.filter((v) => typeof v === "number") as number[]) ||
        undefined;
    if (type === "date") {
      const dates = values.filter((v) => v instanceof Date) as Date[];
      if (dates.length) {
        base.earliest = new Date(
          Math.min(...dates.map((d) => d.getTime())),
        ).toISOString();
        base.latest = new Date(
          Math.max(...dates.map((d) => d.getTime())),
        ).toISOString();
      }
    }
    return base;
  });
  const total = dataset.rows.length * dataset.columns.length;
  return {
    rows: dataset.rows.length,
    columns: dataset.columns.length,
    missing,
    duplicates: duplicateCount(dataset.rows, dataset.columns),
    completeness: total ? 1 - missing / total : 1,
    columnProfiles,
  };
}
export function pearson(x: number[], y: number[]) {
  const pairs = x
    .map((v, i) => [v, y[i]])
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  if (pairs.length < 2) return null;
  const xs = pairs.map((p) => p[0]),
    ys = pairs.map((p) => p[1]),
    mx = xs.reduce((a, b) => a + b, 0) / xs.length,
    my = ys.reduce((a, b) => a + b, 0) / ys.length;
  const num = xs.reduce((s, v, i) => s + (v - mx) * (ys[i] - my), 0),
    dx = Math.sqrt(xs.reduce((s, v) => s + (v - mx) ** 2, 0)),
    dy = Math.sqrt(ys.reduce((s, v) => s + (v - my) ** 2, 0));
  return dx && dy ? num / (dx * dy) : null;
}
const ranks = (v: number[]) => {
  const indexed = v.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x),
    out = Array(v.length);
  for (let i = 0; i < indexed.length;) {
    let j = i;
    while (j + 1 < indexed.length && indexed[j + 1].x === indexed[i].x) j++;
    const rank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) out[indexed[k].i] = rank;
    i = j + 1;
  }
  return out as number[];
};
export const spearman = (x: number[], y: number[]) =>
  pearson(ranks(x), ranks(y));
export function regression(x: number[], y: number[]) {
  const pairs = x
    .map((v, i) => [v, y[i]])
    .filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  if (pairs.length < 2) return null;
  const xs = pairs.map((p) => p[0]),
    ys = pairs.map((p) => p[1]),
    mx = xs.reduce((a, b) => a + b, 0) / xs.length,
    my = ys.reduce((a, b) => a + b, 0) / ys.length,
    den = xs.reduce((s, v) => s + (v - mx) ** 2, 0);
  if (!den) return null;
  const slope = xs.reduce((s, v, i) => s + (v - mx) * (ys[i] - my), 0) / den,
    intercept = my - slope * mx,
    predicted = xs.map((v) => intercept + slope * v),
    sst = ys.reduce((s, v) => s + (v - my) ** 2, 0),
    sse = ys.reduce((s, v, i) => s + (v - predicted[i]) ** 2, 0);
  return {
    slope,
    intercept,
    rSquared: sst ? 1 - sse / sst : 1,
    n: pairs.length,
    predicted,
  };
}
export function removeDuplicates(rows: DataRow[], columns: string[]) {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = JSON.stringify(columns.map((c) => row[c]));
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
export function safeCsvValue(value: CellValue) {
  let text =
    value instanceof Date
      ? value.toISOString()
      : value === null
        ? ""
        : String(value);
  if (/^[\t\r ]*[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}
export function toCsv(rows: DataRow[], columns: string[]) {
  return [
    columns.map(safeCsvValue).join(","),
    ...rows.map((r) => columns.map((c) => safeCsvValue(r[c])).join(",")),
  ].join("\r\n");
}
export function aggregate(
  rows: DataRow[],
  x: string,
  y: string,
  method: "sum" | "mean" | "count" | "min" | "max",
) {
  const groups = new Map<string, number[]>();
  for (const row of rows) {
    const key = String(row[x] ?? "Missing");
    const raw = row[y];
    const v = typeof raw === "number" ? raw : NaN;
    if (method === "count" || Number.isFinite(v)) {
      const a = groups.get(key) || [];
      a.push(v);
      groups.set(key, a);
    }
  }
  return [...groups].map(([label, values]) => ({
    label,
    value:
      method === "count"
        ? values.length
        : method === "sum"
          ? values.reduce((a, b) => a + b, 0)
          : method === "mean"
            ? values.reduce((a, b) => a + b, 0) / values.length
            : method === "min"
              ? Math.min(...values)
              : Math.max(...values),
  }));
}
