"use client";

import { useEffect, useState } from "react";
import { api } from "../../lib/api-client";
import { Card, Stat, StatStrip, Table, money } from "./shared";

type Dash = {
  todayRevenue: number;
  todayRevenueExTax: number;
  todayGrossProfit: number | null;
  transactionCount: number;
  topProducts: { name: string; quantity: number }[];
  lowStock: { name: string; sku: string; quantity: number; branch?: string; branchCode?: string }[];
  byBranch?: { branchId: string; name: string; code: string; takings: number; transactions: number; profit: number }[];
  shift: { status: string; openingFloat: number; openedAt: string } | null;
};

export function Dashboard() {
  const [d, setD] = useState<Dash | null>(null);
  const [err, setErr] = useState("");
  const [me, setMe] = useState<{ isHeadOffice?: boolean } | null>(null);
  const [branchFilter, setBranchFilter] = useState("all");
  const [branches, setBranches] = useState<{ id: string; name: string; code: string }[]>([]);

  useEffect(() => {
    api<{ isHeadOffice?: boolean }>("/api/v1/auth/me").then(async (who) => {
      setMe(who);
      if (who.isHeadOffice) setBranches(await api<{ id: string; name: string; code: string }[]>("/api/v1/branches"));
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams();
    if (branchFilter !== "all") params.set("branchId", branchFilter);
    api<Dash>(`/api/v1/dashboard${params.size ? `?${params}` : ""}`).then(setD).catch((e) => setErr(e.message));
  }, [branchFilter]);
  if (err) return <p className="text-danger">{err}</p>;
  if (!d) return <p className="text-muted">Loading…</p>;
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted">Today · {d.shift ? "Shift open" : "No open shift"}</p>
          {me?.isHeadOffice && (
            <label className="text-sm">
              <span className="sr-only">Branch scope</span>
              <select value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)} className="rounded-control border border-line-strong bg-card px-3 py-2">
                <option value="all">All branches</option>
                {branches.map((b) => <option key={b.id} value={b.id}>{b.name} · {b.code}</option>)}
              </select>
            </label>
          )}
        </div>
        <StatStrip>
          <Stat label="Takings (incl. tax)" value={money(d.todayRevenue)} />
          <Stat label="Revenue (ex tax)" value={money(d.todayRevenueExTax)} />
          {d.todayGrossProfit !== null && <Stat label="Gross profit" value={money(d.todayGrossProfit)} />}
          <Stat label="Transactions" value={String(d.transactionCount)} />
        </StatStrip>
      </div>
      {me?.isHeadOffice && branchFilter === "all" && (d.byBranch?.length ?? 0) > 0 && (
        <Card title="Branches today">
          <Table
            head={["Branch", "Sales", "Takings", "Profit"]}
            rows={(d.byBranch ?? []).map((b) => [ `${b.name} · ${b.code}`, b.transactions, money(b.takings), money(b.profit)])}
          />
        </Card>
      )}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Top-selling products today">
          <Table head={["Product", "Units"]} rows={d.topProducts.map((p) => [p.name, p.quantity])} />
        </Card>
        <Card title="Low-stock alerts">
          <Table
            head={["Product", "SKU", "Branch", "On hand"]}
            rows={d.lowStock.map((p) => [p.name, p.sku, p.branch ?? "—", <span key="q" className="font-semibold text-danger">{p.quantity}</span>])}
          />
        </Card>
      </div>
    </div>
  );
}
