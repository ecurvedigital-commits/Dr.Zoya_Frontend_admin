import { useState } from "react";
import { settingsApi } from "../api/services";
import useAsync from "../hooks/useAsync";
import { ErrorState, Spinner } from "../components/Loader";
import { Button, Card, Field, FormError, Input, PageHeader } from "../components/ui";
import { useToast } from "../context/contexts";
import { fieldErrors, formatMinutes, WEEKDAYS_SHORT } from "../utils/format";
import { statusMeta } from "../utils/status";

const WEIGHT_KEYS = ["full_day", "short_leave", "half_day", "absent", "weekly_off", "missed_punch"];
const NUM_FIELDS = ["breakMinutes", "fullDayMinutes", "shortLeaveMinutes", "halfDayMinutes"];

function toForm(s) {
  return {
    clinicName: s.clinicName ?? "",
    shiftStart: s.shiftStart ?? "",
    shiftEnd: s.shiftEnd ?? "",
    breakMinutes: String(s.breakMinutes ?? ""),
    lateAfter: s.lateAfter ?? "",
    weeklyOff: s.weeklyOff ?? [],
    fullDayMinutes: String(s.fullDayMinutes ?? ""),
    shortLeaveMinutes: String(s.shortLeaveMinutes ?? ""),
    halfDayMinutes: String(s.halfDayMinutes ?? ""),
    payWeights: Object.fromEntries(WEIGHT_KEYS.map((k) => [k, String(s.payWeights?.[k] ?? "")])),
    employeeIdPrefix: s.employeeIdPrefix ?? "",
  };
}

function validate(f) {
  const e = {};
  const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
  ["shiftStart", "shiftEnd", "lateAfter"].forEach((k) => {
    if (!hhmm.test(f[k])) e[k] = "Use HH:mm";
  });
  if (!e.shiftStart && !e.shiftEnd && f.shiftEnd <= f.shiftStart) e.shiftEnd = "Shift end must be after shift start";
  NUM_FIELDS.forEach((k) => {
    const n = Number(f[k]);
    if (f[k] === "" || !Number.isInteger(n) || n < 0) e[k] = "Whole minutes, 0 or more";
  });
  const full = Number(f.fullDayMinutes), sl = Number(f.shortLeaveMinutes), hd = Number(f.halfDayMinutes);
  if (!e.fullDayMinutes && !e.shortLeaveMinutes && !(full > sl)) e.fullDayMinutes = "Must be greater than short-leave minutes";
  if (!e.shortLeaveMinutes && !e.halfDayMinutes && !(sl >= hd)) e.shortLeaveMinutes = "Must be ≥ half-day minutes";
  if (!e.halfDayMinutes && !(hd > 0)) e.halfDayMinutes = "Must be greater than 0";
  WEIGHT_KEYS.forEach((k) => {
    const n = Number(f.payWeights[k]);
    if (f.payWeights[k] === "" || Number.isNaN(n) || n < 0 || n > 1) e[`payWeights.${k}`] = "0 – 1";
  });
  if (f.employeeIdPrefix.length > 10) e.employeeIdPrefix = "Up to 10 characters";
  if (f.clinicName.trim().length < 2) e.clinicName = "Clinic name is required";
  return e;
}

export default function Settings() {
  const toast = useToast();
  const { data, error, loading, reload, setData } = useAsync(() => settingsApi.get(), []);
  const [draft, setDraft] = useState(null); // null = no unsaved edits
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [saving, setSaving] = useState(false);

  if (loading && !data) return <Spinner label="Loading settings…" />;
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;
  const form = draft ?? toForm(data);
  const setForm = (fn) => setDraft((d) => fn(d ?? toForm(data)));

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setWeight = (k) => (e) => setForm((f) => ({ ...f, payWeights: { ...f.payWeights, [k]: e.target.value } }));
  const toggleDay = (d) =>
    setForm((f) => ({ ...f, weeklyOff: f.weeklyOff.includes(d) ? f.weeklyOff.filter((x) => x !== d) : [...f.weeklyOff, d].sort() }));
  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(data));

  const submit = async (ev) => {
    ev.preventDefault();
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length) return setFormError("Please fix the highlighted fields.");
    setSaving(true);
    setFormError(null);
    try {
      const saved = await settingsApi.update({
        clinicName: form.clinicName.trim(),
        shiftStart: form.shiftStart,
        shiftEnd: form.shiftEnd,
        breakMinutes: Number(form.breakMinutes),
        lateAfter: form.lateAfter,
        weeklyOff: form.weeklyOff,
        fullDayMinutes: Number(form.fullDayMinutes),
        shortLeaveMinutes: Number(form.shortLeaveMinutes),
        halfDayMinutes: Number(form.halfDayMinutes),
        payWeights: Object.fromEntries(WEIGHT_KEYS.map((k) => [k, Number(form.payWeights[k])])),
        employeeIdPrefix: form.employeeIdPrefix,
      });
      setData(saved);
      setDraft(null);
      toast.success("Settings saved");
    } catch (err) {
      setErrors(fieldErrors(err));
      setFormError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const minField = (k, label) => (
    <Field label={label} error={errors[k]} hint={!errors[k] && form[k] !== "" ? `= ${formatMinutes(Number(form[k]))}` : undefined}>
      <Input type="number" min="0" step="1" value={form[k]} onChange={set(k)} invalid={!!errors[k]} />
    </Field>
  );

  return (
    <form onSubmit={submit} noValidate>
      <PageHeader
        title="Settings"
        subtitle="Clinic rules: shift timings, day-status thresholds and pay weights"
        actions={
          <>
            <Button variant="secondary" disabled={!dirty || saving} onClick={() => { setDraft(null); setErrors({}); setFormError(null); }}>
              Discard
            </Button>
            <Button type="submit" icon="check" loading={saving} disabled={!dirty}>
              Save settings
            </Button>
          </>
        }
      />
      <FormError error={formError} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Clinic" subtitle={`Timezone: ${data.timezone}`}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Clinic name" error={errors.clinicName} className="sm:col-span-2">
              <Input value={form.clinicName} onChange={set("clinicName")} invalid={!!errors.clinicName} />
            </Field>
            <Field label="Employee ID prefix" error={errors.employeeIdPrefix} hint="Used for auto IDs, e.g. DNA-1003">
              <Input value={form.employeeIdPrefix} onChange={set("employeeIdPrefix")} maxLength={10} invalid={!!errors.employeeIdPrefix} />
            </Field>
          </div>
        </Card>

        <Card title="Shift" subtitle="Late is information only — it does not affect pay">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Shift start" error={errors.shiftStart}>
              <Input type="time" value={form.shiftStart} onChange={set("shiftStart")} invalid={!!errors.shiftStart} />
            </Field>
            <Field label="Shift end" error={errors.shiftEnd}>
              <Input type="time" value={form.shiftEnd} onChange={set("shiftEnd")} invalid={!!errors.shiftEnd} />
            </Field>
            <Field label="Late after" error={errors.lateAfter}>
              <Input type="time" value={form.lateAfter} onChange={set("lateAfter")} invalid={!!errors.lateAfter} />
            </Field>
            {minField("breakMinutes", "Break (minutes)")}
            <div className="sm:col-span-2">
              <span className="mb-1.5 block text-xs font-bold text-slate-600">Weekly off</span>
              <div className="flex flex-wrap gap-2">
                {WEEKDAYS_SHORT.map((d, i) => {
                  const on = form.weeklyOff.includes(i);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => toggleDay(i)}
                      className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                        on ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/30" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>

        <Card title="Day status thresholds" subtitle="Worked minutes needed for each status · applies to punch-outs after saving">
          <div className="grid gap-4 sm:grid-cols-3">
            {minField("fullDayMinutes", "Full day ≥")}
            {minField("shortLeaveMinutes", "Short leave ≥")}
            {minField("halfDayMinutes", "Half day ≥")}
          </div>
          <p className="mt-4 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
            Below half-day minutes = Absent. Rule: full day &gt; short leave ≥ half day &gt; 0. To merge Half Day into Short Leave, set both to the same value.
          </p>
        </Card>

        <Card title="Pay weights" subtitle="Share of the daily rate paid for each status (0 – 1)">
          <div className="grid gap-4 sm:grid-cols-3">
            {WEIGHT_KEYS.map((k) => (
              <Field key={k} label={statusMeta(k).label} error={errors[`payWeights.${k}`] || errors[`payWeights`]}>
                <Input type="number" min="0" max="1" step="0.05" value={form.payWeights[k]} onChange={setWeight(k)} invalid={!!errors[`payWeights.${k}`]} />
              </Field>
            ))}
          </div>
        </Card>
      </div>
    </form>
  );
}
