import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import QRCode from "qrcode";
import { financeApi, settingsApi } from "../../api/services";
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
import { clinicDateKey, formatDate, formatDateTime, formatMoney, toClinicHHmm } from "../../utils/format";
import { exportCsvFile, newIdempotencyKey } from "../../utils/inventory";

const LIMIT = 25;

const STATUS_META = {
  pending: { label: "Pending", tone: "amber" },
  in_progress: { label: "In Progress", tone: "indigo" },
  completed: { label: "Completed", tone: "emerald" },
  cancelled: { label: "Cancelled", tone: "rose" },
};

const PAY_STATUS_META = {
  paid: { label: "Paid", tone: "emerald" },
  pending: { label: "Pending", tone: "amber" },
  refunded: { label: "Refunded", tone: "rose" },
};

const PAY_METHOD_META = {
  upi_qr: { label: "UPI / QR", tone: "indigo" },
  cash: { label: "Cash", tone: "emerald" },
  card: { label: "Card", tone: "sky" },
  none: { label: "Pay Later", tone: "slate" },
};

const round2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

function buildClientUpiUri({ upiId, merchantName, amount, note }) {
  if (!upiId || !(amount > 0)) return "";
  const params = new URLSearchParams({
    pa: String(upiId).trim(),
    pn: String(merchantName || "DNA Skin & Dental Clinic").trim(),
    am: Number(amount).toFixed(2),
    cu: "INR",
    tn: String(note || "Clinic Consultation").slice(0, 60),
  });
  return `upi://pay?${params.toString()}`;
}

function useQrDataUrl(upiUri) {
  const [qrState, setQrState] = useState({ uri: "", url: "" });
  useEffect(() => {
    if (!upiUri) return;
    let cancelled = false;
    QRCode.toDataURL(upiUri, { width: 170, margin: 1 })
      .then((url) => {
        if (!cancelled) setQrState({ uri: upiUri, url });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [upiUri]);
  return upiUri && qrState.uri === upiUri ? qrState.url : "";
}

function ConsultationDetailModal({ consultation, onClose }) {
  const qrUrl = useQrDataUrl(consultation?.upiUri || "");
  if (!consultation) return null;
  const st = STATUS_META[consultation.status] || { label: consultation.status, tone: "slate" };
  const ps = PAY_STATUS_META[consultation.paymentStatus] || { label: consultation.paymentStatus, tone: "slate" };
  const pm = PAY_METHOD_META[consultation.paymentMethod] || { label: consultation.paymentMethod, tone: "slate" };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Consultation · ${consultation.consultationNumber}`}
      subtitle={`Recorded by ${consultation.createdBy?.name || "Staff"} · ${formatDate(consultation.consultationDate)} (${consultation.startTime}${consultation.endTime ? ` → ${consultation.endTime}` : ""})`}
      icon="clipboard"
      maxWidth="max-w-2xl"
      footer={<Button onClick={onClose}>Close</Button>}
    >
      <div className="space-y-4">
        <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Patient</p>
            <p className="font-bold text-slate-800">{consultation.patientName}</p>
            {consultation.patientPhone && <p className="text-xs text-slate-500">{consultation.patientPhone}</p>}
            {consultation.appointmentNumber && (
              <p className="mt-1 font-mono text-[11px] font-bold text-indigo-700">
                Appt: {consultation.appointmentNumber}
              </p>
            )}
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Doctor</p>
            <p className="font-bold text-slate-800">{consultation.doctorName}</p>
            <p className="text-xs text-slate-500">{consultation.department}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Status</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <Pill tone={st.tone}>{st.label}</Pill>
              <Pill tone={ps.tone}>{ps.label}</Pill>
              <Pill tone={pm.tone}>{pm.label}</Pill>
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 items-center">
          {consultation.upiUri && qrUrl ? (
            <div className="flex items-center gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-3">
              <img src={qrUrl} alt="Dynamic UPI QR" className="h-24 w-24 rounded-xl bg-white p-1 shadow-sm" />
              <div className="text-xs text-slate-600">
                <p className="font-bold text-indigo-800">Dynamic UPI QR Used</p>
                <p className="mt-0.5">
                  Exact amount: <b>{formatMoney(consultation.netAmount)}</b>
                </p>
                {consultation.paymentReference && (
                  <p className="mt-0.5 font-mono text-[11px] text-slate-500">Ref: {consultation.paymentReference}</p>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-1 text-xs text-slate-500">
              {consultation.collectedBy && (
                <p>
                  <b>Collected By:</b> {consultation.collectedBy.name}
                  {consultation.paidAt ? ` (${formatDateTime(consultation.paidAt)})` : ""}
                </p>
              )}
              {consultation.paymentReference && (
                <p>
                  <b>Ref / UTR:</b> <span className="font-mono">{consultation.paymentReference}</span>
                </p>
              )}
              {consultation.notes && (
                <p>
                  <b>Notes:</b> {consultation.notes}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Consultation Fee</span>
              <span className="font-bold tabular-nums">{formatMoney(consultation.consultationFee)}</span>
            </div>
            {consultation.clinicFeeEnabled && (
              <div className="flex justify-between text-slate-600">
                <span>Clinic Fee</span>
                <span className="font-bold tabular-nums">{formatMoney(consultation.clinicFee)}</span>
              </div>
            )}
            {consultation.discountAmount > 0 && (
              <div className="flex justify-between text-amber-700">
                <span>Discount ({consultation.discountPercent}%)</span>
                <span className="font-bold tabular-nums">-{formatMoney(consultation.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-slate-900">
              <span>Total Payable</span>
              <span className={consultation.paymentStatus === "paid" ? "text-emerald-700" : "text-slate-900"}>
                {formatMoney(consultation.netAmount)}
              </span>
            </div>
            {consultation.doctorFee > 0 && (
              <div className="flex justify-between border-t border-dashed border-slate-200 pt-1.5 text-xs text-slate-500">
                <span>Doctor Fee Share (Internal)</span>
                <span className="font-bold tabular-nums">{formatMoney(consultation.doctorFee)}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </Dialog>
  );
}

function FeePresetsModal({ services, onClose, onChanged }) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [department, setDepartment] = useState("Dental");
  const [defaultFee, setDefaultFee] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Preset label is required (e.g. Standard Doctor Fee).");
    setSaving(true);
    try {
      await financeApi.createService({
        name: name.trim(),
        department,
        defaultFee: Number(defaultFee || 0),
        durationMinutes: 30,
      });
      toast.success("Fee preset saved");
      setName("");
      setDefaultFee("");
      onChanged();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (s) => {
    try {
      await financeApi.deleteService(s.id);
      toast.success("Preset removed");
      onChanged();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Doctor & Consultation Fee Presets"
      subtitle="Configure preset amounts for quick selection inside Add Consultation"
      icon="sliders"
      maxWidth="max-w-2xl"
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="space-y-4">
        <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <FormError message={error} />
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Preset Name" required>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Dr. Zoya Fee" />
            </Field>
            <Field label="Department">
              <Select value={department} onChange={(e) => setDepartment(e.target.value)}>
                <option value="Dental">Dental</option>
                <option value="Skin">Skin</option>
                <option value="General">General</option>
              </Select>
            </Field>
            <Field label="Amount (₹)" required>
              <Input type="number" min="0" step="1" value={defaultFee} onChange={(e) => setDefaultFee(e.target.value)} placeholder="500" />
            </Field>
          </div>
          <Button type="submit" icon="plus" loading={saving}>
            Add Fee Preset
          </Button>
        </form>

        {!services.length ? (
          <EmptyState icon="sliders" title="No presets configured" body="Add doctor fee presets above or enter amounts manually in Consultations." />
        ) : (
          <Table head={["Preset Label", "Department", { label: "Amount", className: "text-right" }, { label: "Action", className: "text-right" }]}>
            {services.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-2.5 font-bold text-slate-800">{s.name}</td>
                <td className="px-4 py-2.5"><Pill tone="indigo">{s.department}</Pill></td>
                <td className="px-4 py-2.5 text-right font-extrabold tabular-nums">{formatMoney(s.defaultFee)}</td>
                <td className="px-4 py-2.5 text-right">
                  <IconButton icon="trash" tone="rose" title="Delete" onClick={() => handleDelete(s)} />
                </td>
              </tr>
            ))}
          </Table>
        )}
      </div>
    </Dialog>
  );
}

function AddConsultationModal({
  doctors = [],
  services = [],
  openAppointments = [],
  initialAppointmentId = "",
  initialPatient = null,
  settings,
  onClose,
  onSaved,
}) {
  const toast = useToast();
  const initialApt = openAppointments.find((a) => a.id === initialAppointmentId) || null;

  const [appointmentId, setAppointmentId] = useState(initialApt?.id || "");
  const [patientId, setPatientId] = useState(initialApt?.patientId || initialPatient?.patientId || "");
  const [patientName, setPatientName] = useState(initialApt?.patientName || initialPatient?.patientName || "");
  const [patientPhone, setPatientPhone] = useState(initialApt?.patientPhone || initialPatient?.patientPhone || "");
  const [doctorId, setDoctorId] = useState(initialApt?.doctorId || "");
  const [customDoctor, setCustomDoctor] = useState(initialApt && !initialApt.doctorId ? initialApt.doctorName || "" : "");
  const [department, setDepartment] = useState(initialApt?.department || "Dental");
  const [consultationDate, setConsultationDate] = useState(initialApt?.appointmentDate || clinicDateKey());
  const [startTime, setStartTime] = useState(initialApt?.appointmentTime || toClinicHHmm(new Date().toISOString()) || "10:00");
  const [endTime, setEndTime] = useState("");
  const [consultationFee, setConsultationFee] = useState("500");
  const [doctorFeePreset, setDoctorFeePreset] = useState("");
  const [doctorFee, setDoctorFee] = useState("0");
  const [clinicFeeEnabled, setClinicFeeEnabled] = useState(false);
  const [clinicFee, setClinicFee] = useState("0");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState("none");
  const [paymentReference, setPaymentReference] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("pending");
  const [idemKey] = useState(() => newIdempotencyKey("con"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSelectAppointment = (id) => {
    setAppointmentId(id);
    const found = openAppointments.find((a) => a.id === id);
    if (found) {
      setPatientId(found.patientId || "");
      setPatientName(found.patientName || "");
      setPatientPhone(found.patientPhone || "");
      setDoctorId(found.doctorId || "");
      setCustomDoctor(found.doctorId ? "" : found.doctorName || "");
      setDepartment(found.department || "Dental");
      setConsultationDate(found.appointmentDate || clinicDateKey());
      setStartTime(found.appointmentTime || toClinicHHmm(new Date().toISOString()));
    }
  };

  const handleSelectPreset = (id) => {
    setDoctorFeePreset(id);
    const found = services.find((s) => s.id === id);
    if (found) {
      setDoctorFee(String(found.defaultFee ?? 0));
      if (!consultationFee || consultationFee === "0") {
        setConsultationFee(String(found.defaultFee ?? 0));
      }
    }
  };

  const baseFee = Math.max(0, Number(consultationFee || 0));
  const clFee = clinicFeeEnabled ? Math.max(0, Number(clinicFee || 0)) : 0;
  const gross = round2(baseFee + clFee);
  const discPct = Math.min(100, Math.max(0, Number(discountPercent || 0)));
  const discAmt = round2((gross * discPct) / 100);
  const netAmt = round2(Math.max(0, gross - discAmt));

  const liveUpiUri =
    paymentMethod === "upi_qr" && settings?.upiId && netAmt > 0
      ? buildClientUpiUri({
          upiId: settings.upiId,
          merchantName: settings.upiMerchantName || settings.clinicName,
          amount: netAmt,
          note: `Consult - ${patientName || "Patient"}`,
        })
      : "";
  const qrUrl = useQrDataUrl(liveUpiUri);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (patientName.trim().length < 2) return setError("Patient name is required.");
    const chosenDoc = doctors.find((d) => d.id === doctorId);
    const docName = customDoctor.trim() || chosenDoc?.name || "";
    if (!docName) return setError("Please select a doctor.");

    setSaving(true);
    try {
      const res = await financeApi.createConsultation({
        appointmentId: appointmentId || undefined,
        patientId: patientId || undefined,
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim() || undefined,
        doctorId: chosenDoc?.id || undefined,
        doctorName: docName,
        department,
        consultationDate,
        startTime,
        endTime: endTime || undefined,
        consultationFee: baseFee,
        doctorFee: Math.max(0, Number(doctorFee || 0)),
        clinicFeeEnabled,
        clinicFee: clFee,
        discountPercent: discPct,
        paymentMethod,
        paymentReference: paymentMethod !== "none" ? paymentReference.trim() || undefined : undefined,
        status,
        notes: notes.trim() || undefined,
        idempotencyKey: idemKey,
      });
      toast.success(`Consultation ${res.consultation.consultationNumber} saved`);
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
      title="Add Consultation"
      subtitle="Link an appointment (optional), record fees (Doctor share + Clinic fee) & collect payment"
      icon="clipboard"
      maxWidth="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="admin-add-con-form" icon="check" loading={saving}>
            {paymentMethod === "none" ? "Save Consultation" : `Save & Record ${formatMoney(netAmt)}`}
          </Button>
        </>
      }
    >
      <form id="admin-add-con-form" onSubmit={handleSubmit} className="space-y-4">
        <FormError message={error} />

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Appointment (optional)">
            <Select value={appointmentId} onChange={(e) => handleSelectAppointment(e.target.value)}>
              <option value="">Walk-in / Select Appointment</option>
              {openAppointments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.appointmentNumber} · {a.patientName} ({a.appointmentDate} {a.appointmentTime})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Doctor *" required>
            <div className="space-y-2">
              <Select
                value={doctorId}
                onChange={(e) => {
                  setDoctorId(e.target.value);
                  if (e.target.value) setCustomDoctor("");
                }}
              >
                <option value="">Select Doctor</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.designation})
                  </option>
                ))}
              </Select>
              {!doctorId && (
                <Input value={customDoctor} onChange={(e) => setCustomDoctor(e.target.value)} placeholder="Or enter visiting doctor name" />
              )}
            </div>
          </Field>
        </div>

        <PatientAutocomplete
          name={patientName}
          phone={patientPhone}
          onChangeName={(val) => {
            setPatientName(val);
            setPatientId("");
          }}
          onChangePhone={setPatientPhone}
          onSelectPatient={(p) => setPatientId(p.patientId || "")}
          placeholder="Select or enter patient name"
        />

        <div className="grid gap-3 sm:grid-cols-4">
          <Field label="Date">
            <Input type="date" value={consultationDate} onChange={(e) => setConsultationDate(e.target.value)} />
          </Field>
          <Field label="Start Time" required>
            <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          </Field>
          <Field label="End Time">
            <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          </Field>
          <Field label="Department">
            <Select value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="Dental">Dental</option>
              <option value="Skin">Skin</option>
              <option value="General">General</option>
            </Select>
          </Field>
        </div>

        {/* Fee Breakdown: Consultation Fee + Clinic Fee (if checked) = Patient Bill; Doctor Fee = split inside */}
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
          <div className="grid gap-3 sm:grid-cols-3 items-start">
            <Field label="Consultation Fee (₹)" hint="Base charge to patient">
              <Input type="number" min="0" step="1" value={consultationFee} onChange={(e) => setConsultationFee(e.target.value)} />
            </Field>
            <Field label="Doctor Fee (₹)" hint="Doctor payout/split record">
              <div className="space-y-1.5">
                {services.length > 0 && (
                  <Select value={doctorFeePreset} onChange={(e) => handleSelectPreset(e.target.value)}>
                    <option value="">Select Doctor Fee Preset</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({formatMoney(s.defaultFee)})
                      </option>
                    ))}
                  </Select>
                )}
                <Input type="number" min="0" step="1" value={doctorFee} onChange={(e) => setDoctorFee(e.target.value)} placeholder="0" />
              </div>
            </Field>
            <div>
              <span className="mb-1.5 block text-xs font-bold text-slate-600">Clinic Fee (₹)</span>
              <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={clinicFeeEnabled}
                  onChange={(e) => setClinicFeeEnabled(e.target.checked)}
                />
                <span>Clinic Fee — {formatMoney(clinicFeeEnabled ? Number(clinicFee || 0) : 0)}</span>
              </label>
              {clinicFeeEnabled && (
                <Input
                  type="number"
                  min="0"
                  step="1"
                  className="mt-2"
                  value={clinicFee}
                  onChange={(e) => setClinicFee(e.target.value)}
                  placeholder="Enter clinic fee"
                />
              )}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3 pt-2 border-t border-slate-200">
            <Field label="Discount (%)">
              <Input type="number" min="0" max="100" step="0.5" value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} />
            </Field>
            <Field label="Payment Method">
              <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
                <option value="none">Collect Later (Pending)</option>
                <option value="upi_qr">UPI / Dynamic QR</option>
                <option value="cash">Cash</option>
                <option value="card">Card</option>
              </Select>
            </Field>
            <Field label="Status">
              <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                <option value="pending">Pending</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </Select>
            </Field>
          </div>

          <div className="flex flex-wrap items-center justify-between rounded-xl bg-white px-3.5 py-2.5 text-sm border border-slate-200">
            <span className="text-slate-600">
              Patient Total = {formatMoney(baseFee)}
              {clinicFeeEnabled ? ` + Clinic ${formatMoney(clFee)}` : ""}
              {discAmt > 0 ? ` − ${formatMoney(discAmt)}` : ""}
            </span>
            <span className="text-base font-extrabold text-emerald-700">{formatMoney(netAmt)}</span>
          </div>
        </div>

        {paymentMethod === "upi_qr" && (
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3">
            {settings?.upiId ? (
              <div className="flex flex-wrap items-center gap-4">
                {qrUrl && <img src={qrUrl} alt="Dynamic UPI QR" className="h-28 w-28 rounded-xl bg-white p-1.5 shadow-sm" />}
                <div className="text-xs text-slate-700 space-y-1">
                  <p className="font-extrabold text-indigo-800">Scan Dynamic UPI QR</p>
                  <p>
                    Exact Amount: <b className="text-sm text-slate-900">{formatMoney(netAmt)}</b>
                  </p>
                  <p className="text-slate-500">UPI ID: {settings.upiId}</p>
                </div>
              </div>
            ) : (
              <p className="text-xs font-semibold text-amber-700">
                Clinic UPI ID is not configured in Admin Settings.
              </p>
            )}
          </div>
        )}

        {paymentMethod !== "none" && (
          <Field label="Payment Reference / UTR (optional)">
            <Input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} placeholder="UPI UTR or card receipt" />
          </Field>
        )}

        <Field label="Notes">
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Clinical notes, symptoms, advice..." />
        </Field>
      </form>
    </Dialog>
  );
}

function CollectPaymentModal({ consultation, settings, onClose, onSaved }) {
  const toast = useToast();
  const [method, setMethod] = useState("upi_qr");
  const [discountPercent, setDiscountPercent] = useState(String(consultation?.discountPercent || 0));
  const [paymentReference, setPaymentReference] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const gross = round2(
    Number(consultation?.consultationFee || 0) +
      (consultation?.clinicFeeEnabled ? Number(consultation?.clinicFee || 0) : 0),
  );
  const discPct = Math.min(100, Math.max(0, Number(discountPercent || 0)));
  const discAmt = round2((gross * discPct) / 100);
  const netAmt = round2(Math.max(0, gross - discAmt));

  const liveUpiUri =
    method === "upi_qr" && settings?.upiId && netAmt > 0
      ? buildClientUpiUri({
          upiId: settings.upiId,
          merchantName: settings.upiMerchantName || settings.clinicName,
          amount: netAmt,
          note: `Consult ${consultation.consultationNumber}`,
        })
      : "";
  const qrUrl = useQrDataUrl(liveUpiUri);

  if (!consultation) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await financeApi.collectConsultationPayment(consultation.id, {
        paymentMethod: method,
        paymentReference: paymentReference.trim() || undefined,
        discountPercent: discPct,
      });
      toast.success(`Collected ${formatMoney(netAmt)} for ${consultation.consultationNumber}`);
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
      title={`Collect Consultation Fee · ${consultation.consultationNumber}`}
      subtitle={`${consultation.patientName} · ${consultation.doctorName}`}
      icon="rupee"
      maxWidth="max-w-lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="collect-con-pay-form" icon="check" loading={saving}>
            Mark Paid ({formatMoney(netAmt)})
          </Button>
        </>
      }
    >
      <form id="collect-con-pay-form" onSubmit={handleSubmit} className="space-y-4">
        <FormError message={error} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Payment Method">
            <Select value={method} onChange={(e) => setMethod(e.target.value)}>
              <option value="upi_qr">UPI / Dynamic QR</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
            </Select>
          </Field>
          <Field label="Discount (%)">
            <Input type="number" min="0" max="100" step="0.5" value={discountPercent} onChange={(e) => setDiscountPercent(e.target.value)} />
          </Field>
        </div>

        <div className="rounded-xl bg-slate-50 p-3 text-sm flex items-center justify-between">
          <span className="text-slate-600">
            Gross {formatMoney(gross)}
            {discAmt > 0 ? ` − ${formatMoney(discAmt)}` : ""}
          </span>
          <span className="text-base font-extrabold text-emerald-700">{formatMoney(netAmt)}</span>
        </div>

        {method === "upi_qr" && (
          <div className="rounded-2xl border border-indigo-200 bg-indigo-50/60 p-3 text-center">
            {settings?.upiId ? (
              <div className="flex flex-col items-center gap-2">
                {qrUrl && <img src={qrUrl} alt="Dynamic UPI QR" className="h-36 w-36 rounded-xl bg-white p-1.5 shadow-sm" />}
                <p className="text-xs font-bold text-indigo-800">
                  Scan to pay exact amount {formatMoney(netAmt)} ({settings.upiId})
                </p>
              </div>
            ) : (
              <p className="text-xs font-semibold text-amber-700">Clinic UPI ID is not configured in Admin Settings.</p>
            )}
          </div>
        )}

        <Field label="Payment Reference / UTR (optional)">
          <Input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} placeholder="UPI Ref / Card Auth" />
        </Field>
      </form>
    </Dialog>
  );
}

export default function Consultations() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialAppointmentId = searchParams.get("appointmentId") || "";
  const urlPatientId = searchParams.get("patientId") || "";
  const urlPatientName = searchParams.get("patientName") || "";
  const urlPatientPhone = searchParams.get("patientPhone") || "";

  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [payStatusFilter, setPayStatusFilter] = useState("all");
  const [methodFilter, setMethodFilter] = useState("all");
  const [doctorFilter, setDoctorFilter] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const [detailCon, setDetailCon] = useState(null);
  const [collectCon, setCollectCon] = useState(null);
  const [showAddModal, setShowAddModal] = useState(Boolean(initialAppointmentId || urlPatientId || urlPatientName));
  const [showPresetsModal, setShowPresetsModal] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(q);
      setPage(1);
    }, 250);
    return () => clearTimeout(id);
  }, [q]);

  const { data, loading, error, reload } = useAsync(
    async () => {
      const [conData, servicesData, settingsData] = await Promise.all([
        financeApi.listConsultations({
          q: search || undefined,
          doctorId: doctorFilter || undefined,
          status: statusFilter,
          paymentStatus: payStatusFilter,
          paymentMethod: methodFilter,
          from: from || undefined,
          to: to || undefined,
          page,
          limit: LIMIT,
        }),
        financeApi.listServices().catch(() => ({ items: [] })),
        settingsApi.get().catch(() => null),
      ]);
      return { ...conData, services: servicesData?.items || [], settings: settingsData?.settings || settingsData || null };
    },
    [search, doctorFilter, statusFilter, payStatusFilter, methodFilter, from, to, page],
  );

  const handleStatusChange = async (con, nextStatus) => {
    try {
      await financeApi.updateConsultationStatus(con.id, { status: nextStatus });
      toast.success(`Consultation ${con.consultationNumber} marked ${STATUS_META[nextStatus]?.label || nextStatus}`);
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const exportCsv = () => {
    const items = data?.items || [];
    if (!items.length) return;
    exportCsvFile(
      `consultations-${clinicDateKey()}.csv`,
      [
        "Consultation #",
        "Appointment #",
        "Date",
        "Start Time",
        "End Time",
        "Patient",
        "Phone",
        "Doctor",
        "Consultation Fee",
        "Clinic Fee",
        "Discount",
        "Net Payable",
        "Doctor Fee Share",
        "Payment Status",
        "Payment Method",
        "Status",
      ],
      items.map((c) => [
        c.consultationNumber,
        c.appointmentNumber || "",
        c.consultationDate,
        c.startTime,
        c.endTime || "",
        c.patientName,
        c.patientPhone || "",
        c.doctorName,
        c.consultationFee,
        c.clinicFee,
        c.discountAmount,
        c.netAmount,
        c.doctorFee,
        c.paymentStatus,
        c.paymentMethod,
        c.status,
      ]),
    );
  };

  const summary = data?.summary || {};
  const doctors = data?.doctors || [];
  const services = data?.services || [];
  const openAppointments = data?.openAppointments || [];
  const totalPages = Math.max(1, Math.ceil((data?.total || 0) / LIMIT));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Clinical OPD & Billing"
        title="Consultations"
        subtitle="Record doctor consultations, consultation + clinic fees, doctor share tracking, and collect payments via Dynamic UPI QR."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon="sliders" onClick={() => setShowPresetsModal(true)}>
              Fee Presets ({services.length})
            </Button>
            <Button variant="secondary" icon="download" onClick={exportCsv} disabled={!data?.items?.length}>
              Export CSV
            </Button>
            <Button icon="plus" onClick={() => setShowAddModal(true)}>
              Add Consultation
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Consultations"
          value={summary.totalConsultations ?? 0}
          icon="clipboard"
          tone="indigo"
          hint={`Paid visits: ${summary.paidCount ?? 0}`}
        />
        <StatCard
          label="Collected Revenue"
          value={summary.paidRevenue ?? 0}
          prefix="₹"
          icon="rupee"
          tone="emerald"
          hint={`UPI ${formatMoney(summary.upiTotal ?? 0)} · Cash ${formatMoney(summary.cashTotal ?? 0)}`}
        />
        <StatCard label="Pending Fees" value={summary.pendingAmount ?? 0} prefix="₹" icon="clock" tone="amber" />
        <StatCard
          label="Doctor Fee Share"
          value={summary.doctorFeeTotal ?? 0}
          prefix="₹"
          icon="users"
          tone="sky"
          hint={`Clinic Fee total: ${formatMoney(summary.clinicFeeTotal ?? 0)}`}
        />
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search consult #, apt #, patient, doctor..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select className="w-auto" value={doctorFilter} onChange={(e) => { setDoctorFilter(e.target.value); setPage(1); }}>
            <option value="">All Doctors</option>
            {doctors.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
          <Select className="w-auto" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </Select>
          <Select className="w-auto" value={payStatusFilter} onChange={(e) => { setPayStatusFilter(e.target.value); setPage(1); }}>
            <option value="all">All Payment Status</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="refunded">Refunded</option>
          </Select>
          <Select className="w-auto" value={methodFilter} onChange={(e) => { setMethodFilter(e.target.value); setPage(1); }}>
            <option value="all">All Methods</option>
            <option value="upi_qr">UPI / QR</option>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="none">Unpaid</option>
          </Select>
          <Input type="date" title="From date" className="w-auto" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} />
          <Input type="date" title="To date" className="w-auto" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} />
          {(q || doctorFilter || statusFilter !== "all" || payStatusFilter !== "all" || methodFilter !== "all" || from || to) && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setQ("");
                setSearch("");
                setDoctorFilter("");
                setStatusFilter("all");
                setPayStatusFilter("all");
                setMethodFilter("all");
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
          <EmptyState icon="clipboard" title="No consultations recorded" body="Click Add Consultation or start one directly from Appointments." />
        ) : (
          <>
            <Table
              head={[
                "Consult # & Time",
                "Patient",
                "Doctor",
                "Status",
                { label: "Patient Bill", className: "text-right" },
                { label: "Doctor Share", className: "text-right" },
                "Payment",
                { label: "Actions", className: "text-right" },
              ]}
            >
              {data.items.map((c) => {
                const ps = PAY_STATUS_META[c.paymentStatus] || { label: c.paymentStatus, tone: "slate" };
                const pm = PAY_METHOD_META[c.paymentMethod] || { label: c.paymentMethod, tone: "slate" };
                return (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-extrabold text-indigo-700">{c.consultationNumber}</p>
                      <p className="text-xs text-slate-600">
                        {formatDate(c.consultationDate)} · {c.startTime}
                        {c.endTime ? `–${c.endTime}` : ""}
                      </p>
                      {c.appointmentNumber && (
                        <p className="font-mono text-[10px] text-slate-400">From {c.appointmentNumber}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800">{c.patientName}</p>
                      {c.patientPhone && <p className="text-xs text-slate-400">{c.patientPhone}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-800">{c.doctorName}</p>
                      <p className="text-xs text-slate-400">{c.department}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Select className="w-36 text-xs py-1" value={c.status} onChange={(e) => handleStatusChange(c, e.target.value)}>
                        <option value="pending">Pending</option>
                        <option value="in_progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </Select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <p className="font-extrabold tabular-nums text-slate-900">{formatMoney(c.netAmount)}</p>
                      {c.clinicFeeEnabled && (
                        <p className="text-[11px] text-slate-400">Incl. Clinic {formatMoney(c.clinicFee)}</p>
                      )}
                      {c.discountAmount > 0 && (
                        <p className="text-[11px] font-semibold text-amber-700">-{c.discountPercent}% off</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-600">
                      {c.doctorFee > 0 ? formatMoney(c.doctorFee) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1">
                        <Pill tone={ps.tone}>{ps.label}</Pill>
                        {c.paymentMethod !== "none" && <Pill tone={pm.tone}>{pm.label}</Pill>}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        {c.paymentStatus === "pending" && c.status !== "cancelled" && (
                          <Button size="sm" variant="secondary" icon="rupee" onClick={() => setCollectCon(c)}>
                            Collect
                          </Button>
                        )}
                        <IconButton icon="eye" title="View consultation details" onClick={() => setDetailCon(c)} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Table>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>
                Page {page} of {totalPages} · {data.total} consultation{data.total === 1 ? "" : "s"}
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

      {detailCon && <ConsultationDetailModal consultation={detailCon} onClose={() => setDetailCon(null)} />}
      {collectCon && (
        <CollectPaymentModal
          consultation={collectCon}
          settings={data?.settings}
          onClose={() => setCollectCon(null)}
          onSaved={() => reload({ silent: true })}
        />
      )}
      {showAddModal && (
        <AddConsultationModal
          doctors={doctors}
          services={services}
          openAppointments={openAppointments}
          initialAppointmentId={initialAppointmentId}
          initialPatient={
            urlPatientId || urlPatientName
              ? { patientId: urlPatientId, patientName: urlPatientName, patientPhone: urlPatientPhone }
              : null
          }
          settings={data?.settings}
          onClose={() => {
            setShowAddModal(false);
            if (initialAppointmentId || urlPatientId || urlPatientName) setSearchParams({}, { replace: true });
          }}
          onSaved={() => reload({ silent: true })}
        />
      )}
      {showPresetsModal && (
        <FeePresetsModal
          services={services}
          onClose={() => setShowPresetsModal(false)}
          onChanged={() => reload({ silent: true })}
        />
      )}
    </div>
  );
}
