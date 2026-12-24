import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { attendanceApi } from "../api/services";
import useAsync from "../hooks/useAsync";
import { Avatar } from "../components/Brand";
import { EmptyState, ErrorState, Spinner } from "../components/Loader";
import { Button, Card, Dialog, IconButton, Input, PageHeader, Pill, StatusBadge, Table, Textarea } from "../components/ui";
import { RecordModal, SelfieModal, SelfieThumb } from "../components/attendance/AttendanceParts";
import { ReasonDialog } from "../components/employees/EmployeeModals";
import { useToast } from "../context/contexts";
import { clinicDateKey, formatDate, formatMinutes, formatTime, shiftDate } from "../utils/format";
import { statusMeta } from "../utils/status";

export default function Attendance() {
  const toast = useToast();
  const [tab, setTab] = useState("sheet"); // sheet | leaves
  const [leaveStatusFilter, setLeaveStatusFilter] = useState("all");
  const [leaveModal, setLeaveModal] = useState(null); // { mode: 'approve'|'reject', leave }
  const [date, setDate] = useState(() => clinicDateKey());
  const [modal, setModal] = useState(null);
  const today = clinicDateKey();

  const { data, error, loading, reload } = useAsync(
    () => (date === today ? attendanceApi.today() : attendanceApi.byDate(date)),
    [date],
  );

  const {
    data: leaveData,
    loading: loadingLeaves,
    error: leaveError,
    reload: reloadLeaves,
  } = useAsync(() => attendanceApi.listLeaves({ status: leaveStatusFilter }), [leaveStatusFilter]);

  const summary = useMemo(() => {
    const c = {};
    (data?.items || []).forEach((it) => (c[it.status] = (c[it.status] || 0) + 1));
    return Object.entries(c).sort((a, b) => b[1] - a[1]);
  }, [data]);

  const employees = useMemo(() => (data?.items || []).map((it) => it.employee), [data]);
  const close = () => setModal(null);
  const refresh = () => reload({ silent: true });

  return (
    <>
      <PageHeader
        title="Attendance & Leave Requests"
        subtitle="Day-wise attendance sheet and staff leave approvals"
        actions={
          <Button icon="plus" onClick={() => setModal({ type: "add" })} disabled={!employees.length}>
            Add attendance
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { id: "sheet", label: "Daily Attendance" },
          { id: "leaves", label: "Leave Requests", count: leaveData?.counts?.pending ?? 0 },
        ].map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                active
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <span>{t.label}</span>
              {t.count > 0 && (
                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${active ? "bg-white/20 text-white" : "bg-amber-100 text-amber-800"}`}>
                  {t.count} pending
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tab === "leaves" ? (
        <LeaveRequestsAdminPanel
          data={leaveData}
          loading={loadingLeaves}
          error={leaveError}
          statusFilter={leaveStatusFilter}
          onStatusChange={setLeaveStatusFilter}
          onReload={() => reloadLeaves()}
          onAction={(mode, leave) => setLeaveModal({ mode, leave })}
        />
      ) : (
        <Card bodyClass="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            <IconButton icon="chevronLeft" title="Previous day" onClick={() => setDate((d) => shiftDate(d, -1))} />
            <Input type="date" max={today} value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="w-auto border-0 py-1.5 focus:ring-0" />
            <IconButton icon="chevronRight" title="Next day" onClick={() => setDate((d) => shiftDate(d, 1))} disabled={date >= today} />
          </div>
          {date !== today && (
            <Button size="sm" variant="secondary" onClick={() => setDate(today)}>
              Today
            </Button>
          )}
          <p className="text-sm font-bold text-slate-700">{formatDate(date, { weekday: "long" })}</p>
          <div className="ml-auto flex flex-wrap items-center gap-1.5">
            {summary.map(([s, n]) => (
              <span key={s} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${statusMeta(s).badge}`}>
                {statusMeta(s).label} <b className="tabular-nums">{n}</b>
              </span>
            ))}
            <IconButton icon="refresh" title="Refresh" onClick={() => reload()} />
          </div>
        </div>

        {loading && !data ? (
          <Spinner label="Loading attendance…" />
        ) : error && !data ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState icon="calendar" title="No active employees on this date" />
        ) : (
          <div className={loading ? "opacity-60 transition" : "transition"}>
            <Table head={["Employee", "Status", "Selfie", "Punch in", "Punch out", "Worked", "Notes", { label: "Actions", className: "text-right" }]}>
              {data.items.map((it) => {
                const r = it.record;
                return (
                  <tr key={it.employee.id} className="transition hover:bg-indigo-50/30">
                    <td className="px-4 py-3">
                      <Link to={`/admin/employees/${it.employee.id}`} className="group flex items-center gap-3">
                        <Avatar name={it.employee.name} size={34} />
                        <div>
                          <p className="font-bold text-slate-800 group-hover:text-indigo-600">{it.employee.name}</p>
                          <p className="text-xs text-slate-400">
                            {it.employee.employeeId}
                            {it.employee.designation && ` · ${it.employee.designation}`}
                          </p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={it.status} />
                    </td>
                    <td className="px-4 py-3">{r ? <SelfieThumb record={r} onClick={() => setModal({ type: "selfie", record: r, employee: it.employee })} /> : <span className="text-slate-300">—</span>}</td>
                    <td className="px-4 py-3">
                      {r ? (
                        <div>
                          <p className="font-semibold tabular-nums text-slate-700">{formatTime(r.punchInAt)}</p>
                          {(r.reLoginCount || 0) > 0 && (
                            <p className="text-[11px] font-bold text-sky-700">
                              Re-in: {formatTime(r.lastPunchInAt)}
                            </p>
                          )}
                          {r.inLocation?.address || r.inLocation?.lat != null ? (
                            <a
                              href={
                                r.inLocation.lat != null && r.inLocation.lng != null
                                  ? `https://www.google.com/maps?q=${r.inLocation.lat},${r.inLocation.lng}`
                                  : undefined
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              title={r.inLocation.address || `${r.inLocation.lat}, ${r.inLocation.lng}`}
                              className="mt-0.5 inline-flex max-w-[180px] items-center gap-1 truncate text-[11px] font-medium text-indigo-600 hover:underline"
                            >
                              📍 <span className="truncate">{r.inLocation.address || `${r.inLocation.lat}, ${r.inLocation.lng}`}</span>
                            </a>
                          ) : r.inLocation?.status === "denied" ? (
                            <p className="text-[11px] text-amber-600">Location denied</p>
                          ) : null}
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {r?.punchOutAt ? (
                        <div>
                          <p className="font-semibold tabular-nums text-slate-700">{formatTime(r.punchOutAt)}</p>
                          {r.outLocation?.address || r.outLocation?.lat != null ? (
                            <a
                              href={
                                r.outLocation.lat != null && r.outLocation.lng != null
                                  ? `https://www.google.com/maps?q=${r.outLocation.lat},${r.outLocation.lng}`
                                  : undefined
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              title={r.outLocation.address || `${r.outLocation.lat}, ${r.outLocation.lng}`}
                              className="mt-0.5 inline-flex max-w-[180px] items-center gap-1 truncate text-[11px] font-medium text-indigo-600 hover:underline"
                            >
                              📍 <span className="truncate">{r.outLocation.address || `${r.outLocation.lat}, ${r.outLocation.lng}`}</span>
                            </a>
                          ) : r.outLocation?.status === "denied" ? (
                            <p className="text-[11px] text-amber-600">Location denied</p>
                          ) : null}
                        </div>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">{r?.workedMinutes != null ? formatMinutes(r.workedMinutes) : "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {r?.isLate && <Pill tone="amber">Late</Pill>}
                        {(r?.reLoginCount || 0) > 0 && <Pill tone="sky">Re-login ×{r.reLoginCount}</Pill>}
                        {r?.edited && (
                          <span title={`Edited: ${r.edited.editReason}`}>
                            <Pill tone="indigo">Edited</Pill>
                          </span>
                        )}
                        {!r?.isLate && !r?.edited && !(r?.reLoginCount > 0) && <span className="text-slate-300">—</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-0.5">
                        {r ? (
                          <>
                            <IconButton icon="edit" title="Correct record" tone="indigo" onClick={() => setModal({ type: "edit", record: r, employee: it.employee })} />
                            <IconButton icon="trash" title="Delete record" tone="rose" onClick={() => setModal({ type: "delete", record: r, employee: it.employee })} />
                          </>
                        ) : ["absent", "pending", "weekly_off"].includes(it.status) ? (
                          <Button size="sm" variant="secondary" icon="plus" onClick={() => setModal({ type: "add", employee: it.employee })}>
                            Add
                          </Button>
                        ) : (
                          <span className="text-slate-300">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Table>
          </div>
        )}
      </Card>
      )}

      {modal?.type === "add" && <RecordModal open onClose={close} onSaved={refresh} employee={modal.employee} employees={employees} date={date} />}
      {modal?.type === "edit" && <RecordModal open onClose={close} onSaved={refresh} record={modal.record} employee={modal.employee} />}
      {modal?.type === "selfie" && <SelfieModal open onClose={close} record={modal.record} name={modal.employee.name} />}
      {modal?.type === "delete" && (
        <ReasonDialog
          open
          onClose={close}
          title="Delete attendance record?"
          icon="trash"
          confirmLabel="Delete record"
          description={
            <>
              The record and its selfie for <b>{modal.employee.name}</b> on {formatDate(modal.record.date)} will be deleted. The day falls back to absent / weekly off.
            </>
          }
          onConfirm={async (reason) => {
            await attendanceApi.remove(modal.record.id, reason);
            toast.success("Record deleted");
            refresh();
          }}
        />
      )}

      {leaveModal && (
        <LeaveReviewDialog
          mode={leaveModal.mode}
          leave={leaveModal.leave}
          onClose={() => setLeaveModal(null)}
          onDone={() => {
            setLeaveModal(null);
            reloadLeaves({ silent: true });
            reload({ silent: true });
          }}
        />
      )}
    </>
  );
}

const LEAVE_TYPE_LABEL = {
  casual: "Casual Leave",
  sick: "Sick Leave",
  earned: "Earned Leave",
  unpaid: "Unpaid Leave",
  emergency: "Emergency",
};

const LEAVE_STATUS_META = {
  pending: { label: "Pending", tone: "amber" },
  approved: { label: "Approved", tone: "emerald" },
  rejected: { label: "Rejected", tone: "rose" },
  cancelled: { label: "Cancelled", tone: "slate" },
};

function LeaveRequestsAdminPanel({ data, loading, error, statusFilter, onStatusChange, onReload, onAction }) {
  const counts = data?.counts || { pending: 0, approved: 0, rejected: 0, cancelled: 0 };
  const items = data?.items || [];

  return (
    <Card bodyClass="p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {[
            ["all", "All"],
            ["pending", `Pending (${counts.pending})`],
            ["approved", `Approved (${counts.approved})`],
            ["rejected", `Rejected (${counts.rejected})`],
          ].map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => onStatusChange(k)}
              className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                statusFilter === k ? "bg-indigo-600 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>
        <Button size="sm" variant="secondary" icon="refresh" loading={loading} onClick={onReload}>Refresh</Button>
      </div>

      {loading && !data ? (
        <Spinner label="Loading leave requests…" />
      ) : error ? (
        <ErrorState message={error.message} onRetry={onReload} />
      ) : !items.length ? (
        <EmptyState icon="plane" title="No leave requests" body="Employee leave applications appear here for approval." />
      ) : (
        <Table head={["Request #", "Employee", "Type & Dates", "Reason", "Status", { label: "Actions", className: "text-right" }]}>
          {items.map((lv) => {
            const st = LEAVE_STATUS_META[lv.status] || LEAVE_STATUS_META.pending;
            return (
              <tr key={lv.id} className="hover:bg-slate-50/70">
                <td className="px-4 py-3 font-mono text-xs font-extrabold text-indigo-700">{lv.requestNumber}</td>
                <td className="px-4 py-3 text-xs">
                  <p className="font-bold text-slate-800">{lv.employee?.name}</p>
                  <p className="text-slate-400">{[lv.employee?.employeeId, lv.branch?.name].filter(Boolean).join(" · ")}</p>
                </td>
                <td className="px-4 py-3 text-xs">
                  <p className="font-bold text-slate-800">
                    {LEAVE_TYPE_LABEL[lv.leaveType] || lv.leaveType} · {lv.duration === "half_day" ? "Half Day" : `${lv.daysCount} day(s)`}
                  </p>
                  <p className="text-slate-500">
                    {formatDate(lv.fromDate)}{lv.toDate !== lv.fromDate ? ` → ${formatDate(lv.toDate)}` : ""}
                  </p>
                </td>
                <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">{lv.reason}</td>
                <td className="px-4 py-3 text-xs">
                  <Pill tone={st.tone}>{st.label}</Pill>
                  {lv.status === "approved" && (
                    <p className={`mt-1 text-[11px] font-bold ${lv.isPaid ? "text-emerald-700" : "text-slate-500"}`}>
                      {lv.isPaid ? "Paid Leave" : "Unpaid Leave"}
                    </p>
                  )}
                  {lv.status === "rejected" && lv.reviewNote && (
                    <p className="mt-1 text-[11px] text-rose-600">{lv.reviewNote}</p>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {lv.status === "pending" ? (
                    <div className="inline-flex gap-1.5">
                      <Button size="sm" variant="success" icon="check" onClick={() => onAction("approve", lv)}>
                        Approve
                      </Button>
                      <Button size="sm" variant="danger" icon="x" onClick={() => onAction("reject", lv)}>
                        Reject
                      </Button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">{lv.reviewedByName || "Reviewed"}</span>
                  )}
                </td>
              </tr>
            );
          })}
        </Table>
      )}
    </Card>
  );
}

function LeaveReviewDialog({ mode, leave, onClose, onDone }) {
  const toast = useToast();
  const [isPaid, setIsPaid] = useState(leave.leaveType !== "unpaid");
  const [reviewNote, setReviewNote] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (mode === "reject" && !reviewNote.trim()) return toast.error("Please enter a rejection reason.");
    setSaving(true);
    try {
      await attendanceApi.reviewLeave(leave.id, {
        action: mode,
        ...(mode === "approve" ? { isPaid } : {}),
        reviewNote: reviewNote.trim() || undefined,
      });
      toast.success(mode === "approve" ? `Approved ${leave.requestNumber}` : `Rejected ${leave.requestNumber}`);
      onDone();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`${mode === "approve" ? "Approve" : "Reject"} Leave · ${leave.requestNumber}`}
      subtitle={`${leave.employee?.name} · ${formatDate(leave.fromDate)}${leave.toDate !== leave.fromDate ? ` → ${formatDate(leave.toDate)}` : ""}`}
      icon={mode === "approve" ? "check" : "x"}
      maxWidth="max-w-md"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="leave-review-form" variant={mode === "approve" ? "success" : "danger"} loading={saving}>
            {mode === "approve" ? "Approve Leave" : "Reject Leave"}
          </Button>
        </>
      }
    >
      <form id="leave-review-form" onSubmit={handleSubmit} className="space-y-4">
        <p className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
          <b>Reason:</b> {leave.reason}
        </p>
        {mode === "approve" && leave.leaveType !== "unpaid" && (
          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3 text-xs font-bold text-emerald-900">
            <input
              type="checkbox"
              checked={isPaid}
              onChange={(e) => setIsPaid(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600"
            />
            Paid Leave (No salary deduction in Payroll)
          </label>
        )}
        <div>
          <label className="mb-1 block text-xs font-bold text-slate-700">
            {mode === "reject" ? "Rejection Reason *" : "Admin Note (optional)"}
          </label>
          <Textarea
            rows={2}
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder={mode === "reject" ? "Why is this leave rejected?" : "Optional note..."}
            required={mode === "reject"}
          />
        </div>
      </form>
    </Dialog>
  );
}
