"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/api-client";
import { formatMoney } from "../../lib/money";
import { btn, btnGhost, Card, input, Table, useAction } from "../back-office/shared";

type Profile = {
  id: string; name: string; email: string; role: string; roleName: string; permissions: string[]; salesCode: string | null;
  branchId: string; employee: { id: string; name: string; jobTitle: string | null; salary: number; isActive: boolean } | null;
  recentSales: { id: string; receiptNumber: string; grandTotal: number; paymentMethod: string; createdAt: string; status: string }[];
};
type SalesSummary = {
  year: number; month: number | null; total: number;
  sales: { id: string; receiptNumber: string; grandTotal: number; paymentMethod: string; createdAt: string; status: string }[];
  months: { month: string; total: number; count: number }[];
};
type Me = { employee: { id: string; name: string } | null; attendance: { checkIn: string; checkOut: string | null } | null };
type LeaveRequest = { id: string; startDate: string; endDate: string; days: number; reason: string | null; status: string; leaveType: { name: string } };
type Balance = { employeeName: string; leaveTypeName: string; allowance: number; taken: number; pending: number; remaining: number };

const dateText = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
const timeText = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { timeStyle: "short" });

export function Profile() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [summary, setSummary] = useState<SalesSummary | null>(null);
  const [year, setYear] = useState(new Date().getFullYear());
  const [month, setMonth] = useState<number | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [currency, setCurrency] = useState("$");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const { error, message, run } = useAction();

  async function load() {
    const [p, m, biz] = await Promise.all([
      api<Profile>("/api/v1/profile"),
      api<Me>("/api/v1/hr/me").catch(() => ({ employee: null, attendance: null })),
      api<{ currencySymbol: string }>("/api/v1/business").catch(() => ({ currencySymbol: "$" })),
    ]);
    setProfile(p);
    setMe(m);
    setCurrency(biz.currencySymbol || "$");
    await loadSummary();
    try {
      const [r, b] = await Promise.all([
        api<LeaveRequest[]>("/api/v1/hr/leave-requests"),
        api<Balance[]>(`/api/v1/hr/leave-balances?year=${new Date().getFullYear()}`),
      ]);
      setRequests(r);
      setBalances(b);
    } catch {
      setRequests([]);
      setBalances([]);
    }
  }

  async function loadSummary() {
    if (!profile) return;
    const s = await api<SalesSummary>(`/api/v1/profile/sales-summary?year=${year}&${month !== null ? `month=${month}` : ""}`);
    setSummary(s);
  }

  useEffect(() => { run(load); }, []);
  useEffect(() => { loadSummary(); }, [year, month]);

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    const done = await run(async () => {
      await api("/api/v1/profile", { method: "PATCH", body: { currentPassword, newPassword, confirmPassword } });
      return true;
    }, "Password changed");
    if (done) {
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      setTimeout(() => window.location.reload(), 800);
    }
  }

  if (!profile) return <p className="text-sm text-muted">Loading profile…</p>;

  const sales = summary?.sales ?? profile.recentSales.slice(0, 10);
  const ownBalances = balances.filter((b) => b.employeeName === profile.employee?.name);
  const selectedMonth = month !== null ? summary?.months.find((m) => m.month === `${year}-${String(month).padStart(2, "0")}`) : null;

  return (
    <div className="space-y-6">
      <Card title="My profile">
        <div className="grid gap-4 sm:grid-cols-4">
          <div>
            <p className="text-xs text-muted">Name</p>
            <p className="font-semibold">{profile.name}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Email</p>
            <p className="font-semibold">{profile.email}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Role</p>
            <p className="font-semibold">{profile.roleName}</p>
          </div>
          <div>
            <p className="text-xs text-muted">Sales code</p>
            <p className="font-semibold text-[var(--brand)]">{profile.salesCode ?? "\u2014"}</p>
          </div>
        </div>

        {summary && (
          <div className="col-span-4 mt-4 grid gap-3 sm:grid-cols-4">
            <div>
              <p className="text-xs text-muted">Sales this year</p>
              <p className="font-semibold">{formatMoney(summary.total, currency)}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Sales this month</p>
              <p className="font-semibold">{formatMoney(selectedMonth?.total ?? 0, currency)}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Sales this month</p>
              <p className="font-semibold">{selectedMonth?.count ?? 0} sale(s)</p>
            </div>
            <div>
              <p className="text-xs text-muted">Months with sales</p>
              <p className="font-semibold">{summary.months.length}</p>
            </div>
          </div>
        )}

        <div className="col-span-4 mt-3 grid gap-3 sm:grid-cols-3">
          <label>
            <span className="mb-1 block text-sm text-muted">Year</span>
            <select value={String(year)} onChange={(e) => setYear(Number(e.target.value))} className={input}>
              {[...Array(11).keys()].map((offset) => {
                const y = new Date().getFullYear() - 5 + offset;
                return <option key={y} value={String(y)}>{y}</option>;
              })}
            </select>
          </label>
          <label>
            <span className="mb-1 block text-sm text-muted">Month</span>
            <select value={month === null ? "" : String(month)} onChange={(e) => setMonth(e.target.value === "" ? null : Number(e.target.value))} className={input}>
              <option value="">All months</option>
              {[...Array(12).keys()].map((m) => (
                <option key={m + 1} value={String(m + 1)}>{new Date(2000, m).toLocaleString(undefined, { month: "long" })}</option>
              ))}
            </select>
          </label>
          <button onClick={loadSummary} className={btn}>Refresh sales</button>
        </div>
        {profile.employee && (
          <div className="mt-4 grid gap-4 sm:grid-cols-4">
            <div>
              <p className="text-xs text-muted">Job title</p>
              <p className="font-semibold">{profile.employee.jobTitle ?? "\u2014"}</p>
            </div>
            <div>
              <p className="text-xs text-muted">Salary</p>
              <p className="font-semibold">{formatMoney(profile.employee.salary, currency)} / month</p>
            </div>
            <div>
              <p className="text-xs text-muted">Status</p>
              <p className="font-semibold">{profile.employee.isActive ? "Active" : "Inactive"}</p>
            </div>
          </div>
        )}
        <p className="mt-2 text-xs text-muted">
          Your sales code appears on receipts and reports. Use it to identify which till user completed a sale.
        </p>
      </Card>

      <Card title="Change password">
        <form onSubmit={changePassword} className="grid gap-3 sm:grid-cols-3 text-sm">
          <label>
            <span className="mb-1 block text-muted">Current password</span>
            <input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className={input} />
          </label>
          <label>
            <span className="mb-1 block text-muted">New password (8+ characters)</span>
            <input type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={input} />
          </label>
          <label>
            <span className="mb-1 block text-muted">Confirm new password</span>
            <input type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={input} />
          </label>
          <button className={btn}>Change password</button>
        </form>
        <p className="mt-2 text-xs text-muted">
          Changing your password signs out other active sessions. Your current session continues until it expires.
        </p>
      </Card>

      <Card title="My recent sales">
        <div className="overflow-x-auto">
          <Table head={["Receipt", "Date", "Total", "Method", "Status"]}
            rows={sales.map((s) => [
              s.receiptNumber,
              dateText(s.createdAt),
              formatMoney(s.grandTotal, currency),
              s.paymentMethod.replace("_", " "),
              s.status,
            ])}
          />
        </div>
        {sales.length === 0 && <p className="text-sm text-muted">No recent sales.</p>}
      </Card>

      <Card title="Leave">
        {me?.employee ? (
          <div className="space-y-4">
            <Table head={["Leave type", "Start", "End", "Days", "Status"]}
              rows={requests.map((r) => [
                r.leaveType.name,
                dateText(r.startDate),
                dateText(r.endDate),
                r.days.toString(),
                <span key="status" className={`text-sm ${r.status === "APPROVED" ? "text-green-700" : r.status === "REFUSED" ? "text-red-700" : "text-muted"}`}>{r.status}</span>,
              ])}
            />
            <p className="mt-3 text-xs text-muted">
              Balances this year:{ownBalances.length ? ` ` : " none"}
              {ownBalances.map((b) => (
                <span key={b.leaveTypeName} className="ml-2 text-xs">{b.leaveTypeName}: {b.remaining} of {b.allowance} days left</span>
              ))}
            </p>
            <p className="text-xs text-muted">
              Request or track leave under{" "}
              <a href="/app/back-office/staff/leave" className="text-brand underline">Staff → Leave requests</a>.
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted">Your login is not linked to an employee record yet. A manager can link it under Staff → Staff directory.</p>
        )}
      </Card>

      <Card title="Attendance today">
        {me?.employee ? (
          <div className="space-y-2">
            <p className="text-sm">{me.employee.name}</p>
            {!me.attendance ? (
              <p className="text-sm text-muted">Not checked in today.</p>
            ) : me.attendance.checkOut ? (
              <p className="text-sm">Checked out at {timeText(me.attendance.checkOut)}.</p>
            ) : (
              <p className="text-sm">Checked in at {timeText(me.attendance.checkIn)}.</p>
            )}
          </div>
        ) : (
          <p className="text-sm text-muted">No employee record linked.</p>
        )}
      </Card>
    </div>
  );
}
