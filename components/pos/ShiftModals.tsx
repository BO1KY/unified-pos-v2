"use client";

import { useEffect, useState } from "react";
import { api, ApiClientError } from "../../lib/api-client";
import { formatMoney, toCents } from "../../lib/money";
import { Modal } from "./Modal";

export function OpenShiftModal({ onOpened, onClose }: { onOpened: (shift: { id: string; openingFloat: number }) => void; onClose?: () => void }) {
  const [amount, setAmount] = useState("0");
  const [error, setError] = useState("");
  async function submit() {
    try {
      const shift = await api<{ id: string; openingFloat: number }>("/api/v1/shifts", { body: { openingFloat: toCents(Number(amount) || 0) } });
      onOpened(shift);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not open shift");
    }
  }
  return (
    <Modal title="Open register shift" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Count the cash in the drawer and enter the opening float. Sales are blocked until a shift is open.</p>
      <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full rounded-lg border border-line-strong px-3 py-2 text-lg" aria-label="Opening float" />
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      <button onClick={submit} className="mt-4 w-full rounded-lg bg-[var(--brand)] py-2.5 font-semibold text-white">Open shift</button>
    </Modal>
  );
}

const CASH_DENOMINATIONS = [20000, 10000, 5000, 2000, 1000, 500, 100, 50, 25, 10, 5, 1];

export function CloseShiftModal({
  currency,
  onClosed,
  onClose,
  canSeeVariance,
}: {
  currency: string;
  onClosed: () => void;
  onClose: () => void;
  canSeeVariance: boolean;
}) {
  const [counts, setCounts] = useState<Record<string, string>>(() => Object.fromEntries(CASH_DENOMINATIONS.map((d) => [String(d), ""])));
  const [card, setCard] = useState("");
  const [eft, setEft] = useState("");
  const [mobileMoney, setMobileMoney] = useState("");
  const [other, setOther] = useState("");
  const [result, setResult] = useState<{ expectedCash: number | null; actualCash: number; variance: number | null } | null>(null);
  const [error, setError] = useState("");

  const cashBreakdown = CASH_DENOMINATIONS.map((denomination) => ({ denomination, count: Number(counts[String(denomination)] || 0) }));
  const cashTotal = cashBreakdown.reduce((sum, row) => sum + row.denomination * row.count, 0);
  const nonCashTotals = {
    card: toCents(Number(card) || 0),
    eft: toCents(Number(eft) || 0),
    mobileMoney: toCents(Number(mobileMoney) || 0),
    other: toCents(Number(other) || 0),
  };
  const nonCashTotal = Object.values(nonCashTotals).reduce((a, b) => a + b, 0);

  async function submit() {
    setError("");
    try {
      const closed = await api<{ expectedCash: number | null; actualCash: number; variance: number | null }>("/api/v1/shifts/close", {
        body: { actualCash: cashTotal, cashBreakdown, nonCashTotals },
      });
      setResult(closed);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not close shift");
    }
  }

  if (result) {
    return (
      <Modal title="Shift closed" onClose={() => { onClosed(); }}>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt>Counted cash</dt><dd>{formatMoney(result.actualCash, currency)}</dd></div>
          {canSeeVariance && result.expectedCash !== null ? (
            <>
              <div className="flex justify-between"><dt>Expected cash</dt><dd>{formatMoney(result.expectedCash, currency)}</dd></div>
              <div className={`flex justify-between font-semibold ${result.variance === 0 ? "" : "text-danger"}`}>
                <dt>Variance</dt><dd>{formatMoney(result.variance ?? 0, currency)}</dd>
              </div>
            </>
          ) : (
            <p className="rounded-lg bg-card-2 p-3 text-muted">Cash-up totals recorded. Variance is only shown to managers, admins or staff granted access.</p>
          )}
        </dl>
        <button onClick={onClosed} className="mt-5 w-full rounded-lg bg-[var(--brand)] py-2.5 font-semibold text-white">Done</button>
      </Modal>
    );
  }

  return (
    <Modal title="Close shift (blind count)" onClose={onClose} wide>
      <p className="mb-3 text-sm text-muted">Count cash by denomination, then enter card, EFT, mobile money and other payment totals. Expected amount and variance are restricted.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <CardBox title="Cash in drawer">
          <div className="grid grid-cols-[1fr_80px] gap-2 text-sm">
            <div className="font-semibold">Denomination</div>
            <div className="font-semibold">Count</div>
            {CASH_DENOMINATIONS.map((denomination) => (
              <div key={denomination} className="contents">
                <label className="flex items-center">{formatMoney(denomination, currency)}</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={counts[String(denomination)] ?? ""}
                  onChange={(e) => setCounts((c) => ({ ...c, [String(denomination)]: e.target.value }))}
                  className="w-full rounded-lg border border-line-strong px-2 py-1"
                  aria-label={`Count for ${formatMoney(denomination, currency)}`}
                />
              </div>
            ))}
          </div>
          <div className="mt-3 flex justify-between border-t border-line pt-3 font-semibold"><span>Cash total</span><span>{formatMoney(cashTotal, currency)}</span></div>
        </CardBox>
        <CardBox title="Card and other payments (totals)">
          <PaymentInput label="Card total" value={card} onChange={setCard} />
          <PaymentInput label="EFT total" value={eft} onChange={setEft} />
          <PaymentInput label="Mobile money total" value={mobileMoney} onChange={setMobileMoney} />
          <PaymentInput label="Other payment total" value={other} onChange={setOther} />
          <div className="mt-3 flex justify-between border-t border-line pt-3 font-semibold"><span>Non-cash total</span><span>{formatMoney(nonCashTotal, currency)}</span></div>
          <div className="mt-1 flex justify-between font-semibold"><span>All payments entered</span><span>{formatMoney(cashTotal + nonCashTotal, currency)}</span></div>
        </CardBox>
      </div>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      <button onClick={submit} className="mt-4 w-full rounded-lg bg-slate-800 py-2.5 font-semibold text-white">Close shift</button>
    </Modal>
  );
}

function PaymentInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <label className="mb-2 block text-sm">
      <span className="mb-1 block text-muted">{label}</span>
      <input inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className="w-full rounded-lg border border-line-strong px-3 py-2 text-lg" />
    </label>
  );
}

function CardBox({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="rounded-lg border border-line-strong p-3"><h3 className="mb-3 font-semibold">{title}</h3>{children}</div>;
}
// Cash taken out of the drawer (paid out) or put into it (paid in), with a reason for the shift report.
export function CashMovementModal({ currency, onRecorded, onClose }: { currency: string; onRecorded: () => void; onClose: () => void }) {
  const [kind, setKind] = useState<"PAID_OUT" | "PAID_IN">("PAID_OUT");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await api("/api/v1/shifts/current/cash-movements", {
        body: { kind, amount: toCents(Number(amount) || 0), reason: reason.trim() },
      });
      onRecorded();
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Could not record it");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Cash in or out" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Record cash taken out of the drawer or put into it. The reason appears on the shift report.</p>
      <div className="mb-3 grid grid-cols-2 gap-2">
        {(["PAID_OUT", "PAID_IN"] as const).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setKind(k)}
            aria-pressed={kind === k}
            className={`rounded-lg border px-3 py-2 text-sm font-semibold ${kind === k ? "border-[var(--brand)] bg-[var(--brand)] text-white" : "border-line-strong bg-card text-ink"}`}
          >
            {k === "PAID_OUT" ? "Paid out" : "Paid in"}
          </button>
        ))}
      </div>
      <input
        inputMode="decimal"
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
        placeholder={`Amount (${currency})`}
        aria-label="Amount"
        className="mb-2 w-full rounded-lg border border-line-strong px-3 py-2 text-lg"
      />
      <input
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        placeholder="Reason, e.g. milk delivery"
        aria-label="Reason"
        maxLength={200}
        className="w-full rounded-lg border border-line-strong px-3 py-2"
      />
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      <button onClick={submit} disabled={busy} className="mt-4 w-full rounded-lg bg-[var(--brand)] py-2.5 font-semibold text-white disabled:opacity-50">
        Record
      </button>
    </Modal>
  );
}

type XReportData = {
  openingFloat: number;
  sales: { count: number; voided: number; grossTotal: number; taxTotal: number };
  paymentsByMethod?: Record<string, number>;
  refunds: { count: number };
  cashMovements: {
    paidIn: number;
    paidOut: number;
    items: { id: string; kind: "PAID_IN" | "PAID_OUT"; amount: number; reason: string }[];
  };
  expectedCash?: number;
};

// X report: the open shift's figures so far. Cashiers see fewer lines (no expected cash).
export function XReportModal({ currency, onClose }: { currency: string; onClose: () => void }) {
  const [report, setReport] = useState<XReportData | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<XReportData>("/api/v1/shifts/current/x-report")
      .then(setReport)
      .catch((err) => setError(err instanceof ApiClientError ? err.message : "Could not load the X report"));
  }, []);

  const money = (n: number) => formatMoney(n, currency);
  return (
    <Modal title="X report (shift so far)" onClose={onClose}>
      {error && <p className="text-sm text-danger">{error}</p>}
      {!report && !error && <p className="text-sm text-muted">Loading…</p>}
      {report && (
        <>
          <dl className="space-y-1.5 text-sm">
            <div className="flex justify-between"><dt>Opening float</dt><dd>{money(report.openingFloat)}</dd></div>
            <div className="flex justify-between"><dt>Sales</dt><dd>{report.sales.count} ({money(report.sales.grossTotal)})</dd></div>
            <div className="flex justify-between"><dt>Tax included</dt><dd>{money(report.sales.taxTotal)}</dd></div>
            {report.sales.voided > 0 && <div className="flex justify-between"><dt>Voided sales</dt><dd>{report.sales.voided}</dd></div>}
            {report.paymentsByMethod &&
              Object.entries(report.paymentsByMethod)
                .filter(([, v]) => v !== 0)
                .map(([method, v]) => (
                  <div key={method} className="flex justify-between"><dt>{method.replace("_", " ").toLowerCase()}</dt><dd>{money(v)}</dd></div>
                ))}
            <div className="flex justify-between"><dt>Refunds</dt><dd>{report.refunds.count}</dd></div>
            <div className="flex justify-between"><dt>Paid in</dt><dd>{money(report.cashMovements.paidIn)}</dd></div>
            <div className="flex justify-between"><dt>Paid out</dt><dd>{money(report.cashMovements.paidOut)}</dd></div>
            {report.expectedCash !== undefined && (
              <div className="flex justify-between border-t pt-2 font-semibold"><dt>Expected cash</dt><dd>{money(report.expectedCash)}</dd></div>
            )}
          </dl>
          {report.cashMovements.items.length > 0 && (
            <div className="mt-4">
              <p className="mb-1 text-xs font-semibold text-muted">Cash in and out</p>
              <ul className="space-y-1 text-sm">
                {report.cashMovements.items.map((m) => (
                  <li key={m.id} className="flex justify-between gap-3">
                    <span className="truncate">{m.kind === "PAID_OUT" ? "Out" : "In"}: {m.reason}</span>
                    <span>{m.kind === "PAID_OUT" ? "-" : "+"}{money(m.amount)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
