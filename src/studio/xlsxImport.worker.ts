/// <reference lib="webworker" />
import readWorkbook from "read-excel-file/web-worker";
import { compatibleHeaders, dedupeHeaders, detectHeaderRow } from "./importHeuristics";

type WorkbookSheet = { sheet: string; data: unknown[][] };
let workbook: WorkbookSheet[] = [];
const acknowledgements = new Map<number, () => void>();

const csvValue = (value: unknown) => {
  const text = value instanceof Date
    ? new Date(Math.round(value.getTime() / 1000) * 1000).toISOString()
    : value == null
      ? ""
      : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

const nonEmpty = (row: unknown[]) => row.some((value) => value !== null && String(value ?? "").trim() !== "");

self.onmessage = async (event: MessageEvent) => {
  const message = event.data;
  if (message?.type === "ack") {
    acknowledgements.get(message.id)?.();
    acknowledgements.delete(message.id);
    return;
  }
  if (message?.type === "inspect") {
    try {
      self.postMessage({ type: "progress", stage: "Decompressing and inspecting workbook", percent: 8 });
      workbook = (await readWorkbook(message.file, { trim: false })) as WorkbookSheet[];
      const sheets = workbook.map(({ sheet, data }) => {
        const headerRow = detectHeaderRow(data);
        return {
          name: sheet,
          rows: Math.max(0, data.slice(headerRow + 1).filter(nonEmpty).length),
          columns: data[headerRow]?.length || 0,
          headerRow,
          headers: dedupeHeaders(data[headerRow] || []),
          preview: data.slice(Math.max(0, headerRow - 1), headerRow + 6),
        };
      });
      self.postMessage({ type: "inspected", sheets });
    } catch (error) {
      self.postMessage({ type: "error", message: error instanceof Error ? error.message : "Unable to inspect workbook." });
    }
    return;
  }
  if (message?.type === "import") {
    try {
      const selected = workbook.filter((item) => message.sheets.includes(item.sheet));
      if (!selected.length) throw new Error("Select at least one worksheet.");
      const headerRows = message.headerRows as Record<string, number>;
      const base = selected[0].data[headerRows[selected[0].sheet] ?? 0] || [];
      for (const item of selected.slice(1)) {
        const headers = item.data[headerRows[item.sheet] ?? 0] || [];
        if (!compatibleHeaders(base, headers))
          throw new Error(`Worksheet “${item.sheet}” is incompatible with “${selected[0].sheet}”. Import it separately or align the headers.`);
      }
      const combined = selected.length > 1;
      const headers = [...dedupeHeaders(base), ...(combined ? ["SourceSheet"] : [])];
      const total = selected.reduce((sum, item) => sum + Math.max(0, item.data.length - (headerRows[item.sheet] ?? 0) - 1), 0);
      let processed = 0;
      let id = 0;
      const chunkSize = 20000;
      for (const item of selected) {
        const start = (headerRows[item.sheet] ?? 0) + 1;
        for (let offset = start; offset < item.data.length; offset += chunkSize) {
          const rows = item.data.slice(offset, offset + chunkSize).filter(nonEmpty);
          if (!rows.length) continue;
          const lines = [headers.map(csvValue).join(",")];
          for (const row of rows) {
            const values = headers.slice(0, base.length).map((_, index) => row[index]);
            if (combined) values.push(item.sheet);
            lines.push(values.map(csvValue).join(","));
          }
          const chunkId = id++;
          self.postMessage({ type: "chunk", id: chunkId, text: lines.join("\n"), first: chunkId === 0 });
          await new Promise<void>((resolve) => acknowledgements.set(chunkId, resolve));
          processed += rows.length;
          self.postMessage({
            type: "progress",
            stage: `Loading ${item.sheet}`,
            percent: Math.min(96, 15 + Math.round((processed / Math.max(1, total)) * 80)),
            processed,
            total,
          });
        }
        item.data = [];
      }
      workbook = [];
      self.postMessage({ type: "complete", rows: processed, sheets: selected.map((item) => item.sheet) });
    } catch (error) {
      self.postMessage({ type: "error", message: error instanceof Error ? error.message : "Unable to import workbook." });
    }
  }
};

export {};
