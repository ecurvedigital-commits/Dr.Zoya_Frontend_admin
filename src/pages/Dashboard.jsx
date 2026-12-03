import { useEffect } from "react";
import { Link } from "react-router-dom";
import { attendanceApi, dashboardApi } from "../api/services";
import useAsync from "../hooks/useAsync";
import StatCard from "../components/StatCard";
import Icon from "../components/Icon";
import { Avatar } from "../components/Brand";
import { ErrorState, Spinner, EmptyState } from "../components/Loader";
import { Button, Card, PageHeader, StatusBadge } from "../components/ui";
import { useAuth } from "../context/contexts";
import { formatDate, formatMinutes, formatMoney, formatTime, monthLabel } from "../utils/format";

export default function Dashboard() {
  const { user } = useAuth();
  const { data, error, loading, reload } = useAsync(
    () => Promise.all([dashboardApi.get(), attendanceApi.today()]).then(([dash, today]) => ({ dash, today })),
    [],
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
  const payRatio = dash.month.payrollMonthlyTotal ? dash.month.payrollEarnedTillToday / dash.month.payrollMonthlyTotal : 0;

  return (
    <>
      <PageHeader
        title={`Welcome, ${user?.name?.split(" ").slice(0, 2).join(" ") || "Admin"}`}
        subtitle={`${formatDate(dash.date, { weekday: "long" })} · live overview of the clinic team`}
        actions={
          <>
            <Button variant="secondary" icon="refresh" onClick={() => reload()} loading={loading}>
              Refresh
            </Button>
            <Link to="/admin/employees?new=1">
              <Button icon="plus">Add employee</Button>
            </Link>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active employees" value={active} icon="users" tone="indigo" hint={`${dash.employees.total} total · ${dash.employees.inactive} inactive`} delay={0} />
        <StatCard label="On duty now" value={dash.today.onDuty} icon="activity" tone="sky" ratio={active ? dash.today.onDuty / active : 0} hint="Punched in, not out yet" delay={0.05} />
        <StatCard label="Completed today" value={dash.today.completed} icon="check" tone="emerald" ratio={active ? dash.today.completed / active : 0} hint="Punched in and out" delay={0.1} />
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
          <p className="mt-1 text-3xl font-extrabold tabular-nums text-slate-900">{formatMoney(dash.month.payrollEarnedTillToday)}</p>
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
                <li key={`${p.employee.id}-${p.type}-${p.at}`} className="animate-fade-in flex items-center gap-3 px-5 py-3" style={{ animationDelay: `${i * 0.04}s` }}>
                  <span
                    className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${
                      p.type === "in" ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"
                    }`}
                  >
                    <Icon name={p.type === "in" ? "punchIn" : "punchOut"} className="h-[18px] w-[18px]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link to={`/admin/employees/${p.employee.id}`} className="truncate text-sm font-bold text-slate-800 hover:text-indigo-600">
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
              <Link key={it.employee.id} to={`/admin/employees/${it.employee.id}`} className="flex items-center gap-3 bg-white px-5 py-4 transition hover:bg-indigo-50/40">
                <Avatar name={it.employee.name} size={38} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-slate-800">{it.employee.name}</p>
                  <p className="truncate text-xs text-slate-400">
                    {it.record ? `${formatTime(it.record.punchInAt)} → ${it.record.punchOutAt ? formatTime(it.record.punchOutAt) : "…"}` : it.employee.employeeId}
                    {it.record?.workedMinutes != null && ` · ${formatMinutes(it.record.workedMinutes)}`}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge status={it.status} />
                  {it.record?.isLate && <span className="text-[10px] font-bold uppercase text-amber-600">Late</span>}
                </div>
              </Link>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
