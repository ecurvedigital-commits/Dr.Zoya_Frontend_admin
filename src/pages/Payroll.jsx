import { useState } from "react";
import { Link } from "react-router-dom";
import { payrollApi } from "../api/services";
import useAsync from "../hooks/useAsync";
import StatCard from "../components/StatCard";
import { Avatar } from "../components/Brand";
import Icon from "../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../components/Loader";
import { Button, Card, Dialog, FormError, MonthNav, PageHeader, Pill, Table } from "../components/ui";
import { ReasonDialog } from "../components/employees/EmployeeModals";
import { useToast } from "../context/contexts";
import { clinicYearMonth, formatMoney, monthLabel, shiftMonth } from "../utils/format";
import { COUNT_KEYS, statusMeta } from "../utils/status";

function downloadCsv(data) {
  const head = ["Employee ID", "Name", "Designation", "Monthly salary", "Days in month", "Daily rate", ...COUNT_KEYS.map((k) => statusMeta(k).label), "Paid days", "Max possible", "Earned", "Deduction", "Finalized"];
  const rows = data.items.map((it) => [
    it.employee.employeeId,
    it.employee.name,
    it.employee.designation || "",
    it.monthlySalary,
    it.daysInMonth,
    it.dailyRate,
    ...COUNT_KEYS.map((k) => it.counts?.[k] ?? 0),
    it.paidDays,
    it.maxPossible,
    it.earned,
    it.deduction,
    it.finalized ? "Yes" : "No",
  ]);
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [head, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `payroll-${data.year}-${String(data.month).padStart(2, "0")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Payroll() {
  const toast = useToast();
  const [ym, setYm] = useState(() => clinicYearMonth());
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [finalizeError, setFinalizeError] = useState(null);
  const { data, error, loading, reload, setData } = useAsync(() => payrollApi.get(ym.year, ym.month), [ym.year, ym.month]);

  const now = clinicYearMonth();
  const atCurrent = ym.year === now.year && ym.month === now.month;
  const label = monthLabel(ym.year, ym.month);

  const finalize = async () => {
    setBusy(true);
    setFinalizeError(null);
    try {
      const res = await payrollApi.finalize(ym.year, ym.month);
      setData(res);
      toast.success(`${label} payroll finalized and locked`);
      setModal(null);
    } catch (err) {
      setFinalizeError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Payroll"
        subtitle="Monthly salary for all employees · finalize to lock a month"
        actions={
          <MonthNav
            label={label}
            onPrev={() => setYm((m) => shiftMonth(m.year, m.month, -1))}
            onNext={() => setYm((m) => shiftMonth(m.year, m.month, 1))}
            nextDisabled={atCurrent}
          />
        }
      />

      {loading && !data ? (
        <Spinner label="Loading payroll…" />
      ) : error && !data ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : (
        <div className={loading ? "opacity-60 transition" : "transition"}>
          {/* state banner */}
          <div
            className={`animate-fade-up mb-6 flex flex-wrap items-center gap-4 rounded-3xl border p-5 ${
              data.finalized ? "border-emerald-200 bg-emerald-50/70" : data.isFinal ? "border-amber-200 bg-amber-50/70" : "border-sky-200 bg-sky-50/70"
            }`}
          >
            <span
              className={`grid h-11 w-11 place-items-center rounded-2xl text-white shadow-lg ${
                data.finalized ? "bg-emerald-500 shadow-emerald-500/30" : data.isFinal ? "bg-amber-500 shadow-amber-500/30" : "bg-sky-500 shadow-sky-500/30"
              }`}
            >
              <Icon name={data.finalized ? "lock" : data.isFinal ? "alert" : "clock"} className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-extrabold text-slate-900">
                {data.finalized ? `${label} is finalized` : data.isFinal ? `${label} has ended — ready to finalize` : `${label} is running`}
              </p>
              <p className="text-sm text-slate-600">
                {data.finalized
                  ? "Attendance and salary edits for this month are locked. Employees see their final salary."
                  : data.isFinal
                    ? "Check corrections, then finalize to save the payroll snapshot and lock the month."
                    : "Earned amounts are counted till today. A month can be finalized after it ends."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" icon="upload" onClick={() => downloadCsv(data)} disabled={!data.items.length}>
                Export CSV
              </Button>
              {data.finalized ? (
                <Button variant="secondary" icon="unlock" onClick={() => setModal("reopen")}>
                  Reopen month
                </Button>
              ) : (
                data.isFinal && (
                  <Button variant="success" icon="lock" onClick={() => setModal("finalize")}>
                    Finalize payroll
                  </Button>
                )
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Employees" value={data.totals.employees} icon="users" tone="indigo" delay={0} />
            <StatCard label="Monthly salary total" value={data.totals.monthlySalaryTotal} prefix="₹" icon="wallet" tone="sky" delay={0.05} />
            <StatCard
              label={data.isFinal ? "Earned total" : "Earned till today"}
              value={data.totals.earnedTotal}
              prefix="₹"
              icon="trending"
              tone="emerald"
              ratio={data.totals.monthlySalaryTotal ? data.totals.earnedTotal / data.totals.monthlySalaryTotal : 0}
              delay={0.1}
            />
            <StatCard label="Deduction total" value={data.totals.deductionTotal} prefix="₹" icon="alert" tone="rose" delay={0.15} />
          </div>

          <Card className="mt-6" title="Salary sheet" subtitle="Daily rate = salary ÷ days in month · earned = Σ daily rate × pay weight" bodyClass="p-0">
            {data.items.length === 0 ? (
              <EmptyState icon="wallet" title="No employees in this month" />
            ) : (
              <Table
                head={[
                  "Employee",
                  { label: "Salary", className: "text-right" },
                  { label: "Daily rate", className: "text-right" },
                  ...COUNT_KEYS.map((k) => ({ label: statusMeta(k).short, className: "text-center" })),
                  { label: "Paid days", className: "text-right" },
                  { label: "Max possible", className: "text-right" },
                  { label: "Earned", className: "text-right" },
                  { label: "Deduction", className: "text-right" },
                  "",
                ]}
              >
                {data.items.map((it) => (
                  <tr key={it.employee.id} className="transition hover:bg-indigo-50/30">
                    <td className="px-4 py-3">
                      <Link to={`/admin/employees/${it.employee.id}`} className="group flex items-center gap-3">
                        <Avatar name={it.employee.name} size={34} />
                        <div>
                          <p className="font-bold text-slate-800 group-hover:text-indigo-600">{it.employee.name}</p>
                          <p className="text-xs text-slate-400">{it.employee.employeeId}</p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatMoney(it.monthlySalary)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-500">{formatMoney(it.dailyRate)}</td>
                    {COUNT_KEYS.map((k) => (
                      <td key={k} className="px-2 py-3 text-center tabular-nums">
                        <span className={it.counts?.[k] ? "font-bold text-slate-800" : "text-slate-300"}>{it.counts?.[k] ?? 0}</span>
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{it.paidDays}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-500">{formatMoney(it.maxPossible)}</td>
                    <td className="px-4 py-3 text-right font-extrabold tabular-nums text-emerald-600">{formatMoney(it.earned)}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-rose-600">{formatMoney(it.deduction)}</td>
                    <td className="px-4 py-3">{it.finalized && <Pill tone="emerald">Locked</Pill>}</td>
                  </tr>
                ))}
                <tr className="bg-slate-50 font-extrabold">
                  <td className="px-4 py-3 text-slate-700">Total</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatMoney(data.totals.monthlySalaryTotal)}</td>
                  <td colSpan={COUNT_KEYS.length + 3} />
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-600">{formatMoney(data.totals.earnedTotal)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-rose-600">{formatMoney(data.totals.deductionTotal)}</td>
                  <td />
                </tr>
              </Table>
            )}
          </Card>
        </div>
      )}

      {modal === "finalize" && (
        <Dialog
          open
          onClose={() => setModal(null)}
          title={`Finalize ${label}?`}
          icon="lock"
          footer={
            <>
              <Button variant="secondary" onClick={() => setModal(null)}>
                Cancel
              </Button>
              <Button variant="success" icon="lock" loading={busy} onClick={finalize}>
                Finalize & lock
              </Button>
            </>
          }
        >
          <FormError error={finalizeError} />
          <p className="text-sm text-slate-600">
            A payroll snapshot is saved for every employee. After this, attendance and salary changes for {label} are blocked until you reopen the month.
          </p>
          <p className="mt-3 text-sm font-bold text-slate-800">Total payout: {formatMoney(data?.totals.earnedTotal)}</p>
        </Dialog>
      )}

      {modal === "reopen" && (
        <ReasonDialog
          open
          onClose={() => setModal(null)}
          title={`Reopen ${label}?`}
          icon="unlock"
          variant="primary"
          confirmLabel="Reopen month"
          description="The snapshots are deleted and the month is unlocked for corrections. Finalize it again when done."
          onConfirm={async (reason) => {
            const res = await payrollApi.reopen(ym.year, ym.month, reason);
            setData(res);
            toast.success(`${label} reopened`);
          }}
        />
      )}
    </>
  );
}
