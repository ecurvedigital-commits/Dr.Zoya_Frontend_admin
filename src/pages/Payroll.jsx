import { useState } from "react";
import { Link } from "react-router-dom";
import { payrollApi } from "../api/services";
import useAsync from "../hooks/useAsync";
import StatCard from "../components/StatCard";
import { Avatar } from "../components/Brand";
import Icon from "../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../components/Loader";
import {
  Button,
  Card,
  Dialog,
  Field,
  FormError,
  IconButton,
  Input,
  MonthNav,
  PageHeader,
  Pill,
  Select,
  Table,
  Textarea,
} from "../components/ui";
import { ReasonDialog } from "../components/employees/EmployeeModals";
import { useAuth, useToast } from "../context/contexts";
import { clinicDateKey, clinicYearMonth, formatDate, formatMoney, monthLabel, shiftMonth } from "../utils/format";
import { COUNT_KEYS, statusMeta } from "../utils/status";
import { exportPayslipPdf, printPayslip } from "../utils/payslipPdf";

const PAY_METHOD_SHORT = {
  bank_transfer: "Bank Transfer",
  upi: "UPI",
  cash: "Cash",
  cheque: "Cheque",
};

function downloadCsv(data) {
  const head = [
    "Employee ID",
    "Name",
    "Designation",
    "Monthly salary",
    "Days in month",
    "Daily rate",
    ...COUNT_KEYS.map((k) => statusMeta(k).label),
    "Paid days",
    "Earned",
    "Reimbursements",
    "Net Payable",
    "Deduction",
    "Payout Status",
    "Paid Amount",
    "Payment Method",
    "Paid Date",
    "UTR / Ref",
    "Slip #",
  ];
  const rows = data.items.map((it) => [
    it.employee.employeeId,
    it.employee.name,
    it.employee.designation || "",
    it.monthlySalary,
    it.daysInMonth,
    it.dailyRate,
    ...COUNT_KEYS.map((k) => it.counts?.[k] ?? 0),
    it.paidDays,
    it.earned,
    it.reimbursements || 0,
    it.netPayable ?? it.earned,
    it.deduction,
    it.payout ? "Paid" : "Pending",
    it.payout ? it.payout.paidAmount : 0,
    it.payout ? it.payout.paymentMethod : "",
    it.payout ? it.payout.paidDate : "",
    it.payout ? it.payout.paymentReference || "" : "",
    it.payout ? it.payout.slipNumber : "",
  ]);
  const esc = (v) => `"${String(v).replace(/"/g, '""')}"`;
  const csv = [head, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `payroll-${data.year}-${String(data.month).padStart(2, "0")}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Payroll() {
  const toast = useToast();
  const { clinicName } = useAuth();
  const [ym, setYm] = useState(() => clinicYearMonth());
  const [modal, setModal] = useState(null); // "finalize" | "reopen"
  const [payTarget, setPayTarget] = useState(null);
  const [revertTarget, setRevertTarget] = useState(null);
  const [busy, setBusy] = useState(false);
  const [finalizeError, setFinalizeError] = useState(null);

  const { data, error, loading, reload, setData } = useAsync(
    () => payrollApi.get(ym.year, ym.month),
    [ym.year, ym.month],
  );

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
        title="Payroll & Salary Payouts"
        subtitle="Pay monthly salaries to auto-generate official employee payslips, or lock a finished month"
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
          {/* State banner */}
          <div
            className={`animate-fade-up mb-6 flex flex-wrap items-center gap-4 rounded-3xl border p-5 ${
              data.finalized
                ? "border-emerald-200 bg-emerald-50/70"
                : data.isFinal
                  ? "border-amber-200 bg-amber-50/70"
                  : "border-sky-200 bg-sky-50/70"
            }`}
          >
            <span
              className={`grid h-11 w-11 place-items-center rounded-2xl text-white shadow-lg ${
                data.finalized
                  ? "bg-emerald-500 shadow-emerald-500/30"
                  : data.isFinal
                    ? "bg-amber-500 shadow-amber-500/30"
                    : "bg-sky-500 shadow-sky-500/30"
              }`}
            >
              <Icon name={data.finalized ? "lock" : data.isFinal ? "alert" : "clock"} className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-extrabold text-slate-900">
                {data.finalized
                  ? `${label} is finalized`
                  : data.isFinal
                    ? `${label} has ended — ready to pay & finalize`
                    : `${label} is running`}
              </p>
              <p className="text-sm text-slate-600">
                {data.finalized
                  ? "Attendance and salary edits for this month are locked."
                  : "Click Pay on any employee row to record payout & auto-generate their official salary slip."}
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

          {/* Balanced 4 KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Staff"
              value={data.totals.employees}
              icon="users"
              tone="indigo"
              hint={`Base ${formatMoney(data.totals.monthlySalaryTotal)}`}
              delay={0}
            />
            <StatCard
              label="Net Payable"
              value={data.totals.netPayableTotal ?? data.totals.earnedTotal}
              prefix="₹"
              icon="wallet"
              tone="sky"
              hint={
                data.totals.reimbursementsTotal > 0
                  ? `Incl. ${formatMoney(data.totals.reimbursementsTotal)} expenses`
                  : `Earned ${formatMoney(data.totals.earnedTotal)}`
              }
              delay={0.05}
            />
            <StatCard
              label="Paid Out"
              value={data.totals.paidTotal || 0}
              prefix="₹"
              icon="check"
              tone="emerald"
              hint={`${data.totals.paidCount || 0} of ${data.totals.employees} staff paid`}
              delay={0.1}
            />
            <StatCard
              label="Pending Payout"
              value={data.totals.pendingTotal ?? (data.totals.netPayableTotal || 0)}
              prefix="₹"
              icon="clock"
              tone={(data.totals.pendingCount || 0) > 0 ? "amber" : "slate"}
              hint={`${data.totals.pendingCount ?? data.totals.employees} unpaid`}
              delay={0.15}
            />
          </div>

          <Card
            className="mt-6"
            title="Salary Sheet & Payouts"
            subtitle="Clean summary · click Pay to record salary payout and auto-generate employee payslip"
            bodyClass="p-0"
          >
            {data.items.length === 0 ? (
              <EmptyState icon="wallet" title="No employees in this month" />
            ) : (
              <Table
                head={[
                  "Employee",
                  { label: "Base Salary", className: "text-right" },
                  "Attendance",
                  { label: "Earned", className: "text-right" },
                  { label: "Expenses (+)", className: "text-right" },
                  { label: "Net Payable", className: "text-right" },
                  { label: "Payout & Payslip", className: "text-right" },
                ]}
              >
                {data.items.map((it) => {
                  const p = it.payout;
                  const c = it.counts || {};
                  const summaryBadges = COUNT_KEYS.filter((k) => (c[k] || 0) > 0)
                    .map((k) => `${c[k]}${statusMeta(k).short}`)
                    .join(" · ");
                  const slipPayload = {
                    ...it,
                    year: data.year,
                    month: data.month,
                  };

                  return (
                    <tr key={it.employee.id} className="transition hover:bg-indigo-50/25">
                      <td className="px-4 py-3.5">
                        <Link to={`/admin/employees/${it.employee.id}`} className="group flex items-center gap-3">
                          <Avatar name={it.employee.name} size={34} />
                          <div>
                            <p className="font-bold text-slate-800 group-hover:text-indigo-600">{it.employee.name}</p>
                            <p className="text-xs text-slate-400">
                              {[it.employee.employeeId, it.employee.designation].filter(Boolean).join(" · ")}
                            </p>
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        <p className="font-semibold text-slate-800">{formatMoney(it.monthlySalary)}</p>
                        <p className="text-[11px] text-slate-400">{formatMoney(it.dailyRate)}/day</p>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-bold text-slate-800 tabular-nums">
                          {it.paidDays} / {it.daysInMonth} paid days
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {summaryBadges || "—"}
                          {it.deduction > 0 && (
                            <span className="ml-1.5 font-semibold text-rose-600">
                              (-{formatMoney(it.deduction)})
                            </span>
                          )}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-slate-700">
                        {formatMoney(it.earned)}
                      </td>
                      <td
                        className="px-4 py-3.5 text-right font-bold tabular-nums text-amber-700"
                        title={(it.reimbursementItems || []).map((r) => `${r.title}: ₹${r.amount}`).join(", ")}
                      >
                        {it.reimbursements > 0 ? `+${formatMoney(it.reimbursements)}` : "—"}
                      </td>
                      <td className="px-4 py-3.5 text-right tabular-nums">
                        <p className="font-extrabold text-slate-900">
                          {formatMoney(p ? p.paidAmount : it.netPayable ?? it.earned)}
                        </p>
                        {p && (p.bonus > 0 || p.advanceDeduction > 0) && (
                          <p className="text-[10px] font-semibold text-indigo-600">
                            {p.bonus > 0 ? `+₹${p.bonus} bonus ` : ""}
                            {p.advanceDeduction > 0 ? `-₹${p.advanceDeduction} adv` : ""}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        {p ? (
                          <div className="inline-flex items-center gap-1.5">
                            <div className="text-right mr-1">
                              <Pill tone="emerald">PAID · {p.slipNumber}</Pill>
                              <p className="mt-0.5 text-[10px] text-slate-500">
                                {PAY_METHOD_SHORT[p.paymentMethod] || p.paymentMethod} · {formatDate(p.paidDate)}
                              </p>
                            </div>
                            <IconButton
                              icon="download"
                              tone="indigo"
                              title="Download Payslip PDF"
                              onClick={() => exportPayslipPdf(slipPayload, clinicName)}
                            />
                            <IconButton
                              icon="printer"
                              tone="slate"
                              title="Print Payslip"
                              onClick={() => printPayslip(slipPayload, clinicName)}
                            />
                            <IconButton
                              icon="x"
                              tone="rose"
                              title="Revert payout"
                              onClick={() => setRevertTarget(it)}
                            />
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              size="sm"
                              icon="rupee"
                              onClick={() => setPayTarget(it)}
                            >
                              Pay
                            </Button>
                            <IconButton
                              icon="download"
                              tone="slate"
                              title="Download Provisional Slip"
                              onClick={() => exportPayslipPdf(slipPayload, clinicName)}
                            />
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                <tr className="bg-slate-50 font-extrabold">
                  <td className="px-4 py-3 text-slate-700">Total</td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatMoney(data.totals.monthlySalaryTotal)}</td>
                  <td />
                  <td className="px-4 py-3 text-right tabular-nums text-slate-700">{formatMoney(data.totals.earnedTotal)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-amber-700">
                    {formatMoney(data.totals.reimbursementsTotal || 0)}
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-emerald-700">
                    {formatMoney(data.totals.netPayableTotal ?? data.totals.earnedTotal)}
                  </td>
                  <td className="px-4 py-3 text-right text-xs text-emerald-700">
                    Paid: {formatMoney(data.totals.paidTotal || 0)}
                  </td>
                </tr>
              </Table>
            )}
          </Card>
        </div>
      )}

      {payTarget && (
        <PaySalaryModal
          item={payTarget}
          year={data.year}
          month={data.month}
          monthText={label}
          isRunningMonth={!data.isFinal}
          onClose={() => setPayTarget(null)}
          onPaid={() => {
            setPayTarget(null);
            reload({ silent: true });
          }}
        />
      )}

      {revertTarget && (
        <ReasonDialog
          open
          onClose={() => setRevertTarget(null)}
          title={`Revert Payout · ${revertTarget.employee.name}?`}
          icon="x"
          confirmLabel="Revert Payout"
          description="This deletes the salary payout and generated payslip so you can re-enter payment details."
          onConfirm={async (reason) => {
            await payrollApi.revertPay(revertTarget.payout.id, reason);
            toast.success(`Reverted payout for ${revertTarget.employee.name}`);
            setRevertTarget(null);
            reload({ silent: true });
          }}
        />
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
                Finalize &amp; lock
              </Button>
            </>
          }
        >
          <FormError error={finalizeError} />
          <p className="text-sm text-slate-600">
            A payroll snapshot is saved for every employee. After this, attendance and salary changes for {label} are blocked until you reopen the month.
          </p>
          <p className="mt-3 text-sm font-bold text-slate-800">
            Total payout (Incl. Reimbursements): {formatMoney(data?.totals.netPayableTotal ?? data?.totals.earnedTotal)}
          </p>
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

function PaySalaryModal({ item, year, month, monthText, isRunningMonth, onClose, onPaid }) {
  const toast = useToast();
  const baseNet = Number(item.netPayable ?? item.earned ?? 0);
  const [bonus, setBonus] = useState("0");
  const [bonusNote, setBonusNote] = useState("");
  const [advanceDeduction, setAdvanceDeduction] = useState("0");
  const [advanceNote, setAdvanceNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("bank_transfer");
  const [paidDate, setPaidDate] = useState(() => clinicDateKey());
  const [paymentReference, setPaymentReference] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const bonusNum = Math.max(0, Number(bonus || 0));
  const advNum = Math.max(0, Number(advanceDeduction || 0));
  const finalPay = Math.max(0, Math.round((baseNet + bonusNum - advNum + Number.EPSILON) * 100) / 100);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await payrollApi.pay({
        employeeId: item.employee.id,
        year,
        month,
        bonus: bonusNum,
        bonusNote: bonusNote.trim() || undefined,
        advanceDeduction: advNum,
        advanceNote: advanceNote.trim() || undefined,
        paymentMethod,
        paidDate,
        paymentReference: paymentReference.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      toast.success(`Paid ${formatMoney(res.payout.paidAmount)} to ${item.employee.name} · Payslip ${res.payout.slipNumber} generated!`);
      onPaid();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Pay Salary · ${item.employee.name}`}
      subtitle={`${monthText} · ${item.employee.employeeId} · Auto-generates Employee Payslip`}
      icon="rupee"
      maxWidth="max-w-xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="pay-salary-form" variant="success" icon="check" loading={saving}>
            Confirm Pay {formatMoney(finalPay)}
          </Button>
        </>
      }
    >
      <form id="pay-salary-form" onSubmit={handleSubmit} className="space-y-4">
        <FormError error={error} />

        {isRunningMonth && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
            <b>Note:</b> {monthText} has not ended yet — paying now snapshots earned salary till today.
          </div>
        )}

        <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Earned ({item.paidDays}d)</p>
            <p className="text-sm font-extrabold text-slate-900">{formatMoney(item.earned)}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Expenses (+)</p>
            <p className="text-sm font-extrabold text-amber-700">{formatMoney(item.reimbursements || 0)}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Net Payable</p>
            <p className="text-sm font-extrabold text-emerald-700">{formatMoney(finalPay)}</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Bonus / Incentive (+ ₹)">
            <Input type="number" min="0" step="any" value={bonus} onChange={(e) => setBonus(e.target.value)} />
          </Field>
          <Field label="Bonus Note (optional)">
            <Input value={bonusNote} onChange={(e) => setBonusNote(e.target.value)} placeholder="e.g. Performance bonus" />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Advance / Other Deduction (- ₹)">
            <Input type="number" min="0" step="any" value={advanceDeduction} onChange={(e) => setAdvanceDeduction(e.target.value)} />
          </Field>
          <Field label="Deduction Reason (optional)">
            <Input value={advanceNote} onChange={(e) => setAdvanceNote(e.target.value)} placeholder="e.g. Salary advance recovery" />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Payment Method *">
            <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="cheque">Cheque</option>
            </Select>
          </Field>
          <Field label="Payment Date *">
            <Input type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} required />
          </Field>
          <Field label="UTR / Transaction Ref">
            <Input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} placeholder="UTR / Ref #" />
          </Field>
        </div>

        <Field label="Remarks for Payslip (optional)">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional payment remarks shown on employee payslip..." />
        </Field>
      </form>
    </Dialog>
  );
}
