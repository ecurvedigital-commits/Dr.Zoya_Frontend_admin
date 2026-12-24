import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { patientsApi } from "../../api/services";
import { assetUrl } from "../../api/axios";
import useAsync from "../../hooks/useAsync";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import PatientFormModal from "../../components/patients/PatientFormModal";
import { AcceptInvoicePaymentModal, AddPatientInvoiceModal } from "../../components/patients/PatientInvoiceModals";
import { Button, Card, Dialog, Field, IconButton, Input, Pill, Select, Table, Textarea } from "../../components/ui";
import { useAuth, useToast } from "../../context/contexts";
import { clinicDateKey, formatDate, formatMoney } from "../../utils/format";
import { exportPatientInvoicePdf, exportPatientRecordPdf, printPatientInvoiceReceipt } from "../../utils/inventoryPdf";
import WhatsAppReceiptModal from "../../components/patients/WhatsAppReceiptModal";
import { buildInvoiceWhatsAppMessage } from "../../utils/whatsapp";

function formatAdminPaymentMethod(pm) {
  if (!pm) return "—";
  if (pm.paymentMethod === "split" && pm.paymentSplit) {
    const parts = [];
    if (Number(pm.paymentSplit.cash || 0) > 0) parts.push(`Cash ${formatMoney(pm.paymentSplit.cash)}`);
    if (Number(pm.paymentSplit.upi_qr || 0) > 0) parts.push(`UPI ${formatMoney(pm.paymentSplit.upi_qr)}`);
    if (Number(pm.paymentSplit.card || 0) > 0) parts.push(`Card ${formatMoney(pm.paymentSplit.card)}`);
    return parts.length ? `Split (${parts.join(" + ")})` : "SPLIT";
  }
  return pm.paymentMethod === "upi_qr" ? "UPI / QR" : String(pm.paymentMethod || "").toUpperCase();
}

const INV_STATUS_META = {
  paid: { label: "Paid in Full", tone: "emerald" },
  partial: { label: "Partial Paid", tone: "amber" },
  unpaid: { label: "Unpaid", tone: "rose" },
  cancelled: { label: "Cancelled", tone: "slate" },
};

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "invoices", label: "Invoices & Payments" },
  { key: "timeline", label: "Timeline" },
  { key: "notes", label: "Notes" },
  { key: "questionnaires", label: "Medical Questionnaires" },
  { key: "consents", label: "Consents" },
  { key: "files", label: "Files" },
  { key: "family", label: "Family Members" },
];

export default function PatientDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";

  const [tab, setTab] = useState("overview");
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAddInvoice, setShowAddInvoice] = useState(false);
  const [editInvoice, setEditInvoice] = useState(null);
  const [payModalInvoice, setPayModalInvoice] = useState(null);
  const [waInvoice, setWaInvoice] = useState(null);
  const [deleteInvoiceTarget, setDeleteInvoiceTarget] = useState(null);
  const [deletingInvoice, setDeletingInvoice] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  // Sub-tab forms
  const [noteText, setNoteText] = useState("");
  const [noteCat, setNoteCat] = useState("Clinical");
  const [noteDate, setNoteDate] = useState(() => clinicDateKey());
  const [savingNote, setSavingNote] = useState(false);

  const [qTitle, setQTitle] = useState("Initial Dental & Medical Screening");
  const [qDate, setQDate] = useState(() => clinicDateKey());
  const [qRows, setQRows] = useState([
    { question: "Any drug allergies?", answer: "" },
    { question: "Any bleeding / BP / Diabetes history?", answer: "" },
    { question: "Currently taking any medication?", answer: "" },
  ]);
  const [savingQ, setSavingQ] = useState(false);

  const [cTitle, setCTitle] = useState("Procedure Informed Consent");
  const [cDate, setCDate] = useState(() => clinicDateKey());
  const [cDoctor, setCDoctor] = useState("");
  const [cNotes, setCNotes] = useState("");
  const [cSigned, setCSigned] = useState(true);
  const [savingC, setSavingC] = useState(false);

  const [fTitle, setFTitle] = useState("");
  const [fCategory, setFCategory] = useState("X-Ray");
  const [fDate, setFDate] = useState(() => clinicDateKey());
  const [fNotes, setFNotes] = useState("");
  const [fFile, setFFile] = useState(null);
  const [savingF, setSavingF] = useState(false);

  const [famSearch, setFamSearch] = useState("");
  const [famResults, setFamResults] = useState([]);
  const [famRelation, setFamRelation] = useState("Spouse");
  const [famMemberId, setFamMemberId] = useState("");

  const { data: configData } = useAsync(() => patientsApi.config(), []);
  const { data, loading, error, reload } = useAsync(() => patientsApi.get(id), [id]);

  if (loading && !data) {
    return (
      <div className="flex justify-center py-20">
        <Spinner label="Loading patient 360 profile..." />
      </div>
    );
  }
  if (error || !data?.patient) {
    return <ErrorState message={error?.message || "Patient not found."} onRetry={reload} />;
  }

  const patient = data.patient;
  const invoices = data.invoices || [];
  const consultations = data.consultations || [];
  const appointments = data.appointments || [];
  const timeline = data.timeline || [];
  const stats = patient.stats || {};

  const handleExportRecord = async () => {
    setPdfBusy(true);
    try {
      await exportPatientRecordPdf({
        clinicName: configData?.clinicName || "DNA Skin & Dental Clinic",
        preparedBy: user?.name || "Administrator",
        patient,
        invoices,
        consultations,
        appointments,
      });
    } catch (err) {
      toast.error(err.message || "Could not export patient record PDF");
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDeletePatient = async (permanent = false) => {
    try {
      const res = permanent ? await patientsApi.permanentRemove(patient.id) : await patientsApi.remove(patient.id);
      toast.success(
        res.deleted
          ? `${patient.fullName} permanently deleted`
          : `${patient.fullName} moved to Trash / Restore panel`,
      );
      navigate("/admin/patients");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleRestorePatient = async () => {
    try {
      await patientsApi.restore(patient.id);
      toast.success(`${patient.fullName} restored to active patients`);
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleCancelInvoice = async (invDoc) => {
    if (!window.confirm(`Cancel invoice ${invDoc.invoiceNumber}?`)) return;
    try {
      await patientsApi.cancelInvoice(invDoc.id, "Cancelled from patient profile");
      toast.success(`Invoice ${invDoc.invoiceNumber} cancelled`);
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleConfirmDeleteInvoice = async () => {
    if (!deleteInvoiceTarget) return;
    setDeletingInvoice(true);
    try {
      await patientsApi.deleteInvoice(deleteInvoiceTarget.id, "Deleted mistakenly added invoice");
      toast.success(`Invoice ${deleteInvoiceTarget.invoiceNumber} permanently deleted`);
      setDeleteInvoiceTarget(null);
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeletingInvoice(false);
    }
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!noteText.trim()) return;
    setSavingNote(true);
    try {
      await patientsApi.addNote(patient.id, { text: noteText.trim(), category: noteCat, recordedDate: noteDate });
      setNoteText("");
      toast.success("Note saved");
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingNote(false);
    }
  };

  const handleAddQuestionnaire = async (e) => {
    e.preventDefault();
    const cleanRows = qRows.filter((r) => r.question.trim());
    if (!cleanRows.length) return;
    setSavingQ(true);
    try {
      await patientsApi.addQuestionnaire(patient.id, { title: qTitle.trim(), recordedDate: qDate, answers: cleanRows });
      toast.success("Medical questionnaire recorded");
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingQ(false);
    }
  };

  const handleAddConsent = async (e) => {
    e.preventDefault();
    if (!cTitle.trim()) return;
    setSavingC(true);
    try {
      await patientsApi.addConsent(patient.id, {
        title: cTitle.trim(),
        consentDate: cDate,
        signedByPatient: cSigned,
        doctorName: cDoctor.trim() || undefined,
        notes: cNotes.trim() || undefined,
      });
      setCNotes("");
      toast.success("Consent recorded");
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingC(false);
    }
  };

  const handleUploadFile = async (e) => {
    e.preventDefault();
    if (!fFile || !fTitle.trim()) return toast.error("Enter file title and choose an image or PDF.");
    setSavingF(true);
    try {
      await patientsApi.uploadFile(patient.id, { title: fTitle.trim(), category: fCategory, fileDate: fDate, notes: fNotes.trim() || undefined }, fFile);
      setFTitle("");
      setFNotes("");
      setFFile(null);
      toast.success("File uploaded");
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingF(false);
    }
  };

  const searchFamilyPatients = async (val) => {
    setFamSearch(val);
    if (!val.trim()) return setFamResults([]);
    try {
      const res = await patientsApi.list({ q: val.trim(), limit: 8 });
      setFamResults((res.items || []).filter((x) => x.id !== patient.id));
    } catch {
      setFamResults([]);
    }
  };

  const handleLinkFamily = async (e) => {
    e.preventDefault();
    if (!famMemberId) return;
    try {
      await patientsApi.linkFamily(patient.id, { memberPatientId: famMemberId, relation: famRelation });
      toast.success("Family member linked");
      setFamMemberId("");
      setFamSearch("");
      setFamResults([]);
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/admin/patients" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-indigo-700">
          <Icon name="chevronLeft" className="h-4 w-4" /> Back to Patients
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon="calendar"
            onClick={() =>
              navigate(
                `/admin/appointments?patientId=${encodeURIComponent(patient.id)}&patientName=${encodeURIComponent(patient.fullName)}&patientPhone=${encodeURIComponent(patient.phone || "")}`,
              )
            }
          >
            Book Appointment
          </Button>
          <Button
            variant="secondary"
            size="sm"
            icon="clipboard"
            onClick={() =>
              navigate(
                `/admin/consultations?patientId=${encodeURIComponent(patient.id)}&patientName=${encodeURIComponent(patient.fullName)}&patientPhone=${encodeURIComponent(patient.phone || "")}`,
              )
            }
          >
            Add Consultation
          </Button>
          <Button variant="secondary" size="sm" icon="download" loading={pdfBusy} onClick={handleExportRecord}>
            Patient Record PDF
          </Button>
          <Button size="sm" icon="plus" onClick={() => setShowAddInvoice(true)}>
            Add Invoice
          </Button>
        </div>
      </div>

      {/* Archived / Trash Banner */}
      {patient.isActive === false && isAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          <div>
            <p className="font-extrabold">This patient is in Trash / Archived</p>
            <p className="text-amber-800">Restore to reactivate pending dues and billing, or permanently delete from clinic records.</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" icon="refresh" onClick={handleRestorePatient}>
              Restore Patient
            </Button>
            <Button size="sm" variant="danger" icon="trash" onClick={() => setDeleteConfirm(true)}>
              Permanent Delete
            </Button>
          </div>
        </div>
      )}

      {/* Patient Hero Card */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {patient.photoUrl ? (
              <img src={assetUrl(patient.photoUrl)} alt={patient.fullName} className="h-20 w-20 rounded-2xl border border-slate-200 object-cover" />
            ) : (
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-indigo-100 text-2xl font-extrabold text-indigo-700">
                {patient.fullName.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-slate-900">{patient.fullName}</h1>
                <Pill tone="indigo">{patient.patientCode}</Pill>
                <Pill tone="slate">{patient.patientType || "New patient"}</Pill>
              </div>
              <p className="mt-1 text-xs font-semibold text-slate-500">
                {patient.gender} · {patient.age != null ? `${patient.age} Yrs` : "Age —"}
                {patient.dateOfBirth ? ` · DOB ${formatDate(patient.dateOfBirth)}` : ""}
                {patient.bloodGroup ? ` · Blood ${patient.bloodGroup}` : ""}
              </p>
              <p className="mt-1 font-mono text-xs text-slate-600">
                {patient.phone}
                {patient.email ? ` · ${patient.email}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-xl bg-slate-50 px-3.5 py-2 text-right">
              <p className="text-[10px] font-bold uppercase text-slate-400">Total Billed</p>
              <p className="text-sm font-extrabold tabular-nums text-slate-900">{formatMoney(stats.totalBilled || 0)}</p>
            </div>
            <div className="rounded-xl bg-emerald-50 px-3.5 py-2 text-right">
              <p className="text-[10px] font-bold uppercase text-emerald-700">Total Paid</p>
              <p className="text-sm font-extrabold tabular-nums text-emerald-800">{formatMoney(stats.totalPaid || 0)}</p>
            </div>
            <div className="rounded-xl bg-rose-50 px-3.5 py-2 text-right">
              <p className="text-[10px] font-bold uppercase text-rose-700">Pending Due</p>
              <p className="text-sm font-extrabold tabular-nums text-rose-800">{formatMoney(stats.pendingDue || 0)}</p>
            </div>
            <IconButton icon="edit" title="Edit Patient" onClick={() => setShowEditModal(true)} />
            {isAdmin && <IconButton icon="trash" tone="rose" title="Delete / Deactivate Patient" onClick={() => setDeleteConfirm(true)} />}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-5 flex flex-wrap gap-1 border-t border-slate-100 pt-3">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`cursor-pointer rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === t.key ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t.label}
              {t.key === "invoices" && ` (${invoices.length})`}
              {t.key === "files" && ` (${patient.files?.length || 0})`}
              {t.key === "notes" && ` (${patient.clinicalNotes?.length || 0})`}
            </button>
          ))}
        </div>
      </Card>

      {/* OVERVIEW TAB */}
      {tab === "overview" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Contact Information</h3>
              <Button variant="secondary" size="sm" icon="edit" onClick={() => setShowEditModal(true)}>
                Edit
              </Button>
            </div>
            <dl className="grid gap-3 sm:grid-cols-2 text-xs">
              <div>
                <dt className="font-bold uppercase text-[10px] text-slate-400">Phone</dt>
                <dd className="mt-0.5 font-mono font-semibold text-slate-800">{patient.phone}</dd>
              </div>
              <div>
                <dt className="font-bold uppercase text-[10px] text-slate-400">Secondary Phone</dt>
                <dd className="mt-0.5 font-mono text-slate-700">{patient.secondaryPhone || "—"}</dd>
              </div>
              <div>
                <dt className="font-bold uppercase text-[10px] text-slate-400">Email</dt>
                <dd className="mt-0.5 text-slate-700">{patient.email || "Not Found"}</dd>
              </div>
              <div>
                <dt className="font-bold uppercase text-[10px] text-slate-400">Reference</dt>
                <dd className="mt-0.5 text-slate-700">{patient.reference || "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-bold uppercase text-[10px] text-slate-400">Address</dt>
                <dd className="mt-0.5 text-slate-700">
                  {[patient.address, patient.locality, patient.city, patient.zipCode].filter(Boolean).join(", ") || "—"}
                </dd>
              </div>
            </dl>
          </Card>

          <Card className="lg:col-span-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Medical Alerts &amp; History</h3>
              <Button variant="secondary" size="sm" icon="plus" onClick={() => setShowEditModal(true)}>
                Update Alerts
              </Button>
            </div>
            {patient.medicalAlerts?.length ? (
              <div className="flex flex-wrap gap-2">
                {patient.medicalAlerts.map((al) => (
                  <Pill key={al} tone="amber">
                    {al}
                  </Pill>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">No Medical Alert recorded.</p>
            )}
            {patient.otherHistory && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <b>Other History:</b> {patient.otherHistory}
              </div>
            )}
          </Card>

          {/* Pending Invoices Quick Strip */}
          <Card className="lg:col-span-12 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">Recent Phase-Wise Invoices &amp; Balances</h3>
              <Button size="sm" icon="plus" onClick={() => setShowAddInvoice(true)}>
                Add Invoice
              </Button>
            </div>
            {!invoices.length ? (
              <p className="py-4 text-center text-xs text-slate-400">No invoices yet. Click + Add Invoice to bill a dental/skin procedure or sitting package.</p>
            ) : (
              <Table head={["Invoice #", "Invoice Date", "Procedures", "Total", "Paid", "Pending Due", "Status", { label: "Action", className: "text-right" }]}>
                {invoices.slice(0, 5).map((invDoc) => {
                  const meta = INV_STATUS_META[invDoc.paymentStatus] || { label: invDoc.paymentStatus, tone: "slate" };
                  return (
                    <tr key={invDoc.id}>
                      <td className="px-4 py-2.5 font-mono text-xs font-extrabold text-indigo-700">{invDoc.invoiceNumber}</td>
                      <td className="px-4 py-2.5 text-xs">{formatDate(invDoc.invoiceDate)}</td>
                      <td className="px-4 py-2.5 text-xs text-slate-700">{invDoc.items.map((i) => i.name).join(", ")}</td>
                      <td className="px-4 py-2.5 font-bold tabular-nums">{formatMoney(invDoc.grandTotal)}</td>
                      <td className="px-4 py-2.5 font-bold tabular-nums text-emerald-700">{formatMoney(invDoc.paidAmount)}</td>
                      <td className="px-4 py-2.5 font-extrabold tabular-nums text-rose-700">{formatMoney(invDoc.balanceDue)}</td>
                      <td className="px-4 py-2.5"><Pill tone={meta.tone}>{meta.label}</Pill></td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="flex justify-end gap-1.5">
                          {invDoc.status === "active" && invDoc.balanceDue > 0 && (
                            <Button size="sm" icon="rupee" onClick={() => setPayModalInvoice(invDoc)}>
                              Accept Payment
                            </Button>
                          )}
                          {invDoc.status === "active" && (
                            <IconButton icon="edit" title="Edit Invoice" onClick={() => setEditInvoice(invDoc)} />
                          )}
                          <IconButton
                            icon="download"
                            title="Invoice PDF Receipt"
                            onClick={() =>
                              exportPatientInvoicePdf({
                                clinicName: configData?.clinicName || "DNA Skin & Dental Clinic",
                                preparedBy: user?.name || "Administrator",
                                patient,
                                invoice: invDoc,
                              })
                            }
                          />
                          <IconButton
                            icon="printer"
                            title="Print Invoice Receipt"
                            onClick={() =>
                              printPatientInvoiceReceipt({
                                clinicName: configData?.clinicName || "DNA Skin & Dental Clinic",
                                preparedBy: user?.name || "Administrator",
                                patient,
                                invoice: invDoc,
                              })
                            }
                          />
                          <IconButton
                            icon="whatsapp"
                            tone="emerald"
                            title="Send Invoice & PDF on WhatsApp"
                            onClick={() => setWaInvoice(invDoc)}
                          />
                          {isAdmin && (
                            <IconButton
                              icon="trash"
                              tone="rose"
                              title="Delete Invoice Permanently"
                              onClick={() => setDeleteInvoiceTarget(invDoc)}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </Table>
            )}
          </Card>
        </div>
      )}

      {/* INVOICES & PHASE-WISE PAYMENTS TAB */}
      {tab === "invoices" && (
        <div className="space-y-4">
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Phase-Wise Invoices &amp; Date-Wise Installments</h3>
              <p className="text-xs text-slate-500">
                Collect partial amounts across sittings (e.g. ₹1,000 today, remaining ₹1,000 next visit) — every receipt records exact date &amp; collector.
              </p>
            </div>
            <Button icon="plus" onClick={() => setShowAddInvoice(true)}>
              Add Invoice
            </Button>
          </Card>

          {!invoices.length ? (
            <Card>
              <EmptyState
                icon="fileText"
                title="No invoices recorded"
                body="Create a procedure invoice with flexible date and accept full or partial sitting payments."
                action={<Button icon="plus" onClick={() => setShowAddInvoice(true)}>Create First Invoice</Button>}
              />
            </Card>
          ) : (
            invoices.map((invDoc) => {
              const meta = INV_STATUS_META[invDoc.paymentStatus] || { label: invDoc.paymentStatus, tone: "slate" };
              return (
                <Card key={invDoc.id} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-extrabold text-indigo-700">{invDoc.invoiceNumber}</span>
                        <Pill tone={meta.tone}>{meta.label}</Pill>
                        <span className="text-xs font-semibold text-slate-500">Invoice Date: {formatDate(invDoc.invoiceDate)}</span>
                        {invDoc.doctorName && <span className="text-xs text-slate-500">· {invDoc.doctorName}</span>}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {invDoc.items.map((it) => `${it.name}${it.quantity > 1 ? ` × ${it.quantity}` : ""} (${formatMoney(it.lineTotal)})`).join(" · ")}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <div className="text-right mr-2">
                        <p className="text-xs text-slate-500">
                          Total <b>{formatMoney(invDoc.grandTotal)}</b> · Paid <b className="text-emerald-700">{formatMoney(invDoc.paidAmount)}</b>
                        </p>
                        <p className="text-sm font-extrabold text-rose-700">Due: {formatMoney(invDoc.balanceDue)}</p>
                      </div>
                      {invDoc.status === "active" && invDoc.balanceDue > 0 && (
                        <Button size="sm" icon="rupee" onClick={() => setPayModalInvoice(invDoc)}>
                          Accept Payment
                        </Button>
                      )}
                      {invDoc.status === "active" && (
                        <Button size="sm" variant="secondary" icon="edit" onClick={() => setEditInvoice(invDoc)}>
                          Edit
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="secondary"
                        icon="download"
                        onClick={() =>
                          exportPatientInvoicePdf({
                            clinicName: configData?.clinicName || "DNA Skin & Dental Clinic",
                            preparedBy: user?.name || "Administrator",
                            patient,
                            invoice: invDoc,
                          })
                        }
                      >
                        Receipt PDF
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        icon="printer"
                        onClick={() =>
                          printPatientInvoiceReceipt({
                            clinicName: configData?.clinicName || "DNA Skin & Dental Clinic",
                            preparedBy: user?.name || "Administrator",
                            patient,
                            invoice: invDoc,
                          })
                        }
                      >
                        Print
                      </Button>
                      <Button
                        size="sm"
                        variant="success"
                        icon="whatsapp"
                        onClick={() => setWaInvoice(invDoc)}
                      >
                        WhatsApp (PDF)
                      </Button>
                      {isAdmin && invDoc.status === "active" && (
                        <IconButton icon="x" tone="rose" title="Cancel Invoice" onClick={() => handleCancelInvoice(invDoc)} />
                      )}
                      {isAdmin && (
                        <IconButton
                          icon="trash"
                          tone="rose"
                          title="Delete Invoice Permanently"
                          onClick={() => setDeleteInvoiceTarget(invDoc)}
                        />
                      )}
                    </div>
                  </div>

                  {/* Date-wise Installment Ledger */}
                  <div>
                    <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                      Date-Wise Payment History ({invDoc.payments?.length || 0} receipt{invDoc.payments?.length === 1 ? "" : "s"})
                    </p>
                    {!invDoc.payments?.length ? (
                      <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                        No payment collected yet on this invoice. Click <b>Accept Payment</b> when the patient pays.
                      </p>
                    ) : (
                      <Table head={["Receipt #", "Paid Date", "Method", "Sitting / Reference", "Collected By", { label: "Amount Paid", className: "text-right" }]}>
                        {invDoc.payments.map((pm) => (
                          <tr key={pm.id}>
                            <td className="px-3 py-2 font-mono text-xs font-bold text-slate-700">{pm.paymentNumber}</td>
                            <td className="px-3 py-2 text-xs font-semibold">{formatDate(pm.paidDate)}</td>
                            <td className="px-3 py-2">
                              <Pill tone="indigo">{formatAdminPaymentMethod(pm)}</Pill>
                            </td>
                            <td className="px-3 py-2 text-xs text-slate-600">
                              {[pm.note, pm.paymentReference].filter(Boolean).join(" · ") || "—"}
                            </td>
                            <td className="px-3 py-2 text-xs text-slate-500">{pm.collectedBy?.name || "—"}</td>
                            <td className="px-3 py-2 text-right font-extrabold tabular-nums text-emerald-700">{formatMoney(pm.amount)}</td>
                          </tr>
                        ))}
                      </Table>
                    )}
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* TIMELINE TAB */}
      {tab === "timeline" && (
        <Card>
          <h3 className="mb-4 text-sm font-extrabold text-slate-900">Date-Wise Patient Timeline</h3>
          {!timeline.length ? (
            <EmptyState icon="history" title="No timeline events yet" body="Appointments, consultations, invoices, payments, notes, and files appear here chronologically." />
          ) : (
            <ol className="relative ml-3 space-y-5 border-l-2 border-indigo-100 pl-6">
              {timeline.map((ev) => (
                <li key={ev.id} className="relative">
                  <span
                    className={`absolute -left-[33px] top-1 h-4 w-4 rounded-full ring-4 ring-white ${
                      ev.type === "payment"
                        ? "bg-emerald-500"
                        : ev.type === "invoice"
                          ? "bg-indigo-500"
                          : ev.type === "consultation"
                            ? "bg-sky-500"
                            : "bg-amber-500"
                    }`}
                  />
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-extrabold text-slate-900">{ev.title}</p>
                    <span className="text-xs font-bold text-indigo-600">
                      {formatDate(ev.date)}
                      {ev.time ? ` · ${ev.time}` : ""}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">{ev.subtitle}</p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      )}

      {/* NOTES TAB */}
      {tab === "notes" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900">Add Clinical Note</h3>
            <form onSubmit={handleAddNote} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Category">
                  <Select value={noteCat} onChange={(e) => setNoteCat(e.target.value)}>
                    <option value="Clinical">Clinical</option>
                    <option value="Treatment Plan">Treatment Plan</option>
                    <option value="Follow-up">Follow-up</option>
                  </Select>
                </Field>
                <Field label="Date (Flexible)">
                  <Input type="date" value={noteDate} onChange={(e) => setNoteDate(e.target.value)} />
                </Field>
              </div>
              <Field label="Note Details" required>
                <Textarea rows={4} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Tooth findings, prescription note, sitting plan..." />
              </Field>
              <Button type="submit" icon="plus" loading={savingNote}>
                Save Note
              </Button>
            </form>
          </Card>

          <Card className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">Clinical Notes History ({patient.clinicalNotes?.length || 0})</h3>
            {!patient.clinicalNotes?.length ? (
              <p className="py-6 text-center text-xs text-slate-400">No notes added yet.</p>
            ) : (
              patient.clinicalNotes.map((n) => (
                <div key={n.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Pill tone="indigo">{n.category}</Pill>
                      <span className="font-bold text-slate-700">{formatDate(n.recordedDate)}</span>
                      <span className="text-slate-400">by {n.createdByName}</span>
                    </div>
                    {isAdmin && (
                      <IconButton
                        icon="trash"
                        tone="rose"
                        onClick={async () => {
                          await patientsApi.deleteNote(patient.id, n.id);
                          reload({ silent: true });
                        }}
                      />
                    )}
                  </div>
                  <p className="text-slate-700 whitespace-pre-wrap">{n.text}</p>
                </div>
              ))
            )}
          </Card>
        </div>
      )}

      {/* MEDICAL QUESTIONNAIRES TAB */}
      {tab === "questionnaires" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900">Record Medical Questionnaire</h3>
            <form onSubmit={handleAddQuestionnaire} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Title" required>
                  <Input value={qTitle} onChange={(e) => setQTitle(e.target.value)} />
                </Field>
                <Field label="Date">
                  <Input type="date" value={qDate} onChange={(e) => setQDate(e.target.value)} />
                </Field>
              </div>
              {qRows.map((row, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 p-2.5 space-y-1.5">
                  <Input
                    value={row.question}
                    onChange={(e) => setQRows((prev) => prev.map((r, i) => (i === idx ? { ...r, question: e.target.value } : r)))}
                    placeholder="Question"
                  />
                  <Input
                    value={row.answer}
                    onChange={(e) => setQRows((prev) => prev.map((r, i) => (i === idx ? { ...r, answer: e.target.value } : r)))}
                    placeholder="Patient's answer (Yes / No / Details)"
                  />
                </div>
              ))}
              <div className="flex gap-2">
                <Button type="button" variant="secondary" size="sm" icon="plus" onClick={() => setQRows((prev) => [...prev, { question: "", answer: "" }])}>
                  Add Question
                </Button>
                <Button type="submit" icon="check" loading={savingQ}>
                  Save Questionnaire
                </Button>
              </div>
            </form>
          </Card>

          <Card className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">Recorded Questionnaires ({patient.questionnaires?.length || 0})</h3>
            {!patient.questionnaires?.length ? (
              <p className="py-6 text-center text-xs text-slate-400">No questionnaires recorded yet.</p>
            ) : (
              patient.questionnaires.map((q) => (
                <div key={q.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-2">
                  <div className="flex justify-between font-bold">
                    <span className="text-slate-900">{q.title}</span>
                    <span className="text-indigo-600">{formatDate(q.recordedDate)}</span>
                  </div>
                  <div className="space-y-1">
                    {q.answers.map((a, idx) => (
                      <p key={idx} className="text-slate-600">
                        <b>{a.question}:</b> {a.answer || "—"}
                      </p>
                    ))}
                  </div>
                </div>
              ))
            )}
          </Card>
        </div>
      )}

      {/* CONSENTS TAB */}
      {tab === "consents" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900">Record Procedure Consent</h3>
            <form onSubmit={handleAddConsent} className="space-y-3">
              <Field label="Consent Title" required>
                <Input value={cTitle} onChange={(e) => setCTitle(e.target.value)} />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Consent Date">
                  <Input type="date" value={cDate} onChange={(e) => setCDate(e.target.value)} />
                </Field>
                <Field label="Doctor Name">
                  <Input value={cDoctor} onChange={(e) => setCDoctor(e.target.value)} placeholder="Dr. Zoya" />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <input type="checkbox" checked={cSigned} onChange={(e) => setCSigned(e.target.checked)} className="h-4 w-4 rounded" />
                Signed by patient / guardian
              </label>
              <Field label="Notes">
                <Textarea rows={2} value={cNotes} onChange={(e) => setCNotes(e.target.value)} />
              </Field>
              <Button type="submit" icon="check" loading={savingC}>
                Save Consent
              </Button>
            </form>
          </Card>

          <Card className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">Recorded Consents ({patient.consents?.length || 0})</h3>
            {!patient.consents?.length ? (
              <p className="py-6 text-center text-xs text-slate-400">No consents recorded yet.</p>
            ) : (
              patient.consents.map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{c.title}</span>
                    <Pill tone={c.signedByPatient ? "emerald" : "amber"}>{c.signedByPatient ? "Signed" : "Pending"}</Pill>
                  </div>
                  <p className="text-slate-500">
                    {formatDate(c.consentDate)}
                    {c.doctorName ? ` · ${c.doctorName}` : ""} · recorded by {c.createdByName}
                  </p>
                  {c.notes && <p className="text-slate-600">{c.notes}</p>}
                </div>
              ))
            )}
          </Card>
        </div>
      )}

      {/* FILES TAB */}
      {tab === "files" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-5">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900">Upload Clinical File / X-Ray / PDF</h3>
            <form onSubmit={handleUploadFile} className="space-y-3">
              <Field label="File Title" required>
                <Input value={fTitle} onChange={(e) => setFTitle(e.target.value)} placeholder="e.g. OPG X-Ray / Blood Sugar Report" />
              </Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Category">
                  <Select value={fCategory} onChange={(e) => setFCategory(e.target.value)}>
                    <option value="X-Ray">X-Ray</option>
                    <option value="Before/After">Before/After</option>
                    <option value="Lab Report">Lab Report</option>
                    <option value="Prescription">Prescription</option>
                    <option value="Consent">Consent Scan</option>
                    <option value="Other">Other</option>
                  </Select>
                </Field>
                <Field label="Date">
                  <Input type="date" value={fDate} onChange={(e) => setFDate(e.target.value)} />
                </Field>
              </div>
              <Field label="Select Image or PDF" required>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={(e) => setFFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-700"
                />
              </Field>
              <Field label="Notes (optional)">
                <Input value={fNotes} onChange={(e) => setFNotes(e.target.value)} />
              </Field>
              <Button type="submit" icon="upload" loading={savingF}>
                Upload File
              </Button>
            </form>
          </Card>

          <Card className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">Uploaded Files ({patient.files?.length || 0})</h3>
            {!patient.files?.length ? (
              <p className="py-6 text-center text-xs text-slate-400">No files uploaded yet.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {patient.files.map((f) => (
                  <div key={f.id} className="rounded-xl border border-slate-200 p-3 text-xs space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">{f.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {f.category} · {formatDate(f.fileDate)}
                        </p>
                      </div>
                      {isAdmin && (
                        <IconButton
                          icon="trash"
                          tone="rose"
                          onClick={async () => {
                            await patientsApi.deleteFile(patient.id, f.id);
                            reload({ silent: true });
                          }}
                        />
                      )}
                    </div>
                    <a
                      href={assetUrl(f.viewUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-2.5 py-1.5 font-bold text-indigo-700 hover:bg-indigo-100"
                    >
                      <Icon name="eye" className="h-3.5 w-3.5" />
                      {f.mimeType === "application/pdf" ? "Open PDF" : "View Image"}
                    </a>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {/* FAMILY MEMBERS TAB */}
      {tab === "family" && (
        <div className="grid gap-5 lg:grid-cols-12">
          <Card className="lg:col-span-5 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">Link Family Member</h3>
            <form onSubmit={handleLinkFamily} className="space-y-3">
              <Field label="Search Registered Patient">
                <Input value={famSearch} onChange={(e) => searchFamilyPatients(e.target.value)} placeholder="Type name, phone, or P-ID..." />
              </Field>
              {famResults.length > 0 && (
                <div className="max-h-40 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                  {famResults.map((cand) => (
                    <button
                      key={cand.id}
                      type="button"
                      onClick={() => {
                        setFamMemberId(cand.id);
                        setFamSearch(`${cand.fullName} (${cand.patientCode})`);
                        setFamResults([]);
                      }}
                      className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left hover:bg-indigo-50"
                    >
                      <span className="font-bold">{cand.fullName} ({cand.patientCode})</span>
                      <span className="font-mono text-slate-500">{cand.phone}</span>
                    </button>
                  ))}
                </div>
              )}
              <Field label="Relation">
                <Select value={famRelation} onChange={(e) => setFamRelation(e.target.value)}>
                  <option value="Spouse">Spouse</option>
                  <option value="Child">Child</option>
                  <option value="Parent">Parent</option>
                  <option value="Sibling">Sibling</option>
                  <option value="Other">Other</option>
                </Select>
              </Field>
              <Button type="submit" icon="plus" disabled={!famMemberId}>
                Link Member
              </Button>
            </form>
          </Card>

          <Card className="lg:col-span-7 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900">Linked Family Members ({patient.familyMembers?.length || 0})</h3>
            {!patient.familyMembers?.length ? (
              <p className="py-6 text-center text-xs text-slate-400">No family members linked yet.</p>
            ) : (
              <div className="space-y-2">
                {patient.familyMembers.map((fm) => (
                  <div key={fm.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-xs">
                    <Link to={`/admin/patients/${fm.patient.id}`} className="font-bold text-indigo-700 hover:underline">
                      {fm.patient.fullName} ({fm.patient.patientCode}) · {fm.relation} · {fm.patient.phone}
                    </Link>
                    <IconButton
                      icon="x"
                      tone="rose"
                      onClick={async () => {
                        await patientsApi.unlinkFamily(patient.id, fm.id);
                        reload({ silent: true });
                      }}
                    />
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      {showEditModal && (
        <PatientFormModal
          open
          patient={patient}
          alertPresets={configData?.alertPresets || []}
          canDeleteAlerts={isAdmin}
          onClose={() => setShowEditModal(false)}
          onSaved={() => reload({ silent: true })}
        />
      )}

      {showAddInvoice && (
        <AddPatientInvoiceModal
          patient={patient}
          config={configData}
          onClose={() => setShowAddInvoice(false)}
          onSaved={() => {
            setTab("invoices");
            reload({ silent: true });
          }}
        />
      )}

      {editInvoice && (
        <AddPatientInvoiceModal
          patient={patient}
          config={configData}
          invoice={editInvoice}
          onClose={() => setEditInvoice(null)}
          onSaved={() => {
            setEditInvoice(null);
            setTab("invoices");
            reload({ silent: true });
          }}
        />
      )}

      {payModalInvoice && (
        <AcceptInvoicePaymentModal
          invoice={payModalInvoice}
          patient={patient}
          config={configData}
          onClose={() => setPayModalInvoice(null)}
          onSaved={() => reload({ silent: true })}
        />
      )}

      {waInvoice && (
        <WhatsAppReceiptModal
          title={`WhatsApp Invoice · ${waInvoice.invoiceNumber}`}
          subtitle={`${patient.fullName} (${patient.patientCode})`}
          initialPhone={patient.phone || ""}
          initialMessage={buildInvoiceWhatsAppMessage({
            clinicName: configData?.clinicName || "DNA Skin & Dental Clinic",
            patient,
            invoice: waInvoice,
          })}
          defaultFilename={`${waInvoice.invoiceNumber || "INVOICE"}-${patient.patientCode}.pdf`}
          buildPdfBlob={() =>
            exportPatientInvoicePdf({
              clinicName: configData?.clinicName || "DNA Skin & Dental Clinic",
              preparedBy: user?.name || "Administrator",
              patient,
              invoice: waInvoice,
              returnBlob: true,
            })
          }
          onClose={() => setWaInvoice(null)}
        />
      )}

      {deleteInvoiceTarget && (
        <Dialog
          open
          onClose={() => setDeleteInvoiceTarget(null)}
          title={`Permanently Delete ${deleteInvoiceTarget.invoiceNumber}?`}
          subtitle="This action cannot be undone"
          icon="trash"
          footer={
            <>
              <Button variant="secondary" onClick={() => setDeleteInvoiceTarget(null)}>
                Cancel
              </Button>
              <Button variant="danger" icon="trash" loading={deletingInvoice} onClick={handleConfirmDeleteInvoice}>
                Delete Invoice Permanently
              </Button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            Delete invoice <b>{deleteInvoiceTarget.invoiceNumber}</b> (Total{" "}
            <b>{formatMoney(deleteInvoiceTarget.grandTotal)}</b>, Paid{" "}
            <b>{formatMoney(deleteInvoiceTarget.paidAmount)}</b>)? This permanently removes it from the patient ledger,
            pending balance, and clinic Profit &amp; Loss reports.
          </p>
        </Dialog>
      )}

      {deleteConfirm && (
        <Dialog
          open
          onClose={() => setDeleteConfirm(false)}
          title={patient.isActive === false ? `Permanently Delete ${patient.fullName}?` : `Move ${patient.fullName} to Trash / Restore?`}
          icon="trash"
          footer={
            <>
              <Button variant="secondary" onClick={() => setDeleteConfirm(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                icon="trash"
                onClick={() => handleDeletePatient(patient.isActive === false)}
              >
                {patient.isActive === false ? "Delete Permanently" : "Move to Trash"}
              </Button>
            </>
          }
        >
          {patient.isActive === false ? (
            <div className="space-y-2 text-xs text-slate-700">
              <p>
                This permanently erases <b>{patient.fullName}</b>, all uploaded files, and all linked invoices (<b>cannot be undone</b>).
              </p>
              {((stats.totalPaid || 0) > 0 || (stats.pendingDue || 0) > 0) && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800">
                  <b>Financial Warning:</b> Paid <b>{formatMoney(stats.totalPaid || 0)}</b> &amp; Due <b>{formatMoney(stats.pendingDue || 0)}</b> will be erased from P&amp;L.
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-600">
              The patient will move to <b>Trash / Restore</b> so you can recover pending dues anytime, or permanently delete them later from Trash.
            </p>
          )}
        </Dialog>
      )}
    </div>
  );
}
