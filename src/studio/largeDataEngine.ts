import * as duckdb from "@duckdb/duckdb-wasm";
import duckdbMvp from "@duckdb/duckdb-wasm/dist/duckdb-mvp.wasm?url";
import duckdbEh from "@duckdb/duckdb-wasm/dist/duckdb-eh.wasm?url";
import mvpWorker from "@duckdb/duckdb-wasm/dist/duckdb-browser-mvp.worker.js?url";
import ehWorker from "@duckdb/duckdb-wasm/dist/duckdb-browser-eh.worker.js?url";
import type { DataRow } from "./types";

const BUNDLES: duckdb.DuckDBBundles = {
  mvp: { mainModule: duckdbMvp, mainWorker: mvpWorker },
  eh: { mainModule: duckdbEh, mainWorker: ehWorker },
};

export type DevicePolicy = {
  tier: "mobile" | "standard" | "high-memory desktop";
  maxBytes: number;
  maxRows: number;
  maxColumns: number;
  memoryGB: number | null;
};

export type LargeColumnProfile = {
  name: string;
  databaseType: string;
  kind: "number" | "date" | "text" | "boolean";
  missing: number;
  uniqueApproximate: number;
  mean?: number;
  median?: number;
  standardDeviation?: number;
  min?: string | number;
  max?: string | number;
  topValue?: string;
};

export type LargeProfile = {
  rows: number;
  columns: number;
  missing: number;
  duplicates: number | null;
  columnProfiles: LargeColumnProfile[];
  profiledAt: string;
  typeInferenceSampleRows: number;
};

export type LargeMeta = {
  name: string;
  fileSize: number;
  rows: number;
  columns: string[];
  columnTypes: Record<string, string>;
  sourceFormat: "CSV" | "XLSX" | "Parquet";
  storageMode: "lazy file scan" | "columnar in-memory table";
  sheets?: string[];
};

export const getDevicePolicy = (): DevicePolicy => {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null;
  const heapLimit = (performance as Performance & { memory?: { jsHeapSizeLimit?: number } }).memory?.jsHeapSizeLimit ?? 0;
  const mobile = matchMedia("(max-width: 767px)").matches || (memory !== null && memory <= 4);
  if (mobile)
    return { tier: "mobile", maxBytes: 64 * 1024 ** 2, maxRows: 1_000_000, maxColumns: 500, memoryGB: memory };
  if ((memory !== null && memory >= 8) || (memory === null && heapLimit >= 3 * 1024 ** 3))
    return { tier: "high-memory desktop", maxBytes: 250 * 1024 ** 2, maxRows: 5_000_000, maxColumns: 1000, memoryGB: memory };
  return { tier: "standard", maxBytes: 128 * 1024 ** 2, maxRows: 2_000_000, maxColumns: 750, memoryGB: memory };
};

const quoteId = (value: string) => `"${value.replace(/"/g, '""')}"`;
const quoteText = (value: string) => `'${value.replace(/'/g, "''")}'`;
const scalar = (value: unknown, arrowType = "") => {
  if (value == null) return null;
  if (/date/i.test(arrowType)) {
    const date = value instanceof Date ? value : new Date(Number(value));
    if (!Number.isNaN(date.getTime())) return date.toISOString().slice(0, 10);
  }
  if (/timestamp/i.test(arrowType)) {
    let milliseconds = Number(value);
    if (/micro/i.test(arrowType)) milliseconds /= 1_000;
    else if (/nano/i.test(arrowType)) milliseconds /= 1_000_000;
    else if (/second/i.test(arrowType) && !/milli/i.test(arrowType)) milliseconds *= 1_000;
    const date = value instanceof Date ? value : new Date(milliseconds);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  if (typeof value === "bigint") return Number(value);
  if (value && typeof value === "object" && "toString" in value && !(value instanceof Date)) {
    const text = String(value);
    if (/^-?\d+(?:\.\d+)?$/.test(text)) return Number(text);
  }
  return value as string | number | boolean | Date | null;
};

export class LargeDataEngine {
  private db: duckdb.AsyncDuckDB | null = null;
  private conn: duckdb.AsyncDuckDBConnection | null = null;
  private activeQuery = "SELECT * FROM source_data";
  private transformations: Array<{ label: string; query: string }> = [];
  private chunkIndex = 0;
  meta: LargeMeta | null = null;

  async init(onProgress?: (stage: string, percent: number) => void) {
    if (this.db && this.conn) return;
    onProgress?.("Starting local analytical engine", 3);
    const bundle = await duckdb.selectBundle(BUNDLES);
    const worker = new Worker(bundle.mainWorker!);
    this.db = new duckdb.AsyncDuckDB(new duckdb.VoidLogger(), worker);
    await this.db.instantiate(bundle.mainModule, bundle.pthreadWorker);
    this.conn = await this.db.connect();
    onProgress?.("Local analytical engine ready", 12);
  }

  private ensure() {
    if (!this.db || !this.conn) throw new Error("The local analytical engine is not ready.");
    return { db: this.db, conn: this.conn };
  }

  private async rows(sql: string): Promise<DataRow[]> {
    const { conn } = this.ensure();
    const table = await conn.query(sql);
    const fields = table.schema.fields;
    return table.toArray().map((row) =>
      Object.fromEntries(fields.map((field) => [field.name, scalar((row as unknown as Record<string, unknown>)[field.name], String(field.type))])),
    ) as DataRow[];
  }

  async importFlatFile(file: File, headerRow: number, onProgress?: (stage: string, percent: number) => void) {
    const { db, conn } = this.ensure();
    const ext = file.name.toLowerCase().split(".").pop();
    const virtualName = `source-${Date.now()}.${ext}`;
    onProgress?.("Registering file locally", 18);
    await db.registerFileHandle(virtualName, file, duckdb.DuckDBDataProtocol.BROWSER_FILEREADER, true);
    onProgress?.("Inspecting schema", 32);
    if (ext === "parquet") {
      await conn.query(`CREATE VIEW source_data AS SELECT * FROM read_parquet(${quoteText(virtualName)})`);
    } else {
      await conn.query(
        `CREATE VIEW source_data AS SELECT * FROM read_csv_auto(${quoteText(virtualName)}, header=true, skip=${Math.max(0, headerRow)}, sample_size=200000, ignore_errors=false)`,
      );
    }
    await this.resetView();
    onProgress?.("Counting rows and columns", 55);
    return this.refreshMeta(file.name, file.size, ext === "parquet" ? "Parquet" : "CSV", "lazy file scan");
  }

  async importCsvChunk(text: string, first: boolean) {
    const { db, conn } = this.ensure();
    const name = `xlsx-chunk-${this.chunkIndex++}.csv`;
    await db.registerFileText(name, text);
    if (first) {
      await conn.query(`CREATE TABLE source_data AS SELECT * FROM read_csv_auto(${quoteText(name)}, header=true, all_varchar=true)`);
    } else {
      await conn.query(`INSERT INTO source_data BY NAME SELECT * FROM read_csv_auto(${quoteText(name)}, header=true, all_varchar=true)`);
    }
    await db.dropFile(name);
  }

  async finalizeXlsx(name: string, size: number, sheets: string[]) {
    await this.resetView();
    return this.refreshMeta(name, size, "XLSX", "columnar in-memory table", sheets);
  }

  private async refreshMeta(
    name: string,
    fileSize: number,
    sourceFormat: LargeMeta["sourceFormat"],
    storageMode: LargeMeta["storageMode"],
    sheets?: string[],
  ) {
    const description = await this.rows("DESCRIBE active_data");
    const count = await this.rows("SELECT count(*) AS rows FROM active_data");
    const columns = description.map((row) => String(row.column_name));
    const columnTypes = Object.fromEntries(description.map((row) => [String(row.column_name), String(row.column_type)]));
    this.meta = { name, fileSize, rows: Number(count[0]?.rows || 0), columns, columnTypes, sourceFormat, storageMode, sheets };
    const policy = getDevicePolicy();
    if (this.meta.rows > policy.maxRows)
      throw new Error(`This device tier supports up to ${policy.maxRows.toLocaleString()} rows; this dataset contains ${this.meta.rows.toLocaleString()}.`);
    if (columns.length > policy.maxColumns)
      throw new Error(`This device tier supports up to ${policy.maxColumns.toLocaleString()} columns; this dataset contains ${columns.length.toLocaleString()}.`);
    return this.meta;
  }

  private async resetView() {
    const { conn } = this.ensure();
    this.activeQuery = "SELECT * FROM source_data";
    this.transformations = [];
    await conn.query(`CREATE OR REPLACE VIEW active_data AS ${this.activeQuery}`);
  }

  getHistory() {
    return this.transformations.map((item) => item.label);
  }

  async undo() {
    this.transformations.pop();
    this.activeQuery = this.transformations.at(-1)?.query || "SELECT * FROM source_data";
    await this.ensure().conn.query(`CREATE OR REPLACE VIEW active_data AS ${this.activeQuery}`);
    if (this.meta) this.meta.rows = Number((await this.rows("SELECT count(*) AS rows FROM active_data"))[0]?.rows || 0);
  }

  async removeDuplicates() {
    const query = `SELECT DISTINCT * FROM (${this.activeQuery}) current_data`;
    this.transformations.push({ label: "Remove duplicate rows", query });
    this.activeQuery = query;
    await this.ensure().conn.query(`CREATE OR REPLACE VIEW active_data AS ${query}`);
    if (this.meta) this.meta.rows = Number((await this.rows("SELECT count(*) AS rows FROM active_data"))[0].rows);
  }

  async scanDuplicates() {
    const started = performance.now();
    const result = await this.rows("SELECT count(*) AS total FROM active_data");
    const total = Number(result[0]?.total || 0);
    const distinct = Number((await this.rows("SELECT count(*) AS n FROM (SELECT DISTINCT * FROM active_data)"))[0]?.n || 0);
    return { duplicates: total - distinct, durationMs: performance.now() - started };
  }

  selection(filterColumn = "", filterValue = "", sortColumn = "", direction: "ascending" | "descending" = "ascending") {
    let sql = "SELECT * FROM active_data";
    if (filterColumn && filterValue.trim())
      sql += ` WHERE lower(cast(${quoteId(filterColumn)} AS VARCHAR)) LIKE ${quoteText(`%${filterValue.trim().toLowerCase()}%`)}`;
    if (sortColumn) sql += ` ORDER BY ${quoteId(sortColumn)} ${direction === "descending" ? "DESC" : "ASC"} NULLS LAST`;
    return sql;
  }

  async preview(selection: string, page: number, pageSize = 50) {
    const started = performance.now();
    const result = await this.rows(`SELECT * FROM (${selection}) visible LIMIT ${pageSize} OFFSET ${page * pageSize}`);
    return { rows: result, durationMs: performance.now() - started };
  }

  async profile(onProgress?: (stage: string, percent: number) => void): Promise<LargeProfile> {
    if (!this.meta) throw new Error("Import a dataset first.");
    const profiles: LargeColumnProfile[] = [];
    let missingTotal = 0;
    const sampleRows = Math.min(100000, this.meta.rows);
    if (this.meta.columns.length > 100) {
      const batchSize = 40;
      for (let start = 0; start < this.meta.columns.length; start += batchSize) {
        const batch = this.meta.columns.slice(start, start + batchSize);
        const expressions = batch.flatMap((name, index) => {
          const id = quoteId(name), key = start + index;
          const dbType = this.meta!.columnTypes[name];
          const numeric = /INT|DECIMAL|DOUBLE|FLOAT|REAL|HUGEINT/i.test(dbType);
          return [
            `count(*) FILTER (WHERE ${id} IS NULL OR trim(cast(${id} AS VARCHAR)) = '') AS ${quoteId(`m_${key}`)}`,
            `approx_count_distinct(${id}) AS ${quoteId(`u_${key}`)}`,
            numeric ? `avg(try_cast(${id} AS DOUBLE)) AS ${quoteId(`a_${key}`)}` : `NULL AS ${quoteId(`a_${key}`)}`,
            numeric ? `median(try_cast(${id} AS DOUBLE)) AS ${quoteId(`d_${key}`)}` : `NULL AS ${quoteId(`d_${key}`)}`,
            numeric ? `stddev_samp(try_cast(${id} AS DOUBLE)) AS ${quoteId(`s_${key}`)}` : `NULL AS ${quoteId(`s_${key}`)}`,
          ];
        });
        const row = (await this.rows(`SELECT ${expressions.join(", ")} FROM active_data`))[0] || {};
        batch.forEach((name, index) => {
          const key = start + index, dbType = this.meta!.columnTypes[name];
          const kind: LargeColumnProfile["kind"] = /INT|DECIMAL|DOUBLE|FLOAT|REAL|HUGEINT/i.test(dbType)
            ? "number"
            : /DATE|TIME/i.test(dbType)
              ? "date"
              : /BOOL/i.test(dbType)
                ? "boolean"
                : "text";
          const missing = Number(row[`m_${key}`] || 0);
          missingTotal += missing;
          profiles.push({
            name,
            databaseType: dbType,
            kind,
            missing,
            uniqueApproximate: Number(row[`u_${key}`] || 0),
            mean: row[`a_${key}`] == null ? undefined : Number(row[`a_${key}`]),
            median: row[`d_${key}`] == null ? undefined : Number(row[`d_${key}`]),
            standardDeviation: row[`s_${key}`] == null ? undefined : Number(row[`s_${key}`]),
          });
        });
        onProgress?.(`Profiling columns ${start + 1}–${start + batch.length}`, 60 + Math.round(((start + batch.length) / this.meta.columns.length) * 35));
      }
      return {
        rows: this.meta.rows,
        columns: this.meta.columns.length,
        missing: missingTotal,
        duplicates: null,
        columnProfiles: profiles,
        profiledAt: new Date().toISOString(),
        typeInferenceSampleRows: 0,
      };
    }
    for (let index = 0; index < this.meta.columns.length; index++) {
      const name = this.meta.columns[index];
      const id = quoteId(name);
      const dbType = this.meta.columnTypes[name];
      let kind: LargeColumnProfile["kind"] = /INT|DECIMAL|DOUBLE|FLOAT|REAL|HUGEINT/i.test(dbType)
        ? "number"
        : /DATE|TIME/i.test(dbType)
          ? "date"
          : /BOOL/i.test(dbType)
            ? "boolean"
            : "text";
      if (kind === "text") {
        const inferred = await this.rows(
          `SELECT count(*) FILTER (WHERE ${id} IS NOT NULL AND trim(cast(${id} AS VARCHAR)) <> '') AS present, count(try_cast(${id} AS DOUBLE)) AS numeric, count(try_cast(${id} AS TIMESTAMP)) AS temporal FROM (SELECT ${id} FROM active_data USING SAMPLE reservoir(${sampleRows} ROWS)) sampled`,
        );
        const present = Number(inferred[0]?.present || 0);
        const numeric = Number(inferred[0]?.numeric || 0);
        const temporal = Number(inferred[0]?.temporal || 0);
        if (present > 0 && numeric / present >= 0.9999) kind = "number";
        else if (present > 0 && temporal / present >= 0.98) kind = "date";
      }
      const numeric = kind === "number" ? `try_cast(${id} AS DOUBLE)` : "NULL";
      const stats = await this.rows(
        `SELECT count(*) FILTER (WHERE ${id} IS NULL OR trim(cast(${id} AS VARCHAR)) = '') AS missing, approx_count_distinct(${id}) AS unique_approx, avg(${numeric}) AS mean, median(${numeric}) AS median, stddev_samp(${numeric}) AS std_dev, min(${id}) AS min_value, max(${id}) AS max_value FROM active_data`,
      );
      const top = await this.rows(`SELECT cast(${id} AS VARCHAR) AS value, count(*) AS n FROM active_data WHERE ${id} IS NOT NULL GROUP BY 1 ORDER BY n DESC LIMIT 1`);
      const row = stats[0] || {};
      const missing = Number(row.missing || 0);
      missingTotal += missing;
      profiles.push({
        name,
        databaseType: dbType,
        kind,
        missing,
        uniqueApproximate: Number(row.unique_approx || 0),
        mean: row.mean == null ? undefined : Number(row.mean),
        median: row.median == null ? undefined : Number(row.median),
        standardDeviation: row.std_dev == null ? undefined : Number(row.std_dev),
        min: row.min_value == null ? undefined : String(row.min_value),
        max: row.max_value == null ? undefined : String(row.max_value),
        topValue: top[0]?.value == null ? undefined : String(top[0].value),
      });
      onProgress?.(`Profiling ${name}`, 60 + Math.round(((index + 1) / this.meta.columns.length) * 35));
    }
    return {
      rows: this.meta.rows,
      columns: this.meta.columns.length,
      missing: missingTotal,
      duplicates: null,
      columnProfiles: profiles,
      profiledAt: new Date().toISOString(),
      typeInferenceSampleRows: sampleRows,
    };
  }

  async aggregate(selection: string, x: string, y: string, method: string, limit = 20) {
    const started = performance.now();
    const fn = method === "mean" ? "avg" : method;
    const expression = fn === "count" ? "count(*)" : `${fn}(try_cast(${quoteId(y)} AS DOUBLE))`;
    const rows = await this.rows(
      `SELECT cast(${quoteId(x)} AS VARCHAR) AS label, ${expression} AS value FROM (${selection}) selected GROUP BY 1 ORDER BY value DESC NULLS LAST LIMIT ${limit}`,
    );
    return { rows, durationMs: performance.now() - started, disclosure: "Full-dataset aggregation; no row sampling." };
  }

  async scatter(selection: string, x: string, y: string) {
    const started = performance.now();
    const rows = await this.rows(
      `SELECT try_cast(${quoteId(x)} AS DOUBLE) AS x, try_cast(${quoteId(y)} AS DOUBLE) AS y FROM (${selection}) selected WHERE try_cast(${quoteId(x)} AS DOUBLE) IS NOT NULL AND try_cast(${quoteId(y)} AS DOUBLE) IS NOT NULL USING SAMPLE reservoir(500 ROWS)`,
    );
    return { rows, durationMs: performance.now() - started, disclosure: `Visualization sample: ${rows.length.toLocaleString()} rows selected with reservoir sampling. Calculations are not inferred from the sample.` };
  }

  async statistics(selection: string, x: string, y: string) {
    const started = performance.now();
    const rows = await this.rows(
      `SELECT count(*) FILTER (WHERE try_cast(${quoteId(x)} AS DOUBLE) IS NOT NULL AND try_cast(${quoteId(y)} AS DOUBLE) IS NOT NULL) AS n, corr(try_cast(${quoteId(x)} AS DOUBLE), try_cast(${quoteId(y)} AS DOUBLE)) AS pearson, regr_slope(try_cast(${quoteId(y)} AS DOUBLE), try_cast(${quoteId(x)} AS DOUBLE)) AS slope, regr_r2(try_cast(${quoteId(y)} AS DOUBLE), try_cast(${quoteId(x)} AS DOUBLE)) AS r_squared FROM (${selection}) selected`,
    );
    return { ...(rows[0] || {}), durationMs: performance.now() - started };
  }

  async query(sql: string) {
    const trimmed = sql.trim().replace(/;$/, "");
    if (!/^(select|with)\b/i.test(trimmed)) throw new Error("Only read-only SELECT or WITH queries are allowed.");
    if (/\b(insert|update|delete|drop|alter|create|copy|attach|install|load|pragma|call)\b/i.test(trimmed))
      throw new Error("Mutating or extension-loading statements are not allowed.");
    const started = performance.now();
    const rows = await this.rows(`SELECT * FROM (${trimmed}) user_query LIMIT 1000`);
    return { rows, durationMs: performance.now() - started };
  }

  async exactSums(columns: string[]) {
    const expressions = columns.map((column) => `sum(try_cast(${quoteId(column)} AS DOUBLE)) AS ${quoteId(column)}`);
    return (await this.rows(`SELECT ${expressions.join(", ")} FROM active_data`))[0] || {};
  }

  async export(format: "csv" | "parquet") {
    const { db, conn } = this.ensure();
    const name = `decision-studio-export-${Date.now()}.${format}`;
    const started = performance.now();
    await conn.query(
      format === "csv"
        ? `COPY (SELECT * FROM active_data) TO ${quoteText(name)} (HEADER, DELIMITER ',')`
        : `COPY (SELECT * FROM active_data) TO ${quoteText(name)} (FORMAT PARQUET, COMPRESSION ZSTD)`,
    );
    const buffer = await db.copyFileToBuffer(name);
    await db.dropFile(name);
    return { buffer, durationMs: performance.now() - started };
  }

  async cancel() {
    return this.conn?.cancelSent() ?? false;
  }

  async dispose() {
    await this.conn?.close().catch(() => undefined);
    await this.db?.terminate().catch(() => undefined);
    this.conn = null;
    this.db = null;
  }
}
