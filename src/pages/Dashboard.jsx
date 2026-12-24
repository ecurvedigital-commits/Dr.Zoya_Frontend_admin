import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { attendanceApi, dashboardApi } from "../api/services";
import useAsync from "../hooks/useAsync";
import StatCard from "../components/StatCard";
import Icon from "../components/Icon";
import { Avatar } from "../components/Brand";
import { ErrorState, Spinner, EmptyState } from "../components/Loader";
import { Button, Card, PageHeader, Pill, StatusBadge } from "../components/ui";
import { useAuth } from "../context/contexts";
import { formatDate, formatMinutes, formatMoney, formatTime, monthLabel } from "../utils/format";

const RANGES = [
  { key: "1d", label: "1 Day" },
  { key: "1m", label: "1 Month" },
  { key: "3m", label: "3 Months" },
  { key: "6m", label: "6 Months" },
  { key: "1y", label: "1 Year" },
  { key: "all", label: "All" },
];

export default function Dashboard() {
  const { user } = useAuth();
  const [range, setRange] = useState("1m");

  const { data, error, loading, reload } = useAsync(
    () =>
      Promise.all([dashboardApi.get({ range }), attendanceApi.today()]).then(([dash, today]) => ({
        dash,
        today,
      })),
    [range],
  );

  // Live: refresh quietly every minute.
  useEffect(() => {
    const id = window.setInterval(() => reload({ silent: true }), 60000);
    return () => window.clearInterval(id);
  }, [reload]);

  if (loading && !data) return <Spinner label="Loading dashboard…" />;
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;

  const { dash, today } = data;
  const active = dash.employees.active || 0;
  const payRatio = dash.month.payrollMonthlyTotal
    ? dash.month.payrollEarnedTillToday / dash.month.payrollMonthlyTotal
    : 0;

  const clinic = dash.clinic || {};
  const apts = clinic.appointments || {};
  const cons = clinic.consultations || {};
  const rev = clinic.revenue || {};
  const sales = clinic.sales || {};
  const upcoming = apts.upcomingUnconfirmed || [];

  return (
    <>
      <PageHeader
        title={`Welcome, ${user?.name?.split(" ").slice(0, 2).join(" ") || "Admin"}`}
        subtitle={`${formatDate(dash.date, { weekday: "long" })} · live overview of clinic appointments, revenue & team`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap rounded-xl border border-slate-200 bg-white p-0.5">
              {RANGES.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setRange(r.key)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                    range === r.key
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <Button variant="secondary" icon="refresh" onClick={() => reload()} loading={loading}>
              Refresh
            </Button>
            <Link to="/admin/appointments">
              <Button icon="calendar">Appointments</Button>
            </Link>
          </div>
        }
      />

      {/* Clinic Activity: Patients, Appointments, Today's Appointments, Consultations */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Patients"
          value={clinic.patientsCount ?? 0}
          icon="users"
          tone="indigo"
          hint="Unique patients in selected period"
          delay={0}
        />
        <StatCard
          label="Appointments"
          value={apts.total ?? 0}
          icon="calendar"
          tone="sky"
          hint={`Scheduled ${apts.scheduled ?? 0} · Completed ${apts.completed ?? 0}`}
          delay={0.05}
        />
        <StatCard
          label="Today's Appointments"
          value={apts.todayTotal ?? 0}
          icon="calendarCheck"
          tone="amber"
          hint={`Scheduled ${apts.todayScheduled ?? 0} · Checked in ${apts.todayCheckedIn ?? 0}`}
          delay={0.1}
        />
        <StatCard
          label="Consultations"
          value={cons.total ?? 0}
          icon="clipboard"
          tone="emerald"
          hint={`Completed ${cons.completed ?? 0} · Today ${cons.todayTotal ?? 0}`}
          delay={0.15}
        />
      </div>

      {/* Revenue & Collection Strip */}
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Payments Received"
          value={rev.totalReceived ?? 0}
          prefix="₹"
          icon="wallet"
          tone="emerald"
          hint={`Today received: ${formatMoney(rev.todayReceived ?? 0)}`}
          delay={0.05}
        />
        <StatCard
          label="Consultation Revenue"
          value={cons.paidRevenue ?? 0}
          prefix="₹"
          icon="rupee"
          tone="indigo"
          hint={`Doctor share: ${formatMoney(cons.doctorFeeTotal ?? 0)}`}
          delay={0.1}
        />
        <StatCard
          label="Product Sales"
          value={sales.revenue ?? 0}
          prefix="₹"
          icon="cart"
          tone="sky"
          hint={`${sales.total ?? 0} POS sale(s)`}
          delay={0.15}
        />
        <StatCard
          label="Pending Fees"
          value={rev.pendingDue ?? 0}
          prefix="₹"
          icon="clock"
          tone="rose"
          hint="Unpaid consultations awaiting collection"
          delay={0.2}
        />
      </div>

      {/* Staff Attendance KPIs */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active employees"
          value={active}
          icon="users"
          tone="indigo"
          hint={`${dash.employees.total} total · ${dash.employees.inactive} inactive`}
          delay={0}
        />
        <StatCard
          label="On duty now"
          value={dash.today.onDuty}
          icon="activity"
          tone="sky"
          ratio={active ? dash.today.onDuty / active : 0}
          hint="Punched in, not out yet"
          delay={0.05}
        />
        <StatCard
          label="Punched out today"
          value={dash.today.completed}
          icon="check"
          tone="emerald"
          ratio={active ? dash.today.completed / active : 0}
          hint="Completed full attendance shift"
          delay={0.1}
        />
        <StatCard
          label="Not punched"
          value={dash.today.notPunched}
          icon="alert"
          tone="rose"
          ratio={active ? dash.today.notPunched / active : 0}
          hint={dash.today.weeklyOff ? `${dash.today.weeklyOff} on weekly off` : "No punch yet today"}
          delay={0.15}
        />
      </div>

      {/* Upcoming / Unconfirmed Scheduled Appointments */}
      <Card
        className="mt-6 border-amber-200/80"
        title={`Upcoming Scheduled Appointments (${apts.upcomingUnconfirmedCount ?? 0})`}
        subtitle="Booked slots awaiting patient arrival / check-in"
        action={
          <div className="flex items-center gap-3">
            {(clinic.openDiscrepancies ?? 0) > 0 && (
              <Link to="/admin/inventory/adjustments">
                <Pill tone="amber">{clinic.openDiscrepancies} Stock Discrepancy Open</Pill>
              </Link>
            )}
            <Link to="/admin/appointments" className="text-xs font-bold text-indigo-600 hover:underline">
              Open appointments →
            </Link>
          </div>
        }
      >
        {upcoming.length === 0 ? (
          <p className="py-3 text-center text-xs font-semibold text-slate-500">
            Every upcoming appointment is checked in or completed.
          </p>
        ) : (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.map((a) => (
              <Link
                key={a.id}
                to="/admin/appointments"
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-200/60 bg-amber-50/40 px-3.5 py-2.5 text-xs transition hover:bg-amber-50"
              >
                <div className="min-w-0">
                  <p className="font-extrabold text-slate-800 truncate">{a.patientName}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {a.appointmentFor}
                    {a.doctorName ? ` · ${a.doctorName}` : ""}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono font-bold text-indigo-700">{formatDate(a.appointmentDate)}</p>
                  <p className="text-[11px] font-semibold text-slate-600">
                    {a.appointmentTime} · {a.durationMinutes}m
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        {/* payroll */}
        <Card
          title="Payroll this month"
          subtitle={monthLabel(dash.month.year, dash.month.month)}
          action={
            <Link to="/admin/payroll" className="text-xs font-bold text-indigo-600 hover:underline">
              Open payroll →
            </Link>
          }
        >
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Earned till today</p>
          <p className="mt-1 text-3xl font-extrabold tabular-nums text-slate-900">
            {formatMoney(dash.month.payrollEarnedTillToday)}
          </p>
          <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="animate-grow-x h-full origin-left rounded-full bg-gradient-to-r from-indigo-500 to-violet-500"
              style={{ width: `${Math.min(100, payRatio * 100)}%` }}
            />
          </div>
          <div className="mt-3 flex justify-between text-xs text-slate-500">
            <span>{Math.round(payRatio * 100)}% of monthly total</span>
            <span className="font-bold text-slate-700">{formatMoney(dash.month.payrollMonthlyTotal)}</span>
          </div>
        </Card>

        {/* live punch feed */}
        <Card title="Live punch feed" subtitle="Latest punches today" className="lg:col-span-2" bodyClass="p-0">
          {dash.recentPunches.length === 0 ? (
            <EmptyState icon="clock" title="No punches yet today" />
          ) : (
            <ul className="scrollbar-thin max-h-[300px] divide-y divide-slate-100 overflow-y-auto">
              {dash.recentPunches.map((p, i) => (
                <li
                  key={`${p.employee.id}-${p.type}-${p.at}`}
                  className="animate-fade-in flex items-center gap-3 px-5 py-3"
                  style={{ animationDelay: `${i * 0.04}s` }}
                >
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                      p.type === "in" ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                    }`}
                  >
                    <Icon name={p.type === "in" ? "punchIn" : "punchOut"} className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link
                      to={`/admin/employees/${p.employee.id}`}
                      className="truncate text-sm font-bold text-slate-800 hover:text-indigo-600"
                    >
                      {p.employee.name}
                    </Link>
                    <p className="truncate text-xs text-slate-400">
                      {p.employee.employeeId}
                      {p.employee.designation && ` · ${p.employee.designation}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold tabular-nums text-slate-700">{formatTime(p.at)}</p>
                    <p className={`text-[11px] font-bold uppercase ${p.type === "in" ? "text-emerald-600" : "text-rose-600"}`}>
                      Punch {p.type}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* today's sheet */}
      <Card
        className="mt-6"
        title="Today's attendance"
        subtitle={formatDate(today.date, { weekday: "long" })}
        bodyClass="p-0"
        action={
          <Link to="/admin/attendance" className="text-xs font-bold text-indigo-600 hover:underline">
            Manage attendance →
          </Link>
        }
      >
        {today.items.length === 0 ? (
          <EmptyState icon="users" title="No active employees" hint="Add employees to start tracking attendance." />
        ) : (
          <div className="grid gap-px bg-slate-100 sm:grid-cols-2 xl:grid-cols-3">
            {today.items.map((it) => (
              <Link
                key={it.employee.id}
                to={`/admin/employees/${it.employee.id}`}
                className="flex items-center gap-3 bg-white px-5 py-4 transition hover:bg-indigo-50/40"
              >
                <Avatar name={it.employee.name} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-800">{it.employee.name}</p>
                  <p className="truncate text-xs text-slate-400">
                    {it.record
                      ? `${formatTime(it.record.punchInAt)} → ${it.record.punchOutAt ? formatTime(it.record.punchOutAt) : "…"}`
                      : it.employee.employeeId}
                    {it.record?.workedMinutes != null && ` · ${formatMinutes(it.record.workedMinutes)}`}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge status={it.status} />
                  {it.record?.isLate && <span className="text-[10px] font-bold uppercase text-amber-600">Late</span>}
                  {(it.record?.reLoginCount || 0) > 0 && (
                    <span className="text-[10px] font-bold uppercase text-sky-600">Re-login ×{it.record.reLoginCount}</span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
