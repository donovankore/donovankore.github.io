import React, { useState } from "react";
import {
  loans,
  trades,
  notices,
  status,
  reconcile,
  initial,
  controls,
  fields,
  dollars,
  signed,
  compact,
  cutoff,
} from "./ledger";
import "./desk.css";

function download(lines: (string | number)[][], name: string) {
  const blob = new Blob(
    [
      lines
        .map((line) =>
          line
            .map((x) => '"' + String(x).replaceAll('"', '""') + '"')
            .join(","),
        )
        .join("\r\n"),
    ],
    { type: "text/csv;charset=utf-8" },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "ParLedger-synthetic-" + name + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const fmt = (x: number | string) => (typeof x === "string" ? x : dollars(x));
const tabs = ["Reconcile", "Blotter & notices", "Handoff"];
export function Desk() {
  const [tab, setTab] = useState(0),
    [idx, pick] = useState(1),
    [log, setLog] = useState<string[]>([]),
    [review, setReview] = useState(false),
    [hint, setHint] = useState("");
  const state = reconcile(log),
    row = state.rows[idx],
    p = row.proof,
    done = p && log.includes(p.ref);
  function select(i: number) {
    pick(i);
    setReview(false);
    setHint("");
    setTab(0);
    if (
      window.innerWidth <= 1000 ||
      tab !== 0 ||
      (document.getElementById("loan-detail")?.getBoundingClientRect().top ??
        0) < 50
    )
      requestAnimationFrame(() =>
        document
          .getElementById("loan-detail")
          ?.scrollIntoView({ block: "start" }),
      );
  }
  function reset() {
    setLog([]);
    setTab(0);
    pick(1);
    setReview(false);
    setHint("");
  }
  function next() {
    const i = state.rows.findIndex((x) => x.breaks.length);
    if (i < 0) {
      setTab(2);
      requestAnimationFrame(() =>
        document.querySelector(".pl-tabs")?.scrollIntoView({ block: "start" }),
      );
    } else select(i);
  }
  function exportClose() {
    download(
      [
        [
          "cutoff",
          "facility",
          "name",
          "control",
          "expected",
          "book_before",
          "admin_before",
          "book_now",
          "admin_now",
          "status",
          "applied_ref",
          "overdue_trades",
        ],
        ...state.rows.flatMap((x, i) =>
          controls.map((k) => [
            cutoff,
            x.id,
            x.name,
            fields[k],
            x.balance[k],
            initial.rows[i].book[k],
            initial.rows[i].admin[k],
            x.book[k],
            x.admin[k],
            x.breaks.includes(k) ? "Open" : "Matched",
            x.proof?.field === k && log.includes(x.proof.ref)
              ? x.proof.ref
              : "",
            state.late
              .filter((t) => t.id === x.id)
              .map((t) => t.ref)
              .join(" "),
          ]),
        ),
      ].map((line) => line.map((v) => (typeof v === "number" ? v / 100 : v))),
      "close",
    );
  }
  return (
    <section className="pl" id="desk" aria-label="Interactive reconciliation">
      <div className="pl-top">
        <div>
          <span className="pl-tag">
            Dec 15, 2026 · 16:00 CT · Synthetic USD data
          </span>
          <h2>Daily reconciliation</h2>
        </div>
        <button className="pl-text" onClick={reset}>
          Reset day
        </button>
      </div>
      <div className="pl-metrics" aria-live="polite">
        {[
          ["Net par gap", compact(state.net)],
          ["Gross par gap", compact(state.gross)],
          ["Open breaks", state.open],
          ["Overdue trades", state.late.length],
        ].map(([k, v]) => (
          <div key={k}>
            <span>{k}</span>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <p className="pl-summary">
        {state.open
          ? `Book ${dollars(state.internal)} · Administrator ${dollars(state.external)} · Rebuilt ${dollars(state.expected)}`
          : `All ${state.rows.length} facilities reconcile to ${dollars(state.expected)}. Keep settlement T202 open.`}
      </p>
      <div className="pl-tabs">
        {tabs.map((t, i) => (
          <button key={t} onClick={() => setTab(i)} aria-pressed={tab === i}>
            {t}
          </button>
        ))}
      </div>
      {tab === 0 ? (
        <div className="pl-grid">
          <div className="pl-list">
            <h3>Select a facility</h3>
            <p>
              Par gap = book minus administrator. Check interest and reset dates
              even when par ties.
            </p>
            {state.rows.map((r, i) => (
              <button
                key={r.id}
                aria-pressed={idx === i}
                onClick={() => select(i)}
              >
                <span>
                  <b>{r.name}</b>
                  <small>
                    {r.id} ·{" "}
                    {r.breaks.map((k) => fields[k]).join(", ") ||
                      (r.proof ? "Reconciled" : "Matched")}
                  </small>
                </span>
                <strong className={r.breaks.length ? "pl-gap" : ""}>
                  {r.gap
                    ? signed(r.gap)
                    : r.breaks.length
                      ? r.breaks.includes("interest")
                        ? signed(r.book.interest - r.admin.interest)
                        : "Date"
                      : "✓"}
                </strong>
              </button>
            ))}
            <p>
              Start with Mesa. Compare it with Aspen, the clean example. Select
              the file that differs from the rebuilt record, then review the
              evidence.
            </p>
          </div>
          <div id="loan-detail" className="pl-detail">
            <div className="pl-top">
              <h3>
                {row.name} <small>{row.id}</small>
              </h3>
              <span className="pl-tag">
                {row.breaks.length
                  ? "Open break"
                  : done
                    ? "Reconciled"
                    : "Clean match"}
              </span>
            </div>
            <div className="pl-lines">
              {row.trail.map(({ label, ref, after, delta }, i) => (
                <div key={ref}>
                  <span>
                    {ref} · {label}
                  </span>
                  <b>{i ? signed(delta) : dollars(after)}</b>
                </div>
              ))}
              <div>
                <b>Rebuilt closing par</b>
                <b>{dollars(row.balance.par)}</b>
              </div>
            </div>
            <div className="pl-compare">
              <div>
                <span>Check</span>
                <span>Book</span>
                <span>Admin</span>
                <span>Rebuilt</span>
              </div>
              {controls.map((k) => (
                <div
                  key={k}
                  className={row.breaks.includes(k) ? "pl-alert" : ""}
                >
                  <b>{fields[k]}</b>
                  {[row.book, row.admin, row.balance].map((x, i) => (
                    <span key={i}>{fmt(x[k])}</span>
                  ))}
                </div>
              ))}
            </div>
            {p ? (
              <div className="pl-note">
                <span className="pl-tag">
                  {review || done
                    ? p.owner + " · " + p.ref
                    : "Your call · " + fields[p.field]}
                </span>
                {!review && !done ? (
                  <>
                    <p>
                      Which file needs correction? Check each value against the
                      rebuilt record.
                    </p>
                    <div className="pl-choices">
                      {(["book", "admin"] as const).map((side) => (
                        <button
                          className="pl-primary"
                          key={side}
                          onClick={() => {
                            if (row[side][p.field] === row.balance[p.field])
                              setHint(
                                "That file already matches the rebuilt value of " +
                                  fmt(row.balance[p.field]) +
                                  ". Check the other file before requesting a change.",
                              );
                            else setReview(true);
                          }}
                        >
                          {side === "book" ? "Internal book" : "Administrator"}
                        </button>
                      ))}
                    </div>
                    {hint && <p role="status">{hint}</p>}
                  </>
                ) : (
                  <>
                    <p role="status">{p.finding}</p>
                    <p>
                      <b>
                        {p.side === "book" ? "Internal book" : "Administrator"}{" "}
                        · {fields[p.field]}
                      </b>
                      <br />
                      {fmt(initial.rows[idx][p.side][p.field])} → {fmt(p.value)}
                    </p>
                    {done ? (
                      <>
                        <p role="status">
                          Correction replayed.{" "}
                          {row.breaks.length
                            ? "Further review required."
                            : "All three checks match."}
                        </p>
                        <button className="pl-primary" onClick={next}>
                          {state.open ? "Next break" : "View handoff"}
                        </button>
                      </>
                    ) : (
                      <button
                        className="pl-primary"
                        onClick={() => setLog([...log, p.ref])}
                      >
                        {p.action}
                      </button>
                    )}
                  </>
                )}
              </div>
            ) : (
              <div className="pl-note">
                <b>No adjustment needed</b>
                <p>
                  The settled purchase and funding both increase par. The
                  separate interest receipt only affects cash. Both files agree
                  with the rebuilt values.
                </p>
                <button className="pl-primary" onClick={next}>
                  {state.open ? "Next break" : "View handoff"}
                </button>
              </div>
            )}
          </div>
        </div>
      ) : tab === 1 ? (
        <div className="pl-sources">
          <h3>Daily trade blotter</h3>
          <p>
            Open trades and today’s settlements. Only completed deliveries
            affect settled principal. Select a record to trace it.
          </p>
          {trades.map((t) => (
            <button
              key={t.ref}
              onClick={() => select(loans.findIndex((x) => x.id === t.id))}
            >
              <b>
                {t.ref} · {t.id}
              </b>
              <span>
                {t.side} {dollars(t.par)}
                <small>{t.counterparty}</small>
              </span>
              <span>
                Booked {t.booked}
                <small>Due {t.due}</small>
              </span>
              <b className={status(t) === "Overdue" ? "pl-gap" : ""}>
                {status(t)} {t.settled}
              </b>
            </button>
          ))}
          <h3>Agent notices</h3>
          <p>
            Effective {cutoff}. Amounts are positive face values. The event type
            determines the sign and the affected balance.
          </p>
          {notices.map((n) => (
            <button
              key={n.ref}
              onClick={() => select(loans.findIndex((x) => x.id === n.id))}
            >
              <b>
                {n.ref} · {n.id}
              </b>
              <span>{n.kind}</span>
              <span>{dollars(n.amount)}</span>
              <span>
                {n.reset
                  ? "Reset " + n.reset
                  : n.kind === "Interest"
                    ? "Cash only"
                    : n.kind === "Paydown"
                      ? "Reduce par"
                      : "Increase par"}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="pl-handoff">
          <h3>{state.open ? "Hold sign-off" : "Positions reconciled"}</h3>
          <p>
            {state.open} open reconciliation breaks. Gross par gap{" "}
            {dollars(state.gross)}. {log.length} simulated corrections applied.
          </p>
          {state.late.map((t) => (
            <div className="pl-note" key={t.ref}>
              <b>
                Settlement escalation · {t.ref} · {t.id}
              </b>
              <p>
                {t.counterparty} has not confirmed delivery on the{" "}
                {dollars(t.par)} sale due {t.due}. Trade support should confirm
                outstanding documents and request a revised value date before
                the next close. Keep par on the settled book until confirmation.
              </p>
            </div>
          ))}
          {state.open > 0 && (
            <>
              <h4>Awaiting review</h4>
              {state.rows
                .filter((r) => r.breaks.length)
                .map((r) => (
                  <p key={r.id}>
                    {r.id} · {r.name} ·{" "}
                    {r.breaks.map((k) => fields[k]).join(", ")} ·{" "}
                    {r.proof?.owner}
                  </p>
                ))}
            </>
          )}
          {log.length > 0 && (
            <>
              <h4>Correction log · in order applied</h4>
              {log.map((ref) => {
                const i = state.rows.findIndex((r) => r.proof?.ref === ref),
                  r = state.rows[i],
                  pr = r.proof!;
                return (
                  <p key={ref}>
                    {pr.ref} · {r.name} · {pr.side} · {fields[pr.field]} ·{" "}
                    {fmt(initial.rows[i][pr.side][pr.field])} → {fmt(pr.value)}
                  </p>
                );
              })}
            </>
          )}
          <button className="pl-primary" onClick={exportClose}>
            Download close report · CSV
          </button>
        </div>
      )}
      <div className="pl-foot">
        Training simulation · Corrections replay approved entries in this
        browser only. Reloading resets the exercise. No live transactions.
      </div>
    </section>
  );
}
