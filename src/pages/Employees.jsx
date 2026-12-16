import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { employeesApi } from "../api/services";
import useAsync from "../hooks/useAsync";
import { Avatar } from "../components/Brand";
import Icon from "../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../components/Loader";
import { Button, Card, IconButton, Input, PageHeader, Pill, Select, StatusBadge, Table } from "../components/ui";
import { CopyButton, EmployeeFormModal, PasswordModal, SalaryModal, SellPermissionModal, ToggleActiveModal } from "../components/employees/EmployeeModals";
import { formatDate, formatMoney, formatTime } from "../utils/format";

const LIMIT = 20;

function PasswordCell({ value }) {
  const [show, setShow] = useState(false);
  if (!value) return <span className="text-slate-300">—</span>;
  return (
    <span className="inline-flex items-center gap-1">
      <span className="min-w-[72px] font-mono text-xs font-bold text-slate-700">{show ? value : "••••••••"}</span>
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        aria-label={show ? "Hide password" : "Show password"}
      >
        <Icon name={show ? "eyeOff" : "eye"} className="h-3.5 w-3.5" />
      </button>
      <CopyButton value={value} label="Password" />
    </span>
  );
}

export default function Employees() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  // /admin/employees?new=1 opens the create dialog (used by the dashboard button).
  const [modal, setModal] = useState(() => (params.get("new") === "1" ? { type: "create" } : null)); // { type, employee }

  // Debounce the search box.
  useEffect(() => {
    const id = window.setTimeout(() => {
      setQuery(q.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(id);
  }, [q]);

  useEffect(() => {
    if (params.get("new") === "1") setParams({}, { replace: true });
  }, [params, setParams]);

  const { data, error, loading, reload, setData } = useAsync(
    () => employeesApi.list({ q: query || undefined, status, page, limit: LIMIT }),
    [query, status, page],
  );

  const replaceRow = (emp) =>
    setData((d) => (d ? { ...d, items: d.items.map((x) => (x.id === emp.id ? emp : x)) } : d));

  const close = () => setModal(null);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <>
      <PageHeader
        title="Employees"
        subtitle="Employee IDs, passwords, salaries and status"
        actions={
          <Button icon="plus" onClick={() => setModal({ type: "create" })}>
            Add employee
          </Button>
        }
      />

      <Card bodyClass="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, employee ID or phone" className="pl-10" />
          </div>
          <Select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="w-auto"
          >
            <option value="all">All employees</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
          <IconButton icon="refresh" title="Refresh" onClick={() => reload()} />
        </div>

        {loading && !data ? (
          <Spinner label="Loading employees…" />
        ) : error && !data ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon="users"
            title={query || status !== "all" ? "No employees match" : "No employees yet"}
            hint={query || status !== "all" ? "Try another search or filter." : "Create the first employee login."}
            action={!query && status === "all" && <Button icon="plus" onClick={() => setModal({ type: "create" })}>Add employee</Button>}
          />
        ) : (
          <div className={loading ? "opacity-60 transition" : "transition"}>
            <Table
              head={[
                "Employee",
                "Employee ID",
                "Password",
                { label: "Salary / month", className: "text-right" },
                "Joined",
                "Today",
                "Status",
                { label: "Actions", className: "text-right" },
              ]}
            >
              {data.items.map((e) => (
                <tr key={e.id} className={`group transition hover:bg-indigo-50/30 ${e.isActive ? "" : "bg-slate-50/60"}`}>
                  <td className="px-4 py-3">
                    <Link to={`/admin/employees/${e.id}`} className="flex items-center gap-3">
                      <Avatar name={e.name} size={36} className={e.isActive ? "" : "grayscale"} />
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-800 group-hover:text-indigo-600">{e.name}</p>
                        <p className="truncate text-xs text-slate-400">
                          {[
                            e.branches?.length ? e.branches.map((b) => b.name).join(", ") : e.branch?.name,
                            e.designation,
                            e.phone,
                          ]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-indigo-700">
                      {e.employeeId} <CopyButton value={e.employeeId} label="Employee ID" />
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <PasswordCell value={e.password} />
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-800">{formatMoney(e.monthlySalary)}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(e.joiningDate)}</td>
                  <td className="px-4 py-3">
                    {e.isActive && e.today ? (
                      <div>
                        <StatusBadge status={e.today.status} />
                        {e.today.punchInAt && (
                          <p className="mt-1 text-[11px] text-slate-400">
                            {formatTime(e.today.punchInAt)} → {e.today.punchOutAt ? formatTime(e.today.punchOutAt) : "…"}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1">
                      {e.isActive ? <Pill tone="emerald">Active</Pill> : <Pill tone="rose">Inactive</Pill>}
                      {e.canManageInventory ? <Pill tone="amber">Inv Manager</Pill> : e.canAccessInventory ? <Pill tone="amber">Inventory</Pill> : null}
                      {e.canSellInventory && <Pill tone="indigo">POS Seller</Pill>}
                      {e.canManageAppointments && <Pill tone="sky">Front Desk</Pill>}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-0.5">
                      <IconButton icon="eye" title="View details" tone="indigo" onClick={() => navigate(`/admin/employees/${e.id}`)} />
                      <IconButton icon="shield" title="Assign Inventory, POS & Front Desk Permissions" tone={e.canAccessInventory || e.canManageInventory || e.canSellInventory || e.canManageAppointments ? "emerald" : "slate"} onClick={() => setModal({ type: "sell", employee: e })} />
                      <IconButton icon="edit" title="Edit" onClick={() => setModal({ type: "edit", employee: e })} />
                      <IconButton icon="rupee" title="Update salary" tone="emerald" onClick={() => setModal({ type: "salary", employee: e })} />
                      <IconButton icon="key" title="Change password" tone="amber" onClick={() => setModal({ type: "password", employee: e })} />
                      <IconButton
                        icon="power"
                        title={e.isActive ? "Deactivate" : "Activate"}
                        tone={e.isActive ? "rose" : "emerald"}
                        onClick={() => setModal({ type: "toggle", employee: e })}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </Table>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
              <span>
                Showing {(data.page - 1) * data.limit + 1}–{Math.min(data.page * data.limit, data.total)} of {data.total}
              </span>
              <div className="flex items-center gap-1">
                <Button size="sm" variant="secondary" icon="chevronLeft" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Prev
                </Button>
                <span className="px-2 font-bold">
                  {page} / {totalPages}
                </span>
                <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>

      {modal?.type === "create" && <EmployeeFormModal open onClose={close} onSaved={() => reload({ silent: true })} />}
      {modal?.type === "edit" && <EmployeeFormModal open employee={modal.employee} onClose={close} onSaved={replaceRow} />}
      {modal?.type === "salary" && <SalaryModal open employee={modal.employee} onClose={close} onSaved={() => reload({ silent: true })} />}
      {modal?.type === "password" && <PasswordModal open employee={modal.employee} onClose={close} onSaved={replaceRow} />}
      {modal?.type === "toggle" && <ToggleActiveModal open employee={modal.employee} onClose={close} onSaved={replaceRow} />}
      {modal?.type === "sell" && <SellPermissionModal open employee={modal.employee} onClose={close} onSaved={replaceRow} />}
    </>
  );
}
