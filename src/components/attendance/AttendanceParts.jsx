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

function LocationSummary({ loc, dark = false }) {
  if (!loc) {
    return <span className={`text-[11px] ${dark ? "text-slate-400" : "text-slate-400"}`}>Location not recorded</span>;
  }
  const hasCoords = loc.lat != null && loc.lng != null;
  const label =
    loc.address ||
    (hasCoords ? `${Number(loc.lat).toFixed(5)}, ${Number(loc.lng).toFixed(5)}` : null) ||
    (loc.status === "denied" ? "Permission denied" : "Location unavailable");

  const mapHref = hasCoords ? `https://www.google.com/maps?q=${loc.lat},${loc.lng}` : null;

  return (
    <div className="space-y-1">
      <div className={`flex items-start gap-1.5 text-xs ${dark ? "text-slate-200" : "text-slate-600"}`}>
        <Icon name="mapPin" className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${hasCoords ? "text-emerald-400" : "text-amber-400"}`} />
        <span className="leading-snug">{label}</span>
      </div>
      {hasCoords && (
        <div className="flex flex-wrap items-center gap-2 pl-5 text-[11px]">
          <span className={dark ? "text-slate-400 font-mono" : "text-slate-400 font-mono"}>
            {Number(loc.lat).toFixed(5)}, {Number(loc.lng).toFixed(5)}
            {loc.accuracy ? ` (±${loc.accuracy}m)` : ""}
          </span>
          <a
            href={mapHref}
            target="_blank"
            rel="noopener noreferrer"
            className={`font-bold underline ${dark ? "text-sky-300 hover:text-sky-200" : "text-indigo-600 hover:text-indigo-700"}`}
          >
            Open Map ↗
          </a>
        </div>
      )}
    </div>
  );
}

function SelfieCard({ title, timeLabel, url, location, badgeText, emptyText }) {
  const [failed, setFailed] = useState(false);
  const src = assetUrl(url);
  return (
    <div className="overflow-hidden rounded-2xl bg-slate-800/80 border border-slate-700/80 flex flex-col">
      <div className="relative aspect-[3/4] bg-slate-800">
        {src && !failed ? (
          <img src={src} alt={title} className="h-full w-full object-cover" onError={() => setFailed(true)} />
        ) : (
          <div className="grid h-full place-items-center px-4 text-center text-xs text-slate-400">
            {src ? "Selfie could not be loaded (refresh page to retry)." : emptyText}
          </div>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
          {title} · {timeLabel}
        </span>
        {badgeText && (
          <span className="absolute right-3 top-3 rounded-full bg-amber-500/90 px-2.5 py-1 text-[11px] font-bold text-slate-950">
            {badgeText}
          </span>
        )}
      </div>
      <div className="p-3.5 bg-slate-900/90 border-t border-slate-800">
        <LocationSummary loc={location} dark />
      </div>
    </div>
  );
}

/** Full-size selfie & location viewer for all Punch In / Punch Out sessions. */
export function SelfieModal({ open, onClose, record, name }) {
  const sessions =
    record?.sessions?.length > 0
      ? record.sessions
      : record
        ? [
            {
              id: record.id,
              sessionNumber: 1,
              punchInAt: record.punchInAt,
              punchOutAt: record.punchOutAt,
              selfieUrl: record.selfieUrl,
              outSelfieUrl: record.outSelfieUrl,
              inLocation: record.inLocation,
              outLocation: record.outLocation,
            },
          ]
        : [];
  const hasMultiple = sessions.length > 1;
  const hasOutAnywhere = sessions.some((s) => Boolean(s.outSelfieUrl || s.punchOutAt || s.outLocation));

  return (
    <Modal open={open} onClose={onClose} maxWidth={hasOutAnywhere || hasMultiple ? "max-w-2xl" : "max-w-md"} label="Attendance Selfies & Location">
      <div className="max-h-[85vh] overflow-y-auto rounded-3xl bg-slate-900 p-4 sm:p-5 text-white shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-base font-extrabold">{name}</p>
            <p className="text-xs text-slate-400">
              {record && formatDate(record.date, { weekday: "long" })}
              {record?.workedMinutes != null ? ` · Total ${formatMinutes(record.workedMinutes)}` : ""}
              {hasMultiple ? ` · ${sessions.length} login sessions` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-full bg-white/10 text-white hover:bg-white/20"
            aria-label="Close"
          >
            <Icon name="x" className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5">
          {sessions.map((s, idx) => {
            const showOut = Boolean(s.outSelfieUrl || s.punchOutAt || s.outLocation);
            return (
              <div key={s.id || idx} className="space-y-2.5">
                {hasMultiple && (
                  <div className="flex items-center justify-between border-b border-slate-800 pb-1.5 text-xs">
                    <span className="font-bold text-sky-300">
                      Session #{s.sessionNumber || idx + 1} {idx > 0 ? "· Re-Login" : "· Initial Login"}
                    </span>
                    {s.workedMinutes != null && (
                      <span className="text-slate-400">{formatMinutes(s.workedMinutes)}</span>
                    )}
                  </div>
                )}
                <div className={`grid gap-4 ${showOut ? "sm:grid-cols-2" : "grid-cols-1"}`}>
                  <SelfieCard
                    title="Punch In"
                    timeLabel={s.punchInAt ? formatTime(s.punchInAt) : "—"}
                    url={s.selfieUrl}
                    location={s.inLocation}
                    badgeText={idx === 0 && record?.isLate ? "Late" : idx > 0 ? "Re-login" : null}
                    emptyText="No punch-in selfie (added manually)."
                  />
                  {showOut && (
                    <SelfieCard
                      title="Punch Out"
                      timeLabel={s.punchOutAt ? formatTime(s.punchOutAt) : "—"}
                      url={s.outSelfieUrl}
                      location={s.outLocation}
                      emptyText="No punch-out selfie recorded."
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}

function SingleThumb({ url, label, onClick }) {
  const [failed, setFailed] = useState(false);
  const src = assetUrl(url);
  if (!src) return null;
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative h-10 w-10 cursor-pointer overflow-hidden rounded-xl ring-2 ring-white shadow transition hover:scale-110"
      title={`View ${label} selfie & location`}
    >
      {failed ? (
        <span className="grid h-full w-full place-items-center bg-slate-100 text-slate-300">
          <Icon name="image" className="h-4 w-4" />
        </span>
      ) : (
        <img src={src} alt={`${label} selfie`} className="h-full w-full object-cover" onError={() => setFailed(true)} />
      )}
      <span className="absolute inset-x-0 bottom-0 bg-black/60 text-center text-[9px] font-bold uppercase text-white leading-tight">
        {label}
      </span>
    </button>
  );
}

/** Small selfie thumbnail button(s) for Punch In & Punch Out. */
export function SelfieThumb({ record, onClick }) {
  const hasIn = Boolean(record?.selfieUrl);
  const hasOut = Boolean(record?.outSelfieUrl);
  if (!hasIn && !hasOut) {
    return (
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-300" title="No selfie">
        <Icon name="image" className="h-4 w-4" />
      </span>
    );
  }
  return (
    <div className="flex items-center gap-1.5">
      {hasIn && <SingleThumb url={record.selfieUrl} label="In" onClick={onClick} />}
      {hasOut && <SingleThumb url={record.outSelfieUrl} label="Out" onClick={onClick} />}
    </div>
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
          {(r.sessions?.length || 0) > 1 && (
            <div className="space-y-1.5 rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs">
              <p className="text-[10px] font-bold uppercase text-sky-700">
                Login Sessions ({r.sessions.length})
              </p>
              {r.sessions.map((s, i) => (
                <div key={s.id || i} className="flex flex-wrap items-center justify-between gap-2 text-slate-700">
                  <span>
                    <b>#{s.sessionNumber || i + 1}{i > 0 ? " (Re-login)" : ""}:</b> {formatTime(s.punchInAt)} →{" "}
                    {s.punchOutAt ? formatTime(s.punchOutAt) : "Active"}
                  </span>
                  {s.inLocation?.address && <span className="text-[11px] text-slate-500 truncate max-w-[160px]">📍 {s.inLocation.address}</span>}
                </div>
              ))}
            </div>
          )}
          {(r.inLocation || r.outLocation) && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              {r.inLocation && (
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400 mb-0.5">Punch-In Location</p>
                  <LocationSummary loc={r.inLocation} />
                </div>
              )}
              {r.outLocation && (
                <div className={r.inLocation ? "border-t border-slate-200 pt-2" : ""}>
                  <p className="text-[10px] font-bold uppercase text-slate-400 mb-0.5">Punch-Out Location</p>
                  <LocationSummary loc={r.outLocation} />
                </div>
              )}
            </div>
          )}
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
