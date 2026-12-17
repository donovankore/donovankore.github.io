import { test } from "node:test";
import assert from "node:assert/strict";
import {
  loans,
  trades,
  status,
  notices,
  book,
  admin,
  reconcile,
  rebuild,
  initial,
  evidence,
} from "./ledger";
test("settled purchases and sales move principal once; pending and overdue bookings do not", () => {
  assert.deepEqual(
    trades.map((t) => status(t)),
    ["Settled", "Overdue", "Settled", "Pending"],
  );
  assert.equal(status({ ...trades[1], settled: "2026-12-16" }), "Overdue");
  assert.equal(status({ ...trades[1], due: "2026-12-15" }), "Pending");
  assert.deepEqual(
    initial.rows.map((r) => r.balance.par),
    [640000000, 375000000, 350000000, 125000000, 300000000, 150000000],
  );
  assert.deepEqual(initial.rows[0].breaks, []);
  assert.equal(initial.rows[0].balance.interest, 2540000);
});
test("offsetting errors can pass an aggregate comparison", () => {
  assert.equal(initial.net, 0);
  assert.equal(initial.internal, 1865000000);
  assert.equal(initial.external, 1865000000);
  assert.equal(initial.expected, 1940000000);
  assert.deepEqual(
    initial.rows.map((r) => r.gap),
    [0, 100000000, -75000000, -25000000, 0, 0],
  );
  assert.equal(initial.gross, 200000000);
  assert.equal(initial.open, 5);
  assert.equal(initial.positions, 3);
});
test("both files agreeing with each other is insufficient", () => {
  const both = reconcile([], book, book);
  assert.equal(both.gross, 0);
  assert.deepEqual(both.rows[2].breaks, ["par"]);
});
test("cash and rollover exceptions are independent of par", () => {
  const [cash, roll] = initial.rows.slice(4);
  assert.deepEqual(cash.breaks, ["interest"]);
  assert.equal(cash.balance.interest - cash.book.interest, 22500);
  assert.deepEqual(roll.breaks, ["reset"]);
  assert.equal(roll.balance.reset, "2027-01-15");
  assert.equal(roll.opening, roll.balance.par);
  assert.throws(() => rebuild(loans[5], [], [{ ...notices[4], amount: 100 }]));
});
test("as-of excludes future trades and events", () => {
  assert.equal(
    rebuild(
      loans[0],
      [{ ...trades[0], settled: "2026-12-16" }],
      [{ ...notices[0], date: "2026-12-16" }],
    ).balance.par,
    loans[0].opening,
  );
});
test("evidence is idempotent, field-specific and never changes the input files", () => {
  const state = reconcile(["A402", "A402"]);
  assert.equal(state.gross, 100000000);
  assert.equal(state.net, -100000000);
  assert.equal(admin.L102.par, 275000000);
  const after = reconcile(Object.values(evidence).map((e) => e.ref));
  assert.equal(after.open, 0);
  assert.equal(after.gross, 0);
  assert.equal(after.expected, after.internal);
  assert.equal(after.expected, after.external);
  assert.equal(after.late[0].ref, "T202");
  assert.equal(reconcile().open, 5);
});
