import { WorkspaceTitle, jump } from "./WorkspaceGuide";
import { useMemo, useState, useRef } from "react";
import type { DataRow, StudioDataset } from "./types";
import { relationship } from "./insights";
import { useStudio } from "./StudioContext";
import { saveSheet } from "./StudioInsights";
import { LIMITS, parseCsv } from "./dataEngine";
import { retailDemo } from "./demoData";
import { numericColumns } from "./workflow";

import { infer, type Method } from "./inference";
const fmt = (n: number) =>
  n.toLocaleString("en-US", { maximumSignificantDigits: 5 });

export function PairReview({
  rows,
  columns,
  onExample,
}: {
  onExample?: (method: Method) => void;
  rows: DataRow[];
  columns: string[];
}) {
  const [selectedX, setX] = useState("");
  const x = columns.includes(selectedX) ? selectedX : columns[0];
  const [selectedY, setY] = useState("");
  const y = columns.includes(selectedY) ? selectedY : (columns.at(-1) ?? "");
  const [method, setMethod] = useState<Method>("slope");
  const [level, setLevel] = useState(95);
  const [residual, setResidual] = useState(false);
  const result = useMemo(() => relationship(rows, x, y), [rows, x, y]);
  const test = useMemo(
    () => infer(rows, x, y, result, method, level),
    [rows, x, y, result, method, level],
  );
  const slope = method === "slope";
  const title = slope
    ? "Regression slope"
    : method === "paired"
      ? "Paired change"
      : "Welch mean difference";
  if (columns.length < 2)
    return (
      <p role="status">Choose a dataset with at least two numeric columns.</p>
    );
  return (
    <div className="pair-review">
      <h2>What do you want to test?</h2>
      <div className="control-grid">
        <label>
          Question
          <select
            value={method}
            onChange={(e) => {
              const next = e.target.value as Method;
              setMethod(next);
              if (onExample) {
                setX("");
                setY("");
                onExample(next);
              }
            }}
          >
            <option value="slope">Linear relationship</option>
            <option value="paired">Before and after</option>
            <option value="welch">Independent groups</option>
          </select>
        </label>
        <label>
          Confidence level
          <select
            value={level}
            onChange={(e) => setLevel(Number(e.target.value))}
          >
            {[90, 95, 99].map((n) => (
              <option key={n} value={n}>
                {n}%
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>
        {slope
          ? "Choose an input (X) and the outcome you want to explain (Y)."
          : method === "paired"
            ? "Match the same people or items in each row. Use the same units for both columns."
            : "Use a separate column for each group. Both must measure the same thing."}
      </p>
      <div className="control-grid">
        <label>
          {slope
            ? "Input · X"
            : method === "paired"
              ? "Before · X"
              : "Group A · X"}
          <select value={x} onChange={(e) => setX(e.target.value)}>
            {columns.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          {slope
            ? "Outcome · Y"
            : method === "paired"
              ? "After · Y"
              : "Group B · Y"}
          <select value={y} onChange={(e) => setY(e.target.value)}>
            {columns.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      {typeof test !== "string" && (
        <button className="go" onClick={() => jump("test-summary")}>
          View test results
        </button>
      )}
      {slope && (
        <>
          <p role="status">
            {result.n.toLocaleString()} complete pairs ·{" "}
            {(rows.length - result.n).toLocaleString()}{" "}
            {rows.length - result.n === 1 ? "row" : "rows"} excluded for missing
            or nonnumeric values.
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
                <h2>
                  {residual ? "Where does the line miss?" : y + " by " + x}
                </h2>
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
                  {fmt(Math.abs(result.fit.slope))} × {x}. Root mean squared
                  error · {fmt(result.rmse)}.
                </p>
                <p>
                  Residuals are observed minus fitted values. All complete pairs
                  count, including repeated rows. A fitted line alone cannot
                  establish causation.
                </p>
                <button
                  onClick={() =>
                    saveSheet("paired-observations", [
                      [
                        "View row",
                        "X · " + x,
                        "Y · " + y,
                        "Fitted Y",
                        "Residual",
                      ],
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
        </>
      )}
      <div id="test-summary" tabIndex={-1} className="insight inference">
        <span>Two-sided t-test · {title}</span>
        <h2>
          {slope
            ? "How precise is the slope?"
            : method === "paired"
              ? "What changed?"
              : "How far apart are the means?"}
        </h2>
        <p>
          {slope
            ? "Each unit of X corresponds to the estimated change in Y along the fitted line. Assume independent, normally distributed errors with constant variance."
            : method === "paired"
              ? "Use the same units and match each subject’s before (X) and after (Y) values on one row. Assume independent subjects and approximately normal differences."
              : "Use one column per independent group in the same units. Welch’s test allows unequal variances. For small samples, check that each group is approximately normal."}
        </p>
        {typeof test === "string" ? (
          <p role="status">{test}</p>
        ) : (
          <>
            <p>
              {method === "welch"
                ? x +
                  " · " +
                  test.nx +
                  " values / " +
                  y +
                  " · " +
                  test.ny +
                  " values. Missing or nonnumeric cells excluded separately."
                : test.nx +
                  " matched rows · " +
                  (rows.length - test.nx) +
                  " excluded."}
            </p>
            <div className="test-values" aria-live="polite">
              <div>
                {slope ? "Slope" : "Mean difference · Y − X"}
                <strong>{fmt(test.estimate)}</strong>
              </div>
              <div>
                {level}% confidence interval
                <strong>
                  {fmt(test.lower)} to {fmt(test.upper)}
                </strong>
              </div>
              <div>
                p-value
                <strong>{test.p < 0.0001 ? "< 0.0001" : fmt(test.p)}</strong>
              </div>
            </div>
            <p>
              {test.lower > 0 || test.upper < 0
                ? "The interval excludes zero. The estimated " +
                  (slope ? "slope" : "difference") +
                  " is " +
                  (test.lower > 0 ? "positive" : "negative") +
                  "."
                : "The interval includes zero. The data do not establish a direction at this level. This does not prove equality."}{" "}
              Check the size of the effect before acting.
            </p>
            <details>
              <summary>Test details</summary>
              <p>
                Null hypothesis · {title} = 0. Standard error · {fmt(test.se)}.
                t · {fmt(test.t)}. Degrees of freedom · {fmt(test.df)}. Repeated
                observations can violate independence. No correction for
                multiple tests.
              </p>
            </details>
            <button
              onClick={() =>
                saveSheet("inference", [
                  [
                    "Method",
                    "X",
                    "Y",
                    "Numeric X used",
                    "Numeric Y used",
                    "Estimate",
                    "SE",
                    "t",
                    "df",
                    "Two-sided p",
                    "Confidence (%)",
                    "Lower",
                    "Upper",
                    "Null",
                    "Contrast",
                  ],
                  [
                    title,
                    x,
                    y,
                    test.nx,
                    test.ny,
                    test.estimate,
                    test.se,
                    test.t,
                    test.df,
                    test.p,
                    level,
                    test.lower,
                    test.upper,
                    0,
                    slope ? "Y per unit X" : "Y minus X",
                  ],
                ])
              }
            >
              Export test CSV
            </button>
          </>
        )}
      </div>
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
  const picker = useRef<HTMLInputElement>(null);
  const { dataset } = useStudio();
  const [local, setLocal] = useState<StudioDataset | null>(null);
  const [error, setError] = useState("");
  const data = local ?? dataset;
  const columns = useMemo(() => (data ? numericColumns(data) : []), [data]);
  const [revision, setRevision] = useState(0);
  const [example, setExample] = useState(false);
  function showExample(method: Method) {
    setLocal(
      method === "paired"
        ? parseCsv(
            "Before (min),After (min)\n32,28\n24,21\n40,41\n28,24\n37,32\n30,28\n29,30\n42,36",
            "Synthetic processing times · same teams",
          )
        : method === "welch"
          ? parseCsv(
              "Group A (min),Group B (min)\n24,30\n30,36\n22,25\n31,33\n27,29\n25,37\n,24\n,33",
              "Synthetic processing times · independent teams",
            )
          : parseCsv(retailDemo, "Synthetic retail sample"),
    );
  }
  function change(next: StudioDataset | null) {
    setExample(false);
    setLocal(next);
    setError("");
    setRevision((v) => v + 1);
  }
  return (
    <main className="studio-shell guided-workspace">
      <header className="studio-topbar">
        <a href="#/lab">Decision Intelligence Studio</a>
        <div>
          <a href="#/lab/data">Data</a>
          <a href="#/lab/finance">Finance</a>
          <a aria-current="page" className="active" href="#/lab/statistics">
            Stats
          </a>
          <a href="#/">Portfolio</a>
        </div>
      </header>
      <WorkspaceTitle kind="statistics" />
      <section
        className={
          data
            ? "studio-section stats-source"
            : "import-panel source-layout stats-source"
        }
      >
        <div className={data ? "current-source" : "drop-zone"}>
          <span>{data ? "Active dataset" : "01 / Your data"}</span>
          <h2>{data?.name ?? "Open a CSV"}</h2>
          <p>
            {data
              ? data.rows.length.toLocaleString() +
                " rows · " +
                columns.length +
                " numeric columns"
              : "Up to 10 MB, 100,000 rows and 250 columns. Files opened here last until you leave this page."}
          </p>
          <button
            className={data ? "" : "go"}
            onClick={() => picker.current?.click()}
          >
            {data ? "Change CSV" : "Choose a CSV file"}
          </button>
          <input
            hidden
            ref={picker}
            aria-label="Open CSV"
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
        </div>
        <aside className={data ? "source-actions" : "samples"}>
          {!data && (
            <>
              <span>Practice</span>
              <h2>Try a sample</h2>
              <p>
                Explore a relationship or compare groups with synthetic data.
              </p>
            </>
          )}
          {!example && (
            <button
              onClick={() => {
                setExample(true);
                setError("");
                setRevision((v) => v + 1);
                showExample("slope");
              }}
            >
              Try retail sample
            </button>
          )}
          {local && (
            <button onClick={() => change(null)}>
              {dataset ? "Return to working data" : "Clear sample or file"}
            </button>
          )}
        </aside>
        {error && (
          <p className="error-line" role="alert">
            {error}
          </p>
        )}
        {data && (
          <>
            {example && (
              <p>
                Sample mode · Changing the question loads a matching synthetic
                dataset.
              </p>
            )}
            <PairReview
              onExample={example ? showExample : undefined}
              key={revision}
              rows={data.rows}
              columns={columns}
            />
          </>
        )}
      </section>
    </main>
  );
}
