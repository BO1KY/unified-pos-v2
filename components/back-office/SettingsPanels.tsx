"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api } from "../../lib/api-client";
import { brandVars, DEFAULT_BRAND } from "../../lib/color";
import { BRAND_FONTS, RECEIPT_FONTS, type BrandFontKey, type ReceiptFontKey } from "../../lib/fonts";
import { can } from "../../lib/rbac";
import { DEFAULT_ROLE_PERMISSIONS, isPermission, PERMISSIONS, type PermissionKey } from "../../lib/permissions";
import { Modal } from "../pos/Modal";
import { Receipt, type ReceiptData } from "../pos/Receipt";
import { btn, btnGhost, Card, input, Table, useAction } from "./shared";
import { useBackOffice } from "./BackOfficeShell";
import { visibleModules } from "./nav";

type Role = "ADMIN" | "MANAGER" | "CASHIER";
type User = { id: string; name: string; email: string; role: Role; roleName?: string; salesCode?: string | null; isActive: boolean; branchId: string; hasPin: boolean; accessRole?: { id: string; name: string; baseRole: Role; permissions: string[] } | null };
type Branch = {
  id: string; name: string; code: string; address: string | null; phone: string | null; email?: string | null;
  contactName?: string | null; managerName?: string | null; isActive?: boolean; isHeadOffice?: boolean; templateId?: string | null;
};
type RoleDefinition = { id: string; name: string; description: string | null; baseRole: Role; permissions: string[]; _count?: { users: number } };
type Business = {
  id: string; name: string; taxId: string | null; currencySymbol: string; receiptHeader: string | null;
  receiptFooter: string | null; tagline: string | null; about: string | null; phone: string | null; email: string | null;
  address: string | null; timezone: string; logoUrl: string | null; defaultTaxRate: string | number; taxInclusive: boolean; branches: Branch[];
  brandFont: BrandFontKey; brandColor: string; receiptFont: ReceiptFontKey; receiptPaperWidth: number; receiptAutoPrint: boolean;
  allowNegativeStock: boolean; allowOfflinePinSwitch: boolean;
};

const MAX_LOGO_BYTES = 300 * 1024;

// Blank form values become null so the API stores them as empty rather than "".
const str = (v: unknown) => {
  const s = String(v ?? "").trim();
  return s.length ? s : null;
};

const alert = (text: string, kind: "error" | "ok") => (
  <p
    role={kind === "error" ? "alert" : "status"}
    className={`rounded-control p-3 text-sm ${kind === "error" ? "bg-danger/10 text-danger" : "bg-green-50 text-green-800"}`}
  >
    {text}
  </p>
);

// The settings landing page: one card per category, filtered by the same access map as the
// sidebar. It also explains the split between day-to-day Staff pages and business-wide Settings.
export function SettingsLanding() {
  const { me } = useBackOffice();
  const modules = visibleModules(me);
  const settings = modules.find((m) => m.key === "settings");
  const staff = modules.find((m) => m.key === "staff");
  const peopleLinks = (staff?.sections ?? []).filter((s) => ["directory", "roles", "accounts"].includes(s.key));

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {(settings?.sections ?? []).map((s) => (
          <Card key={s.href} title={s.label}>
            <p className="flex-1 text-sm text-muted">{s.description}</p>
            <Link href={s.href} className={`${btnGhost} mt-4 inline-flex`}>
              Open settings
            </Link>
          </Card>
        ))}
      </div>

      <Card title="Where people settings live">
        <p className="max-w-3xl text-sm text-muted">
          Attendance, leave and day-to-day staff records are under <strong className="text-ink">Staff</strong>, alongside
          user accounts and the roles reference. This Settings area holds business-wide policy: branding, receipts, stock
          rules, email and security. Changes here apply to every till and every branch.
        </p>
        {peopleLinks.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {peopleLinks.map((s) => (
              <Link key={s.href} href={s.href} className={btnGhost}>
                {s.label}
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

export function BusinessProfileSettings({ role }: { role: Role }) {
  const { me } = useBackOffice();
  const isAdmin = role === "ADMIN" && me.isHeadOffice === true;
  const [biz, setBiz] = useState<Business | null>(null);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [brandFont, setBrandFont] = useState<BrandFontKey>("system");
  const [brandColor, setBrandColor] = useState(DEFAULT_BRAND);
  const [currency, setCurrency] = useState("$");
  const { error, message, run } = useAction();

  async function load() {
    const b = await api<Business>("/api/v1/business");
    setBiz(b);
    setLogoUrl(b.logoUrl);
    setBrandFont(b.brandFont);
    setBrandColor(b.brandColor);
    setCurrency(b.currencySymbol);
  }

  useEffect(() => {
    run(load);
    // Load once on mount; later changes reload explicitly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Preview the brand colour across the admin screens as it is picked. Saving makes it permanent.
  useEffect(() => {
    if (!biz) return;
    for (const [name, value] of Object.entries(brandVars(brandColor))) {
      document.documentElement.style.setProperty(name, value);
    }
    return () => {
      for (const [name, value] of Object.entries(brandVars(biz.brandColor))) {
        document.documentElement.style.setProperty(name, value);
      }
    };
  }, [brandColor, biz]);

  function pickLogo(file: File | undefined) {
    if (!file) return;
    if (file.size > MAX_LOGO_BYTES) {
      window.alert("Logo is larger than 300 KB. Choose a smaller image (PNG, JPEG, WebP or GIF).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setLogoUrl(typeof reader.result === "string" ? reader.result : null);
    reader.readAsDataURL(file);
  }

  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isAdmin) return;
    const f = new FormData(e.currentTarget);
    await run(async () => {
      await api("/api/v1/business", {
        method: "PATCH",
        body: {
          name: String(f.get("name") ?? "").trim(),
          taxId: str(f.get("taxId")),
          currencySymbol: currency.trim() || "$",
          timezone: String(f.get("timezone") ?? "").trim() || "UTC",
          defaultTaxRate: Number(f.get("defaultTaxRate") ?? 0),
          taxInclusive: f.get("taxInclusive") === "on",
          logoUrl,
          brandFont,
          brandColor,
          phone: str(f.get("phone")),
          email: str(f.get("email")),
          address: str(f.get("address")),
          tagline: str(f.get("tagline")),
          about: str(f.get("about")),
        },
      });
      await load();
      return true;
    }, "Company profile saved");
  }

  if (!biz) {
    return error ? alert(error, "error") : <p className="text-sm text-muted">Loading company profileâ€¦</p>;
  }

  return (
    <div className="space-y-4">
      {!isAdmin && <p className="text-sm text-muted">Read-only. Only an admin can change the company profile.</p>}
      {error && alert(error, "error")}
      {message && alert(message, "ok")}
      <form onSubmit={save} className="grid gap-6 xl:grid-cols-2">
        <Card title="Company profile">
          <div className="grid gap-3 text-sm md:grid-cols-2">
            <label>
              Business name
              <input name="name" defaultValue={biz.name} required className={`${input} mt-1`} disabled={!isAdmin} />
            </label>
            <label>
              Tax ID
              <input name="taxId" defaultValue={biz.taxId ?? ""} className={`${input} mt-1`} disabled={!isAdmin} />
            </label>
            <label>
              Currency symbol
              <input value={currency} onChange={(e) => setCurrency(e.target.value)} maxLength={4} className={`${input} mt-1`} disabled={!isAdmin} />
              <span className="text-xs text-muted">Used on the POS, receipts and the website, e.g. $, â‚¬, Â£, â‚¦.</span>
            </label>
            <label>
              Default tax rate (%)
              <input name="defaultTaxRate" type="number" step="0.01" min={0} max={100} defaultValue={Number(biz.defaultTaxRate)} className={`${input} mt-1`} disabled={!isAdmin} />
            </label>
            <label className="flex items-start gap-2">
              <input name="taxInclusive" type="checkbox" className="mt-1" defaultChecked={biz.taxInclusive} disabled={!isAdmin} />
              <span>
                Tax inclusive pricing
                <span className="block text-xs text-muted">Product prices include tax by default. Uncheck to make prices tax-exclusive.</span>
              </span>
            </label>
            <label>
              Time zone (reports and day totals)
              <input name="timezone" defaultValue={biz.timezone} placeholder="e.g. Africa/Lagos" className={`${input} mt-1`} disabled={!isAdmin} />
            </label>
            <label>
              Phone
              <input name="phone" defaultValue={biz.phone ?? ""} className={`${input} mt-1`} disabled={!isAdmin} />
            </label>
            <label>
              Email
              <input name="email" type="email" defaultValue={biz.email ?? ""} className={`${input} mt-1`} disabled={!isAdmin} />
            </label>
            <label className="md:col-span-2">
              Address
              <input name="address" defaultValue={biz.address ?? ""} className={`${input} mt-1`} disabled={!isAdmin} />
            </label>
            <label>
              Tagline (website)
              <input name="tagline" defaultValue={biz.tagline ?? ""} className={`${input} mt-1`} disabled={!isAdmin} />
            </label>
            <label className="md:col-span-2">
              About (website)
              <textarea name="about" rows={3} defaultValue={biz.about ?? ""} className={`${input} mt-1`} disabled={!isAdmin} />
            </label>
          </div>
        </Card>

        <Card title="Branding">
          <div className="grid gap-4 text-sm">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-40 items-center justify-center overflow-hidden rounded-control border border-dashed border-line-strong bg-card-2">
                {logoUrl ? <img src={logoUrl} alt="Business logo" className="max-h-14 max-w-full object-contain" /> : <span className="text-muted">No logo</span>}
              </div>
              <div className="flex flex-col gap-2">
                <label className={`${btnGhost} cursor-pointer ${isAdmin ? "" : "pointer-events-none opacity-50"}`}>
                  Upload logo
                  <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" disabled={!isAdmin} onChange={(e) => pickLogo(e.target.files?.[0])} />
                </label>
                {logoUrl && isAdmin && <button type="button" onClick={() => setLogoUrl(null)} className="text-left text-xs text-danger underline">Remove logo</button>}
                <span className="text-xs text-muted">PNG, JPEG, WebP or GIF, up to 300 KB. Shown on the website, the POS and receipts.</span>
              </div>
            </div>
            <label>
              Website &amp; POS font
              <select value={brandFont} onChange={(e) => setBrandFont(e.target.value as BrandFontKey)} className={`${input} mt-1`} disabled={!isAdmin}>
                {Object.entries(BRAND_FONTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </label>
            <div>
              <span className="block text-sm">Brand colour</span>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <input
                  type="color"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  disabled={!isAdmin}
                  aria-label="Brand colour"
                  className="h-9 w-14 cursor-pointer rounded-control border border-line-strong bg-card p-1 disabled:cursor-not-allowed"
                />
                <span className="rounded-control px-4 py-2 text-sm font-semibold text-white" style={{ background: brandColor }}>Sample button</span>
                <code className="text-xs text-muted">{brandColor}</code>
              </div>
              <span className="mt-1 block text-xs text-muted">Buttons, headers and links in the POS, back office and website. Choose a fairly dark colour so the white text stays readable.</span>
            </div>
          </div>
        </Card>

        {isAdmin && <button className={`${btn} xl:col-span-2`}>Save company profile</button>}
      </form>
    </div>
  );
}

export function BranchesSettings({ role }: { role: Role }) {
  const { me } = useBackOffice();
  const isAdmin = role === "ADMIN" && me.isHeadOffice === true;
  const [biz, setBiz] = useState<Business | null>(null);
  const [templates, setTemplates] = useState<{ id: string; name: string }[]>([]);
  const { error, message, run } = useAction();

  async function load() {
    setBiz(await api<Business>("/api/v1/business"));
    if (isAdmin) {
      const rows = await api<{ id: string; name: string }[]>("/api/v1/branch-templates").catch(() => []);
      setTemplates(rows);
    }
  }

  useEffect(() => {
    run(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function setBranchActive(branch: Branch, isActive: boolean) {
    await run(async () => {
      await api(`/api/v1/branches/${branch.id}`, { method: "PATCH", body: { isActive, reason: isActive ? "Reactivated" : "Deactivated" } });
      await load();
    }, isActive ? "Branch activated" : "Branch deactivated");
  }

  async function createBranch(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const done = await run(async () => {
      await api("/api/v1/branches", {
        body: {
          code: String(f.get("code") ?? "").trim(),
          name: String(f.get("name") ?? "").trim(),
          address: str(f.get("address")),
          phone: str(f.get("phone")),
          email: str(f.get("email")),
          contactName: str(f.get("contactName")),
          managerName: str(f.get("managerName")),
          templateId: str(f.get("templateId")),
        },
      });
      await load();
      return true;
    }, "Branch added");
    if (done) form.reset();
  }

  if (!biz) {
    return error ? alert(error, "error") : <p className="text-sm text-muted">Loading branches…</p>;
  }

  return (
    <div className="space-y-4">
      {!isAdmin && <p className="text-sm text-muted">Read-only. Only an admin can add branches.</p>}
      {error && alert(error, "error")}
      {message && alert(message, "ok")}
      <div className={`grid gap-6 ${isAdmin ? "xl:grid-cols-3" : ""}`}>
        <div className={isAdmin ? "xl:col-span-2" : ""}>
          <Card title="Branches">
            <Table
              head={["Name", "Code", "Address", "Phone", "Scope", "Status", ""]}
              rows={biz.branches.map((b) => [
                b.name,
                b.code,
                b.address ?? "—",
                b.phone ?? "—",
                b.isHeadOffice ? "Head Office" : "Branch",
                b.isActive === false ? "Inactive" : "Active",
                isAdmin && !b.isHeadOffice ? (
                  <button key="toggle" type="button" className={btnGhost} onClick={() => setBranchActive(b, b.isActive === false)}>
                    {b.isActive === false ? "Activate" : "Deactivate"}
                  </button>
                ) : "",
              ])}
            />
            <p className="mt-3 text-xs text-muted">
              Each staff member sells from their own branch. Admins and managers can see every branch or one branch on the
              Reports page. The short code is printed on receipts, so keep it unique.
            </p>
          </Card>
        </div>
        {isAdmin && (
          <Card title="Add branch">
            <form onSubmit={createBranch} className="grid gap-3 text-sm">
              <input name="name" required placeholder="Branch name, e.g. Harbour Street" className={input} aria-label="Branch name" />
              <input name="code" required placeholder="Short code, e.g. HARBOUR" maxLength={12} className={input} aria-label="Branch code" />
              <input name="address" placeholder="Address (optional)" className={input} aria-label="Branch address" />
              <input name="phone" placeholder="Phone (optional)" className={input} aria-label="Branch phone" />
              <input name="email" type="email" placeholder="Branch email (optional)" className={input} aria-label="Branch email" />
              <input name="contactName" placeholder="Contact person (optional)" className={input} aria-label="Branch contact name" />
              <input name="managerName" placeholder="Branch manager or administrator (optional)" className={input} aria-label="Branch manager" />
              <select name="templateId" defaultValue="" className={input} aria-label="Branch template">
                <option value="">No template</option>
                {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
              <button className={btn}>Add branch</button>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}

export function PosReceiptSettings({ role }: { role: Role }) {
  const isAdmin = role === "ADMIN";
  const [biz, setBiz] = useState<Business | null>(null);
  const [receiptFont, setReceiptFont] = useState<ReceiptFontKey>("mono");
  const [paperWidth, setPaperWidth] = useState<58 | 80>(80);
  const [autoPrint, setAutoPrint] = useState(false);
  const [header, setHeader] = useState("");
  const [footer, setFooter] = useState("");
  const { error, message, run } = useAction();

  async function load() {
    const b = await api<Business>("/api/v1/business");
    setBiz(b);
    setReceiptFont(b.receiptFont);
    setPaperWidth(b.receiptPaperWidth === 58 ? 58 : 80);
    setAutoPrint(b.receiptAutoPrint);
    setHeader(b.receiptHeader ?? "");
    setFooter(b.receiptFooter ?? "");
  }

  useEffect(() => {
    run(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save() {
    await run(async () => {
      await api("/api/v1/business", {
        method: "PATCH",
        body: {
          receiptFont,
          receiptPaperWidth: paperWidth,
          receiptAutoPrint: autoPrint,
          receiptHeader: str(header),
          receiptFooter: str(footer),
        },
      });
      await load();
      return true;
    }, "Receipt settings saved");
  }

  const preview: ReceiptData | null = biz
    ? {
        receiptNumber: "SAMPLE-0001",
        createdAt: new Date().toISOString(),
        businessName: biz.name,
        logoUrl: biz.logoUrl,
        receiptHeader: header || null,
        receiptFooter: footer || null,
        branchName: biz.branches[0]?.name,
        cashierName: "Cashier",
        currency: biz.currencySymbol,
        items: [
          { name: "Sample item", quantity: 2, unitPrice: 250, lineTotal: 500 },
          { name: "Another item", quantity: 1, unitPrice: 300, lineTotal: 300 },
        ],
        subtotal: 800,
        tax: 0,
        discount: 0,
        total: 800,
        payments: [{ method: "CASH", amount: 800 }],
        change: 0,
        receiptFont,
        paperWidth,
      }
    : null;

  if (!biz) {
    return error ? alert(error, "error") : <p className="text-sm text-muted">Loading receipt settingsâ€¦</p>;
  }

  return (
    <div className="space-y-4">
      {!isAdmin && <p className="text-sm text-muted">Read-only. Only an admin can change receipt settings.</p>}
      {error && alert(error, "error")}
      {message && alert(message, "ok")}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Receipts & printing">
          <div className="grid gap-3 text-sm">
            <div className="grid gap-3 md:grid-cols-2">
              <label>
                Receipt font
                <select value={receiptFont} onChange={(e) => setReceiptFont(e.target.value as ReceiptFontKey)} className={`${input} mt-1`} disabled={!isAdmin}>
                  {Object.entries(RECEIPT_FONTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </label>
              <label>
                Paper width
                <select value={paperWidth} onChange={(e) => setPaperWidth(Number(e.target.value) === 58 ? 58 : 80)} className={`${input} mt-1`} disabled={!isAdmin}>
                  <option value={80}>80 mm (standard thermal)</option>
                  <option value={58}>58 mm (narrow thermal)</option>
                </select>
              </label>
              <label>
                Receipt header
                <input value={header} onChange={(e) => setHeader(e.target.value)} className={`${input} mt-1`} disabled={!isAdmin} />
              </label>
              <label>
                Receipt footer
                <input value={footer} onChange={(e) => setFooter(e.target.value)} className={`${input} mt-1`} disabled={!isAdmin} />
              </label>
            </div>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={autoPrint} onChange={(e) => setAutoPrint(e.target.checked)} disabled={!isAdmin} />
              Print the receipt automatically after each sale (opens the print dialog)
            </label>
            <div className="rounded-control bg-card-2 p-3 text-xs text-muted">
              <p className="font-semibold text-ink">Choosing the printer</p>
              <p className="mt-1">A web page cannot pick a printer on its own. When the print dialog opens, choose your receipt printer, set paper size to match the width above, and set margins to none. Most browsers remember these per printer.</p>
              <p className="mt-1">Direct ESC/POS printing to a USB or network thermal printer needs a small print agent on the till computer. That is not part of this app yet.</p>
            </div>
            {isAdmin && (
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={save} className={btn}>Save receipt settings</button>
                <button type="button" onClick={() => window.print()} className={btnGhost}>Print test receipt</button>
              </div>
            )}
          </div>
        </Card>
        <Card title="Live preview">
          {preview && (
            <div className="max-h-[560px] overflow-y-auto rounded-control border border-line bg-card p-2">
              <Receipt r={preview} />
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export function InventorySettings({ role }: { role: Role }) {
  const isAdmin = role === "ADMIN";
  const [biz, setBiz] = useState<Business | null>(null);
  const [allowNegative, setAllowNegative] = useState(true);
  const { error, message, run } = useAction();

  async function load() {
    const b = await api<Business>("/api/v1/business");
    setBiz(b);
    setAllowNegative(b.allowNegativeStock);
  }

  useEffect(() => {
    run(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save() {
    await run(async () => {
      await api("/api/v1/business", { method: "PATCH", body: { allowNegativeStock: allowNegative } });
      await load();
      return true;
    }, "Inventory rule saved");
  }

  if (!biz) {
    return error ? alert(error, "error") : <p className="text-sm text-muted">Loading inventory settingsâ€¦</p>;
  }

  return (
    <div className="space-y-4">
      {!isAdmin && <p className="text-sm text-muted">Read-only. Only an admin can change inventory rules.</p>}
      {error && alert(error, "error")}
      {message && alert(message, "ok")}
      <Card title="Selling when stock runs out">
        <div className="space-y-4 text-sm">
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1" checked={allowNegative} onChange={(e) => setAllowNegative(e.target.checked)} disabled={!isAdmin} />
            <span>
              Keep selling when stock on hand runs out
              <span className="block text-xs text-muted">
                On: a sale is never refused, and stock can show below zero until you count and adjust it. Off: a sale that
                would take stock below zero is refused. Offline sales are always kept, because the goods have already
                changed hands.
              </span>
            </span>
          </label>
          <p className="text-xs text-muted">
            Stock adjustments, stocktakes and transfers stay on the Inventory pages and always need a manager. This switch
            only controls what the till does at the moment of sale.
          </p>
          {isAdmin && <button type="button" onClick={save} className={btn}>Save inventory rule</button>}
        </div>
      </Card>
    </div>
  );
}

export function SecuritySettings({ role }: { role: Role }) {
  const isAdmin = role === "ADMIN";
  const [biz, setBiz] = useState<Business | null>(null);
  const [offlinePin, setOfflinePin] = useState(false);
  const { error, message, run } = useAction();

  async function load() {
    const b = await api<Business>("/api/v1/business");
    setBiz(b);
    setOfflinePin(b.allowOfflinePinSwitch);
  }

  useEffect(() => {
    run(load);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function save() {
    await run(async () => {
      await api("/api/v1/business", { method: "PATCH", body: { allowOfflinePinSwitch: offlinePin } });
      await load();
      return true;
    }, "Security setting saved");
  }

  if (!biz) {
    return error ? alert(error, "error") : <p className="text-sm text-muted">Loading security settingsâ€¦</p>;
  }

  return (
    <div className="space-y-4">
      {!isAdmin && <p className="text-sm text-muted">Read-only. Only an admin can change security settings.</p>}
      {error && alert(error, "error")}
      {message && alert(message, "ok")}
      <Card title="Offline till access">
        <div className="space-y-4 text-sm">
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1" checked={offlinePin} onChange={(e) => setOfflinePin(e.target.checked)} disabled={!isAdmin} />
            <span>
              Allow cashier PIN switching while offline
              <span className="block text-xs text-muted">
                Tills keep a slow, salted check of each cashier&apos;s PIN, so they can switch cashiers without a connection.
                A PIN set before this option existed must be entered again to work offline. Anyone with access to a till
                can try PIN guesses offline, so use 6-digit PINs and keep this off unless you need it.
              </span>
            </span>
          </label>
          <p className="text-xs text-muted">
            Sign-in passwords and user accounts are managed under Staff â†’ User accounts. Session and role changes apply at
            the next sign-in.
          </p>
          {isAdmin && <button type="button" onClick={save} className={btn}>Save security setting</button>}
        </div>
      </Card>
    </div>
  );
}

type RoleOption = { value: string; label: string; baseRole?: Role };

function roleOptions(custom: RoleDefinition[]): RoleOption[] {
  return [
    { value: "ADMIN", label: "Admin", baseRole: "ADMIN" },
    { value: "MANAGER", label: "Manager", baseRole: "MANAGER" },
    { value: "CASHIER", label: "Cashier", baseRole: "CASHIER" },
    ...custom.map((r) => ({ value: `role:${r.id}`, label: `${r.name} (custom)`, baseRole: r.baseRole })),
  ];
}

export function StaffAccountsSettings() {
  const [users, setUsers] = useState<User[]>([]);
  const [biz, setBiz] = useState<Business | null>(null);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [editing, setEditing] = useState<User | null>(null);
  const { error, message, run } = useAction();

  async function load() {
    const [list, b, roleList] = await Promise.all([
      api<User[]>("/api/v1/users"),
      api<Business>("/api/v1/business"),
      api<RoleDefinition[]>("/api/v1/roles"),
    ]);
    setUsers(list);
    setBiz(b);
    setRoles(roleList);
  }

  useEffect(() => {
    run(load);
  }, []);

  const roleMap = Object.fromEntries(roles.map((r) => [r.id, r]));
  const options = roleOptions(roles);
  const branchName = (id: string) => biz?.branches.find((b) => b.id === id)?.name ?? "\ufffd?\ufffd";

  async function createUser(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const roleAccess = String(fd.get("roleAccess") ?? "");
    let role: Role = "CASHIER";
    let accessRoleId: string | undefined;
    if (roleAccess.startsWith("role:")) {
      const def = roleMap[roleAccess.slice(5)];
      if (!def) throw new Error("Unknown role");
      accessRoleId = def.id;
      role = def.baseRole;
    } else {
      role = roleAccess as Role;
    }
    const done = await run(async () => {
      await api("/api/v1/users", {
        body: {
          name: String(fd.get("name") ?? "").trim(),
          email: String(fd.get("email") ?? "").trim(),
          password: String(fd.get("password") ?? ""),
          role,
          accessRoleId,
          branchId: String(fd.get("branchId") ?? ""),
          pin: str(fd.get("pin")) ?? undefined,
        },
      });
      await load();
      return true;
    }, "Staff account created");
    if (done) form.reset();
  }

  if (!biz) {
    return error ? alert(error, "error") : <p className="text-sm text-muted">Loading user accounts\ufffd\ufffd</p>;
  }

  return (
    <div className="space-y-4">
      {error && alert(error, "error")}
      {message && alert(message, "ok")}
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <Card title="User accounts">
            <Table
              head={["Name", "Email", "Role", "Sales code", "Branch", "PIN", "Active", ""]}
              rows={users.map((u) => [
                u.name,
                u.email,
                u.roleName ?? u.role,
                u.salesCode ?? "\ufffd\ufffd",
                branchName(u.branchId),
                u.hasPin ? "Set" : "\ufffd?\ufffd",
                u.isActive ? "Yes" : "No",
                <button key="edit" onClick={() => setEditing(u)} className={btnGhost}>Edit</button>,
              ])}
            />
            <p className="mt-3 text-xs text-muted">
              Deactivating an account blocks new sign-ins and till PIN use. You cannot deactivate or demote your own
              account. Role changes apply at the next sign-in.
            </p>
          </Card>
        </div>
        <Card title="Add staff">
          <form onSubmit={createUser} className="grid gap-3 text-sm">
            <input name="name" required placeholder="Full name" className={input} aria-label="Full name" />
            <input name="email" type="email" required placeholder="Email (used to sign in)" className={input} aria-label="Email" />
            <input name="password" type="password" required minLength={8} placeholder="Password (8+ characters)" className={input} aria-label="Password" />
            <label>
              Role or custom access role
              <select name="roleAccess" required className={input} defaultValue="CASHIER" aria-label="Role">
                {options.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <select name="branchId" className={input} defaultValue={biz.branches[0]?.id} aria-label="Branch">
              {biz.branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input name="pin" inputMode="numeric" placeholder="Till PIN (4-6 digits, optional)" className={input} aria-label="PIN" />
            <button className={btn}>Create account</button>
          </form>
        </Card>
      </div>

      {editing && (
        <UserEditModal
          user={editing}
          branches={biz.branches}
          roles={roles}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); run(load, "Staff account updated"); }}
        />
      )}
    </div>
  );
}

export function UserEditModal({ user, branches, roles, onSaved, onClose }: { user: User; branches: Branch[]; roles: RoleDefinition[]; onSaved: () => void; onClose: () => void }) {
  const current = user.accessRole;
  const [form, setForm] = useState({
    name: user.name,
    role: current?.baseRole ?? user.role,
    branchId: user.branchId,
    isActive: user.isActive,
    password: "",
    pin: "",
    accessRoleId: current?.id ?? null,
  });
  const roleMap = Object.fromEntries(roles.map((r) => [r.id, r]));
  const options = roleOptions(roles);
  const { error, run } = useAction();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    await run(async () => {
      const body: Record<string, unknown> = {
        name: form.name.trim(),
        role: form.role,
        branchId: form.branchId,
        isActive: form.isActive,
        accessRoleId: form.accessRoleId || undefined,
      };
      if (form.password) body.password = form.password;
      if (form.pin) body.pin = form.pin;
      await api(`/api/v1/users/${user.id}`, { method: "PATCH", body });
      onSaved();
    });
  }

  return (
    <Modal title={`Edit ${user.name}`} onClose={onClose}>
      <form onSubmit={save} className="grid gap-3 text-sm">
        <p className="text-muted">Sign-in email: {user.email}</p>
        <p className="text-muted">Sales code: {user.salesCode ?? "\ufffd\ufffd"}</p>
        <label>Name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={`${input} mt-1`} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label>
            Role
            <select value={form.role} onChange={(e) => {
              const selected = options.find((o) => o.value === e.target.value);
              setForm((prev) => ({ ...prev, role: selected?.baseRole ?? (e.target.value as Role), accessRoleId: selected?.value.startsWith("role:") ? selected.value.slice(5) : null }));
            }} className={`${input} mt-1`}>
              {options.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </label>
          <label>
            Branch
            <select value={form.branchId} onChange={(e) => setForm({ ...form, branchId: e.target.value })} className={`${input} mt-1`}>
              {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
          </label>
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            Account is active (can sign in)
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label>
              Reset password
              <input type="password" minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="Leave blank to keep" className={`${input} mt-1`} />
            </label>
            <label>
              Set till PIN
              <input inputMode="numeric" value={form.pin} onChange={(e) => setForm({ ...form, pin: e.target.value })} placeholder={user.hasPin ? "PIN is set; enter to change" : "4-6 digits"} className={`${input} mt-1`} />
            </label>
          </div>
          <p className="text-xs text-muted">You cannot deactivate or demote your own account. A PIN can be changed but not removed.</p>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className={btnGhost}>Cancel</button>
            <button className={btn}>Save</button>
          </div>
        </form>
      </Modal>
  );
}const BUILT_IN_ROLES: { key: Role; label: string; permissions: PermissionKey[] }[] = [
  { key: "ADMIN", label: "Admin", permissions: DEFAULT_ROLE_PERMISSIONS.ADMIN },
  { key: "MANAGER", label: "Manager", permissions: DEFAULT_ROLE_PERMISSIONS.MANAGER },
  { key: "CASHIER", label: "Cashier", permissions: DEFAULT_ROLE_PERMISSIONS.CASHIER },
];

function permissionBadge(key: PermissionKey) {
  const p = PERMISSIONS.find((x) => x.key === key);
  return <span key={key} className="inline-flex items-center rounded-control border border-line-strong px-2 py-0.5 text-xs">{p?.label ?? key}</span>;
}

function togglePermission(permissions: string[], key: PermissionKey): string[] {
  return permissions.includes(key) ? permissions.filter((x) => x !== key) : [...permissions, key];
}

export function RolesAndPermissions() {
  const { me } = useBackOffice();
  const admin = can.manageUsers(me);
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", description: "", baseRole: "CASHIER" as Role, permissions: [] as string[] });
  const { run } = useAction();
  const [saveError, setSaveError] = useState("");

  async function load() {
    setRoles(await api<RoleDefinition[]>("/api/v1/roles"));
  }

  useEffect(() => { load(); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaveError("");
    const done = await run(async () => {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        baseRole: form.baseRole,
        permissions: [...new Set(form.permissions.filter(isPermission))],
      };
      if (editingId) {
        await api(`/api/v1/roles/${editingId}`, { method: "PATCH", body: payload });
      } else {
        await api("/api/v1/roles", { method: "POST", body: payload });
      }
      setEditingId(null);
      setForm({ name: "", description: "", baseRole: "CASHIER", permissions: [] });
      await load();
      return true;
    }, editingId ? "Role updated" : "Role created");
    if (!done) setSaveError("Could not save role");
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this role? Users assigned to it must be moved to another role first.")) return;
    const done = await run(async () => {
      await api(`/api/v1/roles/${id}`, { method: "DELETE" });
      await load();
      return true;
    }, "Role deleted");
    if (!done) setSaveError("Could not delete role: it may be assigned to users");
  }

  const allPermissions = PERMISSIONS.reduce<Record<string, PermissionKey[]>>((map, p) => {
    (map[p.group] ??= []).push(p.key);
    return map;
  }, {} as Record<string, PermissionKey[]>);

  return (
    <div className="space-y-4">
      <Card title="Roles & permissions">
        <p className="max-w-3xl text-sm text-muted">
          Administrators can create custom roles such as Staff, Manager, Driver or Accountant and choose exactly
          what each role can do. Built-in roles cannot be edited or deleted. Changes apply to the API, so they are
          enforced on every request.
        </p>
        {saveError && <p role="alert" className="text-sm text-danger">{saveError}</p>}
        <div className="flex flex-wrap items-center gap-3 mb-4">
          <button type="button" onClick={() => { setEditingId(null); setForm({ name: "", description: "", baseRole: "CASHIER", permissions: [] }); setOpen(true); }} disabled={!admin} className={btn}>Create role</button>
          <a href="/app/back-office/staff/accounts" className={btnGhost}>Manage user accounts</a>
        </div>
        <div className="overflow-x-auto">
          <Table
            head={["Role", "Base access", "Permissions", "Type", ""]}
            rows={[
              ...BUILT_IN_ROLES.map((r) => [r.label, r.key, (r.permissions as PermissionKey[]).map(permissionBadge).join(""), "Built-in", null]),
              ...roles.map((r) => [
                r.name,
                r.baseRole,
                (r.permissions as PermissionKey[]).map(permissionBadge).join(""),
                "Custom",
                <span key="actions" className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => { setEditingId(r.id); setForm({ name: r.name, description: r.description ?? "", baseRole: r.baseRole, permissions: r.permissions }); setOpen(true); }} disabled={!admin} className="text-brand underline">Edit</button>
                  <button type="button" onClick={() => remove(r.id)} disabled={!admin} className="text-danger underline">Delete</button>
                </span>,
              ]),
            ]}
          />
        </div>
      </Card>

      {open && (
        <Modal title={editingId ? "Edit role" : "Create role"} onClose={() => { setOpen(false); setEditingId(null); }}>
          <form onSubmit={save} className="grid gap-3 text-sm">
          <label>Role name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className={`${input} mt-1`} /></label>
          <label>Description<input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Optional" className={`${input} mt-1`} /></label>
          <label>
            Base access level
            <select value={form.baseRole} onChange={(e) => setForm({ ...form, baseRole: e.target.value as Role })} className={`${input} mt-1`}>
              <option value="CASHIER">Cashier</option>
              <option value="MANAGER">Manager</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>
          <div className="grid gap-2 sm:grid-cols-3">
            {Object.entries(allPermissions).map(([group, keys]) => (
              <div key={group} className="border border-line-strong rounded-control p-3">
                <div className="text-xs font-semibold text-muted mb-2">{group}</div>
                {keys.map((key) => {
                  const p = PERMISSIONS.find((x) => x.key === key)!;
                  const checked = form.permissions.includes(key);
                  return (
                    <label key={key} className="flex items-start gap-2">
                      <input type="checkbox" checked={checked} onChange={() => setForm({ ...form, permissions: togglePermission(form.permissions, key) })} className="mt-0.5" />
                      <span className="text-sm">{p.label}</span>
                    </label>
                  );
                })}
              </div>
            ))}
          </div>
          {saveError && <p role="alert" className="text-sm text-danger">{saveError}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setOpen(false); setEditingId(null); }} className={btnGhost}>Cancel</button>
            <button disabled={!admin || form.name.trim().length < 2} className={btn}>{editingId ? "Save role" : "Create role"}</button>
          </div>
        </form>
      </Modal>
      )}
    </div>
  );
}