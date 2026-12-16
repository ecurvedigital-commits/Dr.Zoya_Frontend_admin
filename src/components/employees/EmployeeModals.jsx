import { useState } from "react";
import { employeesApi } from "../../api/services";
import { useAuth, useToast } from "../../context/contexts";
import { clinicDateKey, clinicYearMonth, compact, fieldErrors, formatMoney, pad, randomPassword } from "../../utils/format";
import { Button, Dialog, Field, FormError, Input, PasswordInput, Select, Textarea } from "../ui";
import Icon from "../Icon";

export function CopyButton({ value, label = "Copy" }) {
  const toast = useToast();
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          toast.success(`${label} copied`);
        } catch {
          toast.error("Could not copy");
        }
      }}
      className="grid h-7 w-7 cursor-pointer place-items-center rounded-lg text-slate-400 transition hover:bg-indigo-50 hover:text-indigo-600"
      title={`Copy ${label.toLowerCase()}`}
      aria-label={`Copy ${label.toLowerCase()}`}
    >
      <Icon name="copy" className="h-3.5 w-3.5" />
    </button>
  );
}

/** Shows the ID + password after create / password reset so the admin can share them. */
function CredentialsCard({ employee }) {
  const text = `Employee ID: ${employee.employeeId}\nPassword: ${employee.password}`;
  return (
    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-emerald-800">
        <Icon name="check" className="h-4 w-4" /> Share these login details with {employee.name}
      </p>
      <dl className="mt-3 space-y-2 text-sm">
        {[
          ["Employee ID", employee.employeeId],
          ["Password", employee.password],
        ].map(([k, v]) => (
          <div key={k} className="flex items-center justify-between rounded-xl bg-white px-3 py-2 ring-1 ring-emerald-100">
            <dt className="text-xs font-bold uppercase tracking-wider text-slate-400">{k}</dt>
            <dd className="flex items-center gap-1 font-mono font-bold text-slate-800">
              {v} <CopyButton value={v} label={k} />
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 flex justify-end">
        <CopyButton value={text} label="Login details" />
      </div>
    </div>
  );
}

const EMPTY = { name: "", employeeId: "", password: "", monthlySalary: "", joiningDate: "", designation: "", phone: "", email: "", branchIds: [] };

/** Create (employee = null) or edit an employee. */
export function EmployeeFormModal({ open, employee, onClose, onSaved }) {
  const isEdit = !!employee;
  const toast = useToast();
  const { branches = [], activeBranchId = "all" } = useAuth();
  const activeBranches = branches.filter((b) => b.isActive !== false);
  const defaultBranchId =
    (activeBranchId !== "all" ? activeBranchId : "") ||
    activeBranches.find((b) => b.isDefault)?.id ||
    activeBranches[0]?.id ||
    "";
  const initialBranchIds = isEdit
    ? employee.branches?.length
      ? employee.branches.map((b) => b.id)
      : employee.branch?.id
        ? [employee.branch.id]
        : defaultBranchId
          ? [defaultBranchId]
          : []
    : defaultBranchId
      ? [defaultBranchId]
      : [];
  const [form, setForm] = useState(() =>
    isEdit
      ? {
        ...EMPTY,
        name: employee.name || "",
        designation: employee.designation || "",
        phone: employee.phone || "",
        email: employee.email || "",
        joiningDate: employee.joiningDate || "",
        branchIds: initialBranchIds,
      }
      : { ...EMPTY, joiningDate: clinicDateKey(), branchIds: initialBranchIds },
  );
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggleBranch = (id) =>
    setForm((f) => {
      const exists = f.branchIds.includes(id);
      const next = exists ? f.branchIds.filter((x) => x !== id) : [...f.branchIds, id];
      return { ...f, branchIds: next };
    });

  const validate = () => {
    const e = {};
    const name = form.name.trim();
    if (name.length < 2 || name.length > 60) e.name = "Name must be 2-60 characters";
    if (!form.branchIds.length) e.branchIds = "Select at least one clinic branch";
    if (!isEdit) {
      if (form.employeeId && !/^[A-Za-z0-9-]{3,20}$/.test(form.employeeId.trim())) e.employeeId = 'Employee ID must be 3-20 letters, digits or "-"';
      if (form.password && form.password.length < 6) e.password = "Password must be at least 6 characters";
      const sal = Number(form.monthlySalary);
      if (form.monthlySalary === "" || Number.isNaN(sal)) e.monthlySalary = "Monthly salary is required";
      else if (sal < 0 || sal > 1000000) e.monthlySalary = "Monthly salary must be 0 - 10,00,000";
    }
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email.trim())) e.email = "Must be a valid email";
    return e;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    const v = validate();
    setErrors(v);
    if (Object.keys(v).length) return;
    setSaving(true);
    setError(null);
    try {
      if (isEdit) {
        const body = {
          name: form.name.trim(),
          designation: form.designation.trim() || null,
          phone: form.phone.trim() || null,
          email: form.email.trim() || null,
          ...(form.branchIds.length ? { branchIds: form.branchIds, branchId: form.branchIds[0] } : {}),
          ...(form.joiningDate ? { joiningDate: form.joiningDate } : {}),
        };
        const { employee: saved } = await employeesApi.update(employee.id, body);
        toast.success("Employee updated");
        onSaved?.(saved);
        onClose();
      } else {
        const body = compact({
          name: form.name.trim(),
          employeeId: form.employeeId.trim(),
          password: form.password,
          monthlySalary: Number(form.monthlySalary),
          joiningDate: form.joiningDate,
          designation: form.designation.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          branchId: form.branchIds[0],
        });
        if (form.branchIds.length) body.branchIds = form.branchIds;
        const { employee: saved } = await employeesApi.create(body);
        toast.success(`${saved.name} added as ${saved.employeeId}`);
        setCreated(saved);
        onSaved?.(saved);
      }
    } catch (err) {
      setErrors(fieldErrors(err));
      const map = { EMPLOYEE_ID_TAKEN: { employeeId: err.message }, EMAIL_TAKEN: { email: err.message } };
      if (map[err.code]) setErrors(map[err.code]);
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (created) {
    return (
      <Dialog open={open} onClose={onClose} title="Employee created" icon="check" footer={<Button onClick={onClose}>Done</Button>}>
        <CredentialsCard employee={created} />
        <p className="mt-3 text-xs text-slate-500">
          Salary {formatMoney(created.monthlySalary)} / month from {created.joiningDate}. You can always see the password again in the Employees table.
        </p>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${employee.name}` : "Add employee"}
      subtitle={isEdit ? `${employee.employeeId} · salary & password have their own actions` : "Leave Employee ID / password empty to auto-generate"}
      icon={isEdit ? "edit" : "plus"}
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="employee-form" loading={saving} icon="check">
            {isEdit ? "Save changes" : "Create employee"}
          </Button>
        </>
      }
    >
      <form id="employee-form" onSubmit={submit} noValidate>
        <FormError error={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Full name *" error={errors.name} className="sm:col-span-2">
            <Input value={form.name} onChange={set("name")} placeholder="Sana Khan" invalid={!!errors.name} autoFocus />
          </Field>
          {!isEdit && (
            <>
              <Field label="Employee ID" error={errors.employeeId} hint="Auto: prefix + next number (e.g. DNA-1003)">
                <Input value={form.employeeId} onChange={set("employeeId")} placeholder="Auto-generate" invalid={!!errors.employeeId} />
              </Field>
              <Field label="Password" error={errors.password} hint="Min 6 chars · empty = auto 8-char password">
                <div className="flex gap-2">
                  <div className="flex-1">
                    <PasswordInput value={form.password} onChange={set("password")} placeholder="Auto-generate" autoComplete="new-password" invalid={!!errors.password} />
                  </div>
                  <Button variant="secondary" icon="refresh" title="Generate" onClick={() => setForm((f) => ({ ...f, password: randomPassword() }))} />
                </div>
              </Field>
              <Field label="Monthly salary (₹) *" error={errors.monthlySalary}>
                <Input type="number" min="0" max="1000000" step="1" value={form.monthlySalary} onChange={set("monthlySalary")} placeholder="26000" invalid={!!errors.monthlySalary} />
              </Field>
            </>
          )}
          <Field label="Joining date" error={errors.joiningDate} hint={isEdit ? undefined : "Default: today"}>
            <Input type="date" value={form.joiningDate} onChange={set("joiningDate")} invalid={!!errors.joiningDate} />
          </Field>
          <Field label="Designation" error={errors.designation}>
            <Input value={form.designation} onChange={set("designation")} placeholder="Skin Therapist" />
          </Field>
          <Field label="Phone" error={errors.phone}>
            <Input type="tel" value={form.phone} onChange={set("phone")} placeholder="98XXXXXXXX" />
          </Field>
          <Field label="Email" error={errors.email}>
            <Input type="email" value={form.email} onChange={set("email")} placeholder="optional" invalid={!!errors.email} />
          </Field>
          <Field
            label="Assigned Clinic Branches *"
            error={errors.branchIds}
            hint="Select one or more branches. First selected is default primary branch."
            className="sm:col-span-2"
          >
            <div className="flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-2.5">
              {activeBranches.map((b, idx) => {
                const checked = form.branchIds.includes(b.id);
                const isPrimary = form.branchIds[0] === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => toggleBranch(b.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      checked
                        ? "border-indigo-400 bg-indigo-50 text-indigo-800 shadow-xs"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    <span
                      className={`grid h-4 w-4 place-items-center rounded text-[10px] font-black ${
                        checked ? "bg-indigo-600 text-white" : "border border-slate-300 bg-white"
                      }`}
                    >
                      {checked ? "✓" : ""}
                    </span>
                    <span>
                      {b.name}
                      {b.city ? ` (${b.city})` : ""}
                    </span>
                    {isPrimary && (
                      <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                        Primary
                      </span>
                    )}
                    {!isPrimary && idx >= 0 && null}
                  </button>
                );
              })}
            </div>
          </Field>
        </div>
      </form>
    </Dialog>
  );
}

/** Add a salary revision. */
export function SalaryModal({ open, employee, onClose, onSaved }) {
  const toast = useToast();
  const { year, month } = clinicYearMonth();
  const [form, setForm] = useState({ monthlySalary: String(employee?.monthlySalary ?? ""), effectiveFrom: `${year}-${pad(month)}-01`, note: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (ev) => {
    ev.preventDefault();
    const sal = Number(form.monthlySalary);
    if (form.monthlySalary === "" || Number.isNaN(sal) || sal < 0 || sal > 1000000) {
      return setErrors({ monthlySalary: "Enter a salary between 0 and 10,00,000" });
    }
    setSaving(true);
    setErrors({});
    setError(null);
    try {
      const res = await employeesApi.updateSalary(employee.id, compact({ monthlySalary: sal, effectiveFrom: form.effectiveFrom, note: form.note.trim() }));
      toast.success(`Salary set to ${formatMoney(res.revision.amount)} from ${res.revision.effectiveFrom}`);
      onSaved?.(res.employee, res.revision);
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(err.code === "PAYROLL_FINALIZED" ? "That month's payroll is finalized. Choose a later date or reopen the month first." : err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Update salary"
      subtitle={`${employee.name} · current ${formatMoney(employee.monthlySalary)} / month`}
      icon="rupee"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="salary-form" loading={saving} icon="check">
            Save revision
          </Button>
        </>
      }
    >
      <form id="salary-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormError error={error} />
        <Field label="New monthly salary (₹)" error={errors.monthlySalary}>
          <Input type="number" min="0" max="1000000" value={form.monthlySalary} onChange={set("monthlySalary")} invalid={!!errors.monthlySalary} autoFocus />
        </Field>
        <Field label="Effective from" error={errors.effectiveFrom} hint="Each day uses the salary active on that day, so a mid-month change is paid pro rata. Same date replaces the old revision.">
          <Input type="date" value={form.effectiveFrom} onChange={set("effectiveFrom")} />
        </Field>
        <Field label="Note" error={errors.note}>
          <Input value={form.note} onChange={set("note")} placeholder="Annual increment" />
        </Field>
      </form>
    </Dialog>
  );
}

/** Set a new password (logs the employee out everywhere). */
export function PasswordModal({ open, employee, onClose, onSaved }) {
  const toast = useToast();
  const [pwd, setPwd] = useState("");
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null);

  const submit = async (ev) => {
    ev.preventDefault();
    if (pwd.length < 6) return setError("Password must be at least 6 characters.");
    setSaving(true);
    setError(null);
    try {
      const { employee: saved } = await employeesApi.updatePassword(employee.id, pwd);
      toast.success("Password updated · employee logged out on all devices");
      setDone(saved);
      onSaved?.(saved);
    } catch (err) {
      setError(fieldErrors(err).newPassword || err.message);
    } finally {
      setSaving(false);
    }
  };

  if (done) {
    return (
      <Dialog open={open} onClose={onClose} title="Password updated" icon="check" footer={<Button onClick={onClose}>Done</Button>}>
        <CredentialsCard employee={done} />
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Change password"
      subtitle={`${employee.name} (${employee.employeeId}) will be logged out on every device.`}
      icon="key"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="pwd-form" loading={saving} icon="check">
            Update password
          </Button>
        </>
      }
    >
      <form id="pwd-form" onSubmit={submit} noValidate>
        <FormError error={error} />
        <Field label="New password" hint="Min 6 characters">
          <div className="flex gap-2">
            <div className="flex-1">
              <PasswordInput value={pwd} onChange={(e) => setPwd(e.target.value)} autoComplete="new-password" autoFocus />
            </div>
            <Button variant="secondary" icon="refresh" onClick={() => setPwd(randomPassword())}>
              Generate
            </Button>
          </div>
        </Field>
      </form>
    </Dialog>
  );
}

/** Activate / deactivate confirmation. */
export function ToggleActiveModal({ open, employee, onClose, onSaved }) {
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const deactivate = employee.isActive;

  const confirm = async () => {
    setSaving(true);
    setError(null);
    try {
      const { employee: saved } = await employeesApi.setActive(employee.id, !deactivate);
      toast.success(deactivate ? `${employee.name} deactivated` : `${employee.name} activated`);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={deactivate ? "Deactivate employee?" : "Activate employee?"}
      icon="power"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={deactivate ? "danger" : "success"} loading={saving} icon="power" onClick={confirm}>
            {deactivate ? "Deactivate" : "Activate"}
          </Button>
        </>
      }
    >
      <FormError error={error} />
      <p className="text-sm text-slate-600">
        {deactivate ? (
          <>
            <b>{employee.name}</b> will be logged out immediately and won't be able to log in. Their history and payroll are kept — employees are never deleted.
          </>
        ) : (
          <>
            <b>{employee.name}</b> will be able to log in and punch attendance again.
          </>
        )}
      </p>
    </Dialog>
  );
}

/** Small textarea-reason dialog reused for destructive actions. */
export function ReasonDialog({ open, onClose, title, description, confirmLabel = "Confirm", variant = "danger", icon = "alert", onConfirm }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (reason.trim().length < 3) return setError("Please enter a reason (at least 3 characters).");
    setSaving(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
      onClose();
    } catch (err) {
      setError(fieldErrors(err).reason || err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      icon={icon}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={variant} loading={saving} onClick={submit}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <FormError error={error} />
      {description && <div className="mb-4 text-sm text-slate-600">{description}</div>}
      <Field label="Reason (saved in the audit log)">
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} autoFocus />
      </Field>
    </Dialog>
  );
}

/** Assign or unassign inventory, product selling & front-desk appointment permissions + optional discount caps. */
export function StaffPermissionsModal({ open = true, employee, onClose, onSaved }) {
  const toast = useToast();
  const { branches = [] } = useAuth();
  const activeBranches = branches.filter((b) => b.isActive !== false);
  const [branchIds, setBranchIds] = useState(() =>
    employee?.branches?.length
      ? employee.branches.map((b) => b.id)
      : employee?.branch?.id
        ? [employee.branch.id]
        : [],
  );
  const [inventoryLevel, setInventoryLevel] = useState(
    employee?.canManageInventory ? "manager" : employee?.canAccessInventory ? "usage" : "off",
  );
  const [canSell, setCanSell] = useState(Boolean(employee?.canSellInventory));
  const [maxSaleDiscount, setMaxSaleDiscount] = useState(
    employee?.maxSaleDiscountPercent != null ? String(employee.maxSaleDiscountPercent) : "",
  );
  const [canAppointments, setCanAppointments] = useState(Boolean(employee?.canManageAppointments));
  const [maxApptDiscount, setMaxApptDiscount] = useState(
    employee?.maxAppointmentDiscountPercent != null ? String(employee.maxAppointmentDiscountPercent) : "",
  );
  const [canPatients, setCanPatients] = useState(Boolean(employee?.canManagePatients));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const validPct = (val) => {
    if (val.trim() === "") return true;
    const n = Number(val);
    return !Number.isNaN(n) && n >= 0 && n <= 100;
  };

  const toggleBranchPerm = (id) => {
    setBranchIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!branchIds.length) {
      return setError("Select at least one clinic branch.");
    }
    if (!validPct(maxSaleDiscount) || !validPct(maxApptDiscount)) {
      return setError("Discount limits must be between 0 and 100.");
    }
    setSaving(true);
    setError(null);
    try {
      const { employee: saved } = await employeesApi.update(employee.id, {
        branchIds,
        canAccessInventory: inventoryLevel === "usage" || inventoryLevel === "manager",
        canManageInventory: inventoryLevel === "manager",
        canSellInventory: canSell,
        maxSaleDiscountPercent: maxSaleDiscount.trim() === "" ? null : Number(maxSaleDiscount),
        canManageAppointments: canAppointments,
        maxAppointmentDiscountPercent: maxApptDiscount.trim() === "" ? null : Number(maxApptDiscount),
        canManagePatients: canPatients,
      });
      toast.success(`Portal permissions updated for ${employee.name}`);
      onSaved?.(saved);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Staff Portal Permissions"
      subtitle={`${employee.name} (${employee.employeeId})`}
      icon="shield"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="sell-perm-form" loading={saving} icon="check">Save Permissions</Button>
        </>
      }
    >
      <form id="sell-perm-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormError error={error} />

        {activeBranches.length > 0 && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
              Assigned Clinic Branches ({branchIds.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {activeBranches.map((b) => {
                const checked = branchIds.includes(b.id);
                const isPrimary = branchIds[0] === b.id;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => toggleBranchPerm(b.id)}
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                      checked
                        ? "border-indigo-400 bg-indigo-50 text-indigo-800"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                    }`}
                  >
                    <span>{checked ? "✓" : "+"}</span>
                    <span>{b.name}</span>
                    {isPrimary && (
                      <span className="rounded bg-indigo-600 px-1 py-0.5 text-[9px] text-white">Primary</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-2">
          <Field
            label="Inventory Access Level"
            hint={
              inventoryLevel === "manager"
                ? "Manager: Add/edit products & categories, receive PO goods inward, transfer stock, quarantine batches, consume & report discrepancy."
                : inventoryLevel === "usage"
                  ? "Usage Only: View live stock & expiry alerts, log clinic consumption & report discrepancies."
                  : "Off: Inventory tab is hidden in their Employee Portal."
            }
          >
            <Select value={inventoryLevel} onChange={(e) => setInventoryLevel(e.target.value)}>
              <option value="off">Off (No Access)</option>
              <option value="usage">Usage Only (View &amp; Consume)</option>
              <option value="manager">Manager (Store Keeper)</option>
            </Select>
          </Field>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-slate-800">Inventory Product Sales (POS)</p>
              <p className="text-xs text-slate-500">Shows Sell Products &amp; Dynamic UPI QR checkout in their portal.</p>
            </div>
            <input
              type="checkbox"
              checked={canSell}
              onChange={(e) => setCanSell(e.target.checked)}
              className="h-5 w-5 cursor-pointer rounded border-slate-300 text-indigo-600"
            />
          </label>
          {canSell && (
            <Field label="Product Sale Max Discount Override (%)" hint="Blank = clinic default in Settings">
              <Input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={maxSaleDiscount}
                onChange={(e) => setMaxSaleDiscount(e.target.value)}
                placeholder="Use clinic default"
              />
            </Field>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-slate-800">Front-Desk Appointments &amp; Payments</p>
              <p className="text-xs text-slate-500">Shows Appointments booking &amp; fee collection in their portal.</p>
            </div>
            <input
              type="checkbox"
              checked={canAppointments}
              onChange={(e) => setCanAppointments(e.target.checked)}
              className="h-5 w-5 cursor-pointer rounded border-slate-300 text-indigo-600"
            />
          </label>
          {canAppointments && (
            <Field label="Appointment Max Discount Override (%)" hint="Blank = clinic default in Settings">
              <Input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={maxApptDiscount}
                onChange={(e) => setMaxApptDiscount(e.target.value)}
                placeholder="Use clinic default"
              />
            </Field>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
          <label className="flex cursor-pointer items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-slate-800">Patients Directory &amp; Phase Billing</p>
              <p className="text-xs text-slate-500">Shows Patients directory, profile tabs, &amp; partial-payment invoice collection.</p>
            </div>
            <input
              type="checkbox"
              checked={canPatients}
              onChange={(e) => setCanPatients(e.target.checked)}
              className="h-5 w-5 cursor-pointer rounded border-slate-300 text-indigo-600"
            />
          </label>
        </div>
      </form>
    </Dialog>
  );
}

export const SellPermissionModal = StaffPermissionsModal;
