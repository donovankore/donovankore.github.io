import React, { useMemo } from "react";
import type { DataRow } from "./types";
import { aggregate, numericStats, pearson, regression } from "./dataEngine";

export type StudioChartType =
  | "bar"
  | "line"
  | "scatter"
  | "histogram"
  | "box"
  | "donut"
  | "heatmap"
  | "regression";
type Props = {
  rows: DataRow[];
  x: string;
  y: string;
  type: StudioChartType;
  aggregation: "sum" | "mean" | "count" | "min" | "max";
  title: string;
};
const format = (value: number) =>
  new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
    notation: "compact",
  }).format(value);
const truncate = (value: string, length = 13) =>
  value.length > length ? value.slice(0, length - 1) + "…" : value;
const palette = [
  "#16352a",
  "#315f4c",
  "#5d806a",
  "#8da28d",
  "#b7c58d",
  "#c6ff32",
  "#7fa523",
];
const polar = (cx: number, cy: number, radius: number, angle: number) => {
  const radians = ((angle - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(radians),
    y: cy + radius * Math.sin(radians),
  };
};
const arcPath = (
  cx: number,
  cy: number,
  radius: number,
  start: number,
  end: number,
) => {
  const a = polar(cx, cy, radius, end),
    b = polar(cx, cy, radius, start);
  return [
    "M",
    a.x,
    a.y,
    "A",
    radius,
    radius,
    0,
    end - start <= 180 ? 0 : 1,
    0,
    b.x,
    b.y,
  ].join(" ");
};

export function StudioChart({ rows, x, y, type, aggregation, title }: Props) {
  const numericColumns = useMemo(
    () =>
      Object.keys(rows[0] || {})
        .filter((column) => {
          const present = rows
            .map((row) => row[column])
            .filter((value) => value !== null);
          return (
            present.length > 1 &&
            present.filter((value) => typeof value === "number").length /
              present.length >
              0.8
          );
        })
        .slice(0, 8),
    [rows],
  );
  const points = useMemo<{ label: string; value: number; x?: number }[]>(() => {
    if (type === "scatter" || type === "regression")
      return rows
        .map((row) => ({
          label: String(row[x] ?? ""),
          x: typeof row[x] === "number" ? row[x] as number : NaN,
          value: typeof row[y] === "number" ? row[y] as number : NaN,
        }))
        .filter(
          (point) => Number.isFinite(point.x) && Number.isFinite(point.value),
        )
        .slice(0, 500);
    if (type === "histogram") {
      const nums = rows
        .map((row) => row[y])
        .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
      if (!nums.length) return [];
      const min = Math.min(...nums),
        max = Math.max(...nums),
        step = (max - min || 1) / 12;
      return Array.from({ length: 12 }, (_, index) => ({
        label: format(min + index * step),
        value: nums.filter(
          (value) =>
            value >= min + index * step &&
            (index === 11 ? value <= max : value < min + (index + 1) * step),
        ).length,
      }));
    }
    if (type === "box" || type === "heatmap") return [];
    return aggregate(rows, x, y, aggregation)
      .sort((a, b) =>
        type === "line" ? a.label.localeCompare(b.label) : b.value - a.value,
      )
      .slice(0, 20);
  }, [rows, x, y, type, aggregation]);

  if (type === "heatmap") {
    if (numericColumns.length < 2)
      return (
        <div className="studio-empty">
          At least two numeric columns are required.
        </div>
      );
    const size = 58,
      pad = 128,
      width = pad + numericColumns.length * size + 18;
    return (
      <figure className="studio-chart">
        <figcaption>{title || "Pearson correlation heatmap"}</figcaption>
        <svg
          viewBox={"0 0 " + width + " " + width}
          role="img"
          aria-label={title || "Correlation heatmap"}
        >
          {numericColumns.map((column, index) => (
            <text
              key={"x-" + column}
              x={pad + index * size + size / 2}
              y={pad - 12}
              textAnchor="end"
              transform={
                "rotate(-45 " +
                (pad + index * size + size / 2) +
                " " +
                (pad - 12) +
                ")"
              }
            >
              {truncate(column, 15)}
            </text>
          ))}
          {numericColumns.map((column, rowIndex) => (
            <g key={column}>
              <text
                x={pad - 10}
                y={pad + rowIndex * size + 35}
                textAnchor="end"
              >
                {truncate(column, 15)}
              </text>
              {numericColumns.map((other, columnIndex) => {
                const value =
                    pearson(
                      rows.map((row) => typeof row[column] === "number" ? row[column] as number : NaN),
                      rows.map((row) => typeof row[other] === "number" ? row[other] as number : NaN),
                    ) ?? 0,
                  hue = value >= 0 ? 115 : 8,
                  lightness = 94 - Math.abs(value) * 52;
                return (
                  <g key={other}>
                    <rect
                      x={pad + columnIndex * size}
                      y={pad + rowIndex * size}
                      width={size - 2}
                      height={size - 2}
                      fill={"hsl(" + hue + " 48% " + lightness + "%)"}
                    />
                    <text
                      x={pad + columnIndex * size + size / 2}
                      y={pad + rowIndex * size + 34}
                      textAnchor="middle"
                    >
                      {value.toFixed(2)}
                    </text>
                    <title>
                      {column + " × " + other + ": " + value.toFixed(4)}
                    </title>
                  </g>
                );
              })}
            </g>
          ))}
        </svg>
        <small>
          Pearson correlation · pairwise complete numeric observations
        </small>
      </figure>
    );
  }
  if (type === "box") {
    const stats = numericStats(rows.map((row) => typeof row[y] === "number" ? row[y] as number : NaN));
    if (!stats)
      return (
        <div className="studio-empty">
          Choose a numeric column to render a box plot.
        </div>
      );
    const width = 760,
      height = 280,
      pad = 72,
      span = stats.max - stats.min || 1,
      px = (value: number) =>
        pad + ((value - stats.min) / span) * (width - pad * 2);
    return (
      <figure className="studio-chart">
        <figcaption>{title || y + " distribution"}</figcaption>
        <svg
          viewBox={"0 0 " + width + " " + height}
          role="img"
          aria-label={title || y + " box plot"}
        >
          <line
            x1={px(stats.min)}
            x2={px(stats.max)}
            y1="140"
            y2="140"
            className="box-whisker"
          />
          <line
            x1={px(stats.min)}
            x2={px(stats.min)}
            y1="115"
            y2="165"
            className="box-whisker"
          />
          <line
            x1={px(stats.max)}
            x2={px(stats.max)}
            y1="115"
            y2="165"
            className="box-whisker"
          />
          <rect
            x={px(stats.q1)}
            y="94"
            width={Math.max(2, px(stats.q3) - px(stats.q1))}
            height="92"
            className="box-body"
          />
          <line
            x1={px(stats.median)}
            x2={px(stats.median)}
            y1="94"
            y2="186"
            className="box-median"
          />
          {[stats.min, stats.q1, stats.median, stats.q3, stats.max].map(
            (value, index) => (
              <text
                key={index}
                x={px(value)}
                y={220 + (index % 2) * 24}
                textAnchor="middle"
              >
                {format(value)}
              </text>
            ),
          )}
        </svg>
        <small>
          Min · Q1 · median · Q3 · max; quartiles use linear interpolation
        </small>
      </figure>
    );
  }
  if (!points.length)
    return (
      <div className="studio-empty">
        Choose compatible columns to render a chart.
      </div>
    );
  const values = points.map((point) => point.value),
    min = Math.min(0, ...values),
    max = Math.max(...values),
    span = max - min || 1,
    pad = 66,
    width = 800,
    height = 420;
  const px = (index: number) =>
      pad + (index / Math.max(1, points.length - 1)) * (width - pad * 2),
    py = (value: number) =>
      height - pad - ((value - min) / span) * (height - pad * 2);
  const xValues = points.map((point) => point.x ?? 0),
    xMin = Math.min(...xValues),
    xMax = Math.max(...xValues),
    scatterX = (value: number) =>
      pad + ((value - xMin) / (xMax - xMin || 1)) * (width - pad * 2);
  if (type === "donut") {
    const positive = points.filter((point) => point.value > 0).slice(0, 8),
      total = positive.reduce((sum, point) => sum + point.value, 0);
    let angle = 0;
    return (
      <figure className="studio-chart">
        <figcaption>
          {title || aggregation + " of " + y + " by " + x}
        </figcaption>
        <svg
          viewBox="0 0 800 430"
          role="img"
          aria-label={title || "Donut chart"}
        >
          {positive.map((point, index) => {
            const start = angle,
              end = (angle += (point.value / total) * 359.999);
            return (
              <path
                key={point.label}
                d={arcPath(260, 215, 135, start, end)}
                fill="none"
                stroke={palette[index % palette.length]}
                strokeWidth="74"
              >
                <title>
                  {point.label +
                    ": " +
                    point.value.toLocaleString() +
                    " (" +
                    ((point.value / total) * 100).toFixed(1) +
                    "%)"}
                </title>
              </path>
            );
          })}
          <text x="260" y="208" textAnchor="middle" className="donut-total">
            {format(total)}
          </text>
          <text x="260" y="234" textAnchor="middle">
            total
          </text>
          {positive.map((point, index) => (
            <g key={"legend-" + point.label}>
              <rect
                x="475"
                y={78 + index * 38}
                width="18"
                height="18"
                fill={palette[index % palette.length]}
              />
              <text x="505" y={92 + index * 38}>
                {truncate(point.label, 24) +
                  " · " +
                  ((point.value / total) * 100).toFixed(1) +
                  "%"}
              </text>
            </g>
          ))}
        </svg>
        <small>
          {"Positive values only · top " + positive.length + " categories"}
        </small>
      </figure>
    );
  }
  const model = type === "regression" ? regression(xValues, values) : null;
  return (
    <figure className="studio-chart">
      <figcaption>
        {title ||
          (type === "histogram"
            ? y + " distribution"
            : aggregation + " of " + y + " by " + x)}
      </figcaption>
      <svg
        viewBox={"0 0 " + width + " " + height}
        role="img"
        aria-label={title || "Generated analytical chart"}
      >
        {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
          <g key={tick}>
            <line
              x1={pad}
              x2={width - pad}
              y1={pad + tick * (height - pad * 2)}
              y2={pad + tick * (height - pad * 2)}
              className="chart-grid"
            />
            <text
              x={pad - 10}
              y={pad + tick * (height - pad * 2) + 4}
              textAnchor="end"
            >
              {format(max - tick * span)}
            </text>
          </g>
        ))}
        {type === "bar" &&
          points.map((point, index) => {
            const bw = ((width - pad * 2) / points.length) * 0.76;
            return (
              <g key={point.label + "-" + index}>
                <rect
                  className="chart-bar"
                  x={
                    pad +
                    (index * (width - pad * 2)) / points.length +
                    bw * 0.16
                  }
                  y={py(point.value)}
                  width={bw}
                  height={Math.max(1, py(min) - py(point.value))}
                />
                <title>
                  {point.label + ": " + point.value.toLocaleString()}
                </title>
              </g>
            );
          })}
        {type === "line" && (
          <>
            <polyline
              points={points
                .map((point, index) => px(index) + "," + py(point.value))
                .join(" ")}
            />
            {points.map((point, index) => (
              <circle key={index} cx={px(index)} cy={py(point.value)} r="4">
                <title>
                  {point.label + ": " + point.value.toLocaleString()}
                </title>
              </circle>
            ))}
          </>
        )}
        {(type === "scatter" || type === "regression") &&
          points.map((point, index) => (
            <circle
              key={index}
              cx={scatterX(point.x ?? 0)}
              cy={py(point.value)}
              r="4"
              className="scatter-point"
            >
              <title>
                {x +
                  ": " +
                  (point.x ?? 0).toLocaleString() +
                  " · " +
                  y +
                  ": " +
                  point.value.toLocaleString()}
              </title>
            </circle>
          ))}
        {type === "regression" && model && (
          <line
            x1={scatterX(xMin)}
            y1={py(model.intercept + model.slope * xMin)}
            x2={scatterX(xMax)}
            y2={py(model.intercept + model.slope * xMax)}
            className="regression-line"
          />
        )}
        {type === "histogram" &&
          points.map((point, index) => {
            const bw = ((width - pad * 2) / points.length) * 0.9;
            return (
              <rect
                className="chart-bar"
                key={index}
                x={pad + (index * (width - pad * 2)) / points.length}
                y={py(point.value)}
                width={bw}
                height={py(min) - py(point.value)}
              >
                <title>
                  {"Bin starting " + point.label + ": " + point.value}
                </title>
              </rect>
            );
          })}
        {points.length <= 12 &&
          points.map((point, index) => (
            <text
              key={"label-" + index}
              x={
                type === "scatter" || type === "regression"
                  ? scatterX(point.x ?? 0)
                  : px(index)
              }
              y={height - 32}
              textAnchor="middle"
            >
              {truncate(point.label, 10)}
            </text>
          ))}
        <text
          x={width / 2}
          y={height - 6}
          textAnchor="middle"
          className="axis-title"
        >
          {type === "histogram" ? y : x}
        </text>
        <text
          x="15"
          y={height / 2}
          textAnchor="middle"
          transform={"rotate(-90 15 " + height / 2 + ")"}
          className="axis-title"
        >
          {type === "histogram" ? "Frequency" : y}
        </text>
      </svg>
      <small>
        {points.length +
          " plotted values · calculated from the active filtered dataset" +
          (model
            ? " · slope " +
              format(model.slope) +
              " · R² " +
              model.rSquared.toFixed(3)
            : "")}
      </small>
    </figure>
  );
}
