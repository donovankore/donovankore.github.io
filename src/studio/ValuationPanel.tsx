import { useState, useMemo } from "react";
import { defaults, valuation, type Assumptions } from "./valuation";
import { saveSheet } from "./StudioInsights";
import type { FinancialInputs, Scenario } from "./types";
import "./valuation.css";

const labels: Record<keyof Assumptions, string> = {
  investment: "Initial outlay",
  discount: "WACC (%)",
  tax: "Tax rate (%)",
  depreciation: "D&A / sales (%)",
  capex: "Capex / sales (%)",
  workingCapital: "Operating NWC / sales (%)",
  growth: "Terminal growth (%)",
  spread: "Demand range (±%)",
};
const keys = Object.keys(labels) as (keyof Assumptions)[];
const pct = (v: number) =>
  (100 * v).toLocaleString("en-US", { maximumFractionDigits: 2 }) + "%";
type Props = {
  input: FinancialInputs;
  scenarios: Scenario[];
  active: string;
  setActive: (id: string) => void;
  years: number;
  setYears: (n: number) => void;
  currency: string;
};
function Distribution({
  trials,
  cash,
}: {
  trials: { value: number }[];
  cash: (n: number) => string;
}) {
  const values = trials.map((t) => t.value);
  const low = Math.min(...values),
    high = Math.max(...values);
  if (low === high) return <p>All trials produce the same NPV.</p>;
  if (!Number.isFinite(high - low))
    return <p>Range too large to plot. Review the valuation inputs.</p>;
  const bins = Array.from({ length: 24 }, () => ({ loss: 0, gain: 0 }));
  for (const value of values) {
    const index = Math.min(23, Math.floor(24 * ((value - low) / (high - low))));
    bins[index][value < 0 ? "loss" : "gain"]++;
  }
  const peak = Math.max(...bins.map((bin) => bin.loss + bin.gain));
  return (
    <figure className="distribution">
      <figcaption>
        NPV distribution · {values.length.toLocaleString()} trials
      </figcaption>
      <div aria-hidden="true">
        {bins.map(({ loss, gain }, i) => (
          <div
            key={i}
            title={
              cash(low + (high - low) * (i / 24)) +
              " to " +
              cash(low + (high - low) * ((i + 1) / 24)) +
              " · " +
              (loss + gain) +
              " trials"
            }
          >
            <i style={{ height: (gain / peak) * 100 + "%" }} />
            <i style={{ height: (loss / peak) * 100 + "%" }} />
          </div>
        ))}
      </div>
      <div>
        <span>{cash(low)}</span>
        <span>{cash(high)}</span>
      </div>
      <figcaption>
        Peach · negative NPV &nbsp; / &nbsp; Sage · zero or positive NPV
      </figcaption>
    </figure>
  );
}

export default function ValuationPanel({
  input,
  scenarios,
  active,
  setActive,
  years,
  setYears,
  currency,
}: Props) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [risk, setRisk] = useState(false);
  const selected = scenarios.find((s) => s.id === active)!;
  const a = Object.fromEntries(
    keys.map((k) => [
      k,
      values[k] === "" ? NaN : Number(values[k] ?? defaults[k]),
    ]),
  ) as Assumptions;
  const cash = (v: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(v);
  const signature = JSON.stringify([input, selected, years, a, risk]);
  const result = useMemo(() => {
    try {
      const model = valuation(input, selected, years, a);
      return { model, sim: risk ? model.simulate() : null };
    } catch (e) {
      return {
        error: e instanceof Error ? e.message : "Check your assumptions.",
      };
    }
  }, [signature]);
  const { model, sim } = result;
  const settings: (string | number)[][] = [
    ["Currency", currency],
    ["Mode", input.mode],
    ["Scenario", selected.name],
    ["Years", years],
    ...Object.entries(input).filter(([k]) => k !== "mode"),
    ...Object.entries(selected).filter(([k]) => !["id", "name"].includes(k)),
    ...keys.map((k) => [labels[k], a[k]]),
  ];
  return (
    <section id="valuation" tabIndex={-1} className="studio-section valuation">
      <div className="section-heading">
        <span>Financial Intelligence · 2.0 preview</span>
        <h2>What are future cash flows worth today?</h2>
        <p>
          Start with the annual baseline above. Changing the scenario or horizon
          here also updates your operating projection.
        </p>
      </div>
      <div className="val-grid">
        <label>
          Scenario
          <select value={active} onChange={(e) => setActive(e.target.value)}>
            {scenarios.map((s, i) => (
              <option value={s.id} key={s.id}>
                {s.name || "Scenario " + (i + 1)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Years
          <select value={years} onChange={(e) => setYears(+e.target.value)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {keys.map((k) => (
          <label key={k}>
            {labels[k]}
            {k === "investment" ? " (" + currency + ")" : ""}
            <input
              type="number"
              step="any"
              value={values[k] ?? defaults[k]}
              onChange={(e) => setValues({ ...values, [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <button onClick={() => setValues({})}>Reset valuation inputs</button>
      <details>
        <summary>Assumptions and calculation method</summary>
        <p>
          Operating profit is treated as EBIT, with depreciation and
          amortization already expensed. Annual free cash flow to the firm
          equals EBIT minus taxes on positive EBIT, plus D&A, minus capital
          spending and the increase in operating working capital. No loss
          carryforward or financing flows.
        </p>
        <p>
          Year zero uses the current sales level for opening working capital.
          The upfront outlay is separate. Cash flows are discounted at year-end
          using the weighted average cost of capital (WACC). The finite project
          has no exit proceeds or working capital recovery.
        </p>
        <p>
          For the continuing business, final-year operating margins and
          investment ratios persist. Next year’s working capital change follows
          terminal sales growth. Terminal value equals next year’s free cash
          flow divided by WACC minus growth. Enterprise value excludes the
          initial purchase price, debt and cash adjustments. Illustrative inputs
          only. Currency changes labels without conversion.
        </p>
      </details>
      {!model ? (
        <p role="alert">{result.error}</p>
      ) : (
        <>
          <div className="insight">
            <span>
              01 · Finite project · {years} {years === 1 ? "year" : "years"}
            </span>
            <div className="target-result" aria-live="polite">
              <div>
                Net present value<strong>{cash(model.npv)}</strong>
              </div>
              <div>
                Internal rate of return
                <strong>
                  {model.irr === null ? "Unavailable" : pct(model.irr)}
                </strong>
              </div>
            </div>
            <p>
              Includes the initial outlay. No terminal value.{" "}
              {model.irr === null
                ? "IRR requires nonnegative future flows, at least one inflow and a stable numerical solution."
                : ""}
            </p>
            <div className="cash-plot" aria-label="Annual free cash flow">
              {model.rows.map((r) => (
                <div key={r.year}>
                  <span>Y{r.year}</span>
                  <div>
                    <i
                      style={{
                        width:
                          (100 * Math.abs(r.flow)) /
                            Math.max(
                              1,
                              ...model.rows.map((row) => Math.abs(row.flow)),
                            ) +
                          "%",
                        background: r.flow < 0 ? "#f0ae87" : "var(--signal)",
                      }}
                    />
                  </div>
                  <b>{cash(r.flow)}</b>
                </div>
              ))}
            </div>
          </div>
          <div
            className="table-wrap"
            tabIndex={0}
            aria-label="Cash flows by year"
          >
            <table>
              <caption>Annual cash flows · {currency}</caption>
              <thead>
                <tr>
                  {[
                    "Year",
                    "Revenue",
                    "EBIT",
                    "Tax",
                    "D&A",
                    "Capex",
                    "Δ NWC",
                    "Free cash flow",
                    "Present value",
                  ].map((h) => (
                    <th key={h}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th>0</th>
                  <td colSpan={6}>Initial outlay</td>
                  <td>{cash(-a.investment)}</td>
                  <td>{cash(-a.investment)}</td>
                </tr>
                {model.rows.map((r) => (
                  <tr key={r.year}>
                    <th>{r.year}</th>
                    {[
                      r.revenue,
                      r.ebit,
                      r.tax,
                      r.depreciation,
                      r.capex,
                      r.delta,
                      r.flow,
                      r.pv,
                    ].map((n, i) => (
                      <td key={i}>{cash(n)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="val-dcf">
            <span>02 · Continuing business · DCF</span>
            {model.enterprise === null ? (
              <p role="status">
                {a.discount <= a.growth
                  ? "WACC must exceed terminal growth."
                  : "Next year’s normalized cash flow must be positive."}{" "}
                Enterprise value unavailable.
              </p>
            ) : (
              <>
                <div className="target-result">
                  <div>
                    Enterprise value<strong>{cash(model.enterprise)}</strong>
                  </div>
                  <div>
                    Discounted terminal value
                    <strong>{cash(model.terminalPV!)}</strong>
                  </div>
                </div>
                <p>
                  {model.enterprise > 0
                    ? pct(model.terminalPV! / model.enterprise) +
                      " of enterprise value comes from cash flows beyond year " +
                      years +
                      "."
                    : "The explicit period offsets the terminal value."}{" "}
                  {a.discount - a.growth < 2
                    ? "A narrow spread makes this estimate especially sensitive to small rate changes."
                    : ""}
                </p>
              </>
            )}
            <button
              onClick={() =>
                saveSheet("valuation", [
                  ["Assumption", "Value"],
                  ...settings,
                  [],
                  ["Finite project NPV", model.npv],
                  ["IRR fraction", model.irr],
                  ["Continuing enterprise value", model.enterprise],
                  ["Terminal value", model.terminal],
                  ["PV terminal", model.terminalPV],
                  [],
                  [
                    "Year",
                    "Revenue",
                    "EBIT",
                    "Tax",
                    "D&A",
                    "Capex",
                    "Change in NWC",
                    "FCFF",
                    "PV",
                  ],
                  [
                    0,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    -a.investment,
                    -a.investment,
                  ],
                  ...model.rows.map((r) => [
                    r.year,
                    r.revenue,
                    r.ebit,
                    r.tax,
                    r.depreciation,
                    r.capex,
                    r.delta,
                    r.flow,
                    r.pv,
                  ]),
                ])
              }
            >
              Export valuation CSV
            </button>
          </div>
          <div className="insight">
            <span>03 · Monte Carlo · Project NPV</span>
            <h2>What if demand shifts?</h2>
            <p>
              Each of 2,000 trials applies one demand shock to revenue and
              variable costs across every projected year. Fixed costs stay
              unchanged. The triangular distribution peaks at zero and ranges
              from −{a.spread}% to +{a.spread}%. Fixed seed 20261215. These are
              hypothetical scenarios, not observed probabilities.
            </p>
            <button aria-expanded={risk} onClick={() => setRisk(!risk)}>
              {risk ? "Close simulation" : "Run simulation"}
            </button>
            {sim && (
              <>
                <div className="target-result">
                  <div>
                    Trials with negative NPV<strong>{pct(sim.loss)}</strong>
                  </div>
                  <div>
                    Median NPV<strong>{cash(sim.median)}</strong>
                  </div>
                </div>
                <Distribution trials={sim.trials} cash={cash} />
                <p>
                  10th percentile · {cash(sim.p10)} &nbsp; / &nbsp; 90th
                  percentile · {cash(sim.p90)}
                </p>
                <button
                  onClick={() =>
                    saveSheet("npv-simulation", [
                      ...settings,
                      ["Seed", 20261215],
                      [
                        "Distribution",
                        "Triangular, mode zero, common shock across years",
                      ],
                      ["Negative NPV fraction", sim.loss],
                      ["P10", sim.p10],
                      ["Median", sim.median],
                      ["P90", sim.p90],
                      [],
                      ["Trial", "Demand factor", "Project NPV"],
                      ...sim.trials.map((t, i) => [i + 1, t.factor, t.value]),
                    ])
                  }
                >
                  Export simulation CSV
                </button>
              </>
            )}
          </div>
        </>
      )}
    </section>
  );
}
