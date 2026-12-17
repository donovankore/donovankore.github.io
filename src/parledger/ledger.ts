// All inputs are fictional. All numeric amounts are integer USD cents.
export const cutoff = "2026-12-15";
export const loans = [
  { id: "L101", name: "Aspen", opening: 400000000, reset: "2027-01-04" },
  { id: "L102", name: "Mesa", opening: 275000000, reset: "2027-01-07" },
  { id: "L103", name: "Harbor", opening: 350000000, reset: "2027-01-12" },
  { id: "L104", name: "Birch", opening: 200000000, reset: "2027-01-14" },
  { id: "L105", name: "Cedar", opening: 300000000, reset: "2027-01-18" },
  { id: "L106", name: "Summit", opening: 150000000, reset: "2026-12-15" },
] as const;
type Id = (typeof loans)[number]["id"];
export type Trade = {
  ref: string;
  id: Id;
  side: "Buy" | "Sell";
  par: number;
  booked: string;
  due: string;
  settled?: string;
  counterparty: string;
};
export const trades: Trade[] = [
  {
    ref: "T201",
    id: "L101",
    side: "Buy",
    par: 200000000,
    booked: "2026-12-07",
    due: cutoff,
    settled: cutoff,
    counterparty: "North Bank",
  },
  {
    ref: "T202",
    id: "L103",
    side: "Sell",
    par: 75000000,
    booked: "2026-12-04",
    due: "2026-12-14",
    counterparty: "West Credit",
  },
  {
    ref: "T203",
    id: "L104",
    side: "Sell",
    par: 50000000,
    booked: "2026-12-08",
    due: cutoff,
    settled: cutoff,
    counterparty: "East Capital",
  },
  {
    ref: "T204",
    id: "L105",
    side: "Buy",
    par: 120000000,
    booked: cutoff,
    due: "2026-12-21",
    counterparty: "Lake Bank",
  },
];
export function status(t: Trade, day = cutoff) {
  if (t.booked > day) return "Not booked";
  if (t.settled && t.settled <= day) return "Settled";
  return t.due < day ? "Overdue" : "Pending";
}
type Event = {
  id: Id;
  ref: string;
  kind: "Funding" | "Borrow" | "Paydown" | "Interest" | "Rollover";
  amount: number;
  date: string;
  reset?: string;
};
export const notices: Event[] = [
  { ref: "N301", id: "L101", kind: "Funding", amount: 40000000, date: cutoff },
  { ref: "N302", id: "L102", kind: "Borrow", amount: 100000000, date: cutoff },
  { ref: "N303", id: "L104", kind: "Paydown", amount: 25000000, date: cutoff },
  { ref: "N304", id: "L105", kind: "Interest", amount: 1875050, date: cutoff },
  {
    ref: "N305",
    id: "L106",
    kind: "Rollover",
    amount: 150000000,
    date: cutoff,
    reset: "2027-01-15",
  },
  { ref: "N306", id: "L101", kind: "Interest", amount: 2540000, date: cutoff },
];
export type Balance = { par: number; interest: number; reset: string };
type Snapshot = Record<Id, Balance>;
// Two separate, frozen input files represented as records keyed by facility.
export const book: Snapshot = {
  L101: { par: 640000000, interest: 2540000, reset: "2027-01-04" },
  L102: { par: 375000000, interest: 0, reset: "2027-01-07" },
  L103: { par: 275000000, interest: 0, reset: "2027-01-12" },
  L104: { par: 125000000, interest: 0, reset: "2027-01-14" },
  L105: { par: 300000000, interest: 1852550, reset: "2027-01-18" },
  L106: { par: 150000000, interest: 0, reset: "2026-12-15" },
};
export const admin: Snapshot = {
  L101: { par: 640000000, interest: 2540000, reset: "2027-01-04" },
  L102: { par: 275000000, interest: 0, reset: "2027-01-07" },
  L103: { par: 350000000, interest: 0, reset: "2027-01-12" },
  L104: { par: 150000000, interest: 0, reset: "2027-01-14" },
  L105: { par: 300000000, interest: 1875050, reset: "2027-01-18" },
  L106: { par: 150000000, interest: 0, reset: "2027-01-15" },
};
export function rebuild(
  loan: (typeof loans)[number],
  blotter = trades,
  events = notices,
) {
  const balance: Balance = {
    par: loan.opening,
    interest: 0,
    reset: loan.reset,
  };
  const trail = [
    { ref: "Dec 14", label: "Opening par", delta: 0, after: balance.par },
  ];
  for (const t of blotter.filter(
    (t) => t.id === loan.id && t.booked <= cutoff,
  )) {
    const delta =
      status(t) === "Settled" ? (t.side === "Buy" ? t.par : -t.par) : 0;
    balance.par += delta;
    trail.push({
      ref: t.ref,
      label: t.side + " · " + status(t),
      delta,
      after: balance.par,
    });
  }
  for (const ev of events.filter(
    (e) => e.id === loan.id && e.date === cutoff,
  )) {
    let delta = 0;
    switch (ev.kind) {
      case "Borrow":
      case "Funding":
        delta = ev.amount;
        break;
      case "Paydown":
        delta = -ev.amount;
        break;
      case "Interest":
        balance.interest += ev.amount;
        break;
      case "Rollover":
        if (!ev.reset || ev.amount !== balance.par)
          throw Error(
            "Only full-par rollovers with a new reset date are supported",
          );
        balance.reset = ev.reset;
        break;
    }
    balance.par += delta;
    trail.push({ ref: ev.ref, label: ev.kind, delta, after: balance.par });
  }
  return { balance, trail };
}
export const controls = ["par", "interest", "reset"] as const;
export type Field = (typeof controls)[number];
export const fields: Record<Field, string> = {
  par: "Settled par",
  interest: "Interest received",
  reset: "Next reset",
};
// Independent follow-up records. The analyst may replay only the documented field change.
export const evidence: Partial<
  Record<
    Id,
    {
      field: Field;
      side: "book" | "admin";
      value: string | number;
      ref: string;
      owner: string;
      finding: string;
      action: string;
    }
  >
> = {
  L102: {
    field: "par",
    side: "admin",
    value: 375000000,
    ref: "A402",
    owner: "Administrator",
    finding:
      "Draw notice N302 and the agent’s funding receipt agree. The administrator’s first file predates the draw.",
    action: "Load the revised administrator position",
  },
  L103: {
    field: "par",
    side: "book",
    value: 350000000,
    ref: "B403",
    owner: "Trade support",
    finding:
      "West Credit has not confirmed T202. The booking log shows par left the book on trade date. Reverse the early delivery and keep the sale open.",
    action: "Apply the approved book reversal",
  },
  L104: {
    field: "par",
    side: "admin",
    value: 125000000,
    ref: "A404",
    owner: "Administrator",
    finding:
      "T203 settled. Paydown N303 also took effect today, but the administrator applied only the sale. Its correction confirms both movements.",
    action: "Load the revised administrator position",
  },
  L105: {
    field: "interest",
    side: "book",
    value: 1875050,
    ref: "B405",
    owner: "Cash operations",
    finding:
      "Receipt N304 agrees with the trustee statement. The cash journal put part of the receipt in suspense. Reclassify it to interest without changing par.",
    action: "Post the approved cash reclassification",
  },
  L106: {
    field: "reset",
    side: "book",
    value: "2027-01-15",
    ref: "B406",
    owner: "Loan servicing",
    finding:
      "Agent notice N305 rolls the full tranche into a new period. Both balances tie, but the internal reset date still points to the expired period.",
    action: "Apply the confirmed reset date",
  },
};
export function reconcile(
  applied: readonly string[] = [],
  internal = book,
  external = admin,
) {
  const rows = loans.map((loan) => {
    const { balance, trail } = rebuild(loan);
    const sides = {
      book: { ...internal[loan.id] },
      admin: { ...external[loan.id] },
    };
    const proof = evidence[loan.id];
    if (proof && applied.includes(proof.ref)) {
      const side = sides[proof.side];
      if (proof.field === "reset" && typeof proof.value === "string")
        side.reset = proof.value;
      else if (proof.field !== "reset" && typeof proof.value === "number")
        side[proof.field] = proof.value;
    }
    const breaks = controls.filter(
      (k) => sides.book[k] !== balance[k] || sides.admin[k] !== balance[k],
    );
    return {
      ...loan,
      ...sides,
      balance,
      trail,
      breaks,
      proof,
      gap: sides.book.par - sides.admin.par,
    };
  });
  const total = (fn: (row: (typeof rows)[number]) => number) =>
    rows.reduce((sum, row) => sum + fn(row), 0);
  return {
    rows,
    internal: total((r) => r.book.par),
    external: total((r) => r.admin.par),
    expected: total((r) => r.balance.par),
    net: total((r) => r.gap),
    gross: total((r) => Math.abs(r.gap)),
    open: total((r) => r.breaks.length),
    positions: total((r) => Number(r.gap !== 0)),
    late: trades.filter((t) => status(t) === "Overdue"),
  };
}
export const initial = reconcile();
export const dollars = (cents: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100);
export const signed = (cents: number) =>
  (cents > 0 ? "+" : "") + dollars(cents);
export const compact = (cents: number) =>
  Math.abs(cents) >= 1e8 ? "$" + cents / 1e8 + "M" : dollars(cents);
