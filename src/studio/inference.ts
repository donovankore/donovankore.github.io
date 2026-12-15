import type { DataRow } from "./types";
import type { relationship } from "./insights";

// Lanczos approximation, positive arguments >= 1/2.
function logGamma(x: number) {
  const z = x - 1,
    t = z + 7.5;
  const a = [
    676.5203681218851, -1259.1392167224028, 771.3234287776531,
    -176.6150291621406, 12.507343278686905, -0.13857109526572012,
    9.984369578019572e-6, 1.5056327351493116e-7,
  ];
  return (
    0.5 * Math.log(2 * Math.PI) +
    (z + 0.5) * Math.log(t) -
    t +
    Math.log(a.reduce((s, v, i) => s + v / (z + i + 1), 0.9999999999998099))
  );
}
// Modified Lentz continued fraction for the incomplete beta.
function fraction(a: number, b: number, x: number) {
  const protect = (v: number) => (Math.abs(v) < 1e-290 ? 1e-290 : v);
  let c = 1,
    d = 1 / protect(1 - ((a + b) * x) / (a + 1)),
    h = d;
  for (let m = 1; m <= 300; m++) {
    const k = a + 2 * m;
    for (const [step, v] of [
      (m * (b - m) * x) / ((k - 1) * k),
      (-(a + m) * (a + b + m) * x) / (k * (k + 1)),
    ].entries()) {
      d = 1 / protect(1 + v * d);
      c = protect(1 + v / c);
      const delta = c * d;
      h *= delta;
      if (step === 1 && Math.abs(delta - 1) < 2e-14) return h;
    }
  }
  return NaN;
}
export function twoSided(t: number, df: number) {
  if (df < 1 || !Number.isFinite(df)) return NaN;
  if (t === 0) return 1;
  const a = df / 2,
    b = 0.5,
    q = (t * t) / df,
    x = 1 / (1 + q),
    y = q / (1 + q);
  if (!x) return 0;
  const f = Math.exp(
    logGamma(a + b) -
      logGamma(a) -
      logGamma(b) -
      a * Math.log1p(q) +
      b * Math.log(y),
  );
  return Math.max(
    0,
    Math.min(
      1,
      x < (a + 1) / (a + b + 2)
        ? (f * fraction(a, b, x)) / a
        : 1 - (f * fraction(b, a, y)) / b,
    ),
  );
}
function moments() {
  let n = 0,
    mean = 0,
    ss = 0;
  return {
    add(x: number) {
      const delta = x - mean;
      mean += delta / ++n;
      ss += delta * (x - mean);
    },
    get() {
      return { n, mean, ss, v: ss / (n - 1) / n };
    },
  };
}
export type Method = "slope" | "paired" | "welch";
export function infer(
  rows: DataRow[],
  x: string,
  y: string,
  pair: ReturnType<typeof relationship>,
  method: Method,
  level: number,
) {
  if (x === y) return "Select two different columns.";
  let estimate, se, df, nx, ny;
  const a = moments(),
    b = moments();
  if (method === "welch") {
    for (const row of rows) {
      const u = row[x],
        v = row[y];
      if (typeof u === "number" && Number.isFinite(u)) a.add(u);
      if (typeof v === "number" && Number.isFinite(v)) b.add(v);
    }
    const A = a.get(),
      B = b.get();
    nx = A.n;
    ny = B.n;
    if (nx < 2 || ny < 2)
      return "Each group needs at least two numeric values.";
    estimate = B.mean - A.mean;
    const total = A.v + B.v;
    se = Math.sqrt(total);
    df = 1 / ((A.v / total) ** 2 / (nx - 1) + (B.v / total) ** 2 / (ny - 1));
  } else if (method === "paired") {
    for (const row of rows) {
      const u = row[x],
        v = row[y];
      if (
        typeof u === "number" &&
        Number.isFinite(u) &&
        typeof v === "number" &&
        Number.isFinite(v)
      )
        a.add(v - u);
    }
    const D = a.get();
    nx = ny = D.n;
    if (nx < 2) return "At least two matched rows are required.";
    estimate = D.mean;
    se = Math.sqrt(D.v);
    df = nx - 1;
  } else {
    if ("error" in pair) return pair.error ?? "Check the selected columns.";
    nx = ny = pair.n;
    df = nx - 2;
    estimate = pair.fit.slope;
    for (const p of pair.points) a.add(p.x);
    se = pair.rmse * Math.sqrt(nx / df / a.get().ss);
    if (
      pair.rmse <=
      Number.EPSILON *
        16 *
        Math.max(
          Math.abs(pair.fit.intercept),
          Math.abs(estimate) * Math.sqrt(a.get().ss),
        )
    )
      return "The fit is effectively exact. There is no reliable residual variation for a slope test.";
  }
  if (!se || !Number.isFinite(se) || !Number.isFinite(df))
    return "Cannot estimate uncertainty. Check variation and numeric scale.";
  const t = estimate / se,
    p = twoSided(t, df);
  let lo = 0,
    hi = 128;
  for (let i = 0; i < 55; i++) {
    const mid = (lo + hi) / 2,
      tail = twoSided(mid, df);
    if (!Number.isFinite(tail))
      return "Unable to compute the interval reliably.";
    if (tail > 1 - level / 100) lo = mid;
    else hi = mid;
  }
  const values = {
    estimate,
    se,
    t,
    df,
    p,
    lower: estimate - hi * se,
    upper: estimate + hi * se,
    nx,
    ny,
  };
  return Object.values(values).every(Number.isFinite)
    ? values
    : "Rescale the inputs before testing.";
}
