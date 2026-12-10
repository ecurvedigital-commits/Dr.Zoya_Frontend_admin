import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { financeApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import StatCard from "../../components/StatCard";
import Icon from "../../components/Icon";
import PatientAutocomplete from "../../components/PatientAutocomplete";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import {
  Button,
  Card,
  Dialog,
  Field,
  FormError,
  IconButton,
  Input,
  PageHeader,
  Pill,
  Select,
  Table,
  Textarea,
} from "../../components/ui";
import { useToast } from "../../context/contexts";
import { clinicDateKey, formatDate, toClinicHHmm } from "../../utils/format";
import { exportCsvFile, newIdempotencyKey } from "../../utils/inventory";

const LIMIT = 25;

const APPOINTMENT_TYPES = [
  "Consultation",
  "First Visit",
  "Follow-up",
  "Dental Procedure",
  "Skin Procedure",
  "Emergency",
];

const DURATIONS = [10, 15, 20, 30, 45, 60, 90, 120];

const STATUS_META = {
  scheduled: { label: "Scheduled", tone: "indigo" },
  checked_in: { label: "Checked In", tone: "amber" },
  completed: { label: "Completed", tone: "emerald" },
  cancelled: { label: "Cancelled", tone: "rose" },
  no_show: { label: "No Show", tone: "slate" },
};

function AppointmentDetailModal({ appointment, onClose, onStartConsultation }) {
  if (!appointment) return null;
  const st = STATUS_META[appointment.status] || { label: appointment.status, tone: "slate" };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Appointment · ${appointment.appointmentNumber}`}
      subtitle={`Booked by ${appointment.bookedBy?.name || "Staff"} · ${formatDate(appointment.appointmentDate)} at ${appointment.appointmentTime}`}
      icon="calendar"
      maxWidth="max-w-xl"
      footer={
        <>
          {!appointment.linkedConsultation && appointment.status !== "cancelled" && (
            <Button
              variant="secondary"
              icon="clipboard"
              onClick={() => {
                onClose();
                onStartConsultation(appointment);
              }}
            >
              Start Consultation
            </Button>
          )}
          <Button onClick={onClose}>Close</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Patient</p>
            <p className="font-bold text-slate-800">{appointment.patientName}</p>
            {appointment.patientPhone && <p className="text-xs text-slate-500">{appointment.patientPhone}</p>}
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Provider &amp; Type</p>
            <p className="font-bold text-slate-800">
              {appointment.appointmentFor || appointment.department} · {appointment.doctorName || "Any Doctor"}
            </p>
            <p className="text-xs text-slate-500">{appointment.appointmentType || appointment.serviceName}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Schedule &amp; Timing</p>
            <p className="font-bold text-slate-800">
              {formatDate(appointment.appointmentDate)} · {appointment.appointmentTime}
            </p>
            <p className="text-xs text-slate-500">
              Duration {appointment.durationMinutes ?? 15} min · Pre-op {appointment.preOpMinutes ?? 0}m · Post-op{" "}
              {appointment.postOpMinutes ?? 0}m
            </p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Status</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <Pill tone={st.tone}>{st.label}</Pill>
              {appointment.linkedConsultation && <Pill tone="emerald">Consultation Linked</Pill>}
            </div>
          </div>
        </div>
        {appointment.notes && (
          <div className="rounded-xl border border-slate-200 p-3 text-xs text-slate-600">
            <b>Notes:</b> {appointment.notes}
          </div>
        )}
      </div>
    </Dialog>
  );
}

function BookAppointmentModal({ doctors = [], initialPatient = null, onClose, onSaved }) {
  const toast = useToast();
  const [appointmentFor, setAppointmentFor] = useState("Dentist");
  const [patientId, setPatientId] = useState(initialPatient?.patientId || "");
  const [patientName, setPatientName] = useState(initialPatient?.patientName || "");
  const [patientPhone, setPatientPhone] = useState(initialPatient?.patientPhone || "");
  const [doctorId, setDoctorId] = useState("");
  const [customDoctor, setCustomDoctor] = useState("");
  const [appointmentDate, setAppointmentDate] = useState(() => clinicDateKey());
  const [appointmentTime, setAppointmentTime] = useState(() => toClinicHHmm(new Date().toISOString()) || "10:00");
  const [appointmentType, setAppointmentType] = useState("Consultation");
  const [durationMinutes, setDurationMinutes] = useState("15");
  const [preOpMinutes, setPreOpMinutes] = useState("0");
  const [postOpMinutes, setPostOpMinutes] = useState("0");
  const [notes, setNotes] = useState("");
  const [idemKey] = useState(() => newIdempotencyKey("apt"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (patientName.trim().length < 2) {
      setError("Patient name is required.");
      return;
    }
    const chosenDoc = doctors.find((d) => d.id === doctorId);
    const doctorName = customDoctor.trim() || chosenDoc?.name || "";
    if (!doctorName) {
      setError("Please select a doctor / provider.");
      return;
    }

    setSaving(true);
    try {
      const res = await financeApi.createAppointment({
        visitType: "appointment",
        appointmentFor,
        patientId: patientId || undefined,
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim() || undefined,
        doctorId: chosenDoc?.id || undefined,
        doctorName,
        appointmentDate,
        appointmentTime,
        appointmentType,
        durationMinutes: Number(durationMinutes || 15),
        preOpMinutes: Number(preOpMinutes || 0),
        postOpMinutes: Number(postOpMinutes || 0),
        notes: notes.trim() || undefined,
        idempotencyKey: idemKey,
      });
      toast.success(`Appointment ${res.appointment.appointmentNumber} scheduled`);
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Add Appointment"
      subtitle="Schedule a patient slot (consultation & billing happen in Consultations)"
      icon="calendar"
      maxWidth="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="admin-book-apt-form" icon="check" loading={saving}>
            Save Appointment
          </Button>
        </>
      }
    >
      <form id="admin-book-apt-form" onSubmit={handleSubmit} className="space-y-5">
        <FormError message={error} />

        {/* PATIENT & PROVIDER */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            Patient &amp; Provider
          </p>

          <PatientAutocomplete
            name={patientName}
            phone={patientPhone}
            onChangeName={(val) => {
              setPatientName(val);
              setPatientId("");
            }}
            onChangePhone={setPatientPhone}
            onSelectPatient={(p) => setPatientId(p.patientId || "")}
            placeholder="Search existing or enter patient name"
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Appointment For" required>
              <Select value={appointmentFor} onChange={(e) => setAppointmentFor(e.target.value)}>
                <option value="Dentist">Dentist</option>
                <option value="Dermatologist">Dermatologist</option>
                <option value="Skin">Skin Specialist</option>
                <option value="General">General</option>
              </Select>
            </Field>
            <Field label="Doctor / Dentist" required>
              <div className="space-y-2">
                <Select
                  value={doctorId}
                  onChange={(e) => {
                    setDoctorId(e.target.value);
                    if (e.target.value) setCustomDoctor("");
                  }}
                >
                  <option value="">Select Doctor...</option>
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.designation})
                    </option>
                  ))}
                </Select>
                {!doctorId && (
                  <Input
                    value={customDoctor}
                    onChange={(e) => setCustomDoctor(e.target.value)}
                    placeholder="Or enter visiting doctor name"
                  />
                )}
              </div>
            </Field>
          </div>
        </div>

        {/* SCHEDULE & TIMING */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4 space-y-4">
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            Schedule &amp; Timing
          </p>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Scheduled Date" required>
              <Input type="date" value={appointmentDate} onChange={(e) => setAppointmentDate(e.target.value)} />
            </Field>
            <Field label="Scheduled Time" required>
              <Input type="time" value={appointmentTime} onChange={(e) => setAppointmentTime(e.target.value)} />
            </Field>
            <Field label="Appointment Type">
              <Select value={appointmentType} onChange={(e) => setAppointmentType(e.target.value)}>
                {APPOINTMENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Duration" required>
              <Select value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)}>
                {DURATIONS.map((m) => (
                  <option key={m} value={String(m)}>
                    {m} Min
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Pre-op (min)">
              <Input type="number" min="0" max="240" value={preOpMinutes} onChange={(e) => setPreOpMinutes(e.target.value)} />
            </Field>
            <Field label="Post-op (min)">
              <Input type="number" min="0" max="240" value={postOpMinutes} onChange={(e) => setPostOpMinutes(e.target.value)} />
            </Field>
          </div>
        </div>

        <Field label="Notes (optional)">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Slot instructions or patient request..." />
        </Field>
      </form>
    </Dialog>
  );
}

export default function Appointments() {
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlPatientId = searchParams.get("patientId") || "";
  const urlPatientName = searchParams.get("patientName") || "";
  const urlPatientPhone = searchParams.get("patientPhone") || "";

  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [bookedByFilter, setBookedByFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const [detailApt, setDetailApt] = useState(null);
  const [showBookModal, setShowBookModal] = useState(Boolean(urlPatientId || urlPatientName));

  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(q);
      setPage(1);
    }, 250);
    return () => clearTimeout(id);
  }, [q]);

  const { data, loading, error, reload } = useAsync(
    () =>
      financeApi.listAppointments({
        q: search || undefined,
        status: statusFilter,
        bookedBy: bookedByFilter || undefined,
        from: from || undefined,
        to: to || undefined,
        page,
        limit: LIMIT,
      }),
    [search, statusFilter, bookedByFilter, from, to, page],
  );

  const handleStatusChange = async (apt, nextStatus) => {
    try {
      await financeApi.updateAppointmentStatus(apt.id, { status: nextStatus });
      toast.success(`Appointment ${apt.appointmentNumber} marked ${STATUS_META[nextStatus]?.label || nextStatus}`);
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const startConsultation = (apt) => {
    navigate(`/admin/consultations?appointmentId=${apt.id}`);
  };

  const exportCsv = () => {
    const items = data?.items || [];
    if (!items.length) return;
    exportCsvFile(
      `appointments-${clinicDateKey()}.csv`,
      [
        "Appointment #",
        "Date",
        "Time",
        "For",
        "Type",
        "Duration (min)",
        "Pre-op (min)",
        "Post-op (min)",
        "Patient",
        "Phone",
        "Doctor",
        "Status",
        "Booked By",
      ],
      items.map((a) => [
        a.appointmentNumber,
        a.appointmentDate,
        a.appointmentTime,
        a.appointmentFor || a.department,
        a.appointmentType || a.serviceName,
        a.durationMinutes ?? 15,
        a.preOpMinutes ?? 0,
        a.postOpMinutes ?? 0,
        a.patientName,
        a.patientPhone || "",
        a.doctorName || "",
        a.status,
        a.bookedBy?.name || "",
      ]),
    );
  };

  const summary = data?.summary || {};
  const employees = data?.employees || [];
  const doctors = data?.doctors || [];
  const totalPages = Math.max(1, Math.ceil((data?.total || 0) / LIMIT));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Front Desk & Scheduling"
        title="Appointments"
        subtitle="Schedule patient slots by doctor, duration, and pre-op/post-op time. Start Consultation from any checked-in slot."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon="download" onClick={exportCsv} disabled={!data?.items?.length}>
              Export CSV
            </Button>
            <Button icon="plus" onClick={() => setShowBookModal(true)}>
              Add Appointment
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Appointments" value={summary.totalAppointments ?? 0} icon="calendar" tone="indigo" />
        <StatCard label="Scheduled" value={summary.scheduledCount ?? 0} icon="clock" tone="sky" />
        <StatCard label="Checked In" value={summary.checkedInCount ?? 0} icon="users" tone="amber" />
        <StatCard
          label="Completed"
          value={summary.completedCount ?? 0}
          icon="check"
          tone="emerald"
          hint={`${summary.linkedConsultationsCount ?? 0} started consultations`}
        />
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search apt #, patient, phone, doctor..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select
            className="w-auto"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="checked_in">Checked In</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
            <option value="no_show">No Show</option>
          </Select>
          <Select
            className="w-auto"
            value={bookedByFilter}
            onChange={(e) => {
              setBookedByFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Booked By (All)</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name}
              </option>
            ))}
          </Select>
          <Input
            type="date"
            title="From date"
            className="w-auto"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
          <Input
            type="date"
            title="To date"
            className="w-auto"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
          {(q || statusFilter !== "all" || bookedByFilter || from || to) && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setQ("");
                setSearch("");
                setStatusFilter("all");
                setBookedByFilter("");
                setFrom("");
                setTo("");
                setPage(1);
              }}
            >
              Reset
            </Button>
          )}
        </div>

        {loading && !data ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : error ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : !data?.items?.length ? (
          <EmptyState icon="calendar" title="No appointments found" body="Click Add Appointment to schedule a patient slot." />
        ) : (
          <>
            <Table
              head={[
                "Appt # & Slot",
                "Patient",
                "Provider & Type",
                "Duration",
                "Visit Status",
                "Consultation",
                "Booked By",
                { label: "Actions", className: "text-right" },
              ]}
            >
              {data.items.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-mono text-xs font-extrabold text-indigo-700">{a.appointmentNumber}</p>
                    <p className="text-xs text-slate-600">
                      {formatDate(a.appointmentDate)} · {a.appointmentTime}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-800">{a.patientName}</p>
                    {a.patientPhone && <p className="text-xs text-slate-400">{a.patientPhone}</p>}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-800">
                      {a.appointmentFor || a.department} · {a.doctorName || "—"}
                    </p>
                    <p className="text-xs text-slate-400">{a.appointmentType || a.serviceName}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <p className="font-bold">{a.durationMinutes ?? 15} min</p>
                    {(a.preOpMinutes > 0 || a.postOpMinutes > 0) && (
                      <p className="text-[11px] text-slate-400">
                        Pre {a.preOpMinutes || 0}m · Post {a.postOpMinutes || 0}m
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Select
                      className="w-36 text-xs py-1"
                      value={a.status}
                      onChange={(e) => handleStatusChange(a, e.target.value)}
                    >
                      <option value="scheduled">Scheduled</option>
                      <option value="checked_in">Checked In</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                      <option value="no_show">No Show</option>
                    </Select>
                  </td>
                  <td className="px-4 py-3">
                    {a.linkedConsultation ? (
                      <Pill tone="emerald">Started</Pill>
                    ) : a.status === "cancelled" ? (
                      <span className="text-xs text-slate-300">—</span>
                    ) : (
                      <Button size="sm" variant="secondary" icon="clipboard" onClick={() => startConsultation(a)}>
                        Start Consultation
                      </Button>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">{a.bookedBy?.name || "—"}</td>
                  <td className="px-4 py-3 text-right">
                    <IconButton icon="eye" title="View appointment details" onClick={() => setDetailApt(a)} />
                  </td>
                </tr>
              ))}
            </Table>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>
                Page {page} of {totalPages} · {data.total} appointment{data.total === 1 ? "" : "s"}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {detailApt && (
        <AppointmentDetailModal
          appointment={detailApt}
          onClose={() => setDetailApt(null)}
          onStartConsultation={startConsultation}
        />
      )}
      {showBookModal && (
        <BookAppointmentModal
          doctors={doctors}
          initialPatient={
            urlPatientId || urlPatientName
              ? { patientId: urlPatientId, patientName: urlPatientName, patientPhone: urlPatientPhone }
              : null
          }
          onClose={() => {
            setShowBookModal(false);
            if (urlPatientId || urlPatientName) setSearchParams({}, { replace: true });
          }}
          onSaved={() => reload({ silent: true })}
        />
      )}
    </div>
  );
}
