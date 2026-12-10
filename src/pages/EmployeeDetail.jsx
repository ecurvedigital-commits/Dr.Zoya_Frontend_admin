import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { attendanceApi, employeesApi } from "../api/services";
import useAsync from "../hooks/useAsync";
import { Avatar } from "../components/Brand";
import Icon from "../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../components/Loader";
import { Button, Card, MonthNav, Pill, StatusBadge, Table } from "../components/ui";
import { CopyButton, EmployeeFormModal, PasswordModal, ReasonDialog, SalaryModal, SellPermissionModal, ToggleActiveModal } from "../components/employees/EmployeeModals";
import { DayDetail, MonthCalendar, RecordModal, SelfieModal } from "../components/attendance/AttendanceParts";
import { useToast } from "../context/contexts";
import { clinicYearMonth, formatDate, formatDateTime, formatMinutes, formatMoney, monthLabel, shiftMonth } from "../utils/format";
import { COUNT_KEYS, statusMeta } from "../utils/status";

const TABS = [
  { key: "attendance", label: "Attendance", icon: "calendarCheck" },
  { key: "salary", label: "Salary breakdown", icon: "wallet" },
  { key: "revisions", label: "Salary revisions", icon: "history" },
];

function InfoRow({ label, children }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <dt className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</dt>
      <dd className="flex items-center gap-1 text-right text-sm font-semibold text-slate-700">{children}</dd>
    </div>
  );
}

function AttendanceTab({ employee, ym, onSelfie }) {
  const toast = useToast();
  const [selected, setSelected] = useState(null);
  const [modal, setModal] = useState(null);
  const { data, error, loading, reload } = useAsync(() => employeesApi.attendanceMonth(employee.id, ym.year, ym.month), [employee.id, ym.year, ym.month]);

  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;

  const s = data.summary;
  const day = selected && data.days.find((d) => d.date === selected);
  const refresh = () => reload({ silent: true });

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {[
          ["Present", s.present, "text-emerald-600"],
          ["Full day", s.fullDay, "text-emerald-600"],
          ["Short leave", s.shortLeave, "text-amber-600"],
          ["Half day", s.halfDay, "text-orange-600"],
          ["Absent", s.absent, "text-rose-600"],
          ["Missed punch", s.missedPunch, "text-red-700"],
        ].map(([k, v, c]) => (
          <div key={k} className="rounded-2xl bg-slate-50 px-4 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{k}</p>
            <p className={`mt-1 text-2xl font-extrabold tabular-nums ${c}`}>{v}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500">
        <span>
          Attendance <b className="text-slate-800">{s.attendancePercent ?? 0}%</b>
        </span>
        <span>
          Worked <b className="text-slate-800">{formatMinutes(s.totalWorkedMinutes)}</b>
        </span>
        <span>
          Avg / day <b className="text-slate-800">{formatMinutes(s.avgWorkedMinutes)}</b>
        </span>
        <span>
          Weekly off <b className="text-slate-800">{s.weeklyOff}</b>
        </span>
      </div>

      <div className={`mt-5 grid gap-6 lg:grid-cols-[1.4fr_1fr] ${loading ? "opacity-60" : ""}`}>
        <MonthCalendar days={data.days} selected={selected} onSelect={(d) => setSelected(d.date)} />
        <div className="rounded-2xl border border-slate-100 p-4">
          <DayDetail
            day={day}
            onSelfie={onSelfie}
            onAdd={(date) => setModal({ type: "add", date })}
            onEdit={(r) => setModal({ type: "edit", record: r })}
            onDelete={(r) => setModal({ type: "delete", record: r })}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {["full_day", "short_leave", "half_day", "absent", "missed_punch", "weekly_off", "on_duty"].map((k) => (
          <span key={k} className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
            <span className={`h-2.5 w-2.5 rounded ${statusMeta(k).cell}`} />
            {statusMeta(k).label}
          </span>
        ))}
      </div>

      {modal?.type === "add" && <RecordModal open onClose={() => setModal(null)} onSaved={refresh} employee={employee} date={modal.date} />}
      {modal?.type === "edit" && <RecordModal open onClose={() => setModal(null)} onSaved={refresh} employee={employee} record={modal.record} />}
      {modal?.type === "delete" && (
        <ReasonDialog
          open
          onClose={() => setModal(null)}
          title="Delete attendance record?"
          icon="trash"
          confirmLabel="Delete record"
          description={`The record for ${formatDate(modal.record.date)} and its selfie will be deleted.`}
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

function SalaryTab({ employee, ym }) {
  const { data, error, loading, reload } = useAsync(() => employeesApi.salaryMonth(employee.id, ym.year, ym.month), [employee.id, ym.year, ym.month]);
  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;

  return (
    <div className={loading ? "opacity-60" : ""}>
      <div className="flex flex-wrap items-center gap-2">
        {data.finalized ? <Pill tone="emerald">Finalized</Pill> : data.isFinal ? <Pill tone="amber">Month ended · not finalized</Pill> : <Pill tone="sky">Running · till {formatDate(data.countedTill)}</Pill>}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Monthly salary", formatMoney(data.monthlySalary), "text-slate-900"],
          ["Max possible", formatMoney(data.maxPossible), "text-slate-900"],
          ["Earned", formatMoney(data.earned), "text-emerald-600"],
          ["Deduction", formatMoney(data.deduction), "text-rose-600"],
        ].map(([k, v, c]) => (
          <div key={k} className="rounded-2xl bg-slate-50 px-4 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">{k}</p>
            <p className={`mt-1 text-xl font-extrabold tabular-nums ${c}`}>{v}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-slate-500">
        {data.daysInMonth} days · daily rate {formatMoney(data.dailyRate)} · paid days <b className="text-slate-800">{data.paidDays}</b> ·{" "}
        {COUNT_KEYS.map((k) => `${statusMeta(k).short} ${data.counts?.[k] ?? 0}`).join(" · ")}
      </p>

      <div className="mt-4 overflow-hidden rounded-2xl border border-slate-100">
        <Table head={["Date", "Status", { label: "Weight", className: "text-right" }, { label: "Amount", className: "text-right" }]}>
          {data.days.map((d) => (
            <tr key={d.date} className={d.amount == null ? "text-slate-300" : ""}>
              <td className="px-4 py-2 text-xs font-semibold">{formatDate(d.date, { weekday: "short" })}</td>
              <td className="px-4 py-2">
                <StatusBadge status={d.status} />
              </td>
              <td className="px-4 py-2 text-right tabular-nums">{d.weight ?? "—"}</td>
              <td className="px-4 py-2 text-right font-bold tabular-nums">{d.amount == null ? "—" : formatMoney(d.amount)}</td>
            </tr>
          ))}
        </Table>
      </div>
    </div>
  );
}

function RevisionsTab({ employee, version }) {
  const { data, error, loading, reload } = useAsync(() => employeesApi.salaryHistory(employee.id), [employee.id, version]);
  if (loading && !data) return <Spinner />;
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;
  if (!data.items.length) return <EmptyState icon="history" title="No salary revisions" />;
  return (
    <ol className="relative ml-3 space-y-5 border-l-2 border-indigo-100 pl-6">
      {[...data.items].reverse().map((r, i) => (
        <li key={r.id} className="relative">
          <span className={`absolute -left-[33px] top-1 h-4 w-4 rounded-full ring-4 ring-white ${i === 0 ? "bg-indigo-500" : "bg-slate-300"}`} />
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-lg font-extrabold tabular-nums text-slate-900">{formatMoney(r.amount)}<span className="text-xs font-semibold text-slate-400"> / month</span></p>
            <p className="text-xs font-bold text-indigo-600">from {formatDate(r.effectiveFrom)}</p>
          </div>
          <p className="text-sm text-slate-500">{r.note || "—"}</p>
          <p className="text-[11px] text-slate-400">Added {formatDateTime(r.createdAt)}</p>
        </li>
      ))}
    </ol>
  );
}

export default function EmployeeDetail() {
  const { id } = useParams();
  const [tab, setTab] = useState("attendance");
  const [ym, setYm] = useState(() => clinicYearMonth());
  const [modal, setModal] = useState(null);
  const [selfie, setSelfie] = useState(null);
  const [version, setVersion] = useState(0);
  const { data, error, loading, reload, setData } = useAsync(() => employeesApi.get(id), [id]);

  if (loading && !data) return <Spinner label="Loading employee…" />;
  if (error && !data)
    return (
      <ErrorState
        message={error.code === "NOT_FOUND" ? "Employee not found." : error.message}
        onRetry={error.code === "NOT_FOUND" ? undefined : reload}
      />
    );

  const e = data.employee;
  const now = clinicYearMonth();
  const atCurrent = ym.year === now.year && ym.month === now.month;
  const onSaved = (emp) => {
    if (emp) setData({ employee: emp });
    setVersion((v) => v + 1);
  };
  const close = () => setModal(null);

  return (
    <>
      <Link to="/admin/employees" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-indigo-600">
        <Icon name="chevronLeft" className="h-4 w-4" /> All employees
      </Link>

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* profile */}
        <Card className="animate-fade-up h-fit">
          <div className="flex flex-col items-center text-center">
            <Avatar name={e.name} size={76} className={e.isActive ? "" : "grayscale"} />
            <h1 className="mt-3 text-xl font-extrabold text-slate-900">{e.name}</h1>
            <p className="text-sm text-slate-500">{e.designation || "—"}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {e.isActive ? <Pill tone="emerald">Active</Pill> : <Pill tone="rose">Inactive</Pill>}
              {e.canManageInventory ? <Pill tone="amber">Inv Manager</Pill> : e.canAccessInventory ? <Pill tone="amber">Inventory</Pill> : null}
              {e.canSellInventory && <Pill tone="indigo">POS Seller</Pill>}
              {e.canManageAppointments && <Pill tone="sky">Front Desk</Pill>}
              {e.today && e.isActive && <StatusBadge status={e.today.status} />}
            </div>
          </div>
          <dl className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            <InfoRow label="Employee ID">
              <span className="font-mono text-indigo-700">{e.employeeId}</span> <CopyButton value={e.employeeId} label="Employee ID" />
            </InfoRow>
            <InfoRow label="Password">
              <span className="font-mono">{e.password || "—"}</span> {e.password && <CopyButton value={e.password} label="Password" />}
            </InfoRow>
            <InfoRow label="Salary">{formatMoney(e.monthlySalary)} / mo</InfoRow>
            <InfoRow label="Joined">{formatDate(e.joiningDate)}</InfoRow>
            <InfoRow label="Phone">{e.phone || "—"}</InfoRow>
            <InfoRow label="Email">
              <span className="max-w-[160px] truncate">{e.email || "—"}</span>
            </InfoRow>
            <InfoRow label="Created">{formatDate(e.createdAt?.slice(0, 10))}</InfoRow>
          </dl>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Button size="sm" variant="secondary" icon="edit" onClick={() => setModal("edit")}>
              Edit
            </Button>
            <Button size="sm" variant="secondary" icon="rupee" onClick={() => setModal("salary")}>
              Salary
            </Button>
            <Button size="sm" variant="secondary" icon="key" onClick={() => setModal("password")}>
              Password
            </Button>
            <Button size="sm" variant={e.isActive ? "secondary" : "success"} icon="power" className={e.isActive ? "text-rose-600" : ""} onClick={() => setModal("toggle")}>
              {e.isActive ? "Deactivate" : "Activate"}
            </Button>
            <Button size="sm" variant="secondary" icon="shield" className="col-span-2" onClick={() => setModal("sell")}>
              Portal Permissions (Inventory / POS / Desk)
            </Button>
          </div>
        </Card>

        {/* tabs */}
        <Card className="animate-fade-up" bodyClass="p-5" title={null}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    tab === t.key ? "bg-white text-indigo-700 shadow-sm" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Icon name={t.icon} className="h-3.5 w-3.5" />
                  {t.label}
                </button>
              ))}
            </div>
            {tab !== "revisions" && (
              <MonthNav
                label={monthLabel(ym.year, ym.month)}
                onPrev={() => setYm((m) => shiftMonth(m.year, m.month, -1))}
                onNext={() => setYm((m) => shiftMonth(m.year, m.month, 1))}
                nextDisabled={atCurrent}
              />
            )}
          </div>

          {tab === "attendance" && <AttendanceTab key={version} employee={e} ym={ym} onSelfie={(r) => setSelfie(r)} />}
          {tab === "salary" && <SalaryTab key={version} employee={e} ym={ym} />}
          {tab === "revisions" && <RevisionsTab employee={e} version={version} />}
        </Card>
      </div>

      {modal === "edit" && <EmployeeFormModal open employee={e} onClose={close} onSaved={onSaved} />}
      {modal === "salary" && <SalaryModal open employee={e} onClose={close} onSaved={() => onSaved()} />}
      {modal === "password" && <PasswordModal open employee={e} onClose={close} onSaved={onSaved} />}
      {modal === "toggle" && <ToggleActiveModal open employee={e} onClose={close} onSaved={onSaved} />}
      {modal === "sell" && <SellPermissionModal open employee={e} onClose={close} onSaved={onSaved} />}
      {selfie && <SelfieModal open onClose={() => setSelfie(null)} record={selfie} name={e.name} />}
    </>
  );
}
