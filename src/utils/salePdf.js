import clinicLogoUrl from "../assets/clinic-logo.png";

const PAY_LABEL = {
  upi_qr: "UPI / QR",
  cash: "Cash",
  card: "Card",
  split: "Split Payment",
};

function moneyText(val) {
  const n = Number(val || 0);
  return `Rs. ${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDateTimeText(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

async function loadLogoDataUrl() {
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = clinicLogoUrl;
    });
    const w = img.naturalWidth || 1024;
    const h = img.naturalHeight || 341;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/png");
  } catch {
    return null;
  }
}

export async function exportSaleReceiptPdf(sale, clinicName = "DNA Skin & Dental Clinic", { returnBlob = false } = {}) {
  if (!sale) return null;
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const logoPng = await loadLogoDataUrl();

  if (logoPng) {
    doc.addImage(logoPng, "PNG", margin, 11, 46, 15.3);
  } else {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    doc.setTextColor(15, 23, 42);
    doc.text(clinicName.toUpperCase(), margin, 19);
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("PRODUCT SALES RECEIPT", pageWidth - margin, 15, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Receipt #: ${sale.saleNumber || "—"}`, pageWidth - margin, 20.5, { align: "right" });
  doc.text(`Date: ${formatDateTimeText(sale.soldAt || sale.saleDate)}`, pageWidth - margin, 25, { align: "right" });
  if (sale.branch?.name) {
    doc.text(`Branch: ${sale.branch.name}`, pageWidth - margin, 29.5, { align: "right" });
  }

  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.4);
  doc.line(margin, 33, pageWidth - margin, 33);

  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, 37, pageWidth - margin * 2, 22, 2.5, 2.5, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text("PATIENT / CUSTOMER", margin + 4, 43);
  doc.text("PHONE NUMBER", margin + 72, 43);
  doc.text("BILLED BY & STORE", margin + 122, 43);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(String(sale.patientName || "Walk-in Customer").slice(0, 32), margin + 4, 49);
  doc.text(String(sale.patientPhone || "—"), margin + 72, 49);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const sellerLabel = sale.soldBy?.name ? `${sale.soldBy.name}${sale.soldBy.employeeId ? ` (${sale.soldBy.employeeId})` : ""}` : "Clinic Staff";
  doc.text(sellerLabel.slice(0, 32), margin + 122, 49);
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Store: ${sale.location?.name || "Main Store"}`, margin + 122, 54);

  const rows = (sale.items || []).map((it, idx) => [
    String(idx + 1),
    `${it.productName}${it.productCode ? `\n(${it.productCode})` : ""}`,
    `${it.quantity} ${it.unit || ""}`,
    moneyText(it.unitPrice),
    `${Number(it.taxPercent || 0)}% (Incl.)`,
    moneyText(it.lineTotal),
  ]);

  autoTable(doc, {
    startY: 64,
    margin: { left: margin, right: margin },
    head: [["#", "Product", "Qty", "MRP Rate", "GST", "Total"]],
    body: rows,
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: 255, fontSize: 8.5, fontStyle: "bold" },
    bodyStyles: { fontSize: 8.5, textColor: [30, 41, 59], valign: "middle" },
    columnStyles: {
      0: { halign: "center", cellWidth: 10 },
      1: { cellWidth: 72 },
      2: { halign: "right", cellWidth: 22 },
      3: { halign: "right", cellWidth: 26 },
      4: { halign: "center", cellWidth: 24 },
      5: { halign: "right", fontStyle: "bold", cellWidth: 28 },
    },
  });

  const afterTableY = (doc.lastAutoTable?.finalY || 110) + 8;
  const split = sale.paymentSplit || {};
  const payLines = [`Payment Mode: ${PAY_LABEL[sale.paymentMethod] || sale.paymentMethod}`];
  if (sale.paymentMethod === "split") {
    if (Number(split.cash) > 0) payLines.push(`  • Cash: ${moneyText(split.cash)}`);
    if (Number(split.upi_qr) > 0) payLines.push(`  • UPI / QR: ${moneyText(split.upi_qr)}`);
    if (Number(split.card) > 0) payLines.push(`  • Card: ${moneyText(split.card)}`);
  }
  if (sale.paymentReference) payLines.push(`Ref / UTR: ${sale.paymentReference}`);
  if (sale.notes) payLines.push(`Notes: ${sale.notes}`);

  doc.setFillColor(248, 250, 252);
  const leftBoxH = Math.max(24, payLines.length * 5.2 + 8);
  doc.roundedRect(margin, afterTableY, 92, leftBoxH, 2.5, 2.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(51, 65, 85);
  doc.text("PAYMENT DETAILS", margin + 4, afterTableY + 6);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  let py = afterTableY + 11.5;
  for (const line of payLines) {
    doc.text(line.slice(0, 48), margin + 4, py);
    py += 5;
  }

  const sumX = pageWidth - margin - 82;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(sumX, afterTableY, 82, 30, 2.5, 2.5, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);
  doc.text("Subtotal (MRP):", sumX + 4, afterTableY + 7);
  doc.text(moneyText(sale.subtotal), pageWidth - margin - 4, afterTableY + 7, { align: "right" });

  if (Number(sale.discountAmount) > 0) {
    doc.setTextColor(180, 83, 9);
    doc.text(`Discount (${sale.discountPercent}%):`, sumX + 4, afterTableY + 13);
    doc.text(`-${moneyText(sale.discountAmount)}`, pageWidth - margin - 4, afterTableY + 13, { align: "right" });
  }

  doc.setDrawColor(203, 213, 225);
  doc.line(sumX + 4, afterTableY + 16.5, pageWidth - margin - 4, afterTableY + 16.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(5, 150, 105);
  doc.text("Grand Total Paid:", sumX + 4, afterTableY + 23);
  doc.text(moneyText(sale.grandTotal), pageWidth - margin - 4, afterTableY + 23, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  const taxNote =
    Number(sale.taxTotal) > 0
      ? `MRP inclusive of all taxes (incl. GST ${moneyText(sale.taxTotal)})`
      : "MRP inclusive of all applicable taxes";
  doc.text(taxNote, pageWidth - margin - 4, afterTableY + 27.5, { align: "right" });

  doc.setDrawColor(226, 232, 240);
  doc.line(margin, pageHeight - 16, pageWidth - margin, pageHeight - 16);
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Thank you for choosing ${clinicName} · Official POS Product Receipt`,
    pageWidth / 2,
    pageHeight - 10,
    { align: "center" },
  );

  const filename = `${sale.saleNumber || "receipt"}.pdf`;
  if (returnBlob) {
    return { blob: doc.output("blob"), filename };
  }
  doc.save(filename);
  return { filename };
}
