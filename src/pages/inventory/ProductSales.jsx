import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import { inventoryApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import StatCard from "../../components/StatCard";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, Dialog, IconButton, Input, PageHeader, Pill, Select, Table } from "../../components/ui";
import { formatDateTime, formatMoney } from "../../utils/format";
import { exportCsvFile } from "../../utils/inventory";
import { exportSaleReceiptPdf } from "../../utils/salePdf";
import { printSaleReceipt } from "../../utils/salePrint";
import PatientAutoSuggestInputs from "../../components/inventory/PatientAutoSuggestInputs";
import WhatsAppReceiptModal from "../../components/patients/WhatsAppReceiptModal";
import { buildSaleWhatsAppMessage } from "../../utils/whatsapp";
import { useAuth } from "../../context/contexts";

const LIMIT = 25;

const PAY_META = {
  upi_qr: { label: "UPI / QR", tone: "indigo" },
  cash: { label: "Cash", tone: "emerald" },
  card: { label: "Card", tone: "sky" },
  split: { label: "Split Pay", tone: "amber" },
};

function SaleDetailModal({ sale, onClose, onCustomerSaved, onWhatsApp }) {
  const [qrUrl, setQrUrl] = useState("");
  const [editingCustomer, setEditingCustomer] = useState(false);
  const [cName, setCName] = useState(sale?.patientName || "");
  const [cPhone, setCPhone] = useState(sale?.patientPhone || "");
  const [cPatId, setCPatId] = useState(sale?.patientId || null);
  const [cPatCode, setCPatCode] = useState(sale?.patientCode || null);
  const [savingCust, setSavingCust] = useState(false);
  const [custErr, setCustErr] = useState("");
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [printingReceipt, setPrintingReceipt] = useState(false);

  useEffect(() => {
    if (!sale?.upiUri) return;
    let cancelled = false;
    QRCode.toDataURL(sale.upiUri, { width: 160, margin: 1 })
      .then((u) => !cancelled && setQrUrl(u))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [sale?.upiUri]);

  if (!sale) return null;
  const pm = PAY_META[sale.paymentMethod] || { label: sale.paymentMethod, tone: "slate" };
  const split = sale.paymentSplit || {};
  const qrPaidAmount = sale.paymentMethod === "split" ? Number(split.upi_qr || 0) : sale.grandTotal;

  const saveCustomer = async (e) => {
    e.preventDefault();
    setSavingCust(true);
    setCustErr("");
    try {
      const res = await inventoryApi.updateSaleCustomer(sale.id, {
        patientId: cPatId || null,
        patientCode: cPatCode || null,
        patientName: cName.trim() || null,
        patientPhone: cPhone.trim() || null,
      });
      onCustomerSaved?.(res.sale);
      setEditingCustomer(false);
    } catch (err) {
      setCustErr(err.message || "Could not update patient details.");
    } finally {
      setSavingCust(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Sale Receipt · ${sale.saleNumber}`}
      subtitle={`Sold by ${sale.soldBy.name}${sale.soldBy.employeeId ? ` (${sale.soldBy.employeeId})` : ""} · ${formatDateTime(sale.soldAt)}`}
      icon="fileText"
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button
            variant="secondary"
            icon="printer"
            loading={printingReceipt}
            onClick={async () => {
              setPrintingReceipt(true);
              try {
                await printSaleReceipt(sale);
              } finally {
                setPrintingReceipt(false);
              }
            }}
          >
            Print Receipt
          </Button>
          <Button
            variant="secondary"
            icon="download"
            loading={downloadingPdf}
            onClick={async () => {
              setDownloadingPdf(true);
              try {
                await exportSaleReceiptPdf(sale);
              } finally {
                setDownloadingPdf(false);
              }
            }}
          >
            Download PDF
          </Button>
          <Button
            variant="success"
            icon="whatsapp"
            onClick={() => onWhatsApp?.(sale)}
          >
            WhatsApp (PDF)
          </Button>
          <Button onClick={onClose}>Close</Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-bold uppercase text-slate-400">Patient</p>
              {!editingCustomer && (
                <button
                  type="button"
                  onClick={() => setEditingCustomer(true)}
                  className="cursor-pointer text-[11px] font-bold text-indigo-600 hover:underline"
                >
                  Edit
                </button>
              )}
            </div>
            {!editingCustomer ? (
              <>
                <p className="font-bold text-slate-800">{sale.patientName || "Walk-in"}</p>
                {sale.patientPhone && <p className="text-xs text-slate-500">{sale.patientPhone}</p>}
              </>
            ) : (
              <form onSubmit={saveCustomer} className="mt-1 space-y-1.5">
                <PatientAutoSuggestInputs
                  patientName={cName}
                  patientPhone={cPhone}
                  patientCode={cPatCode}
                  fetchSuggestions={(term) => inventoryApi.salesPatients(term)}
                  onChange={({ patientName: n, patientPhone: p, patientId: pid, patientCode: pcode }) => {
                    setCName(n);
                    setCPhone(p);
                    setCPatId(pid);
                    setCPatCode(pcode);
                  }}
                />
                {custErr && <p className="text-[11px] text-rose-600">{custErr}</p>}
                <div className="flex gap-1.5">
                  <Button type="submit" size="sm" loading={savingCust}>Save</Button>
                  <Button type="button" size="sm" variant="secondary" onClick={() => setEditingCustomer(false)}>Cancel</Button>
                </div>
              </form>
            )}
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Payment Method</p>
            <div className="mt-0.5 flex items-center gap-2">
              <Pill tone={pm.tone}>{pm.label}</Pill>
            </div>
            {sale.paymentMethod === "split" && (
              <p className="mt-1 text-xs text-slate-600">
                {[
                  Number(split.cash) > 0 && `Cash: ${formatMoney(split.cash)}`,
                  Number(split.upi_qr) > 0 && `UPI: ${formatMoney(split.upi_qr)}`,
                  Number(split.card) > 0 && `Card: ${formatMoney(split.card)}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            {sale.paymentReference && <p className="mt-1 font-mono text-xs text-slate-600">Ref: {sale.paymentReference}</p>}
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">Location</p>
            <p className="font-bold text-slate-800">{sale.location?.name || "Main Store"}</p>
          </div>
        </div>

        <Table head={["Product", { label: "Qty", className: "text-right" }, { label: "MRP", className: "text-right" }, { label: "Incl. GST", className: "text-right" }, { label: "Total", className: "text-right" }]}>
          {sale.items.map((it) => (
            <tr key={it.id}>
              <td className="px-4 py-2.5">
                <p className="font-bold text-slate-800">{it.productName}</p>
                <p className="font-mono text-[11px] text-slate-400">{it.productCode}</p>
              </td>
              <td className="px-4 py-2.5 text-right font-bold tabular-nums">{it.quantity} {it.unit}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{formatMoney(it.unitPrice)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-slate-400">{it.taxPercent}% (incl.)</td>
              <td className="px-4 py-2.5 text-right font-extrabold tabular-nums">{formatMoney(it.lineTotal)}</td>
            </tr>
          ))}
        </Table>

        <div className="grid gap-4 sm:grid-cols-2 items-center">
          {sale.upiUri && qrUrl ? (
            <div className="flex items-center gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-3">
              <img src={qrUrl} alt="Dynamic UPI QR" className="h-24 w-24 rounded-xl bg-white p-1 shadow-sm" />
              <div className="text-xs text-slate-600">
                <p className="font-bold text-indigo-800">Dynamic UPI QR Used</p>
                <p className="mt-0.5">Exact amount: <b>{formatMoney(qrPaidAmount)}</b></p>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-500">{sale.notes && <p><b>Notes:</b> {sale.notes}</p>}</div>
          )}

          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-1.5 text-sm">
            <div className="flex justify-between text-slate-600"><span>Subtotal (MRP)</span><span className="font-bold tabular-nums">{formatMoney(sale.subtotal)}</span></div>
            {sale.discountAmount > 0 && (
              <div className="flex justify-between text-amber-700">
                <span>Discount ({sale.discountPercent}% · cap {sale.discountCapApplied}%)</span>
                <span className="font-bold tabular-nums">-{formatMoney(sale.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-slate-900">
              <span>Grand Total</span>
              <span className="tabular-nums text-emerald-700">{formatMoney(sale.grandTotal)}</span>
            </div>
            <p className="text-right text-[11px] text-slate-400">
              Inclusive of all taxes{sale.taxTotal > 0 ? ` (incl. GST ${formatMoney(sale.taxTotal)})` : ""}
            </p>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

export default function ProductSales() {
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [soldBy, setSoldBy] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("all");
  const [discountedOnly, setDiscountedOnly] = useState(false);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const { clinicName } = useAuth();
  const [page, setPage] = useState(1);
  const [selectedSale, setSelectedSale] = useState(null);
  const [waSale, setWaSale] = useState(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setQuery(q.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(id);
  }, [q]);

  const { data, error, loading, reload } = useAsync(
    () =>
      inventoryApi.listSales({
        q: query || undefined,
        soldBy: soldBy || undefined,
        paymentMethod,
        discountedOnly: discountedOnly ? "true" : undefined,
        from: from || undefined,
        to: to || undefined,
        page,
        limit: LIMIT,
      }),
    [query, soldBy, paymentMethod, discountedOnly, from, to, page],
  );

  const handleExport = () => {
    const items = data?.items || [];
    if (!items.length) return;
    exportCsvFile(
      `product-sales-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Sale #", "Date", "Sold By", "Employee ID", "Patient", "Phone", "Items", "Subtotal", "Discount %", "Discount Amount", "Tax", "Grand Total", "Payment Method", "Payment Ref"],
      items.map((s) => [
        s.saleNumber,
        s.saleDate,
        s.soldBy.name,
        s.soldBy.employeeId || "",
        s.patientName || "Walk-in",
        s.patientPhone || "",
        s.items.map((i) => `${i.productName} x${i.quantity}`).join("; "),
        s.subtotal,
        s.discountPercent,
        s.discountAmount,
        s.taxTotal,
        s.grandTotal,
        PAY_META[s.paymentMethod]?.label || s.paymentMethod,
        s.paymentReference || "",
      ]),
    );
  };

  if (loading && !data) return <Spinner label="Loading product sales…" />;
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;

  const { summary, items, employees = [] } = data;
  const totalPages = Math.max(1, Math.ceil(data.total / data.limit));

  return (
    <>
      <PageHeader
        title="Product Sales & POS Tracking"
        subtitle="Track employee product sales, payment methods, dynamic UPI QR payments & supervised discounts"
        actions={
          <>
            <Link to="/admin/settings">
              <Button variant="secondary" icon="settings">UPI QR &amp; Discount Rules</Button>
            </Link>
            <Button variant="secondary" icon="download" onClick={handleExport} disabled={!items.length}>
              Export CSV
            </Button>
          </>
        }
      />

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Sales" value={summary.totalSales} icon="cart" tone="indigo" hint="Matching current filters" delay={0} />
        <StatCard label="Total Revenue" value={Math.round(summary.totalRevenue)} prefix="₹" icon="wallet" tone="emerald" delay={0.05} />
        <StatCard
          label="UPI / QR Revenue"
          value={Math.round(summary.upiTotal)}
          prefix="₹"
          icon="trending"
          tone="sky"
          hint={`Cash: ${formatMoney(summary.cashTotal)} · Card: ${formatMoney(summary.cardTotal)}`}
          delay={0.1}
        />
        <StatCard
          label="Discounts Given"
          value={Math.round(summary.totalDiscount)}
          prefix="₹"
          icon="alert"
          tone="amber"
          hint={`${summary.discountedCount} discounted sale(s)`}
          delay={0.15}
        />
      </div>

      {/* Sales Table */}
      <Card className="mt-6" bodyClass="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-[210px] flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sale #, product, employee, patient or UTR" className="pl-10" />
          </div>
          <Select value={soldBy} onChange={(e) => { setSoldBy(e.target.value); setPage(1); }} className="w-auto">
            <option value="">All Employees</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>{e.name} ({e.employeeId})</option>
            ))}
          </Select>
          <Select value={paymentMethod} onChange={(e) => { setPaymentMethod(e.target.value); setPage(1); }} className="w-auto">
            <option value="all">All Payment Methods</option>
            <option value="upi_qr">UPI / QR</option>
            <option value="cash">Cash</option>
            <option value="card">Card</option>
            <option value="split">Split Pay</option>
          </Select>
          <Input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="w-auto" title="From date" />
          <Input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="w-auto" title="To date" />
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700">
            <input
              type="checkbox"
              checked={discountedOnly}
              onChange={(e) => { setDiscountedOnly(e.target.checked); setPage(1); }}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            Discounted only
          </label>
          <IconButton icon="refresh" title="Refresh" onClick={() => reload()} />
        </div>

        {items.length === 0 ? (
          <EmptyState
            icon="cart"
            title="No product sales recorded yet"
            hint="Assign an employee so they can sell products via the Employee Portal."
          />
        ) : (
          <>
            <Table head={["Sale #", "Sold By", "Products Sold", "Patient", "Payment Method", "Discount", { label: "Grand Total", className: "text-right" }, "Date & Time", ""]}>
              {items.map((s) => {
                const pm = PAY_META[s.paymentMethod] || { label: s.paymentMethod, tone: "slate" };
                return (
                  <tr key={s.id} className="transition hover:bg-indigo-50/30">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-indigo-700">{s.saleNumber}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800">{s.soldBy.name}</p>
                      {s.soldBy.employeeId && <p className="font-mono text-xs text-slate-400">{s.soldBy.employeeId}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 max-w-xs">
                      {s.items.slice(0, 2).map((i) => (
                        <div key={i.id}>
                          <span className="font-semibold text-slate-800">{i.productName}</span> × {i.quantity}{" "}
                          <span className="text-slate-400">({formatMoney(i.lineTotal)})</span>
                        </div>
                      ))}
                      {s.items.length > 2 && <span className="text-slate-400">+{s.items.length - 2} more</span>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p className="font-semibold text-slate-800">{s.patientName || "Walk-in"}</p>
                      {s.patientPhone && <p className="text-slate-400">{s.patientPhone}</p>}
                    </td>
                    <td className="px-4 py-3">
                      {s.paymentMethod === "split" && s.paymentSplit ? (
                        <div className="flex flex-wrap items-center gap-1">
                          {Number(s.paymentSplit.cash) > 0 && <Pill tone="emerald">Cash {formatMoney(s.paymentSplit.cash)}</Pill>}
                          {Number(s.paymentSplit.upi_qr) > 0 && <Pill tone="indigo">UPI {formatMoney(s.paymentSplit.upi_qr)}</Pill>}
                          {Number(s.paymentSplit.card) > 0 && <Pill tone="sky">Card {formatMoney(s.paymentSplit.card)}</Pill>}
                        </div>
                      ) : (
                        <Pill tone={pm.tone}>{pm.label} · {formatMoney(s.grandTotal)}</Pill>
                      )}
                      {s.paymentReference && <p className="mt-1 font-mono text-[11px] text-slate-400">Ref: {s.paymentReference}</p>}
                    </td>
                    <td className="px-4 py-3">
                      {s.discountAmount > 0 ? (
                        <Pill tone="amber">-{formatMoney(s.discountAmount)} ({s.discountPercent}%)</Pill>
                      ) : (
                        <span className="text-xs text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold tabular-nums text-emerald-700">{formatMoney(s.grandTotal)}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">{formatDateTime(s.soldAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-0.5">
                        <IconButton icon="printer" title="Print Receipt" tone="indigo" onClick={() => printSaleReceipt(s)} />
                        <IconButton icon="download" title="Download PDF Receipt" tone="emerald" onClick={() => exportSaleReceiptPdf(s, clinicName || "DNA Skin & Dental Clinic")} />
                        <IconButton icon="whatsapp" title="Send via WhatsApp (PDF)" tone="emerald" onClick={() => setWaSale(s)} />
                        <IconButton icon="eye" title="View / Edit Receipt" tone="slate" onClick={() => setSelectedSale(s)} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Table>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
              <span>Showing {(data.page - 1) * data.limit + 1}–{Math.min(data.page * data.limit, data.total)} of {data.total}</span>
              <div className="flex items-center gap-1">
                <Button size="sm" variant="secondary" icon="chevronLeft" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Prev</Button>
                <span className="px-2 font-bold">{page} / {totalPages}</span>
                <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {selectedSale && (
        <SaleDetailModal
          key={selectedSale.id}
          sale={selectedSale}
          onClose={() => setSelectedSale(null)}
          onWhatsApp={(s) => setWaSale(s)}
          onCustomerSaved={(updatedSale) => {
            setSelectedSale(updatedSale);
            reload({ silent: true });
          }}
        />
      )}

      {waSale && (
        <WhatsAppReceiptModal
          title={`WhatsApp Sale Receipt · ${waSale.saleNumber}`}
          subtitle={`${waSale.patientName || "Walk-in Customer"}${waSale.branch?.name ? ` · ${waSale.branch.name}` : ""}`}
          initialPhone={waSale.patientPhone || ""}
          initialMessage={buildSaleWhatsAppMessage(waSale, clinicName || "DNA Skin & Dental Clinic")}
          defaultFilename={`${waSale.saleNumber || "receipt"}.pdf`}
          buildPdfBlob={() => exportSaleReceiptPdf(waSale, clinicName || "DNA Skin & Dental Clinic", { returnBlob: true })}
          onClose={() => setWaSale(null)}
        />
      )}
    </>
  );
}
