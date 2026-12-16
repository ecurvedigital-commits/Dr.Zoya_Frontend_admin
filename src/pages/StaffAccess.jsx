import { useState } from "react";
import { Link } from "react-router-dom";
import { employeesApi } from "../api/services";
import useAsync from "../hooks/useAsync";
import StatCard from "../components/StatCard";
import { Avatar } from "../components/Brand";
import Icon from "../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../components/Loader";
import { Button, Card, IconButton, Input, PageHeader, Pill, Select, Table } from "../components/ui";
import { StaffPermissionsModal } from "../components/employees/EmployeeModals";
import { useAuth, useToast } from "../context/contexts";

function PermissionToggle({ enabled, loading, labelOn, labelOff, tone = "emerald", onClick }) {
  const activeCls =
    tone === "indigo"
      ? "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
      : tone === "sky"
        ? "border-sky-300 bg-sky-50 text-sky-700 hover:bg-sky-100"
        : "border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100";

  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
        enabled ? activeCls : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50"
      }`}
    >
      <span className={`h-2 w-2 rounded-full ${enabled ? "bg-current" : "bg-slate-300"}`} />
      {loading ? "Saving..." : enabled ? labelOn : labelOff}
    </button>
  );
}

function getInventoryLevel(emp) {
  if (emp.canManageInventory) return "manager";
  if (emp.canAccessInventory) return "usage";
  return "off";
}

export default function StaffAccess() {
  const toast = useToast();
  const { branches = [] } = useAuth();
  const activeBranches = branches.filter((b) => b.isActive !== false);
  const [q, setQ] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [busyKey, setBusyKey] = useState("");
  const [editEmp, setEditEmp] = useState(null);

  const { data, loading, error, reload, setData } = useAsync(
    () => employeesApi.list({ status: "active", limit: 200 }),
    [],
  );

  const employees = data?.items || [];

  const filtered = employees.filter((e) => {
    if (q.trim()) {
      const needle = q.trim().toLowerCase();
      const hay = `${e.name} ${e.employeeId || ""} ${e.designation || ""}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    if (roleFilter === "inventory_any") return e.canAccessInventory || e.canManageInventory;
    if (roleFilter === "usage") return e.canAccessInventory && !e.canManageInventory;
    if (roleFilter === "manager") return e.canManageInventory;
    if (roleFilter === "pos") return e.canSellInventory;
    if (roleFilter === "appointments") return e.canManageAppointments;
    if (roleFilter === "patients") return e.canManagePatients;
    if (roleFilter === "none")
      return !e.canAccessInventory && !e.canManageInventory && !e.canSellInventory && !e.canManageAppointments && !e.canManagePatients;
    return true;
  });

  const changeInventoryLevel = async (emp, level) => {
    const key = `${emp.id}:inventory`;
    setBusyKey(key);
    try {
      const patch =
        level === "manager"
          ? { canAccessInventory: true, canManageInventory: true }
          : level === "usage"
            ? { canAccessInventory: true, canManageInventory: false }
            : { canAccessInventory: false, canManageInventory: false };
      const res = await employeesApi.update(emp.id, patch);
      setData((prev) =>
        prev ? { ...prev, items: prev.items.map((row) => (row.id === emp.id ? res.employee : row)) } : prev,
      );
      const label = level === "manager" ? "Manager" : level === "usage" ? "Usage Only" : "Off";
      toast.success(`${emp.name}: Inventory set to ${label}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyKey("");
    }
  };

  const toggleField = async (emp, field, label) => {
    const key = `${emp.id}:${field}`;
    setBusyKey(key);
    try {
      const next = !emp[field];
      const res = await employeesApi.update(emp.id, { [field]: next });
      setData((prev) =>
        prev ? { ...prev, items: prev.items.map((row) => (row.id === emp.id ? res.employee : row)) } : prev,
      );
      toast.success(`${emp.name}: ${label} ${next ? "Assigned" : "Unassigned"}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyKey("");
    }
  };

  const replaceRow = (updated) => {
    if (!updated) return;
    setData((prev) =>
      prev ? { ...prev, items: prev.items.map((row) => (row.id === updated.id ? updated : row)) } : prev,
    );
  };

  const changeBranches = async (emp, branchIds) => {
    if (!branchIds.length) return;
    const key = `${emp.id}:branch`;
    setBusyKey(key);
    try {
      const res = await employeesApi.update(emp.id, { branchIds });
      replaceRow(res.employee);
      const names = (res.employee?.branches || []).map((b) => b.name).join(", ") || res.employee?.branch?.name || "branch";
      toast.success(`${emp.name} assigned to ${names}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyKey("");
    }
  };

  const toggleEmployeeBranch = (emp, branchId) => {
    const current = emp.branches?.length
      ? emp.branches.map((b) => b.id)
      : emp.branch?.id
        ? [emp.branch.id]
        : [];
    const exists = current.includes(branchId);
    if (exists && current.length <= 1) {
      return toast.error("Employee must remain assigned to at least 1 branch.");
    }
    const next = exists ? current.filter((id) => id !== branchId) : [...current, branchId];
    changeBranches(emp, next);
  };

  const mgrCount = employees.filter((e) => e.canManageInventory).length;
  const usageCount = employees.filter((e) => e.canAccessInventory && !e.canManageInventory).length;
  const invTotal = mgrCount + usageCount;
  const posCount = employees.filter((e) => e.canSellInventory).length;
  const aptCount = employees.filter((e) => e.canManageAppointments).length;
  const patCount = employees.filter((e) => e.canManagePatients).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Access Control"
        title="Staff Portal Permissions"
        subtitle="Manage Inventory level, Product POS Sales, Front-Desk Appointments, and Patient Billing access per employee."
        actions={
          <Button variant="secondary" icon="refresh" onClick={() => reload()}>
            Refresh
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Employees"
          value={employees.length}
          icon="users"
          tone="slate"
          hint="All active staff have HRMS access"
        />
        <StatCard
          label="Inventory Assigned"
          value={invTotal}
          icon="box"
          tone="emerald"
          hint={`${mgrCount} Manager · ${usageCount} Usage Only`}
        />
        <StatCard
          label="POS Sellers"
          value={posCount}
          icon="cart"
          tone="indigo"
          hint="Sell Products & Dynamic UPI QR"
        />
        <StatCard
          label="Front Desk"
          value={aptCount}
          icon="calendar"
          tone="sky"
          hint="Appointments & consultation fees"
        />
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search employee name, ID, designation..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
              <option value="all">All Active Staff ({employees.length})</option>
              <option value="inventory_any">Inventory: Any ({invTotal})</option>
              <option value="manager">Inventory: Manager ({mgrCount})</option>
              <option value="usage">Inventory: Usage Only ({usageCount})</option>
              <option value="pos">POS Sellers ({posCount})</option>
              <option value="appointments">Front Desk ({aptCount})</option>
              <option value="patients">Patients &amp; Billing ({patCount})</option>
              <option value="none">HRMS Only (No Extra Modules)</option>
            </Select>
          </div>
        </div>

        <div className="mb-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 text-xs text-indigo-900 space-y-1">
          <p>
            <b>Inventory Levels:</b> <b>Off</b> = Hidden · <b>Usage Only</b> = View stock, log treatment usage &amp; report discrepancy ·{" "}
            <b>Manager</b> = Add/edit products &amp; categories, receive PO goods inward, transfer stock, quarantine batches.
          </p>
          <p>
            Supplier purchase prices, vendor payments, and manual stock adjustments remain <b>strictly Admin-only</b>.
          </p>
        </div>

        {loading && !data ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : error ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : !filtered.length ? (
          <EmptyState
            icon="shield"
            title="No matching employees"
            body="Try clearing your search or filter, or add active employees first."
          />
        ) : (
          <Table
            head={[
              "Employee",
              "Clinic Branches",
              "Inventory",
              "Sell Products (POS)",
              "Appointments & Desk",
              "Patients & Billing",
              { label: "Limits", className: "text-right" },
            ]}
          >
            {filtered.map((emp) => {
              const invLevel = getInventoryLevel(emp);
              const invToneCls =
                invLevel === "manager"
                  ? "border-amber-300 bg-amber-50 text-amber-800"
                  : invLevel === "usage"
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-white text-slate-600";

              return (
                <tr key={emp.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <Link to={`/admin/employees/${emp.id}`} className="flex items-center gap-3 group">
                      <Avatar name={emp.name} size={36} />
                      <div className="min-w-0">
                        <p className="truncate font-bold text-slate-800 group-hover:text-indigo-600">{emp.name}</p>
                        <p className="truncate text-xs text-slate-400">
                          {emp.employeeId}
                          {emp.designation ? ` · ${emp.designation}` : ""}
                        </p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1 max-w-[240px]">
                      {activeBranches.map((b) => {
                        const empIds = emp.branches?.length
                          ? emp.branches.map((x) => x.id)
                          : emp.branch?.id
                            ? [emp.branch.id]
                            : [];
                        const active = empIds.includes(b.id);
                        return (
                          <button
                            key={b.id}
                            type="button"
                            disabled={busyKey === `${emp.id}:branch`}
                            onClick={() => toggleEmployeeBranch(emp, b.id)}
                            title={active ? `Remove ${b.name}` : `Assign ${b.name}`}
                            className={`cursor-pointer rounded-lg border px-2 py-0.5 text-[11px] font-bold transition disabled:opacity-50 ${
                              active
                                ? "border-indigo-300 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                                : "border-slate-200 bg-white text-slate-400 hover:border-slate-300 hover:text-slate-600"
                            }`}
                          >
                            {active ? "✓ " : "+ "}
                            {b.name}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <select
                      disabled={busyKey === `${emp.id}:inventory`}
                      value={invLevel}
                      onChange={(e) => changeInventoryLevel(emp, e.target.value)}
                      className={`cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold outline-none transition disabled:opacity-50 ${invToneCls}`}
                    >
                      <option value="off">Off (No Access)</option>
                      <option value="usage">Usage Only</option>
                      <option value="manager">Manager</option>
                    </select>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PermissionToggle
                        enabled={emp.canSellInventory}
                        loading={busyKey === `${emp.id}:canSellInventory`}
                        labelOn="Assigned"
                        labelOff="Unassigned"
                        tone="indigo"
                        onClick={() => toggleField(emp, "canSellInventory", "POS Sales")}
                      />
                      {emp.canSellInventory && emp.maxSaleDiscountPercent != null && (
                        <Pill tone="amber">Cap {emp.maxSaleDiscountPercent}%</Pill>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PermissionToggle
                        enabled={emp.canManageAppointments}
                        loading={busyKey === `${emp.id}:canManageAppointments`}
                        labelOn="Assigned"
                        labelOff="Unassigned"
                        tone="sky"
                        onClick={() => toggleField(emp, "canManageAppointments", "Appointments")}
                      />
                      {emp.canManageAppointments && emp.maxAppointmentDiscountPercent != null && (
                        <Pill tone="amber">Cap {emp.maxAppointmentDiscountPercent}%</Pill>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <PermissionToggle
                      enabled={emp.canManagePatients}
                      loading={busyKey === `${emp.id}:canManagePatients`}
                      labelOn="Assigned"
                      labelOff="Unassigned"
                      tone="emerald"
                      onClick={() => toggleField(emp, "canManagePatients", "Patients & Billing")}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <IconButton
                      icon="sliders"
                      title="Edit discount limits & permissions"
                      onClick={() => setEditEmp(emp)}
                    />
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      {editEmp && (
        <StaffPermissionsModal
          open
          employee={editEmp}
          onClose={() => setEditEmp(null)}
          onSaved={replaceRow}
        />
      )}
    </div>
  );
}
