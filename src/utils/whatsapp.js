export const WHATSAPP_TEMPLATES = [
  { id: "confirmation", label: "Appointment Confirmation" },
  { id: "reminder", label: "Visit Reminder" },
  { id: "reschedule", label: "Slot Updated / Rescheduled" },
];

export function normalizeWhatsAppPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return "";
}

export function formatTime12h(hhmm) {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(String(hhmm).trim())) return hhmm || "";
  const [hStr, mStr] = String(hhmm).trim().split(":");
  const h = Number(hStr);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, "0")}:${mStr} ${ampm}`;
}

export function formatNiceDate(yyyyMmDd) {
  if (!yyyyMmDd) return "";
  const d = new Date(`${String(yyyyMmDd).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return String(yyyyMmDd);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function buildAppointmentWhatsAppMessage(apt, templateKey = "confirmation", clinicFallbackName = "DNA Skin & Dental Clinic") {
  if (!apt) return "";
  const branchName = apt.branch?.name || clinicFallbackName;
  const dateText = formatNiceDate(apt.appointmentDate);
  const timeText = formatTime12h(apt.appointmentTime);
  const serviceText = apt.serviceName || apt.appointmentType || apt.appointmentFor || "Consultation";
  const doctorLine = apt.doctorName ? `\n*Doctor:* ${apt.doctorName}` : "";
  const addrLine = apt.branch?.address ? `\n*Address:* ${apt.branch.address}` : "";
  const contactLine = apt.branch?.phone ? ` or call ${apt.branch.phone}` : "";

  if (templateKey === "reminder") {
    return (
      `Hello *${apt.patientName}*,\n\n` +
      `This is a gentle reminder for your upcoming appointment at *${branchName}*.\n\n` +
      `*Appointment No:* ${apt.appointmentNumber}\n` +
      `*Date:* ${dateText}\n` +
      `*Time:* ${timeText}\n` +
      `*Treatment:* ${serviceText}${doctorLine}${addrLine}\n\n` +
      `Please arrive 10 minutes early. Reply here${contactLine} if you need any assistance.\n\n` +
      `Thank you,\n*DNA Skin & Dental Clinic*`
    );
  }

  if (templateKey === "reschedule") {
    return (
      `Hello *${apt.patientName}*,\n\n` +
      `Your appointment slot at *${branchName}* has been *UPDATED*:\n\n` +
      `*Appointment No:* ${apt.appointmentNumber}\n` +
      `*New Date:* ${dateText}\n` +
      `*New Time:* ${timeText}\n` +
      `*Treatment:* ${serviceText}${doctorLine}${addrLine}\n\n` +
      `Please reply to confirm this timing${contactLine}.\n\n` +
      `Thank you,\n*DNA Skin & Dental Clinic*`
    );
  }

  return (
    `Hello *${apt.patientName}*,\n\n` +
    `Your appointment at *${branchName}* is *CONFIRMED*.\n\n` +
    `*Appointment No:* ${apt.appointmentNumber}\n` +
    `*Date:* ${dateText}\n` +
    `*Time:* ${timeText}\n` +
    `*Treatment:* ${serviceText}${doctorLine}${addrLine}\n\n` +
    `Please arrive 10 minutes before your slot. Reply to this message${contactLine} for any changes.\n\n` +
    `Thank you,\n*DNA Skin & Dental Clinic*`
  );
}

export function buildWhatsAppWebUrl(rawPhone, messageText) {
  const phone = normalizeWhatsAppPhone(rawPhone);
  if (!phone) return "";
  return `https://wa.me/${phone}?text=${encodeURIComponent(messageText || "")}`;
}

function waMoney(val) {
  return `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

const PAY_METHOD_TEXT = {
  upi_qr: "UPI / QR",
  cash: "Cash",
  card: "Card",
  split: "Split Payment",
};

function formatSalePaymentSummary(sale) {
  if (!sale) return "";
  if (sale.paymentMethod === "split" && sale.paymentSplit) {
    const parts = [];
    if (Number(sale.paymentSplit.cash) > 0) parts.push(`Cash ${waMoney(sale.paymentSplit.cash)}`);
    if (Number(sale.paymentSplit.upi_qr) > 0) parts.push(`UPI ${waMoney(sale.paymentSplit.upi_qr)}`);
    if (Number(sale.paymentSplit.card) > 0) parts.push(`Card ${waMoney(sale.paymentSplit.card)}`);
    return `Split (${parts.join(" + ")})`;
  }
  return PAY_METHOD_TEXT[sale.paymentMethod] || sale.paymentMethod || "Paid";
}

export function buildSaleWhatsAppMessage(sale, clinicFallbackName = "DNA Skin & Dental Clinic") {
  if (!sale) return "";
  const clinicTitle = sale.branch?.name || clinicFallbackName;
  const customerName = sale.patientName ? `*${sale.patientName}*` : "Customer";
  const soldDate = sale.soldAt
    ? new Date(sale.soldAt).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : formatNiceDate(sale.saleDate);
  const itemLines = (sale.items || [])
    .map((it) => `• ${it.productName} × ${it.quantity} ${it.unit || "pcs"} = ${waMoney(it.lineTotal)}`)
    .join("\n");
  const discountLine =
    Number(sale.discountAmount) > 0
      ? `\n*Discount${sale.discountPercent ? ` (${sale.discountPercent}%)` : ""}:* -${waMoney(sale.discountAmount)}`
      : "";
  const refLine = sale.paymentReference ? `\n*Ref / UTR:* ${sale.paymentReference}` : "";

  return (
    `Hello ${customerName},\n\n` +
    `Thank you for your purchase at *${clinicTitle}*.\n\n` +
    `*Receipt #:* ${sale.saleNumber}\n` +
    `*Date:* ${soldDate}\n` +
    `*Items Purchased:*\n${itemLines}\n\n` +
    `*Subtotal (MRP):* ${waMoney(sale.subtotal)}${discountLine}\n` +
    `*Total Paid:* ${waMoney(sale.grandTotal)}\n` +
    `*Payment:* ${formatSalePaymentSummary(sale)}${refLine}\n\n` +
    `Your official PDF receipt has been generated. Thank you for choosing *DNA Skin & Dental Clinic*!`
  );
}

export function buildInvoiceWhatsAppMessage({
  clinicName = "DNA Skin & Dental Clinic",
  patient,
  invoice,
} = {}) {
  if (!invoice || !patient) return "";
  const branchTitle = invoice.branch?.name || clinicName;
  const itemLines = (invoice.items || [])
    .map((it) => `• ${it.name}${(it.qty || 1) > 1 ? ` × ${it.qty}` : ""} = ${waMoney(it.lineTotal)}`)
    .join("\n");
  const discountLine =
    Number(invoice.discountAmount) > 0 ? `\n*Discount:* -${waMoney(invoice.discountAmount)}` : "";
  const latestPayment =
    Array.isArray(invoice.payments) && invoice.payments.length > 0
      ? invoice.payments[invoice.payments.length - 1]
      : null;
  const latestPayLine = latestPayment
    ? `\n*Latest Receipt:* ${latestPayment.paymentNumber} on ${formatNiceDate(latestPayment.paidDate)} — ${waMoney(latestPayment.amount)}`
    : "";

  return (
    `Hello *${patient.fullName}*,\n\n` +
    `Here is your treatment invoice summary from *${branchTitle}*:\n\n` +
    `*Invoice #:* ${invoice.invoiceNumber}\n` +
    `*Patient ID:* ${patient.patientCode}\n` +
    `*Invoice Date:* ${formatNiceDate(invoice.invoiceDate)}\n\n` +
    `*Treatments / Services:*\n${itemLines}${discountLine}\n\n` +
    `*Grand Total:* ${waMoney(invoice.grandTotal)}\n` +
    `*Total Paid:* ${waMoney(invoice.paidAmount)}\n` +
    `*Pending Due:* ${waMoney(invoice.balanceDue)}${latestPayLine}\n\n` +
    `Your official invoice PDF receipt is ready. Reply here if you have any questions.\n\n` +
    `Thank you,\n*DNA Skin & Dental Clinic*`
  );
}

export function triggerPdfDownload(blob, filename) {
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || "receipt.pdf";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function canNativeSharePdfFile(filename = "receipt.pdf") {
  try {
    if (typeof navigator === "undefined" || typeof navigator.share !== "function") return false;
    if (typeof navigator.canShare !== "function") return false;
    const probe = new File([""], filename, { type: "application/pdf" });
    return navigator.canShare({ files: [probe] });
  } catch {
    return false;
  }
}
