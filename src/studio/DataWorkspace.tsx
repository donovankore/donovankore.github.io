import React, { useMemo, useRef, useState } from "react";
import {
  LIMITS,
  numericStats,
  parseCsv,
  pearson,
  profileDataset,
  regression,
  removeDuplicates,
  rowsToDataset,
  safeCsvValue,
  spearman,
  toCsv,
} from "./dataEngine";
import { executeSql } from "./sqlEngine";
import { financeDemo, retailDemo } from "./demoData";
import { useStudio } from "./StudioContext";
import { StudioChart } from "./StudioChart";
import LargeDataWorkspace from "./LargeDataWorkspace";
import type { StudioChartType } from "./StudioChart";
import type { DataRow } from "./types";
const download = (name: string, text: string, type = "text/csv") => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
const fmt = (n: number) =>
  Number.isFinite(n)
    ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(n)
    : "—";
export default function DataWorkspace() {
  const { dataset, setDataset, transform, undo, reset, clear, history } =
    useStudio();
  const [fileState, setFileState] = useState("");
  const [largeFile, setLargeFile] = useState<File | null>(null);
  const [headerRow, setHeaderRow] = useState(1);
  const [pending, setPending] = useState<File | null>(null);
  const [sheets, setSheets] = useState<string[]>([]);
  const [sheet, setSheet] = useState("");
  const [tab, setTab] = useState("overview");
  const [page, setPage] = useState(0);
  const [filterColumn, setFilterColumn] = useState("");
  const [filterValue, setFilterValue] = useState("");
  const [sortColumn, setSortColumn] = useState("");
  const [sortDirection, setSortDirection] = useState<
    "ascending" | "descending"
  >("ascending");
  const [renameFrom, setRenameFrom] = useState("");
  const [renameTo, setRenameTo] = useState("");
  const [selectedColumn, setSelectedColumn] = useState("");
  const [fillMethod, setFillMethod] = useState<"mean" | "median">("mean");
  const [chartType, setChartType] = useState<StudioChartType>("bar");
  const [x, setX] = useState("");
  const [y, setY] = useState("");
  const [aggregation, setAggregation] = useState<
    "sum" | "mean" | "count" | "min" | "max"
  >("sum");
  const [chartTitle, setChartTitle] = useState("");
  const [statX, setStatX] = useState("");
  const [statY, setStatY] = useState("");
  const [query, setQuery] = useState("SELECT * FROM data LIMIT 20");
  const [queryRows, setQueryRows] = useState<DataRow[]>([]);
  const [sqlError, setSqlError] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const profile = useMemo(
    () => (dataset ? profileDataset(dataset) : null),
    [dataset],
  );
  const [guidedDemo, setGuidedDemo] = useState(
    () => sessionStorage.getItem("studio-guided-demo") === "true",
  );
  const workflowStep = !dataset
    ? 1
    : tab === "overview"
      ? 2
      : tab === "clean"
        ? 3
        : tab === "export"
          ? 5
          : 4;
  const numeric =
    profile?.columnProfiles
      .filter((c) => c.type === "number")
      .map((c) => c.name) || [];
  const analysisRows = useMemo(() => {
    if (!dataset) return [];
    let rows = dataset.rows;
    if (filterColumn && filterValue.trim()) {
      const query = filterValue.trim().toLocaleLowerCase();
      rows = rows.filter((row) =>
        String(row[filterColumn] ?? "")
          .toLocaleLowerCase()
          .includes(query),
      );
    }
    if (sortColumn)
      rows = [...rows].sort((a, b) => {
        const left = a[sortColumn],
          right = b[sortColumn];
        const l = left instanceof Date ? left.getTime() : left;
        const r = right instanceof Date ? right.getTime() : right;
        const result =
          typeof l === "number" && typeof r === "number"
            ? l - r
            : String(l ?? "").localeCompare(String(r ?? ""), undefined, {
                numeric: true,
              });
        return sortDirection === "ascending" ? result : -result;
      });
    return rows;
  }, [dataset, filterColumn, filterValue, sortColumn, sortDirection]);
  const importFile = async (file: File, chosenSheet?: string) => {
    setFileState("Reading locally…");
    try {
      if (file.size > LIMITS.maxBytes)
        throw new Error("File exceeds the 10 MB browser limit.");
      if (file.name.toLowerCase().endsWith(".csv")) {
        setDataset(
          parseCsv(
            await file.text(),
            file.name,
            file.size,
            Math.max(0, headerRow - 1),
          ),
        );
      } else if (file.name.toLowerCase().endsWith(".xlsx")) {
        const mod = await import("read-excel-file/browser");
        const workbook = await mod.default(file);
        const names = workbook.map((item) => item.sheet);
        if (names.length > 1 && !chosenSheet) {
          setPending(file);
          setSheets(names);
          setSheet(names[0]);
          setFileState("Choose a worksheet to continue.");
          return;
        }
        const matrix = chosenSheet
          ? await mod.readSheet(file, chosenSheet)
          : workbook[0]?.data;
        if (!matrix)
          throw new Error("The workbook contains no readable worksheet.");
        setDataset(
          rowsToDataset(
            matrix,
            file.name,
            file.size,
            chosenSheet || names[0],
            Math.max(0, headerRow - 1),
          ),
        );
      } else throw new Error("Supported formats: CSV and XLSX.");
      setPending(null);
      setSheets([]);
      setFileState("Import complete.");
      setTab("overview");
      setPage(0);
      setFilterColumn("");
      setFilterValue("");
      setSortColumn("");
    } catch (error) {
      setFileState(
        error instanceof Error ? error.message : "Unable to import this file.",
      );
    }
  };
  const loadDemo = (kind: "retail" | "finance") => {
    setDataset(
      parseCsv(
        kind === "retail" ? retailDemo : financeDemo,
        `${kind}-synthetic-demo.csv`,
      ),
    );
    setFileState("Synthetic demonstration loaded.");
    setTab("overview");
    setFilterColumn("");
    setFilterValue("");
    setSortColumn("");
  };
  const runSql = () => {
    if (!dataset) return;
    try {
      setQueryRows(executeSql(query, analysisRows, dataset.columns));
      setSqlError("");
    } catch (e) {
      setSqlError(e instanceof Error ? e.message : "Query failed.");
    }
  };
  const reg =
    dataset && statX && statY
      ? regression(
          analysisRows.map((r) => typeof r[statX] === "number" ? r[statX] as number : NaN),
          analysisRows.map((r) => typeof r[statY] === "number" ? r[statY] as number : NaN),
        )
      : null;
  const corr =
    dataset && statX && statY
      ? pearson(
          analysisRows.map((r) => typeof r[statX] === "number" ? r[statX] as number : NaN),
          analysisRows.map((r) => typeof r[statY] === "number" ? r[statY] as number : NaN),
        )
      : null;
  const spear =
    dataset && statX && statY
      ? spearman(
          analysisRows.map((r) => typeof r[statX] === "number" ? r[statX] as number : NaN),
          analysisRows.map((r) => typeof r[statY] === "number" ? r[statY] as number : NaN),
        )
      : null;
  return (
    <main className="studio-shell">
      <header className="studio-topbar">
        <a href="#/lab">Decision Intelligence Studio</a>
        <div>
          <a href="#/lab/data" className="active">
            Data
          </a>
          <a href="#/lab/finance">Finance</a>
          <a href="#/">Portfolio</a>
        </div>
      </header>
      <section className="workspace-heading">
        <span>Data Intelligence Workspace</span>
        <h1>
          Inspect the evidence
          <br />
          before the conclusion.
        </h1>
        <p>
          Files are processed in this browser tab. The application does not
          upload imported dataset contents.
        </p>
      </section>
      <nav className="workflow-rail" aria-label="Data workflow progress">
        {["Import", "Profile", "Prepare", "Analyze", "Deliver"].map(
          (label, index) => (
            <span
              key={label}
              className={index + 1 === workflowStep ? "active" : index + 1 < workflowStep ? "done" : ""}
              aria-current={index + 1 === workflowStep ? "step" : undefined}
            >
              <b>{index + 1}</b>{label}
            </span>
          ),
        )}
      </nav>
      {guidedDemo && dataset && (
        <section className="guided-notice" aria-live="polite">
          <div>
            <span>Guided demonstration</span>
            <strong>Step 1: inspect the synthetic monthly finance data.</strong>
            <p>
              Review the profile, try the analysis tools, then continue to
              Finance. Revenue and cost columns will be suggested for you, but
              you remain in control of the mapping.
            </p>
          </div>
          <button onClick={() => {
            sessionStorage.removeItem("studio-guided-demo");
            setGuidedDemo(false);
          }}>
            Dismiss guide
          </button>
        </section>
      )}
      {largeFile ? (
        <LargeDataWorkspace
          file={largeFile}
          onClear={() => setLargeFile(null)}
          onSendFinance={setDataset}
        />
      ) : !dataset ? (
        <section className="import-panel">
          <div
            className="drop-zone"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const f = e.dataTransfer.files[0];
              if (f) setLargeFile(f);
            }}
          >
            <span>CSV · XLSX · PARQUET</span>
            <h2>Drop a dataset here.</h2>
            <p>Validated here: 236.8 MiB · 5 million rows · 1,000 columns · adaptive local safety limits</p>
            <button onClick={() => inputRef.current?.click()}>
              Choose a file
            </button>
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.xlsx,.parquet"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setLargeFile(f);
              }}
              hidden
            />
          </div>
          <p className="method-note">Headers are detected automatically and shown in a preview. Manual header selection is available only as an advanced import option.</p>
          {sheets.length > 1 && pending && (
            <div className="sheet-picker">
              <label>
                Worksheet
                <select
                  value={sheet}
                  onChange={(e) => setSheet(e.target.value)}
                >
                  {sheets.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <button onClick={() => importFile(pending, sheet)}>
                Import selected worksheet
              </button>
            </div>
          )}
          <p className="status-line" role="status">
            {fileState}
          </p>
          <div className="demo-actions">
            <button onClick={() => loadDemo("retail")}>
              Load synthetic retail quality demo
            </button>
            <button onClick={() => loadDemo("finance")}>
              Load synthetic monthly finance demo
            </button>
          </div>
        </section>
      ) : (
        <>
          <nav className="workspace-tabs" aria-label="Data workspace sections">
            {[
              "overview",
              "clean",
              "visualize",
              "statistics",
              "sql",
              "export",
            ].map((t) => (
              <button
                className={tab === t ? "active" : ""}
                onClick={() => setTab(t)}
                key={t}
              >
                {t}
              </button>
            ))}
          </nav>
          <section className="dataset-banner">
            <div>
              <span>Active dataset</span>
              <strong>{dataset.name}</strong>
              <small>
                {profile?.rows.toLocaleString()} rows · {profile?.columns}{" "}
                columns · {(dataset.fileSize / 1024).toFixed(1)} KB{" "}
                {dataset.sheetName ? `· ${dataset.sheetName}` : ""}
              </small>
            </div>
            <div>
              <button onClick={undo} disabled={!history.length}>
                Undo
              </button>
              <button onClick={reset}>Reset</button>
              <button onClick={clear}>Clear workspace</button>
              <button
                className="primary-action"
                onClick={() => {
                  location.hash = "#/lab/finance";
                }}
              >
                Continue to Finance
              </button>
            </div>
          </section>
          <section
            className="analysis-controls"
            aria-label="Filter and sort active data"
          >
            <label>
              Filter column
              <select
                value={filterColumn}
                onChange={(e) => {
                  setFilterColumn(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">No filter</option>
                {dataset.columns.map((column) => (
                  <option key={column}>{column}</option>
                ))}
              </select>
            </label>
            <label>
              Contains
              <input
                value={filterValue}
                disabled={!filterColumn}
                onChange={(e) => {
                  setFilterValue(e.target.value);
                  setPage(0);
                }}
                placeholder="Text or value"
              />
            </label>
            <label>
              Sort column
              <select
                value={sortColumn}
                onChange={(e) => {
                  setSortColumn(e.target.value);
                  setPage(0);
                }}
              >
                <option value="">Original order</option>
                {dataset.columns.map((column) => (
                  <option key={column}>{column}</option>
                ))}
              </select>
            </label>
            <label>
              Direction
              <select
                value={sortDirection}
                disabled={!sortColumn}
                onChange={(e) =>
                  setSortDirection(e.target.value as typeof sortDirection)
                }
              >
                <option value="ascending">Ascending</option>
                <option value="descending">Descending</option>
              </select>
            </label>
            <strong>{analysisRows.length.toLocaleString()} visible rows</strong>
          </section>
          {tab === "overview" && profile && (
            <section className="studio-section">
              <div className="metric-row">
                <div>
                  <span>Rows</span>
                  <strong>{profile.rows.toLocaleString()}</strong>
                </div>
                <div>
                  <span>Columns</span>
                  <strong>{profile.columns}</strong>
                </div>
                <div>
                  <span>Completeness</span>
                  <strong>{(profile.completeness * 100).toFixed(1)}%</strong>
                </div>
                <div>
                  <span>Duplicates</span>
                  <strong>{profile.duplicates}</strong>
                </div>
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Column</th>
                      <th>Type</th>
                      <th>Missing</th>
                      <th>Unique</th>
                      <th>Mean / top value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {profile.columnProfiles.map((c) => (
                      <tr key={c.name}>
                        <td>{c.name}</td>
                        <td>{c.type}</td>
                        <td>{c.missing}</td>
                        <td>{c.unique}</td>
                        <td>
                          {c.numeric
                            ? fmt(c.numeric.mean)
                            : c.topValues?.[0]?.value || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h2>Data preview</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      {dataset.columns.map((c) => (
                        <th key={c}>{c}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {analysisRows
                      .slice(page * 25, page * 25 + 25)
                      .map((row, i) => (
                        <tr key={i}>
                          {dataset.columns.map((c) => (
                            <td key={c}>
                              {row[c] instanceof Date
                                ? (row[c] as Date).toISOString().slice(0, 10)
                                : String(row[c] ?? "")}
                            </td>
                          ))}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
              <div className="pagination">
                <button disabled={!page} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </button>
                <span>
                  Rows {page * 25 + 1}–
                  {Math.min((page + 1) * 25, analysisRows.length)}
                </span>
                <button
                  disabled={(page + 1) * 25 >= analysisRows.length}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </button>
              </div>
            </section>
          )}
          {tab === "clean" && (
            <section className="studio-section cleaning-grid">
              <article>
                <span>Quality findings</span>
                <h2>
                  {profile?.missing || 0} missing cells.
                  <br />
                  {profile?.duplicates || 0} duplicate rows.
                </h2>
                <p>
                  Potential numeric outliers use the transparent 1.5× IQR rule
                  and are flagged for review, never removed automatically.
                </p>
                <ul>
                  {profile?.columnProfiles
                    .filter((c) => c.numeric)
                    .map((c) => {
                      const s = c.numeric!,
                        out = dataset.rows.filter(
                          (r) =>
                            typeof r[c.name] === "number" &&
                            ((r[c.name] as number) < s.q1 - 1.5 * s.iqr ||
                              (r[c.name] as number) > s.q3 + 1.5 * s.iqr),
                        ).length;
                      return (
                        <li key={c.name}>
                          {c.name}: {out} potential outlier
                          {out === 1 ? "" : "s"}
                        </li>
                      );
                    })}
                </ul>
              </article>
              <article className="clean-controls">
                <button
                  onClick={() =>
                    transform("Remove duplicate rows", (rows, columns) => ({
                      rows: removeDuplicates(rows, columns),
                    }))
                  }
                >
                  Remove duplicate rows
                </button>
                <button
                  onClick={() =>
                    transform("Trim text whitespace", (rows) => ({
                      rows: rows.map((r) =>
                        Object.fromEntries(
                          Object.entries(r).map(([k, v]) => [
                            k,
                            typeof v === "string" ? v.trim() : v,
                          ]),
                        ),
                      ),
                    }))
                  }
                >
                  Trim text whitespace
                </button>
                <label>
                  Column
                  <select
                    value={selectedColumn}
                    onChange={(e) => setSelectedColumn(e.target.value)}
                  >
                    <option value="">Select</option>
                    {dataset.columns.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <div className="inline-controls">
                  <select
                    value={fillMethod}
                    onChange={(e) =>
                      setFillMethod(e.target.value as typeof fillMethod)
                    }
                  >
                    <option>mean</option>
                    <option>median</option>
                  </select>
                  <button
                    disabled={
                      !selectedColumn || !numeric.includes(selectedColumn)
                    }
                    onClick={() =>
                      transform(
                        `Fill ${selectedColumn} with ${fillMethod}`,
                        (rows) => {
                          const vals = rows
                              .map((r) => r[selectedColumn])
                              .filter((value): value is number => typeof value === "number" && Number.isFinite(value)),
                            s = numericStats(vals),
                            fill = s
                              ? fillMethod === "mean"
                                ? s.mean
                                : s.median
                              : 0;
                          return {
                            rows: rows.map((r) => ({
                              ...r,
                              [selectedColumn]:
                                r[selectedColumn] === null
                                  ? fill
                                  : r[selectedColumn],
                            })),
                          };
                        },
                      )
                    }
                  >
                    Fill missing numeric values
                  </button>
                </div>
                <button
                  disabled={!selectedColumn}
                  onClick={() =>
                    transform(`Remove ${selectedColumn}`, (rows, columns) => ({
                      rows: rows.map((r) => {
                        const n = { ...r };
                        delete n[selectedColumn];
                        return n;
                      }),
                      columns: columns.filter((c) => c !== selectedColumn),
                    }))
                  }
                >
                  Remove selected column
                </button>
                <div className="inline-controls">
                  <select
                    value={renameFrom}
                    onChange={(e) => setRenameFrom(e.target.value)}
                  >
                    <option value="">Rename column</option>
                    {dataset.columns.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <input
                    value={renameTo}
                    onChange={(e) => setRenameTo(e.target.value)}
                    placeholder="New name"
                  />
                  <button
                    disabled={
                      !renameFrom ||
                      !renameTo ||
                      dataset.columns.includes(renameTo)
                    }
                    onClick={() => {
                      transform(
                        `Rename ${renameFrom} to ${renameTo}`,
                        (rows, columns) => ({
                          rows: rows.map((r) => {
                            const n = { ...r, [renameTo]: r[renameFrom] };
                            delete n[renameFrom];
                            return n;
                          }),
                          columns: columns.map((c) =>
                            c === renameFrom ? renameTo : c,
                          ),
                        }),
                      );
                      setRenameFrom("");
                      setRenameTo("");
                    }}
                  >
                    Rename
                  </button>
                </div>
                <div className="history">
                  <span>Transformation history</span>
                  {history.length ? (
                    history.map((h, i) => (
                      <p key={h.id}>
                        {i + 1}. {h.label}
                      </p>
                    ))
                  ) : (
                    <p>No transformations applied.</p>
                  )}
                </div>
              </article>
            </section>
          )}
          {tab === "visualize" && (
            <section className="studio-section">
              <div className="control-grid">
                <label>
                  Chart type
                  <select
                    value={chartType}
                    onChange={(e) =>
                      setChartType(e.target.value as typeof chartType)
                    }
                  >
                    {[
                      "bar",
                      "line",
                      "scatter",
                      "histogram",
                      "box",
                      "donut",
                      "heatmap",
                      "regression",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  X / category
                  <select value={x} onChange={(e) => setX(e.target.value)}>
                    <option value="">Select</option>
                    {dataset.columns.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Y / numeric
                  <select value={y} onChange={(e) => setY(e.target.value)}>
                    <option value="">Select</option>
                    {numeric.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Aggregation
                  <select
                    value={aggregation}
                    onChange={(e) =>
                      setAggregation(e.target.value as typeof aggregation)
                    }
                  >
                    {["sum", "mean", "count", "min", "max"].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Title
                  <input
                    value={chartTitle}
                    onChange={(e) => setChartTitle(e.target.value)}
                  />
                </label>
              </div>
              <StudioChart
                rows={analysisRows}
                x={x}
                y={y}
                type={chartType}
                aggregation={aggregation}
                title={chartTitle}
              />
              <button
                onClick={() => {
                  const svg = document.querySelector(".studio-chart svg");
                  if (svg)
                    download(
                      "decision-studio-chart.svg",
                      new XMLSerializer().serializeToString(svg),
                      "image/svg+xml",
                    );
                }}
              >
                Export chart as SVG
              </button>
            </section>
          )}
          {tab === "statistics" && (
            <section className="studio-section">
              <div className="control-grid">
                <label>
                  X variable
                  <select
                    value={statX}
                    onChange={(e) => setStatX(e.target.value)}
                  >
                    <option value="">Select numeric column</option>
                    {numeric.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Y variable
                  <select
                    value={statY}
                    onChange={(e) => setStatY(e.target.value)}
                  >
                    <option value="">Select numeric column</option>
                    {numeric.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="metric-row">
                <div>
                  <span>Pearson correlation</span>
                  <strong>{corr === null ? "—" : fmt(corr)}</strong>
                </div>
                <div>
                  <span>Spearman correlation</span>
                  <strong>{spear === null ? "—" : fmt(spear)}</strong>
                </div>
                <div>
                  <span>Regression slope</span>
                  <strong>{reg ? fmt(reg.slope) : "—"}</strong>
                </div>
                <div>
                  <span>R-squared</span>
                  <strong>{reg ? fmt(reg.rSquared) : "—"}</strong>
                </div>
              </div>
              <p className="method-note">
                Pairwise complete observations only. Sample variance and
                standard deviation use n−1. Correlation does not establish
                causation; no statistical significance is claimed.
              </p>
            </section>
          )}
          {tab === "sql" && (
            <section className="studio-section sql-panel">
              <div>
                <span>Read-only SQL subset</span>
                <p>
                  Table name: <code>data</code>. Supports SELECT, one WHERE
                  comparison, GROUP BY, COUNT/SUM/AVG/MIN/MAX and LIMIT. Results
                  are capped at 1,000 rows.
                </p>
              </div>
              <textarea
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                spellCheck={false}
              />
              <button onClick={runSql}>Run query</button>
              {sqlError && <p className="error-line">{sqlError}</p>}
              {queryRows.length > 0 && (
                <>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          {Object.keys(queryRows[0]).map((c) => (
                            <th key={c}>{c}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {queryRows.slice(0, 100).map((r, i) => (
                          <tr key={i}>
                            {Object.keys(queryRows[0]).map((c) => (
                              <td key={c}>{String(r[c] ?? "")}</td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <button
                    onClick={() =>
                      download(
                        "sql-results.csv",
                        toCsv(queryRows, Object.keys(queryRows[0])),
                      )
                    }
                  >
                    Export query results
                  </button>
                </>
              )}
            </section>
          )}
          {tab === "export" && (
            <section className="studio-section export-grid">
              <div className="section-heading export-heading">
                <span>Delivery center</span>
                <h2>Take the analysis into the tools you already use.</h2>
                <p>
                  CSV files open directly in Excel, Google Sheets, Power BI and
                  Tableau. SVG charts remain sharp in slides and reports.
                </p>
              </div>
              <button
                onClick={() =>
                  download(
                    "cleaned-dataset.csv",
                    toCsv(dataset.rows, dataset.columns),
                  )
                }
              >
                Download cleaned dataset CSV
              </button>
              <button
                onClick={() =>
                  profile &&
                  download(
                    "descriptive-statistics.csv",
                    [
                      "column,type,missing,unique,mean,median,std_dev",
                      ...profile.columnProfiles.map((c) =>
                        [
                          c.name,
                          c.type,
                          c.missing,
                          c.unique,
                          c.numeric?.mean ?? "",
                          c.numeric?.median ?? "",
                          c.numeric?.standardDeviation ?? "",
                        ]
                          .map((v) => safeCsvValue(v as never))
                          .join(","),
                      ),
                    ].join("\r\n"),
                  )
                }
              >
                Download descriptive statistics
              </button>
              <button
                onClick={() => {
                  const report = {
                    generatedAt: new Date().toISOString(),
                    dataset: dataset.name,
                    profile,
                    transformations: history,
                    methodology:
                      "Sample variance/std-dev; type inference from observed non-missing values; 1.5× IQR outlier flags.",
                    limitations:
                      "Browser session only. Exploratory analysis; not causal evidence.",
                  };
                  download(
                    "decision-studio-report.json",
                    JSON.stringify(report, null, 2),
                    "application/json",
                  );
                }}
              >
                Download analytical report JSON
              </button>
              <button
                className="primary-action"
                onClick={() => {
                  sessionStorage.setItem("studio-guided-demo", guidedDemo ? "true" : "false");
                  location.hash = "#/lab/finance";
                }}
              >
                Continue with this dataset in Finance
              </button>
              <p>
                CSV exports neutralize cells beginning with =, +, − or @ by
                prefixing an apostrophe to reduce spreadsheet formula-injection
                risk.
              </p>
            </section>
          )}
        </>
      )}
    </main>
  );
}
