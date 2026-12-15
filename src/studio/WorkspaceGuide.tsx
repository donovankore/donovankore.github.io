import { useEffect, useState } from "react";

const modules = {
  data: [
    "Data",
    "Check your data, clean it and download a copy. Your file stays in this browser.",
  ],
  finance: [
    "Financial",
    "Enter your figures, compare scenarios and see how they affect profit.",
  ],
  statistics: [
    "Statistical",
    "Choose two columns to explore a relationship or compare results. Your file stays in this browser.",
  ],
};
export function WorkspaceTitle({ kind }: { kind: keyof typeof modules }) {
  const [title, description] = modules[kind];
  return (
    <section className="workspace-heading guide-intro">
      <div>
        <span>Decision Intelligence Studio · 2.0</span>
        <h1>{title} Intelligence</h1>
        <p>{description}</p>
      </div>
      <svg viewBox="0 0 360 144" aria-hidden="true" focusable="false">
        {kind === "data" ? (
          Array.from({ length: 104 }, (_, i) => {
            const x = i % 13,
              y = Math.floor(i / 13);
            return (
              <rect
                key={i}
                x={x * 27}
                y={y * 18}
                width={22}
                height={13}
                rx="2"
                fill="currentColor"
                opacity={
                  x === 8 || y === 4
                    ? 0.95
                    : 0.09 + ((x * 37 + y * 31) % 11) * 0.032
                }
              />
            );
          })
        ) : kind === "finance" ? (
          Array.from({ length: 24 }, (_, i) => {
            const h = 14 + i * 4 + Math.sin(i * 0.65) * 12;
            return (
              <g key={i}>
                <rect
                  x={i * 15}
                  y={136 - h}
                  width="10"
                  height={h}
                  fill="currentColor"
                  opacity={0.15 + i * 0.034}
                />
                <rect
                  x={i * 15}
                  y={124 - h}
                  width="10"
                  height="4"
                  fill="currentColor"
                />
              </g>
            );
          })
        ) : (
          <>
            <path d="M5 123L350 21" stroke="currentColor" strokeWidth="2" />
            {Array.from({ length: 70 }, (_, i) => (
              <circle
                key={i}
                cx={i * 5 + 5}
                cy={
                  123 -
                  i * 1.47 +
                  Math.sin(i * 15) *
                    Math.cos(i * 2) *
                    Math.min(40, 15 + i, 85 - i)
                }
                r={i % 3 ? 3 : 5}
                fill="currentColor"
                opacity={0.3 + (i % 6) * 0.12}
              />
            ))}
          </>
        )}
      </svg>
    </section>
  );
}
const tasks = [
  [
    "overview",
    "Overview",
    "Review your columns and missing values.",
    "clean",
    "Open cleaning tools",
  ],
  [
    "clean",
    "Clean",
    "Review duplicates before removing rows. Undo keeps the previous version within reach.",
    "visualize",
    "Open charts",
  ],
  [
    "visualize",
    "Charts",
    "Choose a chart and the columns you want to compare.",
    "export",
    "View download options",
  ],
  [
    "statistics",
    "Statistics",
    "Pick two numeric columns to explore their relationship.",
    "export",
    "View download options",
  ],
  [
    "sql",
    "SQL",
    "Run a read-only query on your dataset.",
    "export",
    "View download options",
  ],
  [
    "export",
    "Download",
    "Choose a file format to save a copy on this device.",
    "overview",
    "Back to overview",
  ],
];
export function DataGuide({
  tab,
  select,
}: {
  tab: string;
  select: (tab: string) => void;
}) {
  useEffect(() => {
    const marker = document.getElementById("guide-start");
    if (marker && marker.getBoundingClientRect().top < 0)
      marker.scrollIntoView();
  }, []);
  const [, , copy, next, cta] = tasks.find((t) => t[0] === tab) ?? tasks[0];
  function change(value: string) {
    select(value);
    requestAnimationFrame(() => {
      const tools = document.getElementById("data-tools");
      tools
        ?.querySelector<HTMLButtonElement>(".active")
        ?.focus({ preventScroll: true });
      document
        .getElementById("guide-start")
        ?.scrollIntoView({ block: "start" });
    });
  }
  return (
    <>
      <div id="guide-start" className="guide-start" />
      <nav
        id="data-tools"
        className="workspace-tabs tool-strip"
        aria-label="Data tools"
      >
        {tasks.map(([id, name]) => (
          <button
            key={id}
            className={tab === id ? "active" : ""}
            aria-pressed={tab === id}
            onClick={() => change(id)}
          >
            {name}
          </button>
        ))}
      </nav>
      <div className="next-task">
        <p role="status">{copy}</p>
        <button onClick={() => change(next)}>{cta}</button>
      </div>
    </>
  );
}
const sections = [
  ["baseline", "Inputs"],
  ["profit", "Profit"],
  ["scenarios", "Scenarios"],
  ["projection", "Projection"],
  ["sensitivity", "Sensitivity"],
  ["valuation", "Cash flow, DCF & risk"],
  ["downloads", "Downloads"],
];
export function jump(id: string) {
  const node = document.getElementById(id);
  node?.focus({ preventScroll: true });
  node?.scrollIntoView({ block: "start" });
}
export function FinanceGuide() {
  const [active, set] = useState("baseline");
  useEffect(() => {
    const elements = sections.map(([id]) => document.getElementById(id));
    let frame = 0;
    function update() {
      frame = 0;
      let current = "baseline";
      elements.forEach((el, i) => {
        if (el && el.getBoundingClientRect().top <= 140)
          current = sections[i][0];
      });

      set(current);
    }
    function track() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", track, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", track);
    };
  }, []);
  return (
    <nav className="tool-strip finance-tools" aria-label="Financial tools">
      <label>
        Go to
        <select value={active} onChange={(e) => jump(e.target.value)}>
          {sections.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      {sections.map(([id, label]) => (
        <button
          key={id}
          aria-current={active === id ? "location" : undefined}
          className={
            (active === id ? "active " : "") +
            (id === "valuation" ? "val-jump" : "")
          }
          onClick={() => jump(id)}
        >
          {label}
        </button>
      ))}
    </nav>
  );
}
