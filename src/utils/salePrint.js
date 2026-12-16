import clinicLogoUrl from "../assets/clinic-logo.png";

const PAY_LABEL = {
  upi_qr: "UPI / QR",
  cash: "Cash",
  card: "Card",
  split: "Split Payment",
};

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtMoney(val) {
  const n = Number(val || 0);
  return `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtDateTime(iso) {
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

let cachedLogoDataUrl = null;
async function getLogoDataUrl() {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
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
    cachedLogoDataUrl = canvas.toDataURL("image/png");
    return cachedLogoDataUrl;
  } catch {
    return null;
  }
}

export async function printSaleReceipt(sale, clinicName = "DNA Skin & Dental Clinic") {
  if (!sale) return;
  const logoSrc = await getLogoDataUrl();
  const split = sale.paymentSplit || {};
  const splitRows = [];
  if (sale.paymentMethod === "split") {
    if (Number(split.cash) > 0) splitRows.push(`Cash: <b>${fmtMoney(split.cash)}</b>`);
    if (Number(split.upi_qr) > 0) splitRows.push(`UPI / QR: <b>${fmtMoney(split.upi_qr)}</b>`);
    if (Number(split.card) > 0) splitRows.push(`Card: <b>${fmtMoney(split.card)}</b>`);
  }

  const itemsHtml = (sale.items || [])
    .map(
      (it, i) => `
      <tr>
        <td class="col-idx">${i + 1}</td>
        <td class="col-item">
          <div class="item-name">${esc(it.productName)}</div>
          ${it.productCode ? `<div class="item-sub">${esc(it.productCode)} · GST ${Number(it.taxPercent || 0)}% incl.</div>` : ""}
        </td>
        <td class="num">${esc(it.quantity)} ${esc(it.unit || "")}</td>
        <td class="num col-rate">${fmtMoney(it.unitPrice)}</td>
        <td class="num bold">${fmtMoney(it.lineTotal)}</td>
      </tr>`,
    )
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Receipt - ${esc(sale.saleNumber)}</title>
  <style>
    @page { margin: 6mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: Arial, Helvetica, sans-serif;
      color: #0f172a;
      background: #fff;
      font-size: 12px;
      line-height: 1.4;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .receipt {
      width: 100%;
      max-width: 700px;
      margin: 0 auto;
      padding: 10px 12px;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      border-bottom: 1.5px solid #cbd5e1;
      padding-bottom: 10px;
      margin-bottom: 10px;
    }
    .logo {
      height: 48px;
      width: auto;
      object-fit: contain;
    }
    .brand-fallback {
      font-size: 16px;
      font-weight: 800;
      text-transform: uppercase;
    }
    .meta-right {
      text-align: right;
      font-size: 11px;
      color: #334155;
    }
    .doc-title {
      font-size: 14px;
      font-weight: 800;
      letter-spacing: 0.4px;
      color: #0f172a;
      margin-bottom: 2px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 8px 10px;
      margin-bottom: 10px;
      font-size: 11px;
    }
    .label {
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      color: #64748b;
      letter-spacing: 0.4px;
    }
    .val {
      font-weight: 700;
      color: #0f172a;
      margin-top: 1px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 10px;
    }
    th {
      background: #1e293b;
      color: #fff;
      font-size: 10.5px;
      font-weight: 700;
      text-align: left;
      padding: 6px 6px;
      border: 1px solid #1e293b;
    }
    th.num, td.num { text-align: right; white-space: nowrap; }
    td {
      padding: 6px 6px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
      font-size: 11px;
    }
    .col-idx { width: 26px; text-align: center; }
    th.col-idx { text-align: center; }
    .item-name { font-weight: 700; color: #0f172a; }
    .item-sub { font-size: 9.5px; color: #64748b; }
    .bold { font-weight: 700; }
    .bottom-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      align-items: start;
    }
    .box {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 10px;
      background: #f8fafc;
      font-size: 11px;
    }
    .sum-row {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 4px;
    }
    .sum-total {
      border-top: 1.5px solid #94a3b8;
      padding-top: 5px;
      margin-top: 5px;
      font-size: 13px;
      font-weight: 800;
      color: #065f46;
    }
    .tax-note {
      font-size: 9.5px;
      color: #64748b;
      text-align: right;
      margin-top: 3px;
    }
    .footer {
      margin-top: 14px;
      border-top: 1px dashed #cbd5e1;
      padding-top: 8px;
      text-align: center;
      font-size: 10px;
      color: #475569;
    }

    @media print and (max-width: 95mm) {
      body { font-size: 10.5px; color: #000; }
      .receipt { max-width: 100%; padding: 2px; }
      .header {
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 4px;
        border-bottom: 1px dashed #000;
        padding-bottom: 6px;
        margin-bottom: 6px;
      }
      .logo { height: 34px; }
      .meta-right { text-align: center; font-size: 10px; color: #000; }
      .doc-title { font-size: 12px; color: #000; }
      .info-grid {
        grid-template-columns: 1fr;
        gap: 4px;
        padding: 5px 6px;
        background: #fff;
        border: 1px dashed #000;
        font-size: 10px;
      }
      th { background: #fff; color: #000; border: none; border-bottom: 1px solid #000; border-top: 1px solid #000; padding: 3px 2px; font-size: 9.5px; }
      td { padding: 3.5px 2px; font-size: 10px; border-bottom: 1px dotted #999; color: #000; }
      .col-idx, th.col-idx, .col-rate, th.col-rate { display: none; }
      .bottom-grid { grid-template-columns: 1fr; gap: 6px; }
      .box { background: #fff; border: 1px dashed #000; padding: 5px 6px; font-size: 10px; }
      .sum-total { color: #000; font-size: 12px; border-top: 1px solid #000; }
      .footer { border-top: 1px dashed #000; color: #000; font-size: 9.5px; }
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <div>
        ${logoSrc ? `<img class="logo" src="${logoSrc}" alt="${esc(clinicName)}" />` : `<div class="brand-fallback">${esc(clinicName)}</div>`}
      </div>
      <div class="meta-right">
        <div class="doc-title">PRODUCT SALES RECEIPT</div>
        <div>Receipt #: <b>${esc(sale.saleNumber || "—")}</b></div>
        <div>Date: ${esc(fmtDateTime(sale.soldAt || sale.saleDate))}</div>
        ${sale.branch?.name ? `<div>Branch: <b>${esc(sale.branch.name)}</b></div>` : ""}
      </div>
    </div>

    <div class="info-grid">
      <div>
        <div class="label">Patient / Customer</div>
        <div class="val">${esc(sale.patientName || "Walk-in Customer")}${sale.patientCode ? ` (${esc(sale.patientCode)})` : ""}</div>
      </div>
      <div>
        <div class="label">Phone Number</div>
        <div class="val">${esc(sale.patientPhone || "—")}</div>
      </div>
      <div>
        <div class="label">Billed By &amp; Store</div>
        <div class="val">${esc(sale.soldBy?.name || "Clinic Staff")} · ${esc(sale.location?.name || "Main Store")}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th class="col-idx">#</th>
          <th>Product</th>
          <th class="num">Qty</th>
          <th class="num col-rate">MRP</th>
          <th class="num">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemsHtml}
      </tbody>
    </table>

    <div class="bottom-grid">
      <div class="box">
        <div class="label" style="margin-bottom:4px;">Payment Details</div>
        <div>Mode: <b>${esc(PAY_LABEL[sale.paymentMethod] || sale.paymentMethod)}</b></div>
        ${splitRows.length ? `<div style="margin-top:3px;">${splitRows.join(" &nbsp;|&nbsp; ")}</div>` : ""}
        ${sale.paymentReference ? `<div style="margin-top:3px;">Ref / UTR: <b>${esc(sale.paymentReference)}</b></div>` : ""}
        ${sale.notes ? `<div style="margin-top:3px;">Notes: ${esc(sale.notes)}</div>` : ""}
      </div>

      <div class="box">
        <div class="sum-row"><span>Subtotal (MRP)</span><b>${fmtMoney(sale.subtotal)}</b></div>
        ${
          Number(sale.discountAmount) > 0
            ? `<div class="sum-row" style="color:#b45309;"><span>Discount (${esc(sale.discountPercent)}%)</span><b>-${fmtMoney(sale.discountAmount)}</b></div>`
            : ""
        }
        <div class="sum-row sum-total"><span>Grand Total Paid</span><span>${fmtMoney(sale.grandTotal)}</span></div>
        <div class="tax-note">
          ${
            Number(sale.taxTotal) > 0
              ? `MRP inclusive of all taxes (incl. GST ${fmtMoney(sale.taxTotal)})`
              : "MRP inclusive of all applicable taxes"
          }
        </div>
      </div>
    </div>

    <div class="footer">
      Thank you for choosing ${esc(clinicName)} · Computer-generated POS receipt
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
