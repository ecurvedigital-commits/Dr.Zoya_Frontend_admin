import { useState } from "react";
import { Link } from "react-router-dom";
import { financeApi, settingsApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import StatCard from "../../components/StatCard";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, Input, PageHeader, Pill, Table } from "../../components/ui";
import { useAuth, useToast } from "../../context/contexts";
import { clinicDateKey, formatDate, formatMoney } from "../../utils/format";
import { exportPnLPdf } from "../../utils/inventoryPdf";

function shiftDateKey(dateStr, deltaDays) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function getPresetRange(preset) {
  const today = clinicDateKey();
  const [y, m] = today.split("-").map(Number);
  if (preset === "today") return { from: today, to: today };
  if (preset === "week") return { from: shiftDateKey(today, -6), to: today };
  if (preset === "last_month") {
    const prevY = m === 1 ? y - 1 : y;
    const prevM = m === 1 ? 12 : m - 1;
    const lastDay = new Date(Date.UTC(y, m - 1, 0)).getUTCDate();
    return {
      from: `${prevY}-${String(prevM).padStart(2, "0")}-01`,
      to: `${prevY}-${String(prevM).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
    };
  }
  return { from: `${y}-${String(m).padStart(2, "0")}-01`, to: today };
}

export default function ProfitAndLoss() {
  const { user } = useAuth();
  const toast = useToast();
  const initialRange = getPresetRange("this_month");
  const [preset, setPreset] = useState("this_month");
  const [from, setFrom] = useState(initialRange.from);
  const [to, setTo] = useState(initialRange.to);
  const [includePayroll, setIncludePayroll] = useState(true);
  const [exporting, setExporting] = useState(false);

  const { data, loading, error, reload } = useAsync(
    async () => {
      const [pnl, settingsRes] = await Promise.all([
        financeApi.getPnL({ from, to, includePayroll }),
        settingsApi.get().catch(() => null),
      ]);
      return { ...pnl, clinicName: settingsRes?.clinicName || settingsRes?.settings?.clinicName || "DNA Skin & Dental Clinic" };
    },
    [from, to, includePayroll],
  );

  const applyPreset = (p) => {
    setPreset(p);
    const range = getPresetRange(p);
    setFrom(range.from);
    setTo(range.to);
  };

  const handleExportPdf = async () => {
    if (!data) return;
    setExporting(true);
    try {
      await exportPnLPdf({
        clinicName: data.clinicName || "DNA Skin & Dental Clinic",
        preparedBy: user?.name || "Administrator",
        pnlData: data,
      });
      toast.success("Official P&L PDF generated");
    } catch (err) {
      toast.error(err.message || "Could not generate PDF");
    } finally {
      setExporting(false);
    }
  };

  const s = data?.summary || {};
  const counts = data?.counts || {};
  const revMethod = data?.revenueByMethod || { upi_qr: 0, cash: 0, card: 0 };
  const totalRev = Number(s.totalRevenue || 0);
  const marginPct = totalRev > 0 ? Math.round(((s.netProfit || 0) / totalRev) * 1000) / 10 : 0;
  const maxDaily = Math.max(
    1,
    ...(data?.dailyTrend || []).map((d) => Math.max(d.revenue || 0, d.expense || 0)),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance & Accounting"
        title="Clinic Profit & Loss (P&L)"
        subtitle="Unified statement combining Product Sales, Paid Appointments, Cost of Goods Sold (COGS), Other Clinic Expenses, and Staff Payroll."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" icon="download" loading={exporting} disabled={!data} onClick={handleExportPdf}>
              Export Official PDF
            </Button>
          </div>
        }
      />

      {/* Period Filter Bar */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: "today", label: "Today" },
              { key: "week", label: "Last 7 Days" },
              { key: "this_month", label: "This Month" },
              { key: "last_month", label: "Last Month" },
            ].map((p) => (
              <Button
                key={p.key}
                size="sm"
                variant={preset === p.key ? "primary" : "secondary"}
                onClick={() => applyPreset(p.key)}
              >
                {p.label}
              </Button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span>From</span>
              <Input
                type="date"
                className="w-36"
                value={from}
                onChange={(e) => {
                  setPreset("custom");
                  setFrom(e.target.value);
                }}
              />
              <span>To</span>
              <Input
                type="date"
                className="w-36"
                value={to}
                onChange={(e) => {
                  setPreset("custom");
                  setTo(e.target.value);
                }}
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 rounded accent-indigo-600"
                checked={includePayroll}
                onChange={(e) => setIncludePayroll(e.target.checked)}
              />
              Include Staff Payroll
            </label>
          </div>
        </div>
      </Card>

      {loading && !data ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : error ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Revenue"
              value={s.totalRevenue ?? 0}
              prefix="₹"
              icon="trending"
              tone="emerald"
              hint={`Products ${formatMoney(s.salesRevenue ?? 0)} + Visits ${formatMoney(s.appointmentRevenue ?? 0)} + Invoices ${formatMoney(s.invoiceRevenue ?? 0)}`}
            />
            <StatCard
              label="Total Expenses"
              value={s.totalExpenses ?? 0}
              prefix="₹"
              icon="wallet"
              tone="rose"
              hint={`COGS ${formatMoney(s.salesCost ?? 0)} + Other ${formatMoney(s.otherExpenses ?? 0)}`}
            />
            <StatCard
              label={s.netProfit >= 0 ? "Net Profit" : "Net Loss"}
              value={s.netProfit ?? 0}
              prefix="₹"
              icon="rupee"
              tone={s.netProfit >= 0 ? "emerald" : "rose"}
              hint={totalRev > 0 ? `Net margin: ${marginPct}%` : "No revenue in selected range"}
            />
            <StatCard
              label="Gross Product Profit"
              value={s.grossProductProfit ?? 0}
              prefix="₹"
              icon="box"
              tone="indigo"
              hint={`${counts.salesCount ?? 0} sales · ${counts.appointmentsPaidCount ?? 0} paid appts`}
            />
          </div>

          {/* Statement Table + Channel Split */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Income & Expense Statement</h3>
                  <p className="text-xs text-slate-500">
                    Period: {formatDate(data.range.from)} to {formatDate(data.range.to)}
                  </p>
                </div>
                <Pill tone={s.netProfit >= 0 ? "emerald" : "rose"}>
                  {s.netProfit >= 0 ? "Profitable" : "Net Deficit"}
                </Pill>
              </div>

              <Table head={["Line Item", "Source / Basis", { label: "Amount", className: "text-right" }]}>
                <tr className="bg-slate-50/80">
                  <td className="px-4 py-2 font-extrabold text-slate-700" colSpan={3}>
                    REVENUE
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">Product Sales Revenue</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{counts.salesCount ?? 0} POS sale(s)</td>
                  <td className="px-4 py-2.5 text-right font-bold tabular-nums">{formatMoney(s.salesRevenue)}</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">Appointments & Consultations</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{counts.appointmentsPaidCount ?? 0} paid visit(s)</td>
                  <td className="px-4 py-2.5 text-right font-bold tabular-nums">{formatMoney(s.appointmentRevenue)}</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">Patient Invoices &amp; Treatment Plans</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{counts.patientPaymentsCount ?? 0} date-wise installment(s)</td>
                  <td className="px-4 py-2.5 text-right font-bold tabular-nums">{formatMoney(s.invoiceRevenue ?? 0)}</td>
                </tr>
                <tr className="bg-emerald-50/50">
                  <td className="px-4 py-2.5 font-extrabold text-emerald-900">Total Clinic Revenue</td>
                  <td className="px-4 py-2.5 text-xs text-emerald-700">Combined inflow</td>
                  <td className="px-4 py-2.5 text-right font-extrabold tabular-nums text-emerald-800">
                    {formatMoney(s.totalRevenue)}
                  </td>
                </tr>

                <tr className="bg-slate-50/80">
                  <td className="px-4 py-2 font-extrabold text-slate-700" colSpan={3}>
                    OPERATING EXPENSES & COGS
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">Cost of Goods Sold (COGS)</td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">Purchase cost of sold inventory</td>
                  <td className="px-4 py-2.5 text-right font-bold tabular-nums text-rose-700">{formatMoney(s.salesCost)}</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">
                    <Link to="/admin/finance/expenses" className="text-indigo-700 hover:underline">
                      Other Clinic Expenses
                    </Link>
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">{counts.expensesCount ?? 0} logged bill(s)</td>
                  <td className="px-4 py-2.5 text-right font-bold tabular-nums text-rose-700">{formatMoney(s.otherExpenses)}</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-semibold text-slate-800">
                    Staff Salaries / Payroll {includePayroll ? "" : "(Excluded)"}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-slate-500">
                    Prorated earned wages ({formatMoney(s.payrollExpense)})
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold tabular-nums text-rose-700">
                    {formatMoney(s.includedPayrollExpense)}
                  </td>
                </tr>
                <tr className="bg-rose-50/50">
                  <td className="px-4 py-2.5 font-extrabold text-rose-900">Total Expenses</td>
                  <td className="px-4 py-2.5 text-xs text-rose-700">All recognized costs</td>
                  <td className="px-4 py-2.5 text-right font-extrabold tabular-nums text-rose-800">
                    {formatMoney(s.totalExpenses)}
                  </td>
                </tr>

                <tr className={s.netProfit >= 0 ? "bg-emerald-100/60" : "bg-rose-100/60"}>
                  <td className="px-4 py-3 font-extrabold text-slate-900">
                    {s.netProfit >= 0 ? "NET PROFIT" : "NET LOSS"}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-slate-600">Revenue minus Expenses</td>
                  <td
                    className={`px-4 py-3 text-right text-base font-extrabold tabular-nums ${
                      s.netProfit >= 0 ? "text-emerald-800" : "text-rose-800"
                    }`}
                  >
                    {formatMoney(s.netProfit)}
                  </td>
                </tr>
              </Table>
            </Card>

            <div className="space-y-6">
              <Card>
                <h3 className="text-sm font-extrabold text-slate-900">Collections by Payment Channel</h3>
                <p className="mb-4 text-xs text-slate-500">Combined Product Sales + Paid Appointments</p>
                <div className="space-y-3">
                  {[
                    { key: "upi_qr", label: "UPI / Dynamic QR", color: "bg-indigo-500" },
                    { key: "cash", label: "Cash", color: "bg-emerald-500" },
                    { key: "card", label: "Card", color: "bg-sky-500" },
                  ].map((ch) => {
                    const amt = Number(revMethod[ch.key] || 0);
                    const pct = totalRev > 0 ? Math.round((amt / totalRev) * 100) : 0;
                    return (
                      <div key={ch.key}>
                        <div className="flex justify-between text-xs font-semibold text-slate-700">
                          <span>{ch.label}</span>
                          <span className="tabular-nums">
                            {formatMoney(amt)} ({pct}%)
                          </span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div className={`h-full rounded-full ${ch.color}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>

              <Card>
                <h3 className="text-sm font-extrabold text-slate-900">Cash-Flow View (Stock Purchases)</h3>
                <p className="mb-3 text-xs text-slate-500">
                  Tracks cash spent on buying inventory vs accounting COGS of sold stock.
                </p>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-slate-600">PO Ordered Total</span>
                    <span className="font-bold tabular-nums">{formatMoney(data?.purchasesSummary?.orderedTotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">PO Payments Made</span>
                    <span className="font-bold tabular-nums">{formatMoney(data?.purchasesSummary?.paidTotal)}</span>
                  </div>
                  <div className="flex justify-between border-t border-slate-200 pt-2">
                    <span className="font-bold text-slate-800">Net Cash Flow</span>
                    <span
                      className={`font-extrabold tabular-nums ${
                        (s.netCashFlow || 0) >= 0 ? "text-emerald-700" : "text-rose-700"
                      }`}
                    >
                      {formatMoney(s.netCashFlow)}
                    </span>
                  </div>
                </div>
              </Card>
            </div>
          </div>

          {/* Expense Categories + Daily Trend */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Other Expenses by Category</h3>
                  <p className="text-xs text-slate-500">Distribution across clinic overhead heads</p>
                </div>
                <Link to="/admin/finance/expenses" className="text-xs font-bold text-indigo-600 hover:underline">
                  Manage Expenses →
                </Link>
              </div>
              {!data?.expenseByCategory?.length ? (
                <EmptyState icon="wallet" title="No overhead expenses" body="No clinic expense entries recorded in this date range." />
              ) : (
                <div className="space-y-3">
                  {data.expenseByCategory.map((row) => {
                    const pct = s.otherExpenses > 0 ? Math.round((row.amount / s.otherExpenses) * 100) : 0;
                    return (
                      <div key={row.category}>
                        <div className="flex justify-between text-xs font-semibold text-slate-700">
                          <span>{row.category}</span>
                          <span className="tabular-nums">
                            {formatMoney(row.amount)} ({pct}%)
                          </span>
                        </div>
                        <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-rose-500" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card>
              <div className="mb-4">
                <h3 className="text-sm font-extrabold text-slate-900">Daily Revenue vs Overhead Expenses</h3>
                <p className="text-xs text-slate-500">Up to latest 31 active days in range</p>
              </div>
              {!data?.dailyTrend?.length ? (
                <EmptyState icon="barChart" title="No daily activity" body="Transactions recorded in this date range will appear here." />
              ) : (
                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {data.dailyTrend.map((d) => {
                    const revW = Math.round(((d.revenue || 0) / maxDaily) * 100);
                    const expW = Math.round(((d.expense || 0) / maxDaily) * 100);
                    return (
                      <div key={d.date} className="rounded-xl border border-slate-100 bg-slate-50/50 p-2.5 text-xs">
                        <div className="flex items-center justify-between font-bold text-slate-700 mb-1">
                          <span>{formatDate(d.date)}</span>
                          <span className="tabular-nums">
                            <span className="text-emerald-700">+{formatMoney(d.revenue)}</span>
                            {" · "}
                            <span className="text-rose-700">-{formatMoney(d.expense)}</span>
                          </span>
                        </div>
                        <div className="space-y-1">
                          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${revW}%` }} />
                          </div>
                          <div className="h-1.5 overflow-hidden rounded-full bg-slate-200">
                            <div className="h-full rounded-full bg-rose-500" style={{ width: `${expW}%` }} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
