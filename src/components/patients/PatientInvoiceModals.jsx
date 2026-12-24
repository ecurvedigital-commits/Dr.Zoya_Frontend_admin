import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { patientsApi } from "../../api/services";
import Icon from "../Icon";
import { Button, Dialog, Field, FormError, IconButton, Input, Pill, Select, Textarea } from "../ui";
import { useToast } from "../../context/contexts";
import { clinicDateKey, formatDate, formatMoney } from "../../utils/format";
import { newIdempotencyKey } from "../../utils/inventory";

const round2 = (n) => Math.round((Number(n || 0) + Number.EPSILON) * 100) / 100;

function buildClientUpiUri({ upiId, merchantName, amount, note }) {
  if (!upiId || !(amount > 0)) return "";
  const params = new URLSearchParams({
    pa: String(upiId).trim(),
    pn: String(merchantName || "DNA Skin & Dental Clinic").trim(),
    am: Number(amount).toFixed(2),
    cu: "INR",
    tn: String(note || "Clinic Payment").slice(0, 60),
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

const METHOD_META = [
  { id: "upi_qr", label: "UPI / QR" },
  { id: "cash", label: "Cash" },
  { id: "card", label: "Card" },
  { id: "split", label: "Split Pay" },
];

function computeSplitState(targetAmount, splitValues) {
  const cash = round2(Math.max(0, Number(splitValues?.cash || 0)));
  const upi_qr = round2(Math.max(0, Number(splitValues?.upi_qr || 0)));
  const card = round2(Math.max(0, Number(splitValues?.card || 0)));
  const enteredTotal = round2(cash + upi_qr + card);
  const target = round2(Math.max(0, Number(targetAmount || 0)));
  const diff = round2(target - enteredTotal);
  const matched = target > 0 && Math.abs(diff) <= 0.01;
  return { cash, upi_qr, card, enteredTotal, diff, matched };
}

function AdminPaymentMethodAndSplit({
  totalAmount,
  paymentMethod,
  onMethodChange,
  splitValues,
  onSplitChange,
  upiId,
  merchantName,
  qrNote,
  compact = false,
}) {
  const splitState = computeSplitState(totalAmount, splitValues);
  const qrAmount = paymentMethod === "split" ? splitState.upi_qr : round2(Math.max(0, Number(totalAmount || 0)));
  const showQrPanel = (paymentMethod === "upi_qr" && qrAmount > 0) || (paymentMethod === "split" && splitState.upi_qr > 0);
  const liveUpiUri =
    showQrPanel && upiId && qrAmount > 0
      ? buildClientUpiUri({ upiId, merchantName, amount: qrAmount, note: qrNote })
      : "";
  const qrUrl = useQrDataUrl(liveUpiUri);

  return (
    <div className="space-y-3">
      <div>
        <p className="mb-1.5 text-xs font-semibold text-slate-700">Payment Method *</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {METHOD_META.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onMethodChange(m.id)}
              className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-bold transition ${
                paymentMethod === m.id
                  ? "border-indigo-500 bg-indigo-50 text-indigo-700 shadow-sm"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {paymentMethod === "split" && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
            <span className="uppercase tracking-wider text-amber-900">
              Split Payment Breakdown (Target: {formatMoney(totalAmount)})
            </span>
            {splitState.matched ? (
              <span className="text-emerald-700">Matched {formatMoney(totalAmount)}</span>
            ) : splitState.diff > 0 ? (
              <span className="text-rose-700">Short by {formatMoney(splitState.diff)}</span>
            ) : (
              <span className="text-rose-700">Over by {formatMoney(Math.abs(splitState.diff))}</span>
            )}
          </div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <Field label="Cash (₹)">
              <Input
                type="number"
                min="0"
                step="any"
                placeholder="0"
                value={splitValues?.cash ?? ""}
                onChange={(e) => onSplitChange({ ...splitValues, cash: e.target.value })}
              />
            </Field>
            <Field label="UPI / QR (₹)">
              <Input
                type="number"
                min="0"
                step="any"
                placeholder="0"
                value={splitValues?.upi_qr ?? ""}
                onChange={(e) => onSplitChange({ ...splitValues, upi_qr: e.target.value })}
              />
            </Field>
            <Field label="Card (₹)">
              <Input
                type="number"
                min="0"
                step="any"
                placeholder="0"
                value={splitValues?.card ?? ""}
                onChange={(e) => onSplitChange({ ...splitValues, card: e.target.value })}
              />
            </Field>
          </div>
        </div>
      )}

      {showQrPanel && (
        <div className="flex flex-col items-center rounded-xl border border-indigo-200 bg-white p-3 text-center">
          {upiId ? (
            qrUrl ? (
              <>
                <img
                  src={qrUrl}
                  alt="UPI QR"
                  className={`${compact ? "h-32 w-32" : "h-36 w-36"} rounded-lg border border-slate-100`}
                />
                <p className="mt-1.5 text-xs font-extrabold text-slate-900">
                  Scan to Pay {formatMoney(qrAmount)}
                  {paymentMethod === "split" ? " (UPI Share)" : ""}
                </p>
                <p className="text-[11px] text-slate-500">
                  {merchantName || "DNA Skin & Dental Clinic"} · {upiId}
                </p>
              </>
            ) : (
              <p className="text-xs text-slate-400">Generating QR...</p>
            )
          ) : (
            <p className="text-xs font-semibold text-amber-700">Clinic UPI ID is not configured in Admin Settings.</p>
          )}
        </div>
      )}
    </div>
  );
}

const LAB_TEMPLATES = [
  { name: "Zirconia Crown Lab Fee", category: "Lab Order", unitPrice: 3500 },
  { name: "PFM Crown / Bridge Lab", category: "Lab Order", unitPrice: 1800 },
  { name: "Flexible Complete Denture Lab", category: "Lab Order", unitPrice: 6000 },
  { name: "Orthodontic Retainer / Aligner Lab", category: "Lab Order", unitPrice: 2500 },
];

const CONSULT_TEMPLATES = [
  { name: "Dental OPD Consultation", category: "Consultation", unitPrice: 500 },
  { name: "Skin / Dermatology Consultation", category: "Consultation", unitPrice: 600 },
  { name: "Follow-up Sitting Checkup", category: "Consultation", unitPrice: 200 },
];

/**
 * Add or Edit Invoice modal with flexible Invoice Date, Cliniify-style Right-side Item Picker,
 * Split Payment support, and Option B editable payments when editing.
 */
export function AddPatientInvoiceModal({ patient, config, invoice = null, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(invoice?.id);
  const isAdmin = Boolean(config?.isAdmin);
  const maxDisc = Number(config?.maxDiscountPercent ?? 100);
  const services = config?.services || [];
  const doctors = config?.doctors || [];

  const [invoiceDate, setInvoiceDate] = useState(() => invoice?.invoiceDate || clinicDateKey());
  const [department, setDepartment] = useState(() => invoice?.department || "Dental");
  const [doctorId, setDoctorId] = useState(() => invoice?.doctorId || "");
  const [discountType, setDiscountType] = useState(() => invoice?.discountType || "percent");
  const [discountValue, setDiscountValue] = useState(() =>
    invoice ? String(invoice.discountType === "amount" ? invoice.discountAmount ?? 0 : invoice.discountPercent ?? 0) : "0",
  );
  const [notes, setNotes] = useState(() => invoice?.notes || "");
  const [items, setItems] = useState(() =>
    (invoice?.items || []).map((it, idx) => ({
      key: `${it.serviceId || "item"}-${idx}-${Date.now()}`,
      serviceId: it.serviceId || null,
      name: it.name || "",
      category: it.category || "Procedure",
      quantity: it.quantity ?? 1,
      unitPrice: it.unitPrice ?? 0,
      lockedPrice: Boolean(it.serviceId && Number(it.unitPrice || 0) > 0 && !isAdmin),
    })),
  );
  const [editPayments, setEditPayments] = useState(() =>
    (invoice?.payments || []).map((p, idx) => ({
      key: p.id || `pay-${idx}`,
      id: p.id,
      paymentReceiptNo: p.paymentReceiptNo,
      amount: String(p.amount ?? 0),
      paidDate: p.paidDate || clinicDateKey(),
      paymentMethod: p.paymentMethod || "cash",
      paymentSplit: {
        cash: p.paymentSplit?.cash ? String(p.paymentSplit.cash) : "",
        upi_qr: p.paymentSplit?.upi_qr ? String(p.paymentSplit.upi_qr) : "",
        card: p.paymentSplit?.card ? String(p.paymentSplit.card) : "",
      },
      paymentReference: p.paymentReference || "",
      note: p.note || "",
    })),
  );

  // Right-side catalog panel state
  const [pickerTab, setPickerTab] = useState("procedures");
  const [pickerSearch, setPickerSearch] = useState("");
  const [customName, setCustomName] = useState("");
  const [customCat, setCustomCat] = useState("Procedure");
  const [customPrice, setCustomPrice] = useState("");

  // Payment step toggle (when user clicks "Save & Accept Payment" in Create mode)
  const [collectMode, setCollectMode] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paidDate, setPaidDate] = useState(() => clinicDateKey());
  const [paymentMethod, setPaymentMethod] = useState("upi_qr");
  const [splitValues, setSplitValues] = useState({ cash: "", upi_qr: "", card: "" });
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentNote, setPaymentNote] = useState("Phase 1 Sitting");

  const [idemKey] = useState(() => newIdempotencyKey("pinv"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const addProcedureItem = (entry) => {
    setItems((prev) => {
      const idx = entry.serviceId
        ? prev.findIndex((x) => x.serviceId === entry.serviceId)
        : prev.findIndex((x) => !x.serviceId && x.name.toLowerCase() === entry.name.toLowerCase());
      if (idx >= 0) {
        return prev.map((x, i) => (i === idx ? { ...x, quantity: Number(x.quantity || 1) + 1 } : x));
      }
      return [
        ...prev,
        {
          key: `${Date.now()}-${Math.random()}`,
          serviceId: entry.serviceId || null,
          name: entry.name,
          category: entry.category || "Procedure",
          quantity: 1,
          unitPrice: Number(entry.unitPrice || 0),
          lockedPrice: Boolean(entry.serviceId && Number(entry.unitPrice || 0) > 0 && !isAdmin),
        },
      ];
    });
  };

  const addCustomItem = () => {
    if (!customName.trim()) return;
    addProcedureItem({
      name: customName.trim(),
      category: customCat,
      unitPrice: Math.max(0, Number(customPrice || 0)),
    });
    setCustomName("");
    setCustomPrice("");
  };

  const subtotal = round2(items.reduce((s, it) => s + Number(it.quantity || 0) * Number(it.unitPrice || 0), 0));
  const maxAllowedAmt = round2((subtotal * maxDisc) / 100);
  const rawDiscVal = Math.max(0, Number(discountValue || 0));
  const discAmt =
    discountType === "amount"
      ? round2(Math.min(subtotal, rawDiscVal))
      : round2((subtotal * Math.min(100, rawDiscVal)) / 100);
  const discPct =
    subtotal > 0 ? round2((discAmt / subtotal) * 100) : discountType === "percent" ? Math.min(100, rawDiscVal) : 0;
  const grandTotal = round2(Math.max(0, subtotal - discAmt));

  const payAmtNum = round2(Math.max(0, Number(paymentAmount || 0)));
  const remainingAfterPay = round2(Math.max(0, grandTotal - payAmtNum));
  const createSplit = computeSplitState(payAmtNum, splitValues);
  const editedPaidTotal = round2(editPayments.reduce((s, p) => s + Math.max(0, Number(p.amount || 0)), 0));
  const editedBalanceDue = round2(Math.max(0, grandTotal - editedPaidTotal));

  const submitInvoice = async (withPayment) => {
    setError("");
    if (items.length === 0) return setError("Add at least one procedure or billable item from the right panel.");
    if (discAmt > maxAllowedAmt + 0.01) {
      return setError(`Discount cannot exceed ${maxDisc}% (max ${formatMoney(maxAllowedAmt)}).`);
    }

    const chosenDoc = doctors.find((d) => d.id === doctorId);
    const serializedItems = items.map((it) => ({
      serviceId: it.serviceId || undefined,
      category: it.category,
      name: it.name,
      quantity: Number(it.quantity || 1),
      unitPrice: Number(it.unitPrice || 0),
    }));

    if (isEdit) {
      for (let idx = 0; idx < editPayments.length; idx += 1) {
        const ep = editPayments[idx];
        const amt = round2(Number(ep.amount || 0));
        if (!(amt > 0)) return setError(`Payment #${idx + 1} amount must be greater than ₹0.`);
        if (!ep.paidDate) return setError(`Payment #${idx + 1} requires a valid payment date.`);
        if (ep.paymentMethod === "split") {
          const sp = computeSplitState(amt, ep.paymentSplit);
          if (!sp.matched) {
            return setError(`Split payment breakdown for payment #${idx + 1} must total ${formatMoney(amt)}.`);
          }
        }
      }
      if (editedPaidTotal > grandTotal + 0.01) {
        return setError(
          `Total recorded payments (${formatMoney(editedPaidTotal)}) cannot exceed Invoice Grand Total (${formatMoney(grandTotal)}).`,
        );
      }

      setSaving(true);
      try {
        const res = await patientsApi.updateInvoice(invoice.id, {
          invoiceDate,
          department,
          doctorId: chosenDoc?.id || null,
          doctorName: chosenDoc?.name || null,
          items: serializedItems,
          discountType,
          discountValue: rawDiscVal,
          discountPercent: discPct,
          discountAmount: discAmt,
          notes: notes.trim() || undefined,
          payments: editPayments.map((ep) => {
            const amt = round2(Number(ep.amount || 0));
            const sp = computeSplitState(amt, ep.paymentSplit);
            return {
              id: ep.id,
              amount: amt,
              paidDate: ep.paidDate,
              paymentMethod: ep.paymentMethod,
              ...(ep.paymentMethod === "split"
                ? { paymentSplit: { cash: sp.cash, upi_qr: sp.upi_qr, card: sp.card } }
                : {}),
              paymentReference: ep.paymentReference.trim() || undefined,
              note: ep.note.trim() || undefined,
            };
          }),
        });
        toast.success(`Invoice ${res.invoice.invoiceNumber} updated!`);
        onSaved?.(res.invoice);
        onClose();
      } catch (err) {
        setError(err.message);
      } finally {
        setSaving(false);
      }
      return;
    }

    if (withPayment) {
      if (payAmtNum <= 0) return setError("Enter a valid partial or full payment amount greater than ₹0.");
      if (payAmtNum > grandTotal + 0.01) return setError(`Payment amount cannot exceed Grand Total (${formatMoney(grandTotal)}).`);
      if (paymentMethod === "split" && !createSplit.matched) {
        return setError(`Split payment amounts must equal ${formatMoney(payAmtNum)}.`);
      }
      const needsUpi = paymentMethod === "upi_qr" || (paymentMethod === "split" && createSplit.upi_qr > 0);
      if (needsUpi && !config?.upiId) return setError("Clinic UPI ID is not configured in Admin Settings.");
    }

    setSaving(true);
    try {
      const res = await patientsApi.createInvoice(patient.id, {
        invoiceDate,
        department,
        doctorId: chosenDoc?.id || undefined,
        doctorName: chosenDoc?.name || undefined,
        items: serializedItems,
        discountType,
        discountValue: rawDiscVal,
        discountPercent: discPct,
        discountAmount: discAmt,
        notes: notes.trim() || undefined,
        collectNow: withPayment,
        ...(withPayment
          ? {
              paymentAmount: payAmtNum,
              paidDate,
              paymentMethod,
              ...(paymentMethod === "split"
                ? { paymentSplit: { cash: createSplit.cash, upi_qr: createSplit.upi_qr, card: createSplit.card } }
                : {}),
              paymentReference: paymentReference.trim() || undefined,
              paymentNote: paymentNote.trim() || undefined,
            }
          : {}),
        idempotencyKey: idemKey,
      });
      toast.success(
        withPayment
          ? `Invoice ${res.invoice.invoiceNumber} created & ${formatMoney(res.invoice.paidAmount)} recorded!`
          : `Invoice ${res.invoice.invoiceNumber} saved (Due: ${formatMoney(res.invoice.balanceDue)})`,
      );
      onSaved?.(res.invoice);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const catalogList =
    pickerTab === "procedures"
      ? services.map((s) => ({
          key: s.id,
          serviceId: s.id,
          name: s.name,
          subtitle: s.department,
          category: "Procedure",
          unitPrice: s.defaultFee ?? 0,
        }))
      : pickerTab === "lab"
        ? LAB_TEMPLATES.map((t, i) => ({ ...t, key: `lab-${i}`, subtitle: "Lab Work" }))
        : CONSULT_TEMPLATES.map((t, i) => ({ ...t, key: `con-${i}`, subtitle: "Consultation" }));

  const filteredCatalog = catalogList.filter((c) =>
    !pickerSearch.trim() ? true : c.name.toLowerCase().includes(pickerSearch.trim().toLowerCase()),
  );

  return (
    <Dialog
      open
      onClose={onClose}
      title={
        isEdit
          ? `Edit Invoice ${invoice.invoiceNumber} · ${patient.fullName}`
          : `Add Invoice · ${patient.fullName} (${patient.patientCode})`
      }
      subtitle={
        isEdit
          ? "Edit procedures, dates, discount, or recorded payments"
          : "Set flexible Invoice Date & collect Full OR Phase-Wise Partial payment"
      }
      icon="fileText"
      maxWidth="max-w-5xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {isEdit ? (
            <Button icon="check" loading={saving} disabled={items.length === 0} onClick={() => submitInvoice(false)}>
              Save Invoice Changes
            </Button>
          ) : !collectMode ? (
            <>
              <Button variant="secondary" icon="check" loading={saving} onClick={() => submitInvoice(false)}>
                Save (Due Later)
              </Button>
              <Button
                icon="rupee"
                disabled={items.length === 0}
                onClick={() => {
                  setPaymentAmount(String(grandTotal));
                  setPaidDate(invoiceDate || clinicDateKey());
                  setCollectMode(true);
                }}
              >
                Save &amp; Accept Payment
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setCollectMode(false)}>
                Back to Items
              </Button>
              <Button icon="check" loading={saving} onClick={() => submitInvoice(true)}>
                Confirm Invoice &amp; Collect {formatMoney(payAmtNum)}
              </Button>
            </>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <FormError message={error} />

        {/* Header Strip with Flexible Invoice Date */}
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-4">
          <Field label="Invoice Date (Flexible)" required>
            <Input
              type="date"
              value={invoiceDate}
              onChange={(e) => {
                setInvoiceDate(e.target.value);
                if (!collectMode) setPaidDate(e.target.value);
              }}
            />
          </Field>
          <Field label="Department">
            <Select value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="Dental">Dental</option>
              <option value="Skin">Skin</option>
              <option value="General">General</option>
            </Select>
          </Field>
          <Field label="Doctor / Provider">
            <Select value={doctorId} onChange={(e) => setDoctorId(e.target.value)}>
              <option value="">Clinic / General</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={`Discount ${maxDisc < 100 ? `(Max ${maxDisc}%)` : ""}`}
            hint={discAmt > 0 ? `Saving ${formatMoney(discAmt)} (${discPct}%)` : undefined}
          >
            <div className="flex">
              <input
                type="number"
                min="0"
                max={discountType === "percent" ? maxDisc : subtotal || undefined}
                step="any"
                disabled={maxDisc === 0}
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
                className="w-full min-w-0 rounded-l-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-indigo-500 disabled:bg-slate-100"
              />
              <select
                disabled={maxDisc === 0}
                value={discountType}
                onChange={(e) => {
                  setDiscountType(e.target.value);
                  setDiscountValue("0");
                }}
                className="cursor-pointer rounded-r-xl border border-l-0 border-slate-200 bg-slate-50 px-2.5 py-2 text-sm font-bold text-slate-700 outline-none focus:border-indigo-500 disabled:bg-slate-100"
              >
                <option value="percent">%</option>
                <option value="amount">₹</option>
              </select>
            </div>
          </Field>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left 7 cols: Selected Items OR Payment Collection Step */}
          <div className="space-y-4 lg:col-span-7">
            {!collectMode ? (
              <>
                <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Items ({items.length})
                    </span>
                    <div className="text-right">
                      {discAmt > 0 && (
                        <p className="text-[11px] font-semibold text-emerald-700">
                          Subtotal {formatMoney(subtotal)} − Discount {formatMoney(discAmt)} ({discPct}%)
                        </p>
                      )}
                      <span className="text-sm font-extrabold text-slate-900">Grand Total: {formatMoney(grandTotal)}</span>
                    </div>
                  </div>

                  {items.length === 0 ? (
                    <div className="p-8 text-center">
                      <Icon name="fileText" className="mx-auto h-8 w-8 text-slate-300" />
                      <p className="mt-2 text-xs font-medium text-slate-500">
                        Select a procedure from <b>Add items</b> on the right, or add a custom service below.
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {items.map((it) => (
                        <div key={it.key} className="grid grid-cols-12 items-center gap-2 px-3 py-2.5 text-xs">
                          <div className="col-span-5 min-w-0">
                            <p className="truncate font-bold text-slate-800">{it.name}</p>
                            <p className="text-[10px] text-slate-400">{it.category}</p>
                          </div>
                          <div className="col-span-2">
                            <Input
                              type="number"
                              min="0.5"
                              step="0.5"
                              value={it.quantity}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((x) => (x.key === it.key ? { ...x, quantity: e.target.value } : x)),
                                )
                              }
                            />
                          </div>
                          <div className="col-span-2">
                            <Input
                              type="number"
                              min="0"
                              disabled={it.lockedPrice}
                              title={it.lockedPrice ? "Standard clinic fee locked by admin" : "Rate (₹)"}
                              value={it.unitPrice}
                              onChange={(e) =>
                                setItems((prev) =>
                                  prev.map((x) => (x.key === it.key ? { ...x, unitPrice: e.target.value } : x)),
                                )
                              }
                            />
                          </div>
                          <div className="col-span-2 text-right font-extrabold tabular-nums text-slate-900">
                            {formatMoney(Number(it.quantity || 0) * Number(it.unitPrice || 0))}
                          </div>
                          <div className="col-span-1 text-right">
                            <IconButton
                              icon="trash"
                              tone="rose"
                              title="Remove"
                              onClick={() => setItems((prev) => prev.filter((x) => x.key !== it.key))}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Custom Item */}
                <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/40 p-3">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">Add Custom Item / Package</p>
                  <div className="grid gap-2 sm:grid-cols-12">
                    <div className="sm:col-span-5">
                      <Input value={customName} onChange={(e) => setCustomName(e.target.value)} placeholder="e.g. Root Canal Phase Package" />
                    </div>
                    <div className="sm:col-span-3">
                      <Select value={customCat} onChange={(e) => setCustomCat(e.target.value)}>
                        <option value="Procedure">Procedure</option>
                        <option value="Consultation">Consultation</option>
                        <option value="Lab Order">Lab Order</option>
                        <option value="Other">Other</option>
                      </Select>
                    </div>
                    <div className="sm:col-span-2">
                      <Input type="number" min="0" value={customPrice} onChange={(e) => setCustomPrice(e.target.value)} placeholder="₹ Price" />
                    </div>
                    <div className="sm:col-span-2">
                      <Button type="button" variant="secondary" className="w-full" icon="plus" onClick={addCustomItem}>
                        Add
                      </Button>
                    </div>
                  </div>
                </div>

                <Field label="Treatment / Billing Notes (optional)">
                  <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Phase-wise root canal sitting plan..." />
                </Field>

                {isEdit && (
                  <div className="rounded-2xl border border-indigo-200 bg-indigo-50/30 p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-900">
                          Recorded Payments ({editPayments.length})
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Edit paid amounts, dates, or split payment methods.
                        </p>
                      </div>
                      <div className="text-right text-xs">
                        <span className={editedPaidTotal > grandTotal + 0.01 ? "font-bold text-rose-700" : "font-bold text-emerald-700"}>
                          Paid: {formatMoney(editedPaidTotal)}
                        </span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="font-bold text-amber-700">Due: {formatMoney(editedBalanceDue)}</span>
                      </div>
                    </div>

                    {editPayments.length === 0 ? (
                      <p className="rounded-xl bg-white px-3 py-2 text-xs text-slate-500 border border-slate-200">
                        No payments recorded yet on this invoice.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {editPayments.map((ep, idx) => (
                          <div key={ep.key} className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-700">
                                {ep.paymentReceiptNo || `Payment #${idx + 1}`}
                              </span>
                              {isAdmin && (
                                <IconButton
                                  icon="trash"
                                  tone="rose"
                                  title="Remove payment entry"
                                  onClick={() =>
                                    setEditPayments((prev) => prev.filter((row) => row.key !== ep.key))
                                  }
                                />
                              )}
                            </div>

                            <div className="grid gap-2.5 sm:grid-cols-2">
                              <Field label="Amount (₹)" required>
                                <Input
                                  type="number"
                                  min="1"
                                  step="any"
                                  value={ep.amount}
                                  onChange={(e) =>
                                    setEditPayments((prev) =>
                                      prev.map((row) => (row.key === ep.key ? { ...row, amount: e.target.value } : row)),
                                    )
                                  }
                                />
                              </Field>
                              <Field label="Paid Date" required>
                                <Input
                                  type="date"
                                  value={ep.paidDate}
                                  onChange={(e) =>
                                    setEditPayments((prev) =>
                                      prev.map((row) => (row.key === ep.key ? { ...row, paidDate: e.target.value } : row)),
                                    )
                                  }
                                />
                              </Field>
                            </div>

                            <AdminPaymentMethodAndSplit
                              compact
                              totalAmount={Number(ep.amount || 0)}
                              paymentMethod={ep.paymentMethod}
                              onMethodChange={(method) =>
                                setEditPayments((prev) =>
                                  prev.map((row) => (row.key === ep.key ? { ...row, paymentMethod: method } : row)),
                                )
                              }
                              splitValues={ep.paymentSplit}
                              onSplitChange={(nextSplit) =>
                                setEditPayments((prev) =>
                                  prev.map((row) => (row.key === ep.key ? { ...row, paymentSplit: nextSplit } : row)),
                                )
                              }
                              upiId={config?.upiId}
                              merchantName={config?.upiMerchantName || config?.clinicName}
                              qrNote={`${patient.patientCode} ${invoice.invoiceNumber}`}
                            />

                            <div className="grid gap-2.5 sm:grid-cols-2">
                              <Field label="Sitting / Phase Note">
                                <Input
                                  value={ep.note}
                                  onChange={(e) =>
                                    setEditPayments((prev) =>
                                      prev.map((row) => (row.key === ep.key ? { ...row, note: e.target.value } : row)),
                                    )
                                  }
                                  placeholder="e.g. Phase 1 Sitting"
                                />
                              </Field>
                              <Field label="UTR / Reference">
                                <Input
                                  value={ep.paymentReference}
                                  onChange={(e) =>
                                    setEditPayments((prev) =>
                                      prev.map((row) =>
                                        row.key === ep.key ? { ...row, paymentReference: e.target.value } : row,
                                      ),
                                    )
                                  }
                                  placeholder="UPI Ref / Receipt #"
                                />
                              </Field>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              /* Phase 1 Partial OR Full Payment Collector */
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/30 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-100 pb-3">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                      Phase-Wise Payment Collection
                    </p>
                    <p className="text-xs text-slate-600">Enter full amount OR partial sitting amount (e.g. ₹1,000 of {formatMoney(grandTotal)})</p>
                  </div>
                  <Pill tone="indigo">Invoice Total: {formatMoney(grandTotal)}</Pill>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Paying Now (₹)" required>
                    <Input
                      type="number"
                      min="1"
                      max={grandTotal}
                      step="1"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                    />
                  </Field>
                  <Field label="Payment Date (Flexible)" required>
                    <Input type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
                  </Field>
                </div>

                <div className="flex flex-wrap items-center justify-between rounded-xl bg-white px-4 py-2.5 text-xs border border-slate-200">
                  <span className="text-slate-600">
                    Paying on <b>{formatDate(paidDate)}</b>: <b className="text-emerald-700">{formatMoney(payAmtNum)}</b>
                  </span>
                  <span className={remainingAfterPay > 0 ? "font-extrabold text-amber-700" : "font-extrabold text-emerald-700"}>
                    Remaining Due Later: {formatMoney(remainingAfterPay)}
                  </span>
                </div>

                <AdminPaymentMethodAndSplit
                  totalAmount={payAmtNum}
                  paymentMethod={paymentMethod}
                  onMethodChange={setPaymentMethod}
                  splitValues={splitValues}
                  onSplitChange={setSplitValues}
                  upiId={config?.upiId}
                  merchantName={config?.upiMerchantName || config?.clinicName}
                  qrNote={`${patient.patientCode} ${patient.fullName}`}
                />

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Sitting / Phase Note">
                    <Input value={paymentNote} onChange={(e) => setPaymentNote(e.target.value)} placeholder="e.g. Phase 1 Advance / Sitting 1" />
                  </Field>
                  <Field label="UTR / Transaction Ref (optional)">
                    <Input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} placeholder="UPI Ref / Receipt #" />
                  </Field>
                </div>
              </div>
            )}
          </div>

          {/* Right 5 cols: Cliniify-style Add Items Catalog */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-3 h-full">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">Add items</h4>
                <p className="text-[11px] text-slate-500">Click any procedure or service to add to this invoice.</p>
              </div>

              <div className="flex rounded-xl bg-white p-1 border border-slate-200 text-xs font-bold">
                {[
                  { key: "procedures", label: "Procedures" },
                  { key: "lab", label: "Lab Orders" },
                  { key: "consult", label: "Consultations" },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setPickerTab(t.key)}
                    className={`flex-1 cursor-pointer rounded-lg py-1.5 transition ${
                      pickerTab === t.key ? "bg-indigo-600 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <Input
                value={pickerSearch}
                onChange={(e) => setPickerSearch(e.target.value)}
                placeholder="Search by procedure name..."
              />

              <div className="max-h-72 overflow-y-auto space-y-2 pr-0.5">
                {filteredCatalog.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    disabled={collectMode}
                    onClick={() => addProcedureItem(c)}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left transition hover:border-indigo-300 hover:bg-indigo-50/40 disabled:opacity-50"
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-800">{c.name}</p>
                      <p className="text-[10px] text-slate-400">{c.subtitle}</p>
                    </div>
                    <span className="text-xs font-extrabold tabular-nums text-emerald-700">{formatMoney(c.unitPrice)}</span>
                  </button>
                ))}
                {filteredCatalog.length === 0 && (
                  <p className="py-6 text-center text-xs text-slate-400">
                    No procedures found. Use Add Custom Item on the left or add services in Appointments/Settings.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

/** Accept partial OR full installment on an existing invoice with flexible paidDate + Dynamic UPI QR. */
export function AcceptInvoicePaymentModal({ invoice, patient, config, onClose, onSaved }) {
  const toast = useToast();
  const nextSittingNum = (invoice?.payments?.length || 0) + 1;
  const [amount, setAmount] = useState(String(invoice?.balanceDue || 0));
  const [paidDate, setPaidDate] = useState(() => clinicDateKey());
  const [paymentMethod, setPaymentMethod] = useState("upi_qr");
  const [splitValues, setSplitValues] = useState({ cash: "", upi_qr: "", card: "" });
  const [paymentReference, setPaymentReference] = useState("");
  const [note, setNote] = useState(`Phase ${nextSittingNum} Sitting`);
  const [idemKey] = useState(() => newIdempotencyKey("invpay"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const payAmt = round2(Math.max(0, Number(amount || 0)));
  const balanceAfter = round2(Math.max(0, Number(invoice.balanceDue || 0) - payAmt));
  const splitState = computeSplitState(payAmt, splitValues);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (payAmt <= 0) return setError("Amount must be greater than ₹0.");
    if (payAmt > Number(invoice.balanceDue || 0) + 0.01) {
      return setError(`Amount cannot exceed pending due (${formatMoney(invoice.balanceDue)}).`);
    }
    if (paymentMethod === "split" && !splitState.matched) {
      return setError(`Split payment amounts must equal ${formatMoney(payAmt)}.`);
    }
    const needsUpi = paymentMethod === "upi_qr" || (paymentMethod === "split" && splitState.upi_qr > 0);
    if (needsUpi && !config?.upiId) {
      return setError("Clinic UPI ID is not configured in Admin Settings.");
    }

    setSaving(true);
    try {
      const res = await patientsApi.acceptPayment(invoice.id, {
        amount: payAmt,
        paidDate,
        paymentMethod,
        ...(paymentMethod === "split"
          ? { paymentSplit: { cash: splitState.cash, upi_qr: splitState.upi_qr, card: splitState.card } }
          : {}),
        paymentReference: paymentReference.trim() || undefined,
        note: note.trim() || undefined,
        idempotencyKey: idemKey,
      });
      toast.success(`Recorded ${formatMoney(payAmt)} on ${formatDate(paidDate)} for ${invoice.invoiceNumber}`);
      onSaved?.(res.invoice);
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
      title={`Accept Payment · ${invoice.invoiceNumber}`}
      subtitle={`${invoice.patientName} (${invoice.patientCode}) · Invoice Date: ${formatDate(invoice.invoiceDate)}`}
      icon="rupee"
      maxWidth="max-w-lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="accept-inv-pay-form" icon="check" loading={saving}>
            Record Payment ({formatMoney(payAmt)})
          </Button>
        </>
      }
    >
      <form id="accept-inv-pay-form" onSubmit={handleSubmit} className="space-y-4">
        <FormError message={error} />

        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-center">
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Invoice Total</p>
            <p className="text-sm font-extrabold text-slate-900">{formatMoney(invoice.grandTotal)}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Paid So Far</p>
            <p className="text-sm font-extrabold text-emerald-700">{formatMoney(invoice.paidAmount)}</p>
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Pending Due</p>
            <p className="text-sm font-extrabold text-rose-700">{formatMoney(invoice.balanceDue)}</p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Payment Date (Flexible)" required>
            <Input type="date" value={paidDate} onChange={(e) => setPaidDate(e.target.value)} />
          </Field>
          <Field label="Installment Amount (₹)" required hint="Pay full due or partial sitting amount">
            <Input
              type="number"
              min="1"
              max={invoice.balanceDue}
              step="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          </Field>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs">
          <span className="text-slate-600">Balance remaining after this payment</span>
          <span className={balanceAfter > 0 ? "font-extrabold text-amber-700" : "font-extrabold text-emerald-700"}>
            {formatMoney(balanceAfter)} {balanceAfter === 0 ? "(Paid in Full)" : ""}
          </span>
        </div>

        <AdminPaymentMethodAndSplit
          compact
          totalAmount={payAmt}
          paymentMethod={paymentMethod}
          onMethodChange={setPaymentMethod}
          splitValues={splitValues}
          onSplitChange={setSplitValues}
          upiId={config?.upiId}
          merchantName={config?.upiMerchantName || config?.clinicName}
          qrNote={`${invoice.invoiceNumber} (${patient?.patientCode || invoice.patientCode})`}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Sitting / Phase Note">
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Phase 2 Crown Fitting" />
          </Field>
          <Field label="Payment Reference / UTR (optional)">
            <Input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} placeholder="UPI Ref / Card Auth" />
          </Field>
        </div>
      </form>
    </Dialog>
  );
}
