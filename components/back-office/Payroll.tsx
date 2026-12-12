"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/api-client";
import { formatMoney, toCents } from "../../lib/money";
import { btn, btnGhost, Card, input, Table, useAction, ymd } from "./shared";
import { useBackOffice } from "./BackOfficeShell";
import { PayslipDocument } from "./PayslipDocument";
import type { PayslipComponent } from "../../lib/payroll";

type Employee = { id: string; name: string; salary: number };
type Payslip = {
  id: string;
  periodMonth: string;
  grossPay: number;
  deductions: number;
  netPay: number;
  notes: string | null;
  status: "DRAFT" | "FINALIZED" | "PAID";
  paidAt: string | null;
  approvedAt: string | null;
  createdAt: string;
  components: PayslipComponent[];
  employee: { id: string; name: string; jobTitle: string | null; department?: string | null; user?: { salesCode: string | null } | null };
  branch?: { id: string; name: string; code: string } | null;
  createdBy: { id: string; name: string };
};
type Business = { name: string; currencySymbol: string; logoUrl?: string | null; address?: string | null; phone?: string | null; email?: string | null; taxId?: string | null };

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

  async function transition(payslip: Payslip, status: "FINALIZED" | "PAID", message: string) {
    const done = await run(async () => {
      await api(`/api/v1/payroll/${payslip.id}`, { method: "PATCH", body: { status } });
      await load();
      return true;
    }, message);
    if (!done) return;
  }

  function payRow(p: Payslip): React.ReactNode[] {
    return [
      p.periodMonth,
      p.employee.name,
      p.branch?.name ?? "—",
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
      <span key="actions" className="flex flex-wrap gap-2">
        {p.status === "DRAFT" ? (
          <button onClick={() => transition(p, "FINALIZED", "Payslip finalized")} className={btnGhost}>Finalize</button>
        ) : p.status === "FINALIZED" ? (
          <button onClick={() => transition(p, "PAID", "Payslip marked as paid")} className={btnGhost}>Mark paid</button>
        ) : (
          <span className="text-xs text-muted">Paid {p.paidAt ? new Date(p.paidAt).toLocaleDateString() : ""}</span>
        )}
        {p.status !== "DRAFT" && <button onClick={() => setPrint(p)} className={btnGhost}>Payslip</button>}
      </span>,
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
            head={["Period", "Employee", "Branch", "Job title", "Gross", "Deductions", "Net", "Status", "Paid by", ""]}
            rows={payslips.filter((p) => !month || p.periodMonth === month).map((p) => payRow(p))}
          />
        </div>
        {payslips.length === 0 && <p className="text-sm text-muted">No payslips yet.</p>}
      </Card>

      {print && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-black/70 p-4 sm:p-6">
          <div className="mx-auto mb-4 max-w-4xl text-right">
            <button type="button" onClick={() => setPrint(null)} className={btnGhost}>Close</button>
          </div>
          <PayslipDocument
            payslip={{
              id: print.id,
              periodMonth: print.periodMonth,
              employeeName: print.employee.name,
              employeeJobTitle: print.employee.jobTitle,
              employeeDepartment: print.employee.department ?? null,
              employeeSalesCode: print.employee.user?.salesCode ?? null,
              grossPay: print.grossPay,
              deductions: print.deductions,
              netPay: print.netPay,
              components: Array.isArray(print.components) ? print.components : [],
              notes: print.notes,
              createdByName: print.createdBy.name,
              createdAt: print.createdAt,
              status: print.status,
            }}
            business={{
              name: business?.name ?? "Business",
              logoUrl: business?.logoUrl ?? null,
              address: business?.address ?? null,
              phone: business?.phone ?? null,
              email: business?.email ?? null,
              taxId: business?.taxId ?? null,
              currencySymbol: currency,
              branchName: print.branch?.name ?? null,
            }}
          />
          <div className="mx-auto mt-4 flex max-w-4xl justify-end gap-2 print:hidden">
            <button onClick={() => window.print()} className={btn}>Print payslip</button>
            <button onClick={() => setPrint(null)} className={btnGhost}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

