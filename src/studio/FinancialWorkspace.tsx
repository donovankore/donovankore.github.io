import { WorkspaceTitle, FinanceGuide, jump } from "./WorkspaceGuide";
import { TargetPlanner } from "./StudioInsights";
import ValuationPanel from "./ValuationPanel";
import React, { useEffect, useMemo, useState } from "react";
import {
  applyScenario,
  baseline,
  project,
  sensitivity,
} from "./financialEngine";
import { safeCsvValue } from "./dataEngine";
import { useStudio } from "./StudioContext";
import type { FinancialInputs, Scenario } from "./types";
import {
  mappingIsComplete,
  numericColumns,
  suggestFinancialMap,
} from "./workflow";
const money = (n: number, currency = "USD") =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(n);
const pct = (n: number | null) =>
  n === null ? "Not meaningful" : `${(n * 100).toFixed(1)}%`;
const download = (name: string, text: string, type = "text/csv") => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
const defaults: Scenario[] = [
  {
    id: "base",
    name: "Base case",
    revenueGrowth: 0,
    volumeGrowth: 0,
    priceChange: 0,
    variableCostChange: 0,
    fixedCostChange: 0,
  },
  {
    id: "up",
    name: "Optimistic case",
    revenueGrowth: 10,
    volumeGrowth: 8,
    priceChange: 3,
    variableCostChange: 1,
    fixedCostChange: 2,
  },
  {
    id: "down",
    name: "Conservative case",
    revenueGrowth: -5,
    volumeGrowth: -4,
    priceChange: 0,
    variableCostChange: 4,
    fixedCostChange: 2,
  },
  {
    id: "stress",
    name: "Stress case",
    revenueGrowth: -15,
    volumeGrowth: -12,
    priceChange: -3,
    variableCostChange: 8,
    fixedCostChange: 5,
  },
];
export default function FinancialWorkspace() {
  const { dataset } = useStudio();
  const [mode, setMode] = useState<"revenue" | "unit">("revenue");
  const [revenueInput, setRevenueInput] = useState({
    revenue: 1200000,
    variableCosts: 540000,
    fixedCosts: 360000,
  });
  const [unitInput, setUnitInput] = useState({
    units: 12000,
    price: 100,
    variableCostPerUnit: 45,
    fixedCosts: 360000,
  });
  const [source,setSource]=useState({revenue:"Editable example",unit:"Editable example"});
  const [currency, setCurrency] = useState("USD");
  const [scenarios, setScenarios] = useState(defaults);
  const [years, setYears] = useState(3);
  const [active, setActive] = useState("up");
  const [map, setMap] = useState({ revenue: "", variable: "", fixed: "" });
  const [mappingStatus, setMappingStatus] = useState("");
  const guidedDemo = sessionStorage.getItem("studio-guided-demo") === "true";
  const financialColumns = dataset ? numericColumns(dataset) : [];
  const input: FinancialInputs =
    mode === "revenue" ? { mode, ...revenueInput } : { mode, ...unitInput };
  const base = baseline(input);
  const results = useMemo(
    () =>
      scenarios.map((s) => ({ scenario: s, result: applyScenario(input, s) })),
    [input, scenarios],
  );
  const selected = scenarios.find((s) => s.id === active) || scenarios[0];
  const projection = project(input, years, selected);
  const values = [-20, -10, 0, 10, 20],
    matrix = sensitivity(input, values, values);
  useEffect(() => {
    if (!dataset) return;
    const suggested = suggestFinancialMap(dataset);
    setMap(suggested);
    setMappingStatus(
      mappingIsComplete(suggested)
        ? "Suggested mappings are ready for your review."
        : "Select the financial meaning of each numeric column.",
    );
  }, [dataset]);
  const updateScenario = (
    id: string,
    key: keyof Scenario,
    value: string | number,
  ) =>
    setScenarios((items) =>
      items.map((s) =>
        s.id === id
          ? { ...s, [key]: key === "name" ? value : Number(value) }
          : s,
      ),
    );
  const applyMapping = () => {
    if (!dataset || !mappingIsComplete(map)) return;
    const sum = (col: string) =>
      dataset.rows.reduce((s, r) => s + (Number(r[col]) || 0), 0);
    setMode("revenue");
    setRevenueInput({
      revenue: sum(map.revenue),
      variableCosts: sum(map.variable),
      fixedCosts: sum(map.fixed),
    });
    setSource(s=>({...s,revenue:"Column totals"}));
    setMappingStatus("Baseline built from the mapped column totals.");
    requestAnimationFrame(()=>jump("figures"));
  };
  const downloadProjection = () =>
    download(
      "financial-projection.csv",
      [
        "year,revenue,variable_costs,fixed_costs,operating_profit,operating_margin,cumulative_profit",
        ...projection.map((r) =>
          [r.year, r.revenue, r.variableCosts, r.fixedCosts, r.operatingProfit, r.operatingMargin ?? "", r.cumulativeProfit]
            .map((value) => safeCsvValue(value as never))
            .join(","),
        ),
      ].join("\r\n"),
    );
  const downloadSensitivity = () =>
    download(
      "financial-sensitivity.csv",
      [
        ["assumption_a_percent", ...values].join(","),
        ...matrix.map((row, index) =>
          [values[index], ...row].map((value) => safeCsvValue(value)).join(","),
        ),
      ].join("\r\n"),
    );
  const exportScenarios = () =>
    download(
      "financial-scenarios.csv",
      [
        "scenario,revenue,operating_costs,operating_profit,operating_margin",
        ...results.map(({ scenario, result }) =>
          [
            scenario.name,
            result.revenue,
            result.totalOperatingCosts,
            result.operatingProfit,
            result.operatingMargin ?? "",
          ]
            .map((v) => safeCsvValue(v as never))
            .join(","),
        ),
      ].join("\r\n"),
    );
  const report = () => {
    const html = `<!doctype html><meta charset="utf-8"><title>Decision Intelligence Studio Report</title><style>body{font:16px Arial;max-width:900px;margin:48px auto;color:#111}h1{font-size:48px}table{border-collapse:collapse;width:100%}th,td{padding:10px;border-bottom:1px solid #ccc;text-align:left}small{color:#555}</style><h1>Financial Intelligence Report</h1><p>Generated ${new Date().toLocaleString()}</p><h2>Baseline</h2><p>Revenue: ${money(base.revenue, currency)} · Operating profit: ${money(base.operatingProfit, currency)} · Margin: ${pct(base.operatingMargin)}</p><h2>Scenarios</h2><table><tr><th>Scenario</th><th>Revenue</th><th>Profit</th><th>Margin</th></tr>${results.map((x) => `<tr><td>${x.scenario.name.replace(/[<>&]/g, "")}</td><td>${money(x.result.revenue, currency)}</td><td>${money(x.result.operatingProfit, currency)}</td><td>${pct(x.result.operatingMargin)}</td></tr>`).join("")}</table><h2>Methodological notes</h2><p>User-defined deterministic assumptions; not a statistically validated forecast or investment recommendation.</p><small>Save or print this HTML report to PDF using the browser print dialog.</small>`;
    download("financial-intelligence-report.html", html, "text/html");
  };
  return (
    <main className="studio-shell guided-workspace">
      <header className="studio-topbar">
        <a href="#/lab">Decision Intelligence Studio</a>
        <div>
          <a href="#/lab/data">Data</a>
          <a href="#/lab/finance" className="active" aria-current="page">
            Finance
          </a>
          <a href="#/lab/statistics">Stats</a>
          <a href="#/">Portfolio</a>
        </div>
      </header>
      <WorkspaceTitle kind="finance" />
      {guidedDemo && dataset && (
        <section className="guided-notice">
          <div>
            <span>Guided demonstration</span>
            <strong>Step 2: turn the prepared data into a decision model.</strong>
            <p>
              Confirm the suggested mappings, build the baseline, compare the
              four scenarios and download the complete decision pack.
            </p>
          </div>
        </section>
      )}
      <FinanceGuide/>
      <nav id="baseline" tabIndex={-1} className="mode-switch" aria-label="Input method">
        <button
          className={mode === "revenue" ? "active" : ""}
          aria-pressed={mode==="revenue"} onClick={() => setMode("revenue")}
        >
          Revenue & costs
        </button>
        <button
          className={mode === "unit" ? "active" : ""}
          aria-pressed={mode==="unit"} onClick={() => setMode("unit")}
        >
          Unit economics
        </button>
        <label>
          Currency
          <select
            value={currency}
            onChange={(e) => setCurrency(e.target.value)}
          >
            {["USD", "EUR", "GBP", "CAD", "XOF"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </nav>
      {dataset && (
        <section className="mapping-panel">
          <div>
            <span>Connected dataset</span>
            <strong>{dataset.name}</strong>
            <p>
              Select three columns to replace the revenue and cost figures below, or enter your own amounts.
            </p>
            <small role="status">{map.revenue && map.variable && map.fixed && !mappingIsComplete(map) ? "Choose a different column for each amount." : mappingStatus}</small>
          </div>
          {(["revenue", "variable", "fixed"] as const).map((k) => (
            <label key={k}>
              {k}
              <select
                value={map[k]}
                onChange={(e) => { setMap({ ...map, [k]: e.target.value }); setMappingStatus("Review the columns, then use their totals."); }}
              >
                <option value="">Select column</option>
                {financialColumns.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          ))}
          <button
            disabled={!mappingIsComplete(map)}
            onClick={applyMapping}
          >
            Use column totals
          </button>
        </section>
      )}
      <section className="finance-inputs" onChange={()=>setSource(s=>({...s,[mode]:"Your inputs"}))} tabIndex={-1} id="figures">
        <div>
          <span>{"Starting figures · "+source[mode]}</span>
          <h2>
            {mode === "revenue"
              ? "Revenue and cost model"
              : "Unit economics model"}
          </h2>
          <p>Use figures from one period. Results update as you type.</p>
          <button className="go" onClick={()=>jump("profit")}>View profit</button>
        </div>
        <div className="control-grid">
          {mode === "revenue" ? (
            <>
              <label>
                Revenue
                <input
                  type="number"
                  value={revenueInput.revenue}
                  onChange={(e) =>
                    setRevenueInput({
                      ...revenueInput,
                      revenue: +e.target.value,
                    })
                  }
                />
              </label>
              <label>
                Variable costs
                <input
                  type="number"
                  value={revenueInput.variableCosts}
                  onChange={(e) =>
                    setRevenueInput({
                      ...revenueInput,
                      variableCosts: +e.target.value,
                    })
                  }
                />
              </label>
              <label>
                Fixed operating costs
                <input
                  type="number"
                  value={revenueInput.fixedCosts}
                  onChange={(e) =>
                    setRevenueInput({
                      ...revenueInput,
                      fixedCosts: +e.target.value,
                    })
                  }
                />
              </label>
            </>
          ) : (
            <>
              <label>
                Units sold
                <input
                  type="number"
                  value={unitInput.units}
                  onChange={(e) =>
                    setUnitInput({ ...unitInput, units: +e.target.value })
                  }
                />
              </label>
              <label>
                Selling price / unit
                <input
                  type="number"
                  value={unitInput.price}
                  onChange={(e) =>
                    setUnitInput({ ...unitInput, price: +e.target.value })
                  }
                />
              </label>
              <label>
                Variable cost / unit
                <input
                  type="number"
                  value={unitInput.variableCostPerUnit}
                  onChange={(e) =>
                    setUnitInput({
                      ...unitInput,
                      variableCostPerUnit: +e.target.value,
                    })
                  }
                />
              </label>
              <label>
                Fixed operating costs
                <input
                  type="number"
                  value={unitInput.fixedCosts}
                  onChange={(e) =>
                    setUnitInput({ ...unitInput, fixedCosts: +e.target.value })
                  }
                />
              </label>
            </>
          )}
        </div>
      </section>
      <section tabIndex={-1} id="profit" className="studio-section">
        <div className="section-heading"><span>Based on your inputs</span><h2>Profit breakdown</h2></div>
        <div className="metric-row">
          <div>
            <span>Revenue</span>
            <strong>{money(base.revenue, currency)}</strong>
          </div>
          <div>
            <span>Contribution margin</span>
            <strong>{money(base.contributionMargin, currency)}</strong>
          </div>
          <div>
            <span>Operating profit</span>
            <strong>{money(base.operatingProfit, currency)}</strong>
          </div>
          <div>
            <span>Operating margin</span>
            <strong>{pct(base.operatingMargin)}</strong>
          </div>
        </div>
        {mode === "unit" && (
          <div className="metric-row secondary">
            <div>
              <span>Contribution / unit</span>
              <strong>{money(base.contributionPerUnit || 0, currency)}</strong>
            </div>
            <div>
              <span>Break-even units</span>
              <strong>
                {base.breakEvenUnits?.toLocaleString() || "Unattainable"}
              </strong>
            </div>
            <div>
              <span>Break-even revenue</span>
              <strong>
                {base.breakEvenRevenue === null
                  ? "Unattainable"
                  : money(base.breakEvenRevenue, currency)}
              </strong>
            </div>
          </div>
        )}
      </section>
      <TargetPlanner input={input} currency={currency} />
      <section tabIndex={-1} id="scenarios" className="studio-section">
        <div className="section-heading">
          <span>Scenario simulator</span>
          <h2>Compare assumptions side by side.</h2>
        </div>
        <div className="scenario-grid">
          {scenarios.map((s) => (
            <article
              key={s.id}
              className={active === s.id ? "active" : ""}
              onClick={() => setActive(s.id)}
            >
              <input
                value={s.name}
                onChange={(e) => updateScenario(s.id, "name", e.target.value)}
                aria-label="Scenario name"
              />
              <label>
                {mode === "revenue" ? "Revenue growth" : "Volume growth"}{" "}
                <input
                  type="number"
                  value={mode === "revenue" ? s.revenueGrowth : s.volumeGrowth}
                  onChange={(e) =>
                    updateScenario(
                      s.id,
                      mode === "revenue" ? "revenueGrowth" : "volumeGrowth",
                      e.target.value,
                    )
                  }
                />
                %
              </label>
              {mode === "unit" && (
                <label>
                  Price change{" "}
                  <input
                    type="number"
                    value={s.priceChange}
                    onChange={(e) =>
                      updateScenario(s.id, "priceChange", e.target.value)
                    }
                  />
                  %
                </label>
              )}
              <label>
                Variable cost change{" "}
                <input
                  type="number"
                  value={s.variableCostChange}
                  onChange={(e) =>
                    updateScenario(s.id, "variableCostChange", e.target.value)
                  }
                />
                %
              </label>
              <label>
                Fixed cost change{" "}
                <input
                  type="number"
                  value={s.fixedCostChange}
                  onChange={(e) =>
                    updateScenario(s.id, "fixedCostChange", e.target.value)
                  }
                />
                %
              </label>
              <strong>
                {money(applyScenario(input, s).operatingProfit, currency)}
                <small>operating profit</small>
              </strong>
            </article>
          ))}
        </div>
        <button onClick={exportScenarios}>Export scenario comparison</button>
      </section>
      <section tabIndex={-1} id="projection" className="studio-section">
        <div className="section-heading">
          <span>Multi-year projection</span>
          <h2>Compounded assumptions, one to five years.</h2>
          <label>
            Years{" "}
            <input
              type="range"
              min="1"
              max="5"
              value={years}
              onChange={(e) => setYears(+e.target.value)}
            />{" "}
            {years}
          </label>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Year</th>
                <th>Revenue</th>
                <th>Variable costs</th>
                <th>Fixed costs</th>
                <th>Operating profit</th>
                <th>Margin</th>
                <th>Cumulative profit</th>
              </tr>
            </thead>
            <tbody>
              {projection.map((r) => (
                <tr key={r.year}>
                  <td>Projected year {r.year}</td>
                  <td>{money(r.revenue, currency)}</td>
                  <td>{money(r.variableCosts, currency)}</td>
                  <td>{money(r.fixedCosts, currency)}</td>
                  <td>{money(r.operatingProfit, currency)}</td>
                  <td>{pct(r.operatingMargin)}</td>
                  <td>{money(r.cumulativeProfit, currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button onClick={downloadProjection}>
          Export projection table
        </button>
      </section>
      <section tabIndex={-1} id="sensitivity" className="studio-section">
        <div className="section-heading">
          <span>Two-variable sensitivity</span>
          <h2>
            {mode === "revenue"
              ? "Revenue growth × variable-cost inflation"
              : "Volume growth × selling-price change"}
          </h2>
        </div>
        <div className="heatmap-wrap">
          <table className="sensitivity">
            <thead>
              <tr>
                <th></th>
                {values.map((v) => (
                  <th key={v}>{v}%</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.map((row, i) => (
                <tr key={values[i]}>
                  <th>{values[i]}%</th>
                  {row.map((v, j) => (
                    <td
                      key={j}
                      className={
                        v > 0 ? "profit" : v < 0 ? "loss" : "breakeven"
                      }
                      title={`Operating profit ${money(v, currency)}`}
                    >
                      {money(v, currency)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <button onClick={downloadSensitivity}>
          Export sensitivity matrix
        </button>
        <p className="method-note">
          Green indicates positive operating profit, red a loss, and neutral
          values approximate break-even. No probability distribution is implied.
        </p>
      </section>
      <ValuationPanel input={input} scenarios={scenarios} active={active} setActive={setActive} years={years} setYears={setYears} currency={currency}/>
      <section tabIndex={-1} id="downloads" className="studio-section export-grid">
        <div className="section-heading export-heading">
          <span>Decision pack</span>
          <h2>Exports ready for review and presentation.</h2>
          <p>
            Download the printable decision report, then add the scenario,
            projection or sensitivity tables needed by your spreadsheet model.
          </p>
        </div>
        <button className="primary-action" onClick={report}>
          Download printable report (HTML)
        </button>

        <button onClick={exportScenarios}>Download scenario CSV</button>
        <button onClick={downloadProjection}>Download projection CSV</button>
        <button onClick={downloadSensitivity}>Download sensitivity CSV</button>
        <p>
          The report is an HTML file designed for browser printing or “Save as
          PDF.” It is not labeled as a PDF.
        </p>
      </section>
    </main>
  );
}
