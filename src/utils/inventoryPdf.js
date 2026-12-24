import clinicLogoUrl from "../assets/clinic-logo.png";
import { formatDate, formatDateTime } from "./format";
import { STOCK_STATUS_META } from "./inventory";

function pdfMoney(val) {
  if (val == null || Number.isNaN(Number(val))) return "—";
  return `Rs. ${Number(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function pdfNum(val) {
  if (val == null || Number.isNaN(Number(val))) return "0";
  return Number(val).toLocaleString("en-IN");
}

async function renderDentalLogoPng() {
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = clinicLogoUrl;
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

function drawLetterheadLogo(doc, logoPng, margin, clinicName) {
  if (logoPng) {
    doc.addImage(logoPng, "PNG", margin, 10.5, 48, 16);
  } else {
    doc.setTextColor(15, 23, 42);
    doc.setFont("times", "bold");
    doc.setFontSize(15.5);
    doc.text(clinicName.toUpperCase(), margin, 19.2);
  }
}

function buildTableSpec(group, rows) {
  if (group === "stock") {
    const totalUnits = rows.reduce((a, r) => a + Number(r.currentStock || 0), 0);
    const totalCost = rows.reduce((a, r) => a + Number(r.costValue || 0), 0);
    const totalRetail = rows.reduce((a, r) => a + Number(r.retailValue || 0), 0);
    return {
      head: [["#", "Product Code & Name", "Category / Brand", "Stock", "Min / Reorder", "Unit Cost", "Cost Value", "Retail Value", "Status"]],
      body: rows.map((r, i) => [
        String(i + 1),
        `${r.productCode}\n${r.name}`,
        `${r.category || "—"}${r.brand && r.brand !== "—" ? `\n${r.brand}` : ""}`,
        `${r.currentStock} ${r.unit}`,
        `${r.minStock} / ${r.reorderLevel}`,
        pdfMoney(r.purchasePrice),
        pdfMoney(r.costValue),
        pdfMoney(r.retailValue),
        STOCK_STATUS_META[r.stockStatus]?.label || r.stockStatus,
      ]),
      foot: [["", `TOTAL (${rows.length} Products)`, "", pdfNum(totalUnits), "", "", pdfMoney(totalCost), pdfMoney(totalRetail), ""]],
      columnStyles: {
        0: { halign: "center", cellWidth: 7 },
        1: { cellWidth: 40, fontStyle: "bold" },
        2: { cellWidth: 26 },
        3: { halign: "right", fontStyle: "bold", cellWidth: 17 },
        4: { halign: "right", cellWidth: 17 },
        5: { halign: "right", cellWidth: 20 },
        6: { halign: "right", fontStyle: "bold", cellWidth: 21 },
        7: { halign: "right", fontStyle: "bold", cellWidth: 21 },
        8: { halign: "center", fontStyle: "bold", cellWidth: 19 },
      },
      statusCol: 8,
    };
  }

  if (group === "expiry") {
    const totalQty = rows.reduce((a, r) => a + Number(r.availableQuantity || 0), 0);
    const totalVal = rows.reduce((a, r) => a + Number(r.stockValue || 0), 0);
    return {
      head: [["#", "Code & Product", "Batch No.", "Location", "Expiry Date", "Days Left", "Available", "At-Risk Value", "Condition"]],
      body: rows.map((r, i) => [
        String(i + 1),
        `${r.productCode}\n${r.productName}`,
        r.batchNumber,
        r.location || "—",
        formatDate(r.expiryDate),
        `${r.daysLeft}d`,
        `${r.availableQuantity} ${r.unit}`,
        pdfMoney(r.stockValue),
        r.expiryState === "expired" ? "Expired" : "Near Expiry",
      ]),
      foot: [["", `TOTAL (${rows.length} Batches)`, "", "", "", "", pdfNum(totalQty), pdfMoney(totalVal), ""]],
      columnStyles: {
        0: { halign: "center", cellWidth: 7 },
        1: { cellWidth: 40, fontStyle: "bold" },
        2: { cellWidth: 23 },
        3: { cellWidth: 23 },
        4: { cellWidth: 21 },
        5: { halign: "right", fontStyle: "bold", cellWidth: 14 },
        6: { halign: "right", fontStyle: "bold", cellWidth: 19 },
        7: { halign: "right", fontStyle: "bold", cellWidth: 22 },
        8: { halign: "center", fontStyle: "bold", cellWidth: 19 },
      },
      statusCol: 8,
    };
  }

  if (group === "purchase") {
    const active = rows.filter((r) => r.status !== "cancelled");
    const sumTotal = active.reduce((a, r) => a + Number(r.grandTotal || 0), 0);
    const sumPaid = active.reduce((a, r) => a + Number(r.paidAmount || 0), 0);
    const sumBal = active.reduce((a, r) => a + Number(r.balanceDue || 0), 0);
    return {
      head: [["#", "PO Number", "Order Date", "Supplier", "Status", "Subtotal", "Tax", "Grand Total", "Paid", "Balance Due"]],
      body: rows.map((r, i) => [
        String(i + 1),
        r.poNumber,
        formatDate(r.orderDate),
        r.supplier,
        String(r.status || "").replace("_", " "),
        pdfMoney(r.subtotal),
        pdfMoney(r.taxTotal),
        pdfMoney(r.grandTotal),
        pdfMoney(r.paidAmount),
        pdfMoney(r.balanceDue),
      ]),
      foot: [["", `TOTAL (${rows.length} POs)`, "", "", "", "", "", pdfMoney(sumTotal), pdfMoney(sumPaid), pdfMoney(sumBal)]],
      columnStyles: {
        0: { halign: "center", cellWidth: 7 },
        1: { fontStyle: "bold", cellWidth: 24 },
        2: { cellWidth: 19 },
        3: { cellWidth: 28 },
        4: { halign: "center", cellWidth: 19 },
        5: { halign: "right", cellWidth: 18 },
        6: { halign: "right", cellWidth: 16 },
        7: { halign: "right", fontStyle: "bold", cellWidth: 20 },
        8: { halign: "right", cellWidth: 18 },
        9: { halign: "right", fontStyle: "bold", cellWidth: 19 },
      },
      statusCol: 4,
    };
  }

  const totalVal = rows.reduce((a, r) => a + Number(r.totalValue || 0), 0);
  return {
    head: [["#", "Transaction #", "Product & Batch", "Location", "Type", "Qty", "Value", "Bal. After", "Reason & Actor", "Date / Time"]],
    body: rows.map((r, i) => [
      String(i + 1),
      r.transactionNumber,
      `${r.productName}${r.batchNumber && r.batchNumber !== "—" ? `\nBatch: ${r.batchNumber}` : ""}`,
      r.location || "—",
      String(r.type || "").replace("_", " "),
      `${r.direction === "in" ? "+" : "-"}${r.quantity} ${r.unit}`,
      pdfMoney(r.totalValue),
      String(r.balanceAfter),
      `${r.reason || "—"}\n(${r.performedBy || "System"})`,
      formatDateTime(r.occurredAt),
    ]),
    foot: [["", `TOTAL (${rows.length} Entries)`, "", "", "", "", pdfMoney(totalVal), "", "", ""]],
    columnStyles: {
      0: { halign: "center", cellWidth: 7 },
      1: { fontStyle: "bold", cellWidth: 24 },
      2: { cellWidth: 30 },
      3: { cellWidth: 18 },
      4: { cellWidth: 17 },
      5: { halign: "right", fontStyle: "bold", cellWidth: 15 },
      6: { halign: "right", cellWidth: 18 },
      7: { halign: "right", fontStyle: "bold", cellWidth: 13 },
      8: { cellWidth: 26 },
      9: { cellWidth: 20 },
    },
    statusCol: null,
  };
}

function drawDocumentFrame(doc, pageWidth, pageHeight) {
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);
  doc.rect(6, 6, pageWidth - 12, pageHeight - 12);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.15);
  doc.rect(7.2, 7.2, pageWidth - 14.4, pageHeight - 14.4);
}

export async function exportInventoryReportPdf({
  clinicName = "DNA Skin & Dental Clinic",
  preparedBy = "Administrator",
  reportType,
  reportTitle,
  group,
  rows = [],
  filters = [],
}) {
  const [{ jsPDF }, { default: autoTable }, logoPng] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    renderDentalLogoPng(),
  ]);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 11;
  const contentW = pageWidth - margin * 2; // 188mm

  const now = new Date();
  const docRef = `DOC-${reportType.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8)}-${now.toISOString().slice(0, 10).replace(/-/g, "")}`;

  // Official DNA Skin & Dental Clinic Letterhead Logo
  drawLetterheadLogo(doc, logoPng, margin, clinicName);

  // Right Document Metadata Box
  const metaW = 64;
  const metaX = pageWidth - margin - metaW;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.rect(metaX, 11, metaW, 15, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text("DOCUMENT NO.", metaX + 2.5, 15);
  doc.text("DATE & TIME", metaX + 2.5, 19.3);
  doc.text("PREPARED BY", metaX + 2.5, 23.6);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  doc.text(docRef, metaX + metaW - 2.5, 15, { align: "right" });
  doc.text(formatDateTime(now.toISOString()), metaX + metaW - 2.5, 19.3, { align: "right" });
  doc.text(String(preparedBy || "Administrator").slice(0, 24), metaX + metaW - 2.5, 23.6, { align: "right" });

  // Double Formal Rule
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(margin, 29, pageWidth - margin, 29);
  doc.setLineWidth(0.2);
  doc.line(margin, 30.1, pageWidth - margin, 30.1);

  // Report Subject & Filters
  let cursorY = 36;
  doc.setFont("times", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(reportTitle.toUpperCase(), margin, cursorY);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Records Included: ${rows.length}`, pageWidth - margin, cursorY, { align: "right" });
  cursorY += 4.5;

  const activeFilters = filters.filter(Boolean);
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `Scope / Filters: ${activeFilters.length ? activeFilters.join("  |  ") : "All Records"}`,
    margin,
    cursorY,
  );
  cursorY += 5;

  // Ledger Table (reserve bottom 52mm so bottom footer declaration & signatures never collide)
  const spec = buildTableSpec(group, rows);

  autoTable(doc, {
    startY: cursorY,
    head: spec.head,
    body: spec.body,
    foot: spec.foot,
    tableWidth: contentW,
    margin: { top: 14, left: margin, right: margin, bottom: 52 },
    theme: "grid",
    showFoot: "lastPage",
    styles: {
      font: "helvetica",
      fontSize: 6.8,
      cellPadding: { top: 2, right: 1.8, bottom: 2, left: 1.8 },
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      valign: "middle",
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 6.8,
      halign: "left",
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
      fontSize: 7,
    },
    alternateRowStyles: {
      fillColor: [249, 250, 251],
    },
    columnStyles: spec.columnStyles,
    didParseCell(hookData) {
      if (hookData.section === "body" && spec.statusCol != null && hookData.column.index === spec.statusCol) {
        const text = String(hookData.cell.raw || "").toLowerCase();
        if (text.includes("out of stock") || text === "expired" || text === "cancelled") {
          hookData.cell.styles.textColor = [185, 28, 28];
        } else if (text.includes("low") || text.includes("near") || text.includes("partial")) {
          hookData.cell.styles.textColor = [180, 83, 9];
        } else if (text.includes("in stock") || text === "received") {
          hookData.cell.styles.textColor = [4, 120, 87];
        }
      }
    },
  });

  // Ensure bottom footer block doesn't overlap last table row
  const finalY = doc.lastAutoTable?.finalY || cursorY + 20;
  if (finalY > pageHeight - 52) {
    doc.addPage();
  }

  // Draw bond-paper frame + page footer on all pages, and Declaration + Signatures in the bottom footer of the last page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    drawDocumentFrame(doc, pageWidth, pageHeight);

    if (i === totalPages) {
      const sigY = pageHeight - 46;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.25);
      doc.rect(margin, sigY, contentW, 30, "FD");

      doc.setFont("times", "italic");
      doc.setFontSize(7.8);
      doc.setTextColor(51, 65, 85);
      doc.text(
        "Declaration: Certified that the inventory balances, batch records, and valuations stated herein are accurate and extracted from the official clinic ledger.",
        margin + 3,
        sigY + 5.2,
        { maxWidth: contentW - 6 },
      );

      doc.setDrawColor(100, 116, 139);
      doc.setLineWidth(0.25);
      doc.line(margin + 6, sigY + 20, margin + 68, sigY + 20);
      doc.line(pageWidth - margin - 68, sigY + 20, pageWidth - margin - 6, sigY + 20);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text("Prepared & Verified By", margin + 6, sigY + 24);
      doc.text("Authorized Signatory & Clinic Seal", pageWidth - margin - 68, sigY + 24);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(`${preparedBy || "Administrator"} · Date: ${formatDate(now.toISOString().slice(0, 10))}`, margin + 6, sigY + 27.6);
      doc.text(`${clinicName} · Official Stamp`, pageWidth - margin - 68, sigY + 27.6);
    }

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(`${clinicName} · ${docRef}`, margin, pageHeight - 9.2);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 9.2, { align: "right" });
  }

  doc.save(`inventory-${reportType}-${now.toISOString().slice(0, 10)}.pdf`);
}

export async function exportPnLPdf({
  clinicName = "DNA Skin & Dental Clinic",
  preparedBy = "Administrator",
  pnlData,
}) {
  const [{ jsPDF }, { default: autoTable }, logoPng] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    renderDentalLogoPng(),
  ]);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 11;
  const contentW = pageWidth - margin * 2;
  const now = new Date();
  const docRef = `PNL-${now.toISOString().slice(0, 10).replace(/-/g, "")}`;
  const s = pnlData.summary;

  drawLetterheadLogo(doc, logoPng, margin, clinicName);

  const metaW = 64;
  const metaX = pageWidth - margin - metaW;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.rect(metaX, 11, metaW, 15, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text("DOCUMENT NO.", metaX + 2.5, 15);
  doc.text("PERIOD", metaX + 2.5, 19.3);
  doc.text("PREPARED BY", metaX + 2.5, 23.6);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  doc.text(docRef, metaX + metaW - 2.5, 15, { align: "right" });
  doc.text(`${formatDate(pnlData.range.from)} - ${formatDate(pnlData.range.to)}`, metaX + metaW - 2.5, 19.3, { align: "right" });
  doc.text(String(preparedBy || "Administrator").slice(0, 24), metaX + metaW - 2.5, 23.6, { align: "right" });

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(margin, 29, pageWidth - margin, 29);
  doc.setLineWidth(0.2);
  doc.line(margin, 30.1, pageWidth - margin, 30.1);

  doc.setFont("times", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text("CLINIC PROFIT & LOSS STATEMENT", margin, 36.5);

  const statementRows = [
    ["REVENUE", "", ""],
    ["Product Sales Revenue", `${pnlData.counts.salesCount} sale(s)`, pdfMoney(s.salesRevenue)],
    ["Appointment & Consultation Revenue", `${pnlData.counts.appointmentsPaidCount} paid appt(s)`, pdfMoney(s.appointmentRevenue)],
    ["Patient Invoices & Treatment Plans", `${pnlData.counts.patientPaymentsCount ?? 0} installment(s)`, pdfMoney(s.invoiceRevenue ?? 0)],
    ["TOTAL REVENUE", "", pdfMoney(s.totalRevenue)],
    ["EXPENSES & COST OF GOODS", "", ""],
    ["Cost of Goods Sold (Sold Inventory Cost)", "COGS", pdfMoney(s.salesCost)],
    ["Other Clinic Expenses", `${pnlData.counts.expensesCount} entry(s)`, pdfMoney(s.otherExpenses)],
    [
      pnlData.range.includePayroll ? "Staff Salaries / Payroll (Included)" : "Staff Salaries / Payroll (Excluded)",
      pnlData.range.includePayroll ? "Payroll" : "Excluded",
      pdfMoney(s.includedPayrollExpense),
    ],
    ["TOTAL EXPENSES", "", pdfMoney(s.totalExpenses)],
    ["NET PROFIT / (LOSS)", "", pdfMoney(s.netProfit)],
  ];

  autoTable(doc, {
    startY: 42,
    head: [["Particulars", "Notes", "Amount (INR)"]],
    body: statementRows,
    tableWidth: contentW,
    margin: { top: 14, left: margin, right: margin, bottom: 52 },
    theme: "grid",
    styles: { font: "helvetica", fontSize: 8.5, cellPadding: 3, textColor: [30, 41, 59], lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: 100 }, 1: { cellWidth: 42 }, 2: { halign: "right", cellWidth: 46, fontStyle: "bold" } },
    didParseCell(hook) {
      if (hook.section === "body") {
        const label = String(hook.row.raw[0] || "");
        if (label === "REVENUE" || label === "EXPENSES & COST OF GOODS") {
          hook.cell.styles.fillColor = [241, 245, 249];
          hook.cell.styles.fontStyle = "bold";
        } else if (label.startsWith("TOTAL ") || label.startsWith("NET PROFIT")) {
          hook.cell.styles.fillColor = [248, 250, 252];
          hook.cell.styles.fontStyle = "bold";
        }
      }
    },
  });

  if (pnlData.expenseByCategory?.length) {
    autoTable(doc, {
      startY: (doc.lastAutoTable?.finalY || 120) + 6,
      head: [["Expense Category Breakdown", "Amount (INR)"]],
      body: pnlData.expenseByCategory.map((c) => [c.category, pdfMoney(c.amount)]),
      tableWidth: contentW,
      margin: { left: margin, right: margin, bottom: 52 },
      theme: "grid",
      styles: { font: "helvetica", fontSize: 8, cellPadding: 2.5, lineColor: [203, 213, 225], lineWidth: 0.2 },
      headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255], fontStyle: "bold" },
      columnStyles: { 0: { cellWidth: 132 }, 1: { halign: "right", cellWidth: 56, fontStyle: "bold" } },
    });
  }

  const finalY = doc.lastAutoTable?.finalY || 150;
  if (finalY > pageHeight - 52) doc.addPage();

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    drawDocumentFrame(doc, pageWidth, pageHeight);
    if (i === totalPages) {
      const sigY = pageHeight - 46;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.rect(margin, sigY, contentW, 30, "FD");
      doc.setFont("times", "italic");
      doc.setFontSize(7.8);
      doc.setTextColor(51, 65, 85);
      doc.text(
        "Declaration: Certified that the revenues, product costs, and clinic expenses stated herein are true and verified from the clinic ledger.",
        margin + 3,
        sigY + 5.2,
        { maxWidth: contentW - 6 },
      );
      doc.setDrawColor(100, 116, 139);
      doc.line(margin + 6, sigY + 20, margin + 68, sigY + 20);
      doc.line(pageWidth - margin - 68, sigY + 20, pageWidth - margin - 6, sigY + 20);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text("Prepared & Verified By", margin + 6, sigY + 24);
      doc.text("Authorized Signatory & Clinic Seal", pageWidth - margin - 68, sigY + 24);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(`${preparedBy || "Administrator"} · Date: ${formatDate(now.toISOString().slice(0, 10))}`, margin + 6, sigY + 27.6);
      doc.text(`${clinicName} · Official Stamp`, pageWidth - margin - 68, sigY + 27.6);
    }
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(`${clinicName} · ${docRef}`, margin, pageHeight - 9.2);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 9.2, { align: "right" });
  }

  doc.save(`clinic-pnl-${pnlData.range.from}-to-${pnlData.range.to}.pdf`);
}

export async function exportPatientRecordPdf({
  clinicName = "DNA Skin & Dental Clinic",
  preparedBy = "Administrator",
  patient,
  invoices = [],
  consultations = [],
  appointments = [],
}) {
  const [{ jsPDF }, { default: autoTable }, logoPng] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    renderDentalLogoPng(),
  ]);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 11;
  const contentW = pageWidth - margin * 2;
  const now = new Date();
  const docRef = `PAT-${patient.patientCode || "RECORD"}`;

  drawLetterheadLogo(doc, logoPng, margin, clinicName);

  const metaW = 64;
  const metaX = pageWidth - margin - metaW;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.rect(metaX, 11, metaW, 15, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text("PATIENT ID", metaX + 2.5, 15);
  doc.text("GENERATED ON", metaX + 2.5, 19.3);
  doc.text("PREPARED BY", metaX + 2.5, 23.6);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  doc.text(String(patient.patientCode || "—"), metaX + metaW - 2.5, 15, { align: "right" });
  doc.text(formatDateTime(now.toISOString()), metaX + metaW - 2.5, 19.3, { align: "right" });
  doc.text(String(preparedBy || "Staff").slice(0, 24), metaX + metaW - 2.5, 23.6, { align: "right" });

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(margin, 29, pageWidth - margin, 29);
  doc.setLineWidth(0.2);
  doc.line(margin, 30.1, pageWidth - margin, 30.1);

  let y = 36;
  doc.setFont("times", "bold");
  doc.setFontSize(13);
  doc.text("OFFICIAL PATIENT CLINICAL & BILLING RECORD", margin, y);
  y += 5;

  const stats = patient.stats || {};
  autoTable(doc, {
    startY: y,
    head: [["Patient Profile", "Details", "Billing Summary", "Amount (INR)"]],
    body: [
      ["Full Name", patient.fullName || "—", "Total Billed", pdfMoney(stats.totalBilled || 0)],
      ["Patient ID / Type", `${patient.patientCode} · ${patient.patientType || "New"}`, "Total Paid", pdfMoney(stats.totalPaid || 0)],
      ["Gender / Age", `${patient.gender || "—"} · ${patient.age ?? "—"} yrs`, "Pending Balance Due", pdfMoney(stats.pendingDue || 0)],
      ["Phone", patient.phone || "—", "Invoices Count", String(stats.invoiceCount ?? invoices.length)],
      ["Blood Group / DOB", `${patient.bloodGroup || "—"} / ${patient.dateOfBirth ? formatDate(patient.dateOfBirth) : "—"}`, "Consultations / Appts", `${consultations.length} / ${appointments.length}`],
      ["Address", [patient.address, patient.locality, patient.city, patient.zipCode].filter(Boolean).join(", ") || "—", "Medical Alerts", (patient.medicalAlerts || []).join(", ") || "None recorded"],
    ],
    tableWidth: contentW,
    margin: { left: margin, right: margin, bottom: 48 },
    theme: "grid",
    styles: { fontSize: 7.4, cellPadding: 2, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: { 0: { fontStyle: "bold", cellWidth: 32 }, 2: { fontStyle: "bold", cellWidth: 36 }, 3: { halign: "right", cellWidth: 38 } },
  });

  if (invoices.length > 0) {
    const invRows = [];
    for (const invDoc of invoices) {
      const itemSummary = (invDoc.items || []).map((it) => `${it.name}${it.quantity > 1 ? ` × ${it.quantity}` : ""}`).join(", ");
      const paymentDates = (invDoc.payments || [])
        .map((p) => `${formatDate(p.paidDate)}: ${pdfMoney(p.amount)} (${p.paymentMethod === "upi_qr" ? "UPI" : p.paymentMethod.toUpperCase()})`)
        .join("\n");
      invRows.push([
        `${invDoc.invoiceNumber}\n${formatDate(invDoc.invoiceDate)}`,
        itemSummary || invDoc.title || "Treatment",
        pdfMoney(invDoc.grandTotal),
        pdfMoney(invDoc.paidAmount),
        pdfMoney(invDoc.balanceDue),
        paymentDates || "Unpaid",
      ]);
    }

    autoTable(doc, {
      startY: (doc.lastAutoTable?.finalY || 95) + 6,
      head: [["Invoice # & Date", "Procedures / Items", "Total", "Paid", "Due", "Phase-Wise Payment Ledger"]],
      body: invRows,
      tableWidth: contentW,
      margin: { left: margin, right: margin, bottom: 48 },
      theme: "grid",
      styles: { fontSize: 7, cellPadding: 2, lineColor: [203, 213, 225], lineWidth: 0.2, valign: "top" },
      headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: "bold" },
      columnStyles: { 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" } },
    });
  }

  const finalY = doc.lastAutoTable?.finalY || 140;
  if (finalY > pageHeight - 50) doc.addPage();

  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    drawDocumentFrame(doc, pageWidth, pageHeight);
    if (i === totalPages) {
      const sigY = pageHeight - 44;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.rect(margin, sigY, contentW, 28, "FD");
      doc.setFont("times", "italic");
      doc.setFontSize(7.6);
      doc.setTextColor(51, 65, 85);
      doc.text("Clinic Record Summary: Issued directly from DNA Skin & Dental Clinic electronic medical & billing register.", margin + 3, sigY + 5);
      doc.setDrawColor(100, 116, 139);
      doc.line(margin + 6, sigY + 18.5, margin + 68, sigY + 18.5);
      doc.line(pageWidth - margin - 68, sigY + 18.5, pageWidth - margin - 6, sigY + 18.5);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text("Prepared By", margin + 6, sigY + 22.5);
      doc.text("Authorized Signatory & Clinic Seal", pageWidth - margin - 68, sigY + 22.5);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(`${preparedBy} · ${formatDate(now.toISOString().slice(0, 10))}`, margin + 6, sigY + 26);
      doc.text(`${clinicName} · Official Seal`, pageWidth - margin - 68, sigY + 26);
    }
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(`${clinicName} · ${docRef}`, margin, pageHeight - 9.2);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 9.2, { align: "right" });
  }

  doc.save(`patient-${patient.patientCode}-${now.toISOString().slice(0, 10)}.pdf`);
}

function formatInvoiceMethod(p) {
  if (p.paymentMethod === "split" && p.paymentSplit) {
    const parts = [];
    if (Number(p.paymentSplit.cash) > 0) parts.push(`Cash Rs. ${Number(p.paymentSplit.cash).toLocaleString("en-IN")}`);
    if (Number(p.paymentSplit.upi_qr) > 0) parts.push(`UPI Rs. ${Number(p.paymentSplit.upi_qr).toLocaleString("en-IN")}`);
    if (Number(p.paymentSplit.card) > 0) parts.push(`Card Rs. ${Number(p.paymentSplit.card).toLocaleString("en-IN")}`);
    if (parts.length) return `Split (${parts.join(" + ")})`;
  }
  return p.paymentMethod === "upi_qr" ? "UPI / QR" : String(p.paymentMethod || "").toUpperCase();
}

export async function exportPatientInvoicePdf({
  clinicName = "DNA Skin & Dental Clinic",
  preparedBy = "Administrator",
  patient,
  invoice,
  returnBlob = false,
}) {
  const [{ jsPDF }, { default: autoTable }, logoPng] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
    renderDentalLogoPng(),
  ]);

  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 11;
  const contentW = pageWidth - margin * 2;
  const now = new Date();
  const docRef = invoice.invoiceNumber || "INVOICE";

  drawLetterheadLogo(doc, logoPng, margin, clinicName);

  const metaW = 68;
  const metaX = pageWidth - margin - metaW;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.rect(metaX, 11, metaW, 15, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text("INVOICE NO.", metaX + 2.5, 15);
  doc.text("INVOICE DATE", metaX + 2.5, 19.3);
  doc.text("STATUS", metaX + 2.5, 23.6);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(15, 23, 42);
  doc.text(docRef, metaX + metaW - 2.5, 15, { align: "right" });
  doc.text(formatDate(invoice.invoiceDate), metaX + metaW - 2.5, 19.3, { align: "right" });
  doc.text(String(invoice.paymentStatus || "UNPAID").toUpperCase(), metaX + metaW - 2.5, 23.6, { align: "right" });

  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(margin, 29, pageWidth - margin, 29);
  doc.setLineWidth(0.2);
  doc.line(margin, 30.1, pageWidth - margin, 30.1);

  doc.setFont("times", "bold");
  doc.setFontSize(13);
  doc.text("PATIENT TREATMENT INVOICE & PAYMENT RECEIPT", margin, 36.5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.text(`Patient: ${patient.fullName} (${patient.patientCode})   |   Phone: ${patient.phone || "—"}`, margin, 42);
  if (invoice.doctorName) doc.text(`Doctor / Department: ${invoice.doctorName} (${invoice.department || "Dental"})`, margin, 46.5);

  const itemRows = (invoice.items || []).map((it, idx) => [
    String(idx + 1),
    it.name,
    it.category || "Procedure",
    String(it.quantity),
    pdfMoney(it.unitPrice),
    pdfMoney(it.lineTotal),
  ]);
  itemRows.push(["", "Subtotal", "", "", "", pdfMoney(invoice.subtotal)]);
  if ((invoice.discountAmount || 0) > 0) {
    itemRows.push(["", `Discount (${invoice.discountPercent}%)`, "", "", "", `- ${pdfMoney(invoice.discountAmount)}`]);
  }
  itemRows.push(["", "GRAND TOTAL", "", "", "", pdfMoney(invoice.grandTotal)]);
  itemRows.push(["", "TOTAL PAID TO DATE", "", "", "", pdfMoney(invoice.paidAmount)]);
  itemRows.push(["", "PENDING BALANCE DUE", "", "", "", pdfMoney(invoice.balanceDue)]);

  autoTable(doc, {
    startY: 51,
    head: [["#", "Procedure / Service", "Category", "Qty", "Rate", "Amount"]],
    body: itemRows,
    tableWidth: contentW,
    margin: { left: margin, right: margin, bottom: 48 },
    theme: "grid",
    styles: { fontSize: 7.8, cellPadding: 2.2, lineColor: [203, 213, 225], lineWidth: 0.2 },
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: "bold" },
    columnStyles: { 0: { cellWidth: 10 }, 3: { halign: "right", cellWidth: 14 }, 4: { halign: "right", cellWidth: 28 }, 5: { halign: "right", cellWidth: 32 } },
  });

  if ((invoice.payments || []).length > 0) {
    autoTable(doc, {
      startY: (doc.lastAutoTable?.finalY || 110) + 6,
      head: [["Receipt #", "Paid Date", "Method", "Reference / Note", "Collected By", "Amount Paid"]],
      body: invoice.payments.map((p) => [
        p.paymentNumber,
        formatDate(p.paidDate),
        formatInvoiceMethod(p),
        [p.note, p.paymentReference].filter(Boolean).join(" · ") || "—",
        p.collectedBy?.name || "—",
        pdfMoney(p.amount),
      ]),
      tableWidth: contentW,
      margin: { left: margin, right: margin, bottom: 48 },
      theme: "grid",
      styles: { fontSize: 7.4, cellPadding: 2, lineColor: [203, 213, 225], lineWidth: 0.2 },
      headStyles: { fillColor: [4, 120, 87], textColor: [255, 255, 255], fontStyle: "bold" },
      columnStyles: { 5: { halign: "right", fontStyle: "bold" } },
    });
  }

  const finalY = doc.lastAutoTable?.finalY || 140;
  if (finalY > pageHeight - 50) doc.addPage();
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i += 1) {
    doc.setPage(i);
    drawDocumentFrame(doc, pageWidth, pageHeight);
    if (i === totalPages) {
      const sigY = pageHeight - 44;
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(203, 213, 225);
      doc.rect(margin, sigY, contentW, 28, "FD");
      doc.setFont("times", "italic");
      doc.setFontSize(7.6);
      doc.setTextColor(51, 65, 85);
      doc.text("Thank you for choosing DNA Skin & Dental Clinic. Phase-wise installment receipts are recorded date-wise above.", margin + 3, sigY + 5);
      doc.setDrawColor(100, 116, 139);
      doc.line(margin + 6, sigY + 18.5, margin + 68, sigY + 18.5);
      doc.line(pageWidth - margin - 68, sigY + 18.5, pageWidth - margin - 6, sigY + 18.5);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(15, 23, 42);
      doc.text("Prepared By", margin + 6, sigY + 22.5);
      doc.text("Authorized Signatory & Clinic Seal", pageWidth - margin - 68, sigY + 22.5);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(`${preparedBy} · ${formatDate(now.toISOString().slice(0, 10))}`, margin + 6, sigY + 26);
      doc.text(`${clinicName} · Official Seal`, pageWidth - margin - 68, sigY + 26);
    }
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(`${clinicName} · ${docRef}`, margin, pageHeight - 9.2);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 9.2, { align: "right" });
  }

  const filename = `${docRef}-${patient.patientCode}.pdf`;
  if (returnBlob) {
    return { blob: doc.output("blob"), filename };
  }
  doc.save(filename);
  return { filename };
}

function escHtml(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtInr(v) {
  return `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export async function printPatientInvoiceReceipt({
  clinicName = "DNA Skin & Dental Clinic",
  preparedBy = "Clinic Desk",
  patient,
  invoice,
}) {
  if (!invoice || !patient) return;
  const logoPng = await renderDentalLogoPng();

  const itemRows = (invoice.items || [])
    .map(
      (it, idx) => `
      <tr>
        <td class="num">${idx + 1}</td>
        <td><b>${escHtml(it.name)}</b><div class="sub">${escHtml(it.category || "Procedure")}</div></td>
        <td class="num">${escHtml(it.quantity)}</td>
        <td class="num">${fmtInr(it.unitPrice)}</td>
        <td class="num"><b>${fmtInr(it.lineTotal)}</b></td>
      </tr>`,
    )
    .join("");

  const payRows = (invoice.payments || [])
    .map(
      (p) => `
      <tr>
        <td class="mono">${escHtml(p.paymentNumber)}</td>
        <td>${escHtml(formatDate(p.paidDate))}</td>
        <td>${escHtml(formatInvoiceMethod(p))}</td>
        <td>${escHtml([p.note, p.paymentReference].filter(Boolean).join(" · ") || "—")}</td>
        <td class="num"><b>${fmtInr(p.amount)}</b></td>
      </tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Invoice - ${escHtml(invoice.invoiceNumber)}</title>
  <style>
    @page { margin: 10mm; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif; color: #0f172a; background: #fff; font-size: 12px; }
    .sheet { max-width: 720px; margin: 0 auto; padding: 8px; }
    .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; border-bottom: 2px solid #0f172a; padding-bottom: 10px; }
    .logo { height: 48px; width: auto; object-fit: contain; }
    .meta { text-align: right; font-size: 11px; color: #475569; }
    .meta b { color: #0f172a; }
    .title { font-size: 15px; font-weight: 800; letter-spacing: 0.4px; margin: 10px 0 6px; }
    .pat-box { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; font-size: 11px; margin-bottom: 10px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 11px; }
    th { background: #0f172a; color: #fff; text-align: left; padding: 6px 7px; font-size: 10px; text-transform: uppercase; }
    td { padding: 6px 7px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .mono { font-family: ui-monospace, monospace; font-size: 10.5px; }
    .sub { font-size: 10px; color: #64748b; }
    .totals { width: 280px; margin-left: auto; margin-top: 8px; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; font-size: 11.5px; }
    .trow { display: flex; justify-content: space-between; margin: 3px 0; }
    .trow.grand { border-top: 1px dashed #94a3b8; padding-top: 5px; margin-top: 5px; font-weight: 800; font-size: 13px; }
    .trow.due { color: #be123c; font-weight: 800; }
    .trow.paid { color: #047857; font-weight: 700; }
    .sec-h { margin-top: 12px; font-size: 11px; font-weight: 800; text-transform: uppercase; color: #334155; }
    .foot { margin-top: 18px; border-top: 1px solid #cbd5e1; padding-top: 8px; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top">
      <div>${logoPng ? `<img src="${logoPng}" class="logo" alt="${escHtml(clinicName)}" />` : `<b>${escHtml(clinicName)}</b>`}</div>
      <div class="meta">
        <div>Invoice #: <b>${escHtml(invoice.invoiceNumber)}</b></div>
        <div>Date: <b>${escHtml(formatDate(invoice.invoiceDate))}</b></div>
        <div>Status: <b>${escHtml(String(invoice.paymentStatus || "UNPAID").toUpperCase())}</b></div>
      </div>
    </div>
    <div class="title">PATIENT TREATMENT INVOICE &amp; RECEIPT</div>
    <div class="pat-box">
      <div><b>Patient:</b> ${escHtml(patient.fullName)} (${escHtml(patient.patientCode)})</div>
      <div><b>Phone:</b> ${escHtml(patient.phone || "—")}</div>
      <div><b>Doctor:</b> ${escHtml(invoice.doctorName || "Clinic")}</div>
      <div><b>Department:</b> ${escHtml(invoice.department || "Dental")}</div>
    </div>
    <table>
      <thead><tr><th class="num">#</th><th>Procedure / Service</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr></thead>
      <tbody>${itemRows}</tbody>
    </table>
    <div class="totals">
      <div class="trow"><span>Subtotal</span><span>${fmtInr(invoice.subtotal)}</span></div>
      ${(invoice.discountAmount || 0) > 0 ? `<div class="trow"><span>Discount (${escHtml(invoice.discountPercent)}%)</span><span>- ${fmtInr(invoice.discountAmount)}</span></div>` : ""}
      <div class="trow grand"><span>Grand Total</span><span>${fmtInr(invoice.grandTotal)}</span></div>
      <div class="trow paid"><span>Total Paid</span><span>${fmtInr(invoice.paidAmount)}</span></div>
      <div class="trow due"><span>Balance Due</span><span>${fmtInr(invoice.balanceDue)}</span></div>
    </div>
    ${
      payRows
        ? `<div class="sec-h">Date-Wise Payment History</div>
           <table><thead><tr><th>Receipt #</th><th>Paid Date</th><th>Method / Split</th><th>Note / Ref</th><th class="num">Amount</th></tr></thead><tbody>${payRows}</tbody></table>`
        : ""
    }
    <div class="foot">
      <span>Prepared by: ${escHtml(preparedBy)}</span>
      <span>${escHtml(clinicName)} · Thank you!</span>
    </div>
  </div>
</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 500);
  };
  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    cleanup();
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  const triggerPrint = () => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.onafterprint = cleanup;
      iframe.contentWindow.print();
    } finally {
      window.setTimeout(cleanup, 60000);
    }
  };
  const images = doc.images;
  if (images && images.length > 0 && !images[0].complete) {
    images[0].onload = triggerPrint;
    images[0].onerror = triggerPrint;
  } else {
    window.setTimeout(triggerPrint, 80);
  }
}
