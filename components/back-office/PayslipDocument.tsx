"use client";

import { formatMoney } from "../../lib/money";
import { fallbackLogoDataUrl } from "../../lib/logo";
import type { PayslipComponent } from "../../lib/payroll";

export type PayslipDocData = {
  id?: string;
  periodMonth: string;
  employeeName: string;
  employeeJobTitle?: string | null;
  employeeDepartment?: string | null;
  employeeSalesCode?: string | null;
  grossPay: number;
  deductions: number;
  netPay: number;
  components: PayslipComponent[];
  notes?: string | null;
  createdByName?: string | null;
  createdAt?: string | null;
  status?: "DRAFT" | "FINALIZED" | "PAID";
};

export type PayslipBusiness = {
  name: string;
  logoUrl?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
  taxId?: string | null;
  currencySymbol?: string;
  branchName?: string | null;
};

export function PayslipDocument({ payslip, business }: { payslip: PayslipDocData; business: PayslipBusiness }) {
  const currency = business.currencySymbol ?? "$";
  const components = Array.isArray(payslip.components) ? payslip.components : [];
  const earnings = components.filter((c) => c.kind === "EARNING");
  const deductions = components.filter((c) => c.kind === "DEDUCTION");
  const amountOf = (c: PayslipComponent) => c.outputAmount ?? c.amount ?? 0;
  const calculationOf = (c: PayslipComponent) =>
    c.calculation === "PERCENTAGE"
      ? `${formatMoney(c.sourceAmount ?? 0, currency)} × ${c.percentage ?? 0}% (${c.salesScope === "BRANCH" ? "branch" : "employee"} sales)`
      : `Fixed ${formatMoney(c.amount ?? amountOf(c), currency)}`;
  const logoSrc = business.logoUrl || fallbackLogoDataUrl(business.name || "Company");

  return (
    <div id="print-area" className="mx-auto max-w-4xl rounded-xl border border-slate-200 bg-white p-8 text-sm text-black shadow-sm print:shadow-none print:border-0">
      <style dangerouslySetInnerHTML={{ __html: `@page { size: A4; margin: 14mm; } #print-area { width: 210mm; min-height: 297mm; }` }} />
      <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <img src={logoSrc} alt="" className="h-16 w-16 object-contain" />
          <div>
            <h1 className="text-xl font-bold">{business.name}</h1>
            {business.branchName && <div>{business.branchName}</div>}
            {business.address && <div className="whitespace-pre-line">{business.address}</div>}
            {business.phone && <div>Phone: {business.phone}</div>}
            {business.email && <div>Email: {business.email}</div>}
            {business.taxId && <div>Tax ID: {business.taxId}</div>}
          </div>
        </div>
        <div className="text-right">
          <div className="text-2xl font-bold uppercase">Payslip</div>
          <div>Period {payslip.periodMonth}</div>
          <div>Payslip no. {payslip.id ?? "\u2014"}</div>
          {payslip.status && <div>Status: {payslip.status}</div>}
        </div>
      </header>

      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <Info label="Employee" value={payslip.employeeName} />
        <Info label="Job title" value={payslip.employeeJobTitle ?? "—"} />
        <Info label="Department" value={payslip.employeeDepartment ?? "—"} />
        <Info label="Sales code" value={payslip.employeeSalesCode ?? "—"} />
        <Info label="Paid by" value={payslip.createdByName ?? "—"} />
        <Info label="Created" value={payslip.createdAt ? new Date(payslip.createdAt).toLocaleDateString() : "—"} />
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div>
          <h2 className="mb-2 text-xs font-semibold uppercase text-slate-500">Earnings</h2>
          <table className="w-full border-collapse">
            <tbody>
              {(earnings.length ? earnings : [{ name: "Basic salary", kind: "EARNING" as const, calculation: "FIXED" as const, outputAmount: payslip.grossPay }]).map((c, i) => (
                <tr key={i} className="border-b border-slate-200">
                  <td className="py-2">{c.name}<span className="block text-xs text-slate-500">{calculationOf(c)}</span></td>
                  <td className="py-2 text-right">{formatMoney(amountOf(c), currency)}</td>
                </tr>
              ))}
              <tr className="font-semibold"><td className="py-2">Gross pay</td><td className="py-2 text-right">{formatMoney(payslip.grossPay, currency)}</td></tr>
            </tbody>
          </table>
        </div>
        <div>
          <h2 className="mb-2 text-xs font-semibold uppercase text-slate-500">Deductions</h2>
          <table className="w-full border-collapse">
            <tbody>
              {deductions.map((c, i) => (
                <tr key={i} className="border-b border-slate-200">
                  <td className="py-2">{c.name}<span className="block text-xs text-slate-500">{calculationOf(c)}</span></td>
                  <td className="py-2 text-right">{formatMoney(amountOf(c), currency)}</td>
                </tr>
              ))}
              {deductions.length === 0 && <tr><td className="py-2 text-slate-500">No deductions</td><td /></tr>}
              <tr className="font-semibold"><td className="py-2">Total deductions</td><td className="py-2 text-right">{formatMoney(payslip.deductions, currency)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div className="mt-8 flex items-center justify-between rounded-lg bg-slate-50 p-4 text-base font-bold">
        <span>Net pay</span>
        <span>{formatMoney(payslip.netPay, currency)}</span>
      </div>

      {components.some((c) => c.calculation === "PERCENTAGE") && (
        <p className="mt-3 text-xs text-slate-500">
          Percentage components are calculated from the selected employee or branch sales for {payslip.periodMonth}.
        </p>
      )}
      {payslip.notes && <div className="mt-6 whitespace-pre-line border-t border-slate-200 pt-4">{payslip.notes}</div>}
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs text-slate-500">{label}</p><p className="font-semibold">{value}</p></div>;
}
