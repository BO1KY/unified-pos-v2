"use client";

import { useMemo, useState } from "react";
import { formatMoney, toCents } from "../../lib/money";
import { applyPayments } from "./totals";
import { Modal } from "./Modal";

export type PaymentLine = { method: "CASH" | "CARD" | "EFT" | "MOBILE_MONEY" | "CREDIT"; amount: number };
type Customer = { id: string; name: string; creditLimit: number; creditBalance: number };

export function PaymentModal({
  total,
  currency,
  customer,
  online,
  onConfirm,
  onClose,
  busy,
}: {
  total: number;
  currency: string;
  customer: Customer | null;
  online: boolean;
  onConfirm: (payments: PaymentLine[], wantsTaxInvoice: boolean) => void;
  onClose: () => void;
  busy: boolean;
}) {
  const [split, setSplit] = useState(false);
  const [method, setMethod] = useState<PaymentLine["method"]>("CASH");
  const [cashCents, setCashCents] = useState(total);
  const [lines, setLines] = useState<PaymentLine[]>([]);
  const [wantsTaxInvoice, setWantsTaxInvoice] = useState(false);

  const cashInput = useMemo(() => (cashCents / 100).toFixed(2), [cashCents]);
  const { balanceDue, change, applied } = useMemo(() => {
    if (split) return applyPayments(total, lines);
    return applyPayments(total, [{ method, amount: method === "CASH" ? cashCents : total }]);
  }, [total, split, lines, method, cashCents]);

  const usesCredit = lines.some((l) => l.method === "CREDIT") || (!split && method === "CREDIT");
  const creditTotal = lines.filter((l) => l.method === "CREDIT").reduce((n, l) => n + l.amount, 0) + (!split && method === "CREDIT" ? total : 0);
  const availableCredit = customer ? customer.creditLimit - customer.creditBalance : 0;
  const creditOk = !usesCredit || (!!customer && customer.creditLimit > 0 && creditTotal <= availableCredit);

  function addLine(amountCents: number) {
    if (amountCents <= 0) return;
    setLines((prev) => [...prev, { method, amount: amountCents }]);
  }

  function clearLines() {
    setLines([]);
  }

  const completePayments = useMemo((): PaymentLine[] => {
    if (split) return lines;
    return [{ method, amount: method === "CASH" ? cashCents : total }];
  }, [split, lines, method, cashCents, total]);

  const ready =
    completePayments.length > 0 &&
    balanceDue <= 0 &&
    (!usesCredit || !!customer) &&
    creditOk &&
    (!wantsTaxInvoice || online);

  return (
    <Modal title="Take payment" onClose={onClose} wide>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <div className="mb-3 rounded-xl bg-card-2 p-4">
            <div className="text-xs text-muted">Total due</div>
            <div className="text-3xl font-bold">{formatMoney(total, currency)}</div>
            <div className="mt-2 text-sm">Balance: <span className="font-semibold">{formatMoney(balanceDue, currency)}</span></div>
            {change > 0 && <div className="text-sm text-green-700">Change: <span className="font-semibold">{formatMoney(change, currency)}</span></div>}
          </div>

          <div className="mb-3 grid grid-cols-4 gap-2">
            {(["CASH", "CARD", "EFT", "MOBILE_MONEY", "CREDIT"] as const).map((m) => (
              <button
                key={m}
                onClick={() => { setMethod(m); if (!split) setCashCents(total); }}
                className={`rounded-lg border px-2 py-2 text-xs font-semibold ${method === m ? "border-[var(--brand)] bg-[var(--brand)] text-white" : "border-line-strong"}`}>
                {m.replace("_", " ")}
              </button>
            ))}
          </div>

          {method === "CREDIT" && (
            <p className="mb-3 rounded-lg bg-card-2 px-3 py-2 text-sm">
              {customer
                ? <>Account: <span className="font-semibold">{customer.name}</span> A� available {formatMoney(Math.max(0, availableCredit), currency)}</>
                : "Choose a customer on the order to take credit."}
            </p>
          )}
          {usesCredit && customer && !creditOk && (
            <p role="alert" className="mb-3 text-sm text-danger">
              {customer.creditLimit === 0
                ? "This customer does not have a credit account."
                : `Credit limit exceeded: only ${formatMoney(Math.max(0, availableCredit), currency)} available.`}
            </p>
          )}

          {!split && method === "CASH" && (
            <div className="mb-3 grid grid-cols-4 gap-2">
              {[1000, 2000, 5000].map((q) => (
                <button key={q} onClick={() => setCashCents(cashCents + q)} className="rounded-lg border border-line-strong py-2 text-sm font-semibold hover:bg-card-2">
                  {currency}{q / 100}
                </button>
              ))}
              <button onClick={() => setCashCents(total)} disabled={cashCents >= total} className="rounded-lg border border-line-strong py-2 text-sm font-semibold hover:bg-card-2 disabled:opacity-40">
                Exact
              </button>
            </div>
          )}
          {!split && method === "CASH" && (
            <div className="flex gap-2">
              <input
                value={cashInput}
                onChange={(e) => setCashCents(toCents(Number(e.target.value) || 0))}
                readOnly={false}
                aria-label="Cash received"
                className="flex-1 rounded-lg border border-line-strong px-3 py-2 text-lg"
                placeholder={(total / 100).toFixed(2)}
              />
              <button onClick={() => setCashCents(total)} className="rounded-lg bg-slate-800 px-4 font-semibold text-white">Set to total</button>
            </div>
          )}

          {split && (
            <>
              <div className="mb-3 grid grid-cols-4 gap-2">
                {(["CASH", "CARD", "EFT", "MOBILE_MONEY", "CREDIT"] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMethod(m)}
                    className={`rounded-lg border px-2 py-2 text-xs font-semibold ${method === m ? "border-[var(--brand)] bg-[var(--brand)] text-white" : "border-line-strong"}`}>
                    {m.replace("_", " ")}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <input value={cashInput} onChange={(e) => setCashCents(toCents(Number(e.target.value) || 0))} aria-label="Amount" className="flex-1 rounded-lg border border-line-strong px-3 py-2 text-lg" placeholder={(balanceDue / 100).toFixed(2)} />
                <button onClick={() => addLine(Math.max(balanceDue, 0))} disabled={balanceDue <= 0} className="rounded-lg bg-slate-800 px-4 font-semibold text-white disabled:opacity-40">Add</button>
              </div>
              <ul className="mt-3 space-y-1 text-sm">
                {lines.map((l, i) => (
                  <li key={i} className="flex justify-between">
                    <span>{l.method.replace("_", " ")}</span>
                    <span className="flex gap-2">{formatMoney(l.amount, currency)}
                      <button onClick={() => setLines((p) => p.filter((_, j) => j !== i))} className="text-danger" aria-label="Remove payment">A-</button>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}

          <label className="flex items-center gap-2 mt-3">
            <input type="checkbox" checked={wantsTaxInvoice} onChange={(e) => setWantsTaxInvoice(e.target.checked)} disabled={!online} />
            <span>
              Tax invoice
              <span className="block text-xs text-muted">{!online ? "Needs an internet connection to issue now." : "Issues an invoice number and prints it after the sale."}</span>
            </span>
          </label>

          {errorText(balanceDue, creditOk, usesCredit, customer) && (
            <p role="alert" className="mt-2 text-sm text-danger">{errorText(balanceDue, creditOk, usesCredit, customer)}</p>
          )}
        </div>
        <div>
          <div className="grid grid-cols-3 gap-2">
            {["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", ".", "C"].map((k) => (
              <button key={k} onClick={() => pressKey(k)} className="h-14 rounded-lg bg-card-2 text-xl font-semibold hover:bg-line">{k}</button>
            ))}
          </div>
        </div>
      </div>
      <button
        onClick={() => onConfirm(completePayments, wantsTaxInvoice)}
        disabled={busy || !ready}
        className="mt-6 w-full rounded-lg bg-[var(--brand)] py-3 text-lg font-bold text-white disabled:opacity-40">
        {busy ? "Processing�?�" : "Complete sale"}
      </button>
    </Modal>
  );

  function pressKey(k: string) {
    if (k === "C") return setCashCents(total);
    const next = k === "." && cashInput.includes(".") ? cashInput : cashInput + k;
    setCashCents(toCents(Number(next) || 0));
  }

  function errorText(balance: number, creditOk: boolean, usesCredit: boolean, customer: Customer | null): string | null {
    if (!online && wantsTaxInvoice) return "Tax invoice needs an internet connection.";
    if (balance > 0) return "Payment does not cover the total.";
    if (usesCredit && !customer) return "Choose a customer on the order to take credit.";
    if (usesCredit && !creditOk) return customer ? "Credit limit exceeded." : "This customer does not have a credit account.";
    return null;
  }
}
