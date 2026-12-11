"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/api-client";
import { formatMoney, toCents } from "../../lib/money";
import { btn, btnGhost, Card, input, Table, useAction, ymd } from "./shared";
import { useBackOffice } from "./BackOfficeShell";

type Employee = { id: string; name: string; salary: number };
type Payslip = {
  id: string;
  periodMonth: string;
  grossPay: number;
  deductions: number;
  netPay: number;
  notes: string | null;
  status: "DRAFT" | "PAID";
  paidAt: string | null;
  createdAt: string;
  employee: { id: string; name: string; jobTitle: string | null };
  createdBy: { id: string; name: string };
};
type Business = { name: string; currencySymbol: string };

export function Payroll() {
  const { me } = useBackOffice();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [payslips, setPayslips] = useState<Payslip[]>([]);
  const [business, setBusiness] = useState<Business | null>(null);
  const currency = business?.currencySymbol ?? "$";
  const [month, setMonth] = useState(ymd(new Date()).slice(0, 7));
  const [employeeId, setEmployeeId] = useState("");
  const [gross, setGross] = useState(0);
  const [deductions, setDeductions] = useState(0);
  const [notes, setNotes] = useState("");
  const [print, setPrint] = useState<Payslip | null>(null);
  const { error, message, run } = useAction();

  async function load() {
    const [emps, list, biz] = await Promise.all([
      api<Employee[]>("/api/v1/payroll?employees=1"),
      api<Payslip[]>("/api/v1/payroll"),
      api<Business>("/api/v1/business"),
    ]);
    setEmployees(emps);
    setPayslips(list);
    setBusiness(biz);
  }

  useEffect(() => {
    run(load);
  }, []);

  async function save() {
    const done = await run(async () => {
      await api("/api/v1/payroll", {
        method: "POST",
        body: { employeeId, periodMonth: month, grossPay: toCents(gross), deductions: toCents(deductions), notes: notes.trim() || null },
      });
      await load();
      return true;
    }, "Payslip created");
    if (!done) return;
  }

  async function pay(payslip: Payslip) {
    const done = await run(async () => {
      await api(`/api/v1/payroll/${payslip.id}`, { method: "PATCH", body: { status: "PAID" } });
      await load();
      return true;
    }, "Payslip marked as paid");
    if (!done) return;
  }

  function payRow(p: Payslip): React.ReactNode[] {
    return [
      p.periodMonth,
      p.employee.name,
      p.employee.jobTitle ?? "\u2014",
      formatMoney(p.grossPay, currency),
      formatMoney(p.deductions, currency),
      formatMoney(p.netPay, currency),
      p.status === "PAID" ? (
        <span key="status" className="text-sm text-green-700">{p.status}</span>
      ) : (
        <span key="status" className="text-sm text-muted">{p.status}</span>
      ),
      p.createdBy.name,
      p.status === "DRAFT" ? (
        <button key="pay" onClick={() => pay(p)} className={btnGhost}>Pay</button>
      ) : (
        <span key="paid" className="text-xs text-muted">Paid {p.paidAt ? new Date(p.paidAt).toLocaleDateString() : ""}</span>
      ),
    ];
  }

  const netPay = toCents(gross) - toCents(deductions);
  const employee = employees.find((e) => e.id === employeeId);

  return (
    <div className="space-y-6">
      <Card title="Payroll">
        <p className="text-sm text-muted">
          Create one draft payslip per employee per month. Gross pay starts from the employee&apos;s salary. Mark a
          payslip paid when the money has been transferred.
        </p>
        {error && <p role="alert" className="rounded-control bg-danger/10 p-3 text-sm text-danger">{error}</p>}
        {message && <p role="status" className="rounded-control bg-green-50 p-3 text-sm text-green-800">{message}</p>}
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          <label>
            <span className="mb-1 block text-sm text-muted">Pay month</span>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className={input} />
          </label>
          <label>
            <span className="mb-1 block text-sm text-muted">Employee</span>
            <select value={employeeId} onChange={(e) => {
              setEmployeeId(e.target.value);
              setGross(employee ? employee.salary / 100 : 0);
            }} className={input}>
              <option value="">Choose an employee</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} {e.salary > 0 ? `· ${formatMoney(e.salary, currency)}/month` : ""}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-sm text-muted">Gross pay</span>
            <input type="number" value={gross} onChange={(e) => setGross(Math.max(0, Number(e.target.value || 0)))} className={input} />
          </label>
          <label>
            <span className="mb-1 block text-sm text-muted">Deductions</span>
            <input type="number" value={deductions} onChange={(e) => setDeductions(Math.max(0, Number(e.target.value || 0)))} className={input} />
          </label>
          <label className="flex items-end">
            <span className="mb-1 block text-sm text-muted">Net pay</span>
            <span className="text-sm font-semibold">{formatMoney(Math.max(0, netPay), currency)}</span>
          </label>
          <label className="flex items-end">
            <span className="mb-1 block text-sm text-muted">Notes</span>
            <input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" className={input} />
          </label>
          <button onClick={save} disabled={!employeeId || gross < 0 || netPay < 0} className={btn}>
            Create draft payslip
          </button>
        </div>
      </Card>

      <Card title="Payslips">
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <label>
            <span className="mb-1 block text-sm text-muted">Month</span>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className={input} />
          </label>
        </div>
        <div className="overflow-x-auto">
          <Table
            head={["Period", "Employee", "Job title", "Gross", "Deductions", "Net", "Status", "Paid by", ""]}
            rows={payslips.filter((p) => !month || p.periodMonth === month).map((p) => payRow(p))}
          />
        </div>
        {payslips.length === 0 && <p className="text-sm text-muted">No payslips yet.</p>}
      </Card>

      {print && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 sm:items-center sm:p-6">
          <div className="w-full max-w-lg rounded-t-panel bg-card p-4 shadow-pop sm:rounded-panel sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-display text-xl text-ink">Payslip</h2>
              <button type="button" onClick={() => setPrint(null)} aria-label="Close" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-control border border-line-strong text-ink hover:bg-card-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                <span className="text-ink" aria-hidden>×</span>
              </button>
            </div>
            <div className="space-y-4 max-h-[65vh] overflow-y-auto">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-lg font-semibold">{business?.name ?? "Business"}</h3>
                  <p className="text-sm text-muted">Payslip · {print.periodMonth}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold">{print.employee.name}</p>
                  <p className="text-xs text-muted">{print.employee.jobTitle ?? "Employee"} · {print.createdBy.name}</p>
                </div>
              </div>
              <Table head={["Item", "Amount"]} rows={[["Gross pay", formatMoney(print.grossPay, currency)], ["Deductions", formatMoney(print.deductions, currency)], ["Net pay", formatMoney(print.netPay, currency)]]} />
              <p className="text-xs text-muted">Net pay is gross pay minus deductions. Payslips are recorded in the business&apos;s currency.</p>
            </div>
            <div className="mt-6 flex gap-2">
              <button onClick={() => window.print()} className={btn}>Print payslip</button>
              <button onClick={() => setPrint(null)} className={btnGhost}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

