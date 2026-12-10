export const normalizeHeader = (value: unknown, index: number) => {
  const text = String(value ?? "").trim();
  return text || `Column ${index + 1}`;
};

export const dedupeHeaders = (values: unknown[]) => {
  const seen = new Map<string, number>();
  return values.map((value, index) => {
    const base = normalizeHeader(value, index);
    const count = seen.get(base) || 0;
    seen.set(base, count + 1);
    return count ? `${base} (${count + 1})` : base;
  });
};

const looksNumeric = (value: unknown) => {
  if (typeof value === "number") return Number.isFinite(value);
  if (value instanceof Date) return false;
  const text = String(value ?? "").trim();
  return text !== "" && Number.isFinite(Number(text.replace(/[$£€,%\s]/g, "")));
};

export function detectHeaderRow(matrix: unknown[][], maxRows = 20) {
  if (!matrix.length) return 0;
  const candidates = matrix.slice(0, Math.min(maxRows, matrix.length));
  let best = { index: 0, score: -Infinity };
  candidates.forEach((row, index) => {
    if (!row?.length) return;
    const values = row.map((value) => String(value ?? "").trim());
    const nonEmpty = values.filter(Boolean);
    if (!nonEmpty.length) return;
    const following = matrix.slice(index + 1, index + 5).flat();
    const unique = new Set(nonEmpty.map((value) => value.toLowerCase())).size;
    const textRatio = nonEmpty.filter((value) => !looksNumeric(value)).length / nonEmpty.length;
    const nextNumericRatio = following.length
      ? following.filter(looksNumeric).length / following.filter((value) => String(value ?? "").trim()).length
      : 0;
    const coverage = nonEmpty.length / Math.max(1, row.length);
    const score = coverage * 3 + textRatio * 2 + nextNumericRatio + unique / nonEmpty.length - index * 0.08;
    if (score > best.score) best = { index, score };
  });
  return best.index;
}

export function compatibleHeaders(a: unknown[], b: unknown[]) {
  const left = dedupeHeaders(a).map((value) => value.trim().toLowerCase());
  const right = dedupeHeaders(b).map((value) => value.trim().toLowerCase());
  return left.length === right.length && left.every((value, index) => value === right[index]);
}
