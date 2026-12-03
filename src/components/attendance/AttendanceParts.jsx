import { useState } from "react";
import { assetUrl } from "../../api/axios";
import { attendanceApi } from "../../api/services";
import { useToast } from "../../context/contexts";
import { clinicDateKey, fieldErrors, formatDate, formatMinutes, formatTime, toClinicHHmm, WEEKDAYS_SHORT, weekdayOf } from "../../utils/format";
import { statusMeta } from "../../utils/status";
import { Button, Dialog, Field, FormError, Input, Select, StatusBadge, Textarea } from "../ui";
import Icon from "../Icon";
import Modal from "../Modal";

const FINALIZED_MSG = "Payroll for this month is finalized. Reopen it in Payroll to make changes.";

/**
 * Add a missing day (record = null) or correct an existing record.
 * employees: [{ id, employeeId, name }] for the picker when adding; or pass `employee` to fix it.
 */
export function RecordModal({ open, onClose, onSaved, record, employee, employees = [], date }) {
  const isEdit = !!record;
  const toast = useToast();
  const [form, setForm] = useState({
    employeeId: employee?.employeeId || "",
    date: record?.date || date || clinicDateKey(),
    punchInAt: isEdit ? toClinicHHmm(record.punchInAt) : "10:00",
    punchOutAt: isEdit ? toClinicHHmm(record.punchOutAt) : "19:00",
    reason: "",
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (ev) => {
    ev.preventDefault();
    const v = {};
    if (!isEdit && !form.employeeId) v.employeeId = "Select an employee";
    if (!form.punchInAt) v.punchInAt = "Punch-in time is required";
    if (form.punchInAt && form.punchOutAt && form.punchOutAt <= form.punchInAt) v.punchOutAt = "Punch-out must be after punch-in";
    if (form.reason.trim().length < 3) v.reason = "Reason is required (3-300 characters)";
    if (!isEdit && form.date > clinicDateKey()) v.date = "Date cannot be in the future";
    setErrors(v);
    if (Object.keys(v).length) return;

    setSaving(true);
    setError(null);
    try {
      let res;
      if (isEdit) {
        res = await attendanceApi.update(record.id, {
          punchInAt: form.punchInAt,
          punchOutAt: form.punchOutAt || null,
          reason: form.reason.trim(),
        });
        toast.success("Attendance corrected");
      } else {
        res = await attendanceApi.create({
          employeeId: form.employeeId,
          date: form.date,
          punchInAt: form.punchInAt,
          ...(form.punchOutAt ? { punchOutAt: form.punchOutAt } : {}),
          reason: form.reason.trim(),
        });
        toast.success("Attendance added");
      }
      onSaved?.(res.record);
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(err.code === "PAYROLL_FINALIZED" ? FINALIZED_MSG : err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? "Correct attendance" : "Add attendance"}
      subtitle={
        isEdit
          ? `${employee?.name ? `${employee.name} · ` : ""}${formatDate(record.date, { weekday: "short" })} — status & worked time are recomputed`
          : "For a missed day (no selfie). Times are clinic time (IST)."
      }
      icon={isEdit ? "edit" : "plus"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="record-form" loading={saving} icon="check">
            {isEdit ? "Save correction" : "Add record"}
          </Button>
        </>
      }
    >
      <form id="record-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormError error={error} />
        {!isEdit && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Employee" error={errors.employeeId}>
              {employee ? (
                <Input value={`${employee.name} (${employee.employeeId})`} disabled />
              ) : (
                <Select value={form.employeeId} onChange={set("employeeId")}>
                  <option value="">Select…</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.employeeId}>
                      {e.name} ({e.employeeId})
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Date" error={errors.date}>
              <Input type="date" max={clinicDateKey()} value={form.date} onChange={set("date")} />
            </Field>
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Punch in" error={errors.punchInAt}>
            <Input type="time" value={form.punchInAt} onChange={set("punchInAt")} invalid={!!errors.punchInAt} />
          </Field>
          <Field label="Punch out" error={errors.punchOutAt} hint={isEdit ? "Clear it to remove the punch-out" : "Optional"}>
            <div className="flex gap-2">
              <Input type="time" value={form.punchOutAt} onChange={set("punchOutAt")} invalid={!!errors.punchOutAt} />
              {form.punchOutAt && (
                <Button variant="secondary" icon="x" title="Clear punch-out" onClick={() => setForm((f) => ({ ...f, punchOutAt: "" }))} />
              )}
            </div>
          </Field>
        </div>
        <Field label="Reason" error={errors.reason} hint="Saved with the record and in the audit log">
          <Textarea value={form.reason} onChange={set("reason")} maxLength={300} placeholder={isEdit ? "Forgot to punch out" : "Biometric issue"} />
        </Field>
      </form>
    </Dialog>
  );
}

/** Full-size selfie viewer. */
export function SelfieModal({ open, onClose, record, name }) {
  const [failed, setFailed] = useState(false);
  const src = assetUrl(record?.selfieUrl);
  return (
    <Modal open={open} onClose={onClose} maxWidth="max-w-md" label="Selfie">
      <div className="overflow-hidden rounded-3xl bg-slate-900 shadow-2xl">
        <div className="relative aspect-[3/4] bg-slate-800">
          {src && !failed ? (
            <img src={src} alt={`${name || "Employee"} punch-in selfie`} className="h-full w-full object-cover" onError={() => setFailed(true)} />
          ) : (
            <div className="grid h-full place-items-center text-sm text-slate-400">{src ? "Selfie could not be loaded (link may have expired — refresh the page)." : "No selfie (added manually)."}</div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-black/50 text-white backdrop-blur hover:bg-black/70"
            aria-label="Close"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>
        <div className="flex items-center justify-between px-5 py-4 text-white">
          <div>
            <p className="font-bold">{name}</p>
            <p className="text-xs text-slate-400">{record && formatDate(record.date, { weekday: "short" })}</p>
          </div>
          <div className="text-right text-sm">
            <p>In {formatTime(record?.punchInAt)}</p>
            {record?.isLate && <p className="text-xs font-bold text-amber-400">Late</p>}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/** Small selfie thumbnail button. */
export function SelfieThumb({ record, onClick }) {
  const [failed, setFailed] = useState(false);
  const src = assetUrl(record?.selfieUrl);
  if (!src) {
    return (
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-300" title="No selfie">
        <Icon name="image" className="h-4 w-4" />
      </span>
    );
  }
  return (
    <button type="button" onClick={onClick} className="h-10 w-10 cursor-pointer overflow-hidden rounded-xl ring-2 ring-white shadow transition hover:scale-110" title="View selfie">
      {failed ? (
        <span className="grid h-full w-full place-items-center bg-slate-100 text-slate-300">
          <Icon name="image" className="h-4 w-4" />
        </span>
      ) : (
        <img src={src} alt="Selfie" className="h-full w-full object-cover" onError={() => setFailed(true)} />
      )}
    </button>
  );
}

/** Month grid of Day objects (from /attendance/month). */
export function MonthCalendar({ days = [], onSelect, selected }) {
  if (!days.length) return null;
  const lead = weekdayOf(days[0].date);
  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {WEEKDAYS_SHORT.map((d) => (
          <div key={d} className="py-1">
            {d}
          </div>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1.5">
        {Array.from({ length: lead }).map((_, i) => (
          <div key={`lead-${i}`} />
        ))}
        {days.map((d) => {
          const m = statusMeta(d.status);
          const dayNum = Number(d.date.slice(8));
          const active = selected === d.date;
          return (
            <button
              key={d.date}
              type="button"
              onClick={() => onSelect?.(d)}
              title={`${formatDate(d.date)} · ${m.label}${d.record?.workedMinutes != null ? ` · ${formatMinutes(d.record.workedMinutes)}` : ""}`}
              className={`relative flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl text-xs font-bold transition hover:scale-105 ${m.cell} ${
                active ? "ring-2 ring-indigo-600 ring-offset-2" : ""
              }`}
            >
              <span className="text-sm leading-none">{dayNum}</span>
              {m.short && <span className="mt-0.5 text-[9px] opacity-90">{m.short}</span>}
              {d.record?.edited && <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-white/90 ring-1 ring-black/10" title="Edited by admin" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Inline details for one Day object, with admin actions. */
export function DayDetail({ day, onAdd, onEdit, onDelete, onSelfie }) {
  if (!day) return <p className="py-6 text-center text-sm text-slate-400">Select a day to see details.</p>;
  const r = day.record;
  const canAdd = !r && ["absent", "weekly_off", "pending"].includes(day.status);
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-extrabold text-slate-800">{formatDate(day.date, { weekday: "long" })}</p>
          <p className="text-xs text-slate-400">Pay weight: {day.weight ?? "not counted"}</p>
        </div>
        <StatusBadge status={day.status} />
      </div>
      {r ? (
        <>
          <div className="flex items-center gap-3">
            <SelfieThumb record={r} onClick={() => onSelfie?.(r)} />
            <div className="grid flex-1 grid-cols-3 gap-2 text-center">
              {[
                ["In", formatTime(r.punchInAt)],
                ["Out", r.punchOutAt ? formatTime(r.punchOutAt) : "—"],
                ["Worked", formatMinutes(r.workedMinutes)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-slate-50 px-2 py-2">
                  <p className="text-[10px] font-bold uppercase text-slate-400">{k}</p>
                  <p className="text-sm font-bold tabular-nums text-slate-800">{v}</p>
                </div>
              ))}
            </div>
          </div>
          {r.isLate && <p className="text-xs font-bold text-amber-600">Late punch-in</p>}
          {r.edited && (
            <p className="rounded-xl bg-indigo-50 px-3 py-2 text-xs text-indigo-700">
              Edited · “{r.edited.editReason}”
            </p>
          )}
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" icon="edit" onClick={() => onEdit?.(r)}>
              Correct
            </Button>
            <Button size="sm" variant="secondary" icon="trash" className="text-rose-600" onClick={() => onDelete?.(r)}>
              Delete
            </Button>
          </div>
        </>
      ) : canAdd ? (
        <Button size="sm" icon="plus" onClick={() => onAdd?.(day.date)}>
          Add attendance for this day
        </Button>
      ) : (
        <p className="text-xs text-slate-400">No record.</p>
      )}
    </div>
  );
}
