import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import clinicLogoUrl from "../assets/clinic-logo.png";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const METHOD_LABEL = {
  bank_transfer: "Bank Transfer (NEFT/IMPS)",
  upi: "UPI",
  cash: "Cash",
  cheque: "Cheque",
};

function pdfMoney(val) {
  if (val == null || Number.isNaN(Number(val))) return "Rs. 0.00";
  return `Rs. ${Number(val).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtDate(d) {
  if (!d) return "—";
  const parsed = new Date(`${String(d).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return String(d);
  return parsed.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

let cachedLogoDataUrl = null;
async function loadLogoPng() {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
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
    cachedLogoDataUrl = canvas.toDataURL("image/png");
    return cachedLogoDataUrl;
  } catch {
    return null;
  }
}

export function normalizeSlipData(item, clinicName = "DNA Skin & Dental Clinic") {
  const payout = item?.payout || null;
  const src = payout || item || {};
  const year = src.year || item?.year;
  const month = src.month || item?.month;
  const emp = item?.employee || src.employee || {};
  const reimbursements = Number(src.reimbursements || 0);
  const bonus = Number(src.bonus || 0);
  const advanceDeduction = Number(src.advanceDeduction || 0);
  const earned = Number(src.earned || 0);
  const netPayable = Number(src.netPayable ?? earned + reimbursements);
  const finalAmount = payout ? Number(payout.paidAmount ?? Math.max(0, netPayable + bonus - advanceDeduction)) : netPayable;
  const isPaid = Boolean(payout || item?.status === "paid");

  return {
    clinicName,
    year,
    month,
    periodLabel: `${MONTHS[(month || 1) - 1] || ""} ${year || ""}`.trim(),
    isPaid,
    slipNumber: src.slipNumber || `EST-${year}${String(month || 1).padStart(2, "0")}-${emp.employeeId || "EMP"}`,
    employeeName: emp.name || src.employeeName || "Employee",
    employeeId: emp.employeeId || src.employeeCode || "—",
    designation: emp.designation || src.designation || "Staff",
    joiningDate: emp.joiningDate || src.joiningDate || null,
    branchName: emp.branchName || src.branchName || clinicName,
    monthlySalary: Number(src.monthlySalary || 0),
    daysInMonth: Number(src.daysInMonth || 30),
    dailyRate: Number(src.dailyRate || 0),
    paidDays: Number(src.paidDays || 0),
    counts: src.counts || {},
    earned,
    deduction: Number(src.deduction || 0),
    reimbursements,
    reimbursementItems: src.reimbursementItems || [],
    bonus,
    bonusNote: src.bonusNote || "",
    advanceDeduction,
    advanceNote: src.advanceNote || "",
    netPayable,
    finalAmount,
    paymentMethod: src.paymentMethod || null,
    paidDate: src.paidDate || null,
    paymentReference: src.paymentReference || null,
    notes: src.notes || "",
    paidByName: src.paidByName || null,
  };
}

export async function exportPayslipPdf(rawItem, clinicName = "DNA Skin & Dental Clinic") {
  const slip = normalizeSlipData(rawItem, clinicName);
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const margin = 14;
  const logoPng = await loadLogoPng();

  // Header bar
  doc.setDrawColor(210, 218, 232);
  doc.setLineWidth(0.3);
  doc.line(margin, 32, W - margin, 32);

  if (logoPng) {
    doc.addImage(logoPng, "PNG", margin, 10, 44, 15);
  }
  const textX = logoPng ? margin + 48 : margin;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text(slip.clinicName, textX, 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 102, 122);
  doc.text(`${slip.branchName} · Official Salary Slip`, textX, 22);

  // Right status & slip number
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(slip.isPaid ? 5 : 180, slip.isPaid ? 150 : 83, slip.isPaid ? 105 : 9);
  doc.text(slip.isPaid ? "SALARY PAID" : "PROVISIONAL / UNPAID", W - margin, 16, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Slip #: ${slip.slipNumber}`, W - margin, 21.5, { align: "right" });
  doc.text(`Period: ${slip.periodLabel}`, W - margin, 26.5, { align: "right" });

  // Employee details grid
  autoTable(doc, {
    startY: 36,
    margin: { left: margin, right: margin },
    theme: "grid",
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [30, 41, 59], lineColor: [226, 232, 240] },
    body: [
      [
        { content: "Employee Name", styles: { fontStyle: "bold", fillColor: [248, 250, 252] } },
        slip.employeeName,
        { content: "Employee ID", styles: { fontStyle: "bold", fillColor: [248, 250, 252] } },
        slip.employeeId,
      ],
      [
        { content: "Designation", styles: { fontStyle: "bold", fillColor: [248, 250, 252] } },
        slip.designation,
        { content: "Branch", styles: { fontStyle: "bold", fillColor: [248, 250, 252] } },
        slip.branchName,
      ],
      [
        { content: "Base Monthly Salary", styles: { fontStyle: "bold", fillColor: [248, 250, 252] } },
        pdfMoney(slip.monthlySalary),
        { content: "Paid Days / Month", styles: { fontStyle: "bold", fillColor: [248, 250, 252] } },
        `${slip.paidDays} / ${slip.daysInMonth} days (${pdfMoney(slip.dailyRate)}/day)`,
      ],
      [
        { content: "Payment Status", styles: { fontStyle: "bold", fillColor: [248, 250, 252] } },
        slip.isPaid ? `Paid on ${fmtDate(slip.paidDate)}` : "Pending Payout",
        { content: "Method & Ref", styles: { fontStyle: "bold", fillColor: [248, 250, 252] } },
        slip.isPaid
          ? `${METHOD_LABEL[slip.paymentMethod] || slip.paymentMethod}${slip.paymentReference ? ` · ${slip.paymentReference}` : ""}`
          : "—",
      ],
    ],
  });

  // Attendance breakdown bar
  const c = slip.counts || {};
  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 5,
    margin: { left: margin, right: margin },
    theme: "grid",
    headStyles: { fillColor: [241, 245, 249], textColor: [51, 65, 85], fontSize: 8, halign: "center" },
    styles: { fontSize: 8.5, cellPadding: 2.2, halign: "center" },
    head: [["Full Days", "Short Leave", "Half Day", "Weekly Off", "Absent", "Missed Punch"]],
    body: [[c.full_day ?? 0, c.short_leave ?? 0, c.half_day ?? 0, c.weekly_off ?? 0, c.absent ?? 0, c.missed_punch ?? 0]],
  });

  // Earnings & Deductions breakdown
  const rows = [
    ["Attendance Earned Salary", `${slip.paidDays} paid days × ${pdfMoney(slip.dailyRate)}`, pdfMoney(slip.earned), "—"],
  ];
  if (slip.reimbursements > 0) {
    const claimList = slip.reimbursementItems.map((r) => `${r.title} (${pdfMoney(r.amount)})`).join("; ");
    rows.push(["Approved Staff Expense Reimbursements", claimList || "Approved expense claims", pdfMoney(slip.reimbursements), "—"]);
  }
  if (slip.bonus > 0) {
    rows.push(["Bonus / Incentive", slip.bonusNote || "Admin payout bonus", pdfMoney(slip.bonus), "—"]);
  }
  if (slip.deduction > 0) {
    rows.push(["Attendance / Leave Deduction", "Absent / Short / Half-day adjustment (info)", "—", pdfMoney(slip.deduction)]);
  }
  if (slip.advanceDeduction > 0) {
    rows.push(["Advance / Other Deduction", slip.advanceNote || "Adjusted during payout", "—", pdfMoney(slip.advanceDeduction)]);
  }

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 6,
    margin: { left: margin, right: margin },
    theme: "grid",
    headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.8 },
    columnStyles: { 2: { halign: "right" }, 3: { halign: "right" } },
    head: [["Component", "Details", "Earnings", "Deductions"]],
    body: rows,
    foot: [
      [
        { content: slip.isPaid ? "NET SALARY PAID" : "NET PAYABLE (ESTIMATED)", colSpan: 2, styles: { fontStyle: "bold", fillColor: [236, 253, 245], textColor: [6, 95, 70] } },
        { content: pdfMoney(slip.finalAmount), colSpan: 2, styles: { fontStyle: "bold", halign: "right", fontSize: 10.5, fillColor: [236, 253, 245], textColor: [6, 95, 70] } },
      ],
    ],
  });

  let y = doc.lastAutoTable.finalY + 10;
  if (slip.notes) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`Remarks: ${slip.notes}`, margin, y);
    y += 8;
  }

  // Footer signatory
  const footerY = Math.max(y + 12, 260);
  doc.setDrawColor(210, 218, 232);
  doc.line(margin, footerY, W - margin, footerY);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(`Generated by ${slip.clinicName}${slip.paidByName ? ` · Approved by ${slip.paidByName}` : ""}`, margin, footerY + 6);
  doc.text("Authorized Signatory", W - margin, footerY + 6, { align: "right" });

  const safeEmp = String(slip.employeeId || "EMP").replace(/[^A-Za-z0-9_-]/g, "_");
  doc.save(`Payslip-${slip.year}-${String(slip.month).padStart(2, "0")}-${safeEmp}.pdf`);
}

export function printPayslip(rawItem, clinicName = "DNA Skin & Dental Clinic") {
  const slip = normalizeSlipData(rawItem, clinicName);
  const w = window.open("", "_blank", "width=840,height=720");
  if (!w) return;
  const c = slip.counts || {};
  const esc = (s) => String(s || "").replace(/[&<>"']/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));

  w.document.write(`<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Payslip ${esc(slip.slipNumber)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 24px; }
    .hdr { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #e2e8f0; padding-bottom: 14px; }
    .hdr-left { display: flex; align-items: center; gap: 14px; }
    .hdr img { height: 46px; }
    .badge { padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 800; }
    .paid { background: #dcfce7; color: #166534; }
    .pending { background: #fef3c7; color: #92400e; }
    table { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 12.5px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; }
    th { background: #f8fafc; font-size: 11px; text-transform: uppercase; color: #475569; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .total { background: #ecfdf5; font-weight: 800; color: #065f46; font-size: 14px; }
    .ftr { margin-top: 28px; padding-top: 10px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 11px; color: #64748b; }
    @media print { body { margin: 10mm; } }
  </style>
</head>
<body>
  <div class="hdr">
    <div class="hdr-left">
      <img src="${clinicLogoUrl}" alt="Clinic Logo" />
      <div>
        <div style="font-size:17px;font-weight:800;">${esc(slip.clinicName)}</div>
        <div style="font-size:12px;color:#64748b;">${esc(slip.branchName)} · Salary Slip (${esc(slip.periodLabel)})</div>
      </div>
    </div>
    <div style="text-align:right;">
      <span class="badge ${slip.isPaid ? "paid" : "pending"}">${slip.isPaid ? "SALARY PAID" : "PROVISIONAL / UNPAID"}</span>
      <div style="font-size:11px;color:#475569;margin-top:4px;">Slip #: <b>${esc(slip.slipNumber)}</b></div>
    </div>
  </div>

  <table>
    <tr>
      <th>Employee Name</th><td><b>${esc(slip.employeeName)}</b></td>
      <th>Employee ID</th><td>${esc(slip.employeeId)}</td>
    </tr>
    <tr>
      <th>Designation</th><td>${esc(slip.designation)}</td>
      <th>Paid Days</th><td>${slip.paidDays} / ${slip.daysInMonth} days</td>
    </tr>
    <tr>
      <th>Monthly Salary</th><td>₹${slip.monthlySalary.toLocaleString("en-IN")}</td>
      <th>Payment Info</th><td>${slip.isPaid ? `Paid on ${esc(fmtDate(slip.paidDate))} · ${esc(METHOD_LABEL[slip.paymentMethod] || slip.paymentMethod)}${slip.paymentReference ? ` (Ref: ${esc(slip.paymentReference)})` : ""}` : "Pending Payout"}</td>
    </tr>
  </table>

  <table>
    <thead><tr><th>Full Days</th><th>Short Leave</th><th>Half Day</th><th>Weekly Off</th><th>Absent</th><th>Missed Punch</th></tr></thead>
    <tbody><tr><td>${c.full_day ?? 0}</td><td>${c.short_leave ?? 0}</td><td>${c.half_day ?? 0}</td><td>${c.weekly_off ?? 0}</td><td>${c.absent ?? 0}</td><td>${c.missed_punch ?? 0}</td></tr></tbody>
  </table>

  <table>
    <thead><tr><th>Component</th><th>Details</th><th class="num">Earnings</th><th class="num">Deductions</th></tr></thead>
    <tbody>
      <tr><td>Attendance Earned Salary</td><td>${slip.paidDays} days × ₹${slip.dailyRate.toLocaleString("en-IN")}</td><td class="num">₹${slip.earned.toLocaleString("en-IN")}</td><td class="num">—</td></tr>
      ${slip.reimbursements > 0 ? `<tr><td>Approved Expense Claims</td><td>${esc(slip.reimbursementItems.map((r) => `${r.title} (₹${r.amount})`).join(", "))}</td><td class="num">₹${slip.reimbursements.toLocaleString("en-IN")}</td><td class="num">—</td></tr>` : ""}
      ${slip.bonus > 0 ? `<tr><td>Bonus / Incentive</td><td>${esc(slip.bonusNote || "Payout bonus")}</td><td class="num">₹${slip.bonus.toLocaleString("en-IN")}</td><td class="num">—</td></tr>` : ""}
      ${slip.deduction > 0 ? `<tr><td>Attendance Deduction (Info)</td><td>Absent / leave adjustment</td><td class="num">—</td><td class="num">₹${slip.deduction.toLocaleString("en-IN")}</td></tr>` : ""}
      ${slip.advanceDeduction > 0 ? `<tr><td>Advance / Other Deduction</td><td>${esc(slip.advanceNote || "Payout deduction")}</td><td class="num">—</td><td class="num">₹${slip.advanceDeduction.toLocaleString("en-IN")}</td></tr>` : ""}
      <tr class="total"><td colspan="2">${slip.isPaid ? "NET SALARY PAID" : "NET PAYABLE"}</td><td colspan="2" class="num">₹${slip.finalAmount.toLocaleString("en-IN")}</td></tr>
    </tbody>
  </table>

  ${slip.notes ? `<p style="font-size:12px;color:#475569;margin-top:10px;"><b>Remarks:</b> ${esc(slip.notes)}</p>` : ""}

  <div class="ftr">
    <span>${esc(slip.clinicName)}${slip.paidByName ? ` · Approved by ${esc(slip.paidByName)}` : ""}</span>
    <span>Authorized Signatory</span>
  </div>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
  w.document.close();
}
