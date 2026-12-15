import { useMemo, useState } from "react";
import { quality, profitTarget, csv } from "./insights";
import type { FinancialInputs } from "./types";

export function saveSheet(name: string, rows: Parameters<typeof csv>[0]) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\uFEFF", csv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  a.download = name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function QualityReview({
  profile,
}: {
  profile: Parameters<typeof quality>[0];
}) {
  const columns = useMemo(() => quality(profile), [profile]);
  const gaps = columns.filter((c) => c.missing);
  const [all, setAll] = useState(false);
  return (
    <section className="insight quality-review">
      <span>Data Intelligence · Quality review</span>
      <h2>
        {!profile.rows
          ? "No rows to review"
          : gaps.length
            ? gaps.length + " of " + columns.length + " columns have gaps."
            : "No missing cells detected."}
      </h2>
      <p>
        Full working dataset before view filters. Review the largest gaps before
        replacing or removing values.
      </p>
      {gaps.slice(0, all ? undefined : 5).map((c) => (
        <div className="gap-line" key={c.name}>
          <strong>{c.name}</strong>
          <meter
            min={0}
            max={1}
            value={c.rate ?? 0}
            aria-label={c.name + " missing proportion"}
          />
          <span>
            {c.missing.toLocaleString()} missing ·{" "}
            {((c.rate ?? 0) * 100).toFixed(1)}%
          </span>
        </div>
      ))}
      {gaps.length > 5 && (
        <button onClick={() => setAll(!all)}>
          {all ? "Show first five" : "Review all gaps"}
        </button>
      )}
      <button
        onClick={() =>
          saveSheet("column-quality", [
            ["Column", "Rows", "Missing", "Missing fraction"],
            ...columns.map((c) => [c.name, c.rows, c.missing, c.rate]),
          ])
        }
      >
        Export quality CSV
      </button>
    </section>
  );
}

export function TargetPlanner({
  input,
  currency,
}: {
  input: FinancialInputs;
  currency: string;
}) {
  const [value, setValue] = useState("400000");
  const target = value.trim() ? Number(value) : NaN;
  const result = profitTarget(input, target);
  const unit = input.mode === "unit";
  const money = new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  });
  const display = (n: number) =>
    unit ? n.toLocaleString() + " units" : money.format(n);
  return (
    <section className="studio-section">
      <div className="insight planner">
        <span>Financial Intelligence · Goal seek</span>
        <h2>What would it take?</h2>
        <p>
          Use the baseline for one period. Fixed costs and{" "}
          {unit
            ? "selling price and variable cost per unit"
            : "the variable cost share of sales"}{" "}
          stay constant. Scenario adjustments are excluded.
        </p>
        <label>
          Target operating profit ({currency})
          <input
            type="number"
            min="0"
            step="any"
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
        {result ? (
          <>
            <div className="target-result" aria-live="polite">
              <div>
                Required {unit ? "volume" : "revenue"}
                <strong>{display(result.required)}</strong>
              </div>
              <div>
                Additional sales needed
                <strong>
                  {result.gap ? display(result.gap) : "Target met"}
                </strong>
              </div>
            </div>
            <p>
              Current sales · {display(result.current)}
              {unit
                ? " · Required revenue " +
                  money.format(result.revenue) +
                  " · Rounded up to whole units."
                : ""}
            </p>
            <button
              onClick={() =>
                saveSheet("profit-target", [
                  [
                    "Currency",
                    "Mode",
                    "Target profit",
                    "Fixed costs",
                    "Current sales",
                    "Required sales",
                    "Gap",
                    "Required revenue",
                    ...(unit
                      ? ["Price", "Variable cost per unit"]
                      : ["Variable costs"]),
                  ],
                  [
                    currency,
                    input.mode,
                    target,
                    input.fixedCosts,
                    result.current,
                    result.required,
                    result.gap,
                    result.revenue,
                    ...(input.mode === "unit"
                      ? [input.price, input.variableCostPerUnit]
                      : [input.variableCosts]),
                  ],
                ])
              }
            >
              Export target CSV
            </button>
          </>
        ) : (
          <p role="status">
            Enter a nonnegative target and baseline with a positive contribution
            margin.
          </p>
        )}
      </div>
    </section>
  );
}
