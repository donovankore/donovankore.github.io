import { useMemo, useState } from "react";
import type { DataRow, StudioDataset } from "./types";
import { relationship } from "./insights";
import { useStudio } from "./StudioContext";
import { saveSheet } from "./StudioInsights";
import { LIMITS, parseCsv } from "./dataEngine";
import { retailDemo } from "./demoData";
import { numericColumns } from "./workflow";

const fmt = (n: number) =>
  n.toLocaleString("en-US", { maximumSignificantDigits: 5 });

export function PairReview({
  rows,
  columns,
}: {
  rows: DataRow[];
  columns: string[];
}) {
  const [x, setX] = useState(columns[0]);
  const [y, setY] = useState(columns.at(-1) ?? "");
  const [residual, setResidual] = useState(false);
  const result = useMemo(() => relationship(rows, x, y), [rows, x, y]);
  if (columns.length < 2)
    return (
      <p role="status">Choose a dataset with at least two numeric columns.</p>
    );
  return (
    <div className="pair-review">
      <div className="control-grid">
        <label>
          X variable
          <select value={x} onChange={(e) => setX(e.target.value)}>
            {columns.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Y variable
          <select value={y} onChange={(e) => setY(e.target.value)}>
            {columns.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      <p role="status">
        {result.n.toLocaleString()} complete pairs ·{" "}
        {(rows.length - result.n).toLocaleString()}{" "}
        {rows.length - result.n === 1 ? "row" : "rows"} excluded for missing or
        nonnumeric values.
      </p>
      {"error" in result ? (
        <p>{result.error}</p>
      ) : (
        <>
          <div className="metric-row">
            {[
              ["Pearson r", result.r],
              ["Spearman ρ", result.rank],
              ["Slope", result.fit.slope],
              ["R²", result.fit.rSquared],
            ].map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{fmt(Number(value))}</strong>
              </div>
            ))}
          </div>
          <div className="insight">
            <span>
              Least squares · {residual ? "Residuals" : "Observed values"}
            </span>
            <h2>{residual ? "Where does the line miss?" : y + " by " + x}</h2>
            <button
              aria-pressed={residual}
              onClick={() => setResidual(!residual)}
            >
              {residual ? "Show observed values" : "Show residuals"}
            </button>
            <Plot result={result} residual={residual} x={x} y={y} />
            <p>
              Fitted {y} = {fmt(result.fit.intercept)}{" "}
              {result.fit.slope < 0 ? "−" : "+"}{" "}
              {fmt(Math.abs(result.fit.slope))} × {x}. Root mean squared error ·{" "}
              {fmt(result.rmse)}.
            </p>
            <p>
              Residuals are observed minus fitted values. All complete pairs
              count, including repeated rows. This describes the sample and does
              not establish causation or statistical significance.
            </p>
            <button
              onClick={() =>
                saveSheet("paired-observations", [
                  ["View row", "X · " + x, "Y · " + y, "Fitted Y", "Residual"],
                  ...result.points.map((p, i) => [
                    p.row,
                    p.x,
                    p.y,
                    result.fit.predicted[i],
                    result.residuals[i],
                  ]),
                ])
              }
            >
              Export pairs CSV
            </button>
            <button
              onClick={() =>
                saveSheet("relationship-summary", [
                  [
                    "X",
                    "Y",
                    "Pairs",
                    "Excluded",
                    "Pearson",
                    "Spearman",
                    "Slope",
                    "Intercept",
                    "R squared",
                    "RMSE",
                  ],
                  [
                    x,
                    y,
                    result.n,
                    rows.length - result.n,
                    result.r,
                    result.rank,
                    result.fit.slope,
                    result.fit.intercept,
                    result.fit.rSquared,
                    result.rmse,
                  ],
                ])
              }
            >
              Export summary CSV
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function Plot({
  result,
  residual,
  x,
  y,
}: {
  result: Extract<ReturnType<typeof relationship>, { points: unknown }>;
  residual: boolean;
  x: string;
  y: string;
}) {
  const { points, fit, residuals, n } = result;
  let left = Infinity,
    right = -Infinity,
    low = residual ? 0 : Infinity,
    high = residual ? 0 : -Infinity;
  points.forEach((p, i) => {
    left = Math.min(left, p.x);
    right = Math.max(right, p.x);
    low = Math.min(
      low,
      residual ? residuals[i] : Math.min(p.y, fit.predicted[i]),
    );
    high = Math.max(
      high,
      residual ? residuals[i] : Math.max(p.y, fit.predicted[i]),
    );
  });
  if (low === high) {
    low -= 1;
    high += 1;
  }
  const px = (v: number) => 10 + (580 * (v - left)) / (right - left);
  const py = (v: number) => 230 - (220 * (v - low)) / (high - low);
  const line = (v: number) => py(residual ? 0 : fit.intercept + v * fit.slope);
  const count = Math.min(600, n);
  return (
    <figure>
      <figcaption>
        {residual ? "Residual" : y} · {fmt(low)} to {fmt(high)}
      </figcaption>
      <svg
        viewBox="0 0 600 240"
        role="img"
        aria-label={
          (residual ? "Residuals" : "Observed and fitted " + y) +
          " against " +
          x
        }
      >
        {[10, 65, 120, 175, 230].map((v) => (
          <path key={v} d={"M10 " + v + "h580"} stroke="#d5d9cf" />
        ))}
        <line
          x1={10}
          x2={590}
          y1={line(left)}
          y2={line(right)}
          stroke="#287151"
          strokeWidth={2}
        />
        {Array.from({ length: count }, (_, j) => {
          const i = Math.round((j * (n - 1)) / (count - 1)),
            p = points[i];
          return (
            <circle
              key={i}
              cx={px(p.x)}
              cy={py(residual ? residuals[i] : p.y)}
              r={count > 100 ? 3 : 5}
              fill="#14251d"
              opacity=".78"
            >
              <title>
                {fmt(p.x) + ", " + fmt(residual ? residuals[i] : p.y)}
              </title>
            </circle>
          );
        })}
      </svg>
      <figcaption>
        {x} · {fmt(left)} to {fmt(right)} · Green line shows{" "}
        {residual ? "zero error" : "the fit"}.
        {n > count &&
          " Plot shows 600 evenly spaced rows in view order. Calculations and CSV include all complete pairs."}
      </figcaption>
    </figure>
  );
}

export default function Statistics() {
  const { dataset } = useStudio();
  const [local, setLocal] = useState<StudioDataset | null>(null);
  const [error, setError] = useState("");
  const data = local ?? dataset;
  const columns = useMemo(() => (data ? numericColumns(data) : []), [data]);
  const [revision, setRevision] = useState(0);
  function change(next: StudioDataset | null) {
    setLocal(next);
    setError("");
    setRevision((v) => v + 1);
  }
  return (
    <main className="studio-shell">
      <header className="studio-topbar">
        <a href="#/lab">Decision Intelligence Studio</a>
        <div>
          <a href="#/lab/data">Data</a>
          <a href="#/lab/finance">Finance</a>
          <a className="active" href="#/lab/statistics">
            Stats
          </a>
          <a href="#/">Portfolio</a>
        </div>
      </header>
      <section className="workspace-heading">
        <span>Statistical Intelligence · 2.0 preview</span>
        <h1>
          Look beyond
          <br />
          the trend.
        </h1>
        <p>
          Compare two measures and see where a straight line misses the data.
        </p>
      </section>
      <section className="studio-section stats-source">
        <h2>{data?.name ?? "Choose a starting point."}</h2>
        <p>
          Local CSV up to 10 MB, 100,000 rows and 250 columns. Files opened here
          last until you leave this page. Your Data workspace stays intact.
        </p>
        <label>
          Open CSV
          <input
            type="file"
            accept=".csv"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                if (file.size > LIMITS.maxBytes)
                  throw Error(
                    "For larger files use Statistics inside Data Intelligence.",
                  );
                change(parseCsv(await file.text(), file.name, file.size));
              } catch (e) {
                setError(e instanceof Error ? e.message : "Unable to read CSV");
              }
            }}
          />
        </label>
        <button
          onClick={() =>
            change(parseCsv(retailDemo, "Synthetic retail sample"))
          }
        >
          Try retail sample
        </button>
        {local && (
          <button onClick={() => change(null)}>
            {dataset ? "Return to working data" : "Clear sample or file"}
          </button>
        )}
        {error && <p role="alert">{error}</p>}
        {data && (
          <PairReview key={revision} rows={data.rows} columns={columns} />
        )}
      </section>
    </main>
  );
}
