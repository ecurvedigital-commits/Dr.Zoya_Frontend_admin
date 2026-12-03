import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { attendanceApi } from "../api/services";
import useAsync from "../hooks/useAsync";
import { Avatar } from "../components/Brand";
import { EmptyState, ErrorState, Spinner } from "../components/Loader";
import { Button, Card, IconButton, Input, PageHeader, Pill, StatusBadge, Table } from "../components/ui";
import { RecordModal, SelfieModal, SelfieThumb } from "../components/attendance/AttendanceParts";
import { ReasonDialog } from "../components/employees/EmployeeModals";
import { useToast } from "../context/contexts";
import { clinicDateKey, formatDate, formatMinutes, formatTime, shiftDate } from "../utils/format";
import { statusMeta } from "../utils/status";

export default function Attendance() {
  const toast = useToast();
  const [date, setDate] = useState(() => clinicDateKey());
  const [modal, setModal] = useState(null);
  const today = clinicDateKey();

  const { data, error, loading, reload } = useAsync(
    () => (date === today ? attendanceApi.today() : attendanceApi.byDate(date)),
    [date],
  );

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
        title="Attendance"
        subtitle="Day-wise sheet of all active employees · correct, add or delete records"
        actions={
          <Button icon="plus" onClick={() => setModal({ type: "add" })} disabled={!employees.length}>
            Add attendance
          </Button>
        }
      />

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
                    <td className="px-4 py-3 font-semibold tabular-nums text-slate-700">{r ? formatTime(r.punchInAt) : "—"}</td>
                    <td className="px-4 py-3 font-semibold tabular-nums text-slate-700">{r?.punchOutAt ? formatTime(r.punchOutAt) : "—"}</td>
                    <td className="px-4 py-3 tabular-nums text-slate-600">{r?.workedMinutes != null ? formatMinutes(r.workedMinutes) : "—"}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {r?.isLate && <Pill tone="amber">Late</Pill>}
                        {r?.edited && (
                          <span title={`Edited: ${r.edited.editReason}`}>
                            <Pill tone="indigo">Edited</Pill>
                          </span>
                        )}
                        {!r?.isLate && !r?.edited && <span className="text-slate-300">—</span>}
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
    </>
  );
}
