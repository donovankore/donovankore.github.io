import { DataGuide } from "./WorkspaceGuide";
import { QualityReview, saveSheet } from "./StudioInsights";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { parseCsvRows } from "./dataEngine";
import { dedupeHeaders, detectHeaderRow } from "./importHeuristics";
import { getDevicePolicy, LargeDataEngine } from "./largeDataEngine";
import type { LargeMeta, LargeProfile } from "./largeDataEngine";
import { StudioChart } from "./StudioChart";
import type { DataRow, StudioDataset } from "./types";

type SheetInfo = {
  name: string;
  rows: number;
  columns: number;
  headerRow: number;
  headers: string[];
  preview: unknown[][];
};

type Props = {
  file: File;
  onClear: () => void;
  onSendFinance: (dataset: StudioDataset) => void;
};

const formatBytes = (bytes: number) => {
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes, index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index++;
  }
  return `${value.toFixed(index > 1 ? 1 : 0)} ${units[index]}`;
};

const fmt = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value)
    ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 4 }).format(value)
    : value == null
      ? "—"
      : String(value);

const save = (name: string, content: BlobPart, type: string) => {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
};

export default function LargeDataWorkspace({ file, onClear, onSendFinance }: Props) {
  const policy = useMemo(getDevicePolicy, []);
  const engineRef = useRef<LargeDataEngine | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const [status, setStatus] = useState("Preparing local import…");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [csvPreview, setCsvPreview] = useState<string[][]>([]);
  const [headerRow, setHeaderRow] = useState(0);
  const [sheets, setSheets] = useState<SheetInfo[]>([]);
  const [selectedSheets, setSelectedSheets] = useState<string[]>([]);
  const [sheetHeaders, setSheetHeaders] = useState<Record<string, number>>({});
  const [meta, setMeta] = useState<LargeMeta | null>(null);
  const [profile, setProfile] = useState<LargeProfile | null>(null);
  const [tab, setTab] = useState("overview");
  const [page, setPage] = useState(0);
  const [previewRows, setPreviewRows] = useState<DataRow[]>([]);
  const [previewMs, setPreviewMs] = useState(0);
  const [filterColumn, setFilterColumn] = useState("");
  const [filterValue, setFilterValue] = useState("");
  const [sortColumn, setSortColumn] = useState("");
  const [sortDirection, setSortDirection] = useState<"ascending" | "descending">("ascending");
  const [duplicates, setDuplicates] = useState<{ count: number; ms: number } | null>(null);
  const [chartType, setChartType] = useState<"bar" | "line" | "donut" | "scatter">("bar");
  const [chartX, setChartX] = useState("");
  const [chartY, setChartY] = useState("");
  const [aggregation, setAggregation] = useState("sum");
  const [chartRows, setChartRows] = useState<DataRow[]>([]);
  const [chartDisclosure, setChartDisclosure] = useState("");
  const [chartMs, setChartMs] = useState(0);
  const [statX, setStatX] = useState("");
  const [statY, setStatY] = useState("");
  const [analysis, setAnalysis] = useState<{values:DataRow;source:LargeProfile|null;key:string}|null>(null);
  const [query, setQuery] = useState("SELECT * FROM active_data LIMIT 20");
  const [queryRows, setQueryRows] = useState<DataRow[]>([]);
  const [queryMs, setQueryMs] = useState(0);
  const [mapping, setMapping] = useState(["", "", ""]);

  const extension = file.name.toLowerCase().split(".").pop();
  const memoryEstimate = extension === "xlsx" ? file.size * 8 : file.size * 2.5;
  const memoryBudget = (policy.memoryGB ?? (policy.tier === "mobile" ? 2 : 4)) * 1024 ** 3 * 0.35;
  const update = (stage: string, percent: number) => {
    setStatus(stage);
    setProgress(percent);
  };

  const selection = () =>
    engineRef.current?.selection(filterColumn, filterValue, sortColumn, sortDirection) || "SELECT * FROM active_data";

  const loadPreview = async (nextPage = page) => {
    if (!engineRef.current || !meta) return;
    setBusy(true);
    try {
      const result = await engineRef.current.preview(selection(), nextPage);
      setPreviewRows(result.rows);
      setPreviewMs(result.durationMs);
      setPage(nextPage);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to load preview.");
    } finally {
      setBusy(false);
    }
  };

  const finishImport = async (nextMeta: LargeMeta) => {

    update("Profiling complete dataset locally", 58);
    const nextProfile = await engineRef.current!.profile(update);
    setMeta(nextMeta);
    setProfile(nextProfile);
    const numbers = nextProfile.columnProfiles.filter((column) => column.kind === "number").map((column) => column.name);
    setChartX(nextMeta.columns[0] || "");
    setChartY(numbers[0] || "");
    setStatX(numbers[0] || "");
    setStatY(numbers[1] || numbers[0] || "");
    setMapping([numbers[0] || "", numbers[1] || "", numbers[2] || ""]);
    setProgress(100);
    setStatus("Your data is ready to explore.");
    setBusy(false);
    setTimeout(async () => {
      const result = await engineRef.current?.preview("SELECT * FROM active_data", 0);
      if (result) {
        setPreviewRows(result.rows);
        setPreviewMs(result.durationMs);
      }
    }, 0);
  };

  useEffect(() => {
    let cancelled = false;
    if (file.size > policy.maxBytes) {
      setError(`This ${policy.tier} device tier accepts files up to ${formatBytes(policy.maxBytes)}. The selected file is ${formatBytes(file.size)}.`);
      return;
    }
    if (memoryEstimate > memoryBudget) {
      setError(`The estimated decompressed working set (${formatBytes(memoryEstimate)}) exceeds the safety budget for this device. Use CSV/Parquet, a smaller workbook, or a higher-memory desktop.`);
      return;
    }
    if (extension === "csv") {
      file.slice(0, 256 * 1024).text().then((text) => {
        if (cancelled) return;
        const matrix = parseCsvRows(text).slice(0, 25);
        const detected = detectHeaderRow(matrix.slice(0,12));
        if(!matrix.length){setError("This file is empty. Choose a CSV with column names and data.");return;}
        setCsvPreview(matrix);
        setHeaderRow(detected);
        setStatus(`Header detected on row ${detected + 1}. Confirm the preview, then start import.`);
      }).catch(()=>{if(!cancelled)setError("Could not read this CSV. Choose another file.")});
    } else if (extension === "parquet") {
      setStatus("Parquet schema will be read directly by the local analytical engine.");
    } else if (extension === "xlsx") {
      const worker = new Worker(new URL("./xlsxImport.worker.ts", import.meta.url), { type: "module" });
      workerRef.current = worker;
      worker.onmessage = async (event) => {
        const message = event.data;
        if (message.type === "progress") update(message.stage, message.percent);
        if (message.type === "inspected") {
          const list = message.sheets as SheetInfo[];
          setSheets(list);
          setSelectedSheets(list[0] ? [list[0].name] : []);
          setSheetHeaders(Object.fromEntries(list.map((item) => [item.name, item.headerRow])));
          setStatus(`${list.length} worksheet${list.length === 1 ? "" : "s"} inspected. Select compatible sheets and confirm headers.`);
          setProgress(12);
        }
        if (message.type === "chunk") {
          try {
            await engineRef.current?.importCsvChunk(message.text, message.first);
            worker.postMessage({ type: "ack", id: message.id });
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Unable to load worksheet block.");
            worker.terminate();
            setBusy(false);
          }
        }
        if (message.type === "complete") {
          try {
            const next = await engineRef.current!.finalizeXlsx(file.name, file.size, message.sheets || []);
            await finishImport(next);
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : "Unable to finalize workbook.");
            setBusy(false);
          }
        }
        if (message.type === "error") {
          setError(message.message);
          setBusy(false);
        }
      };
      worker.postMessage({ type: "inspect", file });
    } else setError("Supported large-file formats are CSV, XLSX and Parquet.");
    return () => {
      cancelled = true;
      workerRef.current?.terminate();
      engineRef.current?.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  const startImport = async () => {
    setBusy(true);
    setError("");
    try {
      const engine = new LargeDataEngine();
      engineRef.current = engine;
      await engine.init(update);
      if (extension === "xlsx") {
        if (!selectedSheets.length) throw new Error("Select at least one worksheet.");
        workerRef.current?.postMessage({ type: "import", sheets: selectedSheets, headerRows: sheetHeaders });
      } else {
        const next = await engine.importFlatFile(file, headerRow, update);
        await finishImport(next);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to import this file.");
      setBusy(false);
    }
  };

  const cancel = async () => {
    workerRef.current?.terminate();
    await engineRef.current?.cancel();
    setError("");
    setBusy(false);
    if(!meta) onClear();
    setStatus("Operation cancelled. No dataset was uploaded or retained remotely.");
  };

  const undoLast = async () => {
    if (!engineRef.current) return;
    setBusy(true);
    setError("");
    try {
      await engineRef.current.undo();
      setProfile(await engineRef.current.profile(update));
      setDuplicates(null);
      await loadPreview(0);
      setStatus("Last change undone. Your previous rows are restored.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to undo the last transformation.");
    } finally {
      setBusy(false);
    }
  };

  const scanDuplicateRows = async () => {
    if (!engineRef.current) return;
    setBusy(true);
    setError("");
    try {
      const result = await engineRef.current.scanDuplicates();
      setDuplicates({ count: result.duplicates, ms: result.durationMs });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Duplicate scan was interrupted.");
    } finally {
      setBusy(false);
    }
  };

  const removeDuplicateRows = async () => {
    if (!engineRef.current) return;
    setBusy(true);
    setError("");
    try {
      await engineRef.current.removeDuplicates();
      setProfile(await engineRef.current.profile(update));
      setDuplicates({ count: 0, ms: 0 });
      await loadPreview(0);
      setStatus("Duplicates removed. Download a copy or use Undo to restore the rows.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to remove duplicate rows.");
    } finally {
      setBusy(false);
    }
  };

  const numericColumns = profile?.columnProfiles.filter((column) => column.kind === "number").map((column) => column.name) || [];
  const previewColumns = meta?.columns || (csvPreview[headerRow] ? dedupeHeaders(csvPreview[headerRow]) : []);

  if (!meta)
    return (
      <section className="import-panel large-import-panel">
        <div className="large-import-summary">
          <span>02 / Confirm your file</span>
          <h2>{file.name}</h2>
          <p>{formatBytes(file.size)} · {extension==="csv"?"Check that the highlighted row contains your column names.":extension==="xlsx"?"Choose the worksheets below. The first is selected by default.":"Column names are read from your Parquet file."}</p>
          <div className="import-actions">
            {!error && <button className="go" onClick={startImport} disabled={busy || (extension==="csv"&&!csvPreview.length)||(extension==="xlsx"&&!selectedSheets.length)}>{busy?"Importing…":extension==="xlsx"&&!selectedSheets.length?(sheets.length?"Select a worksheet":"Reading workbook…"):"Import and view data"}</button>}
            {busy?<button onClick={cancel}>Cancel import</button>:<button onClick={onClear}>Choose another file</button>}
          </div>
          {busy && <div className="progress-panel" role="status"><span>{status}</span><progress max="100" value={progress}/></div>}
          {error && <p className="error-line" role="alert">{error}</p>}
        </div>
        {csvPreview.length > 0 && (
          <div className="header-preview">
            <div className="section-heading">
              <span>Preview</span>
              <h2>Column names · Row {headerRow + 1}</h2>
            </div>
            <div className="table-wrap large-preview">
              <table><tbody>{csvPreview.slice(0, Math.max(7,headerRow+1)).map((row, index) => <tr className={index === headerRow ? "detected-header" : ""} key={index}>{row.slice(0, 12).map((cell, column) => <td key={column}>{String(cell ?? "")}</td>)}</tr>)}</tbody></table>
            </div>
          </div>
        )}
        {sheets.length > 0 && (
          <div className="sheet-selection">
            <div className="section-heading"><span>Workbook inspection</span><h2>Select one or combine compatible worksheets.</h2></div>
            {sheets.map((item) => (
              <article key={item.name}>
                <label className="sheet-check"><input type="checkbox" checked={selectedSheets.includes(item.name)} onChange={(event) => setSelectedSheets((current) => event.target.checked ? [...current, item.name] : current.filter((name) => name !== item.name))}/><strong>{item.name}</strong></label>
                <span>{item.rows.toLocaleString()} rows · {item.columns} columns · header row {(sheetHeaders[item.name] ?? item.headerRow) + 1}</span>
                {advanced && <label>Header row<input type="number" min="1" max="25" value={(sheetHeaders[item.name] ?? item.headerRow) + 1} onChange={(event) => setSheetHeaders((current) => ({ ...current, [item.name]: Math.max(0, Number(event.target.value) - 1) }))}/></label>}
                <div className="sheet-header-list">{item.headers.slice(0, 12).join(" · ")}</div>
              </article>
            ))}
          </div>
        )}
        {extension !== "parquet" && <button className="advanced-toggle" onClick={() => setAdvanced((value) => !value)}>{advanced ? "Hide advanced header options" : "Change header row"}</button>}
        {advanced && extension === "csv" && <label className="header-control">Header row<input type="number" min="1" max="25" value={headerRow + 1} onChange={(event) => setHeaderRow(Math.max(0, Number(event.target.value) - 1))}/></label>}
        <details><summary>File limits on this device</summary><p>Up to {formatBytes(policy.maxBytes)} · {policy.maxRows.toLocaleString()} rows · {policy.maxColumns.toLocaleString()} columns. Estimated memory use · {formatBytes(memoryEstimate)}.</p></details>
      </section>
    );

  const runChart = async () => {
    if (!engineRef.current || !chartX || !chartY) return;
    setBusy(true);
    try {
      if (chartType === "scatter") {
        const result = await engineRef.current.scatter(selection(), chartX, chartY);
        setChartRows(result.rows);
        setChartDisclosure(result.disclosure);
        setChartMs(result.durationMs);
      } else {
        const result = await engineRef.current.aggregate(selection(), chartX, chartY, aggregation);
        setChartRows(result.rows);
        setChartDisclosure(result.disclosure);
        setChartMs(result.durationMs);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to generate chart.");
    } finally { setBusy(false); }
  };

  const statsKey = JSON.stringify([filterColumn,filterValue,statX,statY]);
  const stats = analysis && analysis.key === statsKey && analysis.source === profile ? analysis.values : null;
  const runStats = async () => {
    if (!engineRef.current || !statX || !statY) return;
    setBusy(true);
    setAnalysis(null);
    try {
      const values = await engineRef.current.statistics(selection(), statX, statY);
      setAnalysis({values,source:profile,key:statsKey});
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to calculate statistics."); }
    finally { setBusy(false); }
  };

  const runQuery = async () => {
    if (!engineRef.current) return;
    setBusy(true);
    try {
      const result = await engineRef.current.query(query);
      setQueryRows(result.rows);
      setQueryMs(result.durationMs);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Query failed."); }
    finally { setBusy(false); }
  };

  const exportFile = async (format: "csv" | "parquet") => {
    if (!engineRef.current) return;
    setBusy(true);
    update(`Exporting full dataset as ${format.toUpperCase()}`, 40);
    try {
      const result = await engineRef.current.export(format);
      save(`decision-studio-${meta.name.replace(/\.[^.]+$/, "")}.${format}`, result.buffer as unknown as BlobPart, format === "csv" ? "text/csv" : "application/vnd.apache.parquet");
      update(`Full ${format.toUpperCase()} export generated in ${(result.durationMs / 1000).toFixed(2)} seconds.`, 100);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Export failed."); }
    finally { setBusy(false); }
  };

  return (
    <>
      <DataGuide tab={tab} select={setTab} />
      <section className="dataset-banner">
        <div><span>Active dataset</span><strong>{meta.name}</strong><small>{(profile?.rows ?? meta.rows).toLocaleString()} {(profile?.rows ?? meta.rows) === 1 ? "row" : "rows"} · {meta.columns.length.toLocaleString()} columns · {formatBytes(meta.fileSize)} · {meta.sourceFormat}</small></div>
        <div><button disabled={!engineRef.current?.getHistory().length || busy} onClick={undoLast}>Undo</button><button onClick={()=>{if(!engineRef.current?.getHistory().length||window.confirm("Clear this dataset and its changes? Download a copy first if needed."))onClear()}}>Clear workspace</button></div>
      </section>
      <details className="filter-drawer"><summary>Filter and sort {filterColumn && filterValue ? "· Filter selected" : ""}</summary><section className="analysis-controls" aria-label="Large dataset filter and sort">
        <label>Filter column<select value={filterColumn} onChange={(event) => setFilterColumn(event.target.value)}><option value="">No filter</option>{meta.columns.map((column) => <option key={column}>{column}</option>)}</select></label>
        <label>Contains<input value={filterValue} disabled={!filterColumn} onChange={(event) => setFilterValue(event.target.value)} placeholder="Text or value"/></label>
        <label>Sort column<select value={sortColumn} onChange={(event) => setSortColumn(event.target.value)}><option value="">Original order</option>{meta.columns.map((column) => <option key={column}>{column}</option>)}</select></label>
        <label>Direction<select value={sortDirection} disabled={!sortColumn} onChange={(event) => setSortDirection(event.target.value as typeof sortDirection)}><option value="ascending">Ascending</option><option value="descending">Descending</option></select></label>
        <button onClick={() => loadPreview(0)} disabled={busy}>Apply filters and sort</button>
      </section></details>
      <div className="progress-panel compact-progress" aria-live="polite"><div><span>{status}</span><strong>{busy ? "Working" : error ? "Check details" : "Ready"}</strong></div>{busy&&<progress max="100" value={progress}/>}{busy && <button onClick={cancel}>Cancel current operation</button>}</div>
      {error && <p className="error-line workspace-error" role="alert">{error}</p>}
      {tab === "overview" && profile && (
        <section className="studio-section">
          <div className="metric-row"><div><span>Rows</span><strong>{profile.rows.toLocaleString()}</strong></div><div><span>Columns</span><strong>{profile.columns.toLocaleString()}</strong></div><div><span>Missing cells</span><strong>{profile.missing.toLocaleString()}</strong></div><div><span>Duplicate rows</span><strong>{duplicates ? duplicates.count.toLocaleString() : "Not checked"}</strong></div></div>
          <QualityReview profile={profile} />
          <p className="method-note">Missing counts and numeric statistics use the full dataset. Distinct counts are approximate. {profile.typeInferenceSampleRows > 0 ? `Text type inference inspects a disclosed reservoir sample of up to ${profile.typeInferenceSampleRows.toLocaleString()} rows.` : "Database-native types are used for this wide dataset."}</p>
          <div className="table-wrap"><table><thead><tr><th>Column</th><th>Type</th><th>Missing</th><th>Approx. unique</th><th>Mean / top value</th></tr></thead><tbody>{profile.columnProfiles.map((column) => <tr key={column.name}><td>{column.name}</td><td>{column.kind}<small> · {column.databaseType}</small></td><td>{column.missing.toLocaleString()}</td><td>{column.uniqueApproximate.toLocaleString()}</td><td>{column.kind === "number" ? fmt(column.mean) : column.topValue || "—"}</td></tr>)}</tbody></table></div>
          <div className="section-heading"><span>Windowed preview · 50 rows rendered</span><h2>Data preview</h2></div>
          <div className="table-wrap large-preview"><table><thead><tr>{previewColumns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{previewRows.map((row, index) => <tr key={index}>{previewColumns.map((column) => <td key={column}>{fmt(row[column])}</td>)}</tr>)}</tbody></table></div>
          <div className="pagination"><button disabled={!page || busy} onClick={() => loadPreview(page - 1)}>Previous</button><span>Window {(page * 50 + 1).toLocaleString()}–{(page * 50 + previewRows.length).toLocaleString()} · {previewMs.toFixed(1)} ms</span><button disabled={busy || previewRows.length < 50} onClick={() => loadPreview(page + 1)}>Next</button></div>
        </section>
      )}
      {tab === "clean" && (
        <section className="studio-section cleaning-grid"><article><span>Exact quality operations</span><h2>Find duplicate rows.</h2><p>Check for repeated rows first. Remove them only if the repetitions are mistakes. You can undo the change.</p>{duplicates && <strong>{duplicates.count===0?"No duplicates remain":duplicates.count.toLocaleString()+(duplicates.count===1?" duplicate":" duplicates")}</strong>}</article><article className="clean-controls"><button disabled={busy} onClick={scanDuplicateRows}>Check for duplicates</button><button disabled={busy || duplicates?.count===0} onClick={removeDuplicateRows}>Remove duplicate rows</button><div className="history"><span>Transformation history</span>{engineRef.current?.getHistory().length ? engineRef.current.getHistory().map((item, index) => <p key={index}>{index + 1}. {item}</p>) : <p>No transformations applied.</p>}</div></article></section>
      )}
      {tab === "visualize" && (
        <section className="studio-section"><div className="control-grid"><label>Chart type<select value={chartType} onChange={(event) => setChartType(event.target.value as typeof chartType)}>{["bar", "line", "donut", "scatter"].map((item) => <option key={item}>{item}</option>)}</select></label><label>X / category<select value={chartX} onChange={(event) => setChartX(event.target.value)}>{meta.columns.map((column) => <option key={column}>{column}</option>)}</select></label><label>Y / numeric<select value={chartY} onChange={(event) => setChartY(event.target.value)}>{numericColumns.map((column) => <option key={column}>{column}</option>)}</select></label><label>Aggregation<select value={aggregation} disabled={chartType === "scatter"} onChange={(event) => setAggregation(event.target.value)}>{["sum", "mean", "count", "min", "max"].map((item) => <option key={item}>{item}</option>)}</select></label><button disabled={busy || !chartX || !chartY} onClick={runChart}>Generate chart</button></div>{chartRows.length > 0 && <><StudioChart rows={chartRows} x={chartType === "scatter" ? "x" : "label"} y={chartType === "scatter" ? "y" : "value"} type={chartType} aggregation="sum" title=""/><p className="method-note">{chartDisclosure} Query time: {chartMs.toFixed(1)} ms.</p></>}</section>
      )}
      {tab === "statistics" && (
        <section className="studio-section"><div className="control-grid"><label>X variable<select value={statX} onChange={(event) => setStatX(event.target.value)}>{numericColumns.map((column) => <option key={column}>{column}</option>)}</select></label><label>Y variable<select value={statY} onChange={(event) => setStatY(event.target.value)}>{numericColumns.map((column) => <option key={column}>{column}</option>)}</select></label><button disabled={busy || !statX || !statY} onClick={runStats}>Run exact statistics</button></div>{stats && <><div className="metric-row"><div><span>Complete pairs</span><strong>{fmt(stats.n)}</strong></div><div><span>Pearson correlation</span><strong>{fmt(stats.pearson)}</strong></div><div><span>Regression slope</span><strong>{fmt(stats.slope)}</strong></div><div><span>R-squared</span><strong>{fmt(stats.r_squared)}</strong></div></div><p className="method-note">Full filtered dataset · {fmt(stats.durationMs)} ms · pairwise complete numeric observations.</p>
          <button onClick={()=>saveSheet("filtered-statistics", [
            ["X","Y","Filter column","Contains","Pairs","Pearson","Slope","R squared"],
            [statX,statY,filterColumn,filterValue,...[stats.n,stats.pearson,stats.slope,stats.r_squared].map(v=>typeof v==="number"&&Number.isFinite(v)?v:null)]
          ])}>Export filtered statistics CSV</button></>}</section>
      )}
      {tab === "sql" && (
        <section className="studio-section sql-panel"><div><span>DuckDB-WASM read-only SQL</span><p>Query the <code>active_data</code> view. Results shown in the interface are capped at 1,000 rows; aggregations still scan the complete selected dataset.</p></div><textarea value={query} onChange={(event) => setQuery(event.target.value)} spellCheck={false}/><button disabled={busy} onClick={runQuery}>Run query</button>{queryRows.length > 0 && <><p className="method-note">{queryRows.length.toLocaleString()} result rows · {queryMs.toFixed(1)} ms</p><div className="table-wrap large-preview"><table><thead><tr>{Object.keys(queryRows[0]).map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{queryRows.slice(0, 100).map((row, index) => <tr key={index}>{Object.keys(queryRows[0]).map((column) => <td key={column}>{fmt(row[column])}</td>)}</tr>)}</tbody></table></div></>}</section>
      )}
      {tab === "export" && (
        <section className="studio-section"><div className="export-grid"><button disabled={busy} onClick={() => exportFile("csv")}>Export full dataset as CSV</button><button disabled={busy} onClick={() => exportFile("parquet")}>Export full dataset as Parquet</button></div><div className="section-heading"><span>Financial mapping</span><h2>Carry exact column totals into the financial workspace.</h2></div><div className="mapping-panel"><div><span>Full-dataset SUM mapping</span><strong role="status">{numericColumns.length < 3 ? "Three numeric columns are needed." : new Set(mapping).size < 3 ? "Use each column only once." : "All rows included"}</strong></div>{mapping.map((value, index) => <label key={index}>{["Revenue", "Variable costs", "Fixed costs"][index]}<select value={value} onChange={(event) => setMapping((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))}><option value="">Select numeric column</option>{numericColumns.map((column) => <option key={column}>{column}</option>)}</select></label>)}<button disabled={busy || new Set(mapping).size !== 3 || mapping.some((value) => !value)} onClick={async () => { const sums = await engineRef.current!.exactSums(mapping); const row = Object.fromEntries(mapping.map((column) => [column, Number(sums[column] || 0)])); onSendFinance({ name: `${meta.name} exact totals`, columns: mapping, financialMap: { revenue: mapping[0], variable: mapping[1], fixed: mapping[2] }, rows: [row], originalRows: [{ ...row }], fileSize: 0 }); location.hash = "#/lab/finance"; }}>Use exact totals in Finance</button></div></section>
      )}
    </>
  );
}
