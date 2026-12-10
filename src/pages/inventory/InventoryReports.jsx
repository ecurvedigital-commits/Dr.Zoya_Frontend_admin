import { useState } from "react";
import { inventoryApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import { useAuth, useToast } from "../../context/contexts";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, Input, PageHeader, Pill, Select, Table } from "../../components/ui";
import { formatDate, formatDateTime, formatMoney } from "../../utils/format";
import { exportCsvFile, STOCK_STATUS_META } from "../../utils/inventory";
import { exportInventoryReportPdf } from "../../utils/inventoryPdf";

const REPORT_TYPES = [
  { key: "current-stock", label: "Current Stock Report", group: "stock" },
  { key: "product-stock", label: "Product-wise Stock Report", group: "stock" },
  { key: "low-stock", label: "Low Stock Report", group: "stock" },
  { key: "out-of-stock", label: "Out of Stock Report", group: "stock" },
  { key: "stock-valuation", label: "Stock Valuation Report", group: "stock" },
  { key: "expiry", label: "Expiry Report", group: "expiry" },
  { key: "purchases", label: "Purchase Report", group: "purchase" },
  { key: "stock-inward", label: "Stock Inward Report", group: "movement" },
  { key: "stock-outward", label: "Stock Outward Report", group: "movement" },
  { key: "stock-adjustment", label: "Stock Adjustment Report", group: "movement" },
  { key: "stock-movement", label: "Stock Movement Report", group: "movement" },
];

export default function InventoryReports() {
  const { clinicName, user } = useAuth();
  const toast = useToast();
  const [type, setType] = useState("current-stock");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [supplier, setSupplier] = useState("");
  const [locationId, setLocationId] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [nearDays, setNearDays] = useState("30");
  const [pdfBusy, setPdfBusy] = useState(false);

  const { data: meta } = useAsync(
    () =>
      Promise.all([
        inventoryApi.listCategories({ status: "all" }),
        inventoryApi.listSuppliers({ status: "all", limit: 200 }),
        inventoryApi.listLocations(),
      ]).then(([c, s, l]) => ({ categories: c.items, suppliers: s.items, locations: l.items })),
    [],
  );

  const { data, error, loading, reload } = useAsync(
    () =>
      inventoryApi.getReport(type, {
        q: q.trim() || undefined,
        category: category || undefined,
        supplier: supplier || undefined,
        locationId: locationId || undefined,
        from: from || undefined,
        to: to || undefined,
        nearDays,
      }),
    [type, q, category, supplier, locationId, from, to, nearDays],
  );

  const activeMeta = REPORT_TYPES.find((r) => r.key === type) || REPORT_TYPES[0];
  const rows = data?.rows || [];

  const handleExport = () => {
    if (!rows.length) return;
    const keys = Object.keys(rows[0]).filter((k) => k !== "id");
    exportCsvFile(
      `inventory-${type}-${new Date().toISOString().slice(0, 10)}.csv`,
      keys,
      rows.map((r) => keys.map((k) => r[k])),
    );
  };

  const handlePdf = async () => {
    if (!rows.length) return;
    setPdfBusy(true);
    try {
      const catName = (meta?.categories || []).find((c) => c.id === category)?.name;
      const supName = (meta?.suppliers || []).find((s) => s.id === supplier)?.name;
      const locName = (meta?.locations || []).find((l) => l.id === locationId)?.name;
      await exportInventoryReportPdf({
        clinicName,
        preparedBy: user?.name || "Administrator",
        reportType: type,
        reportTitle: activeMeta.label,
        group: activeMeta.group,
        summary: data?.summary || {},
        rows,
        filters: [
          q.trim() ? `Search: "${q.trim()}"` : null,
          catName ? `Category: ${catName}` : null,
          supName ? `Supplier: ${supName}` : null,
          locName ? `Location: ${locName}` : null,
          from || to ? `Dates: ${from || "Start"} to ${to || "Today"}` : null,
          activeMeta.group === "expiry" ? `Window: ${nearDays} days` : null,
        ],
      });
      toast.success("PDF report downloaded");
    } catch (err) {
      toast.error(err?.message || "Could not generate PDF");
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Inventory Reports"
        subtitle="Filterable stock, valuation, expiry, purchase & movement reports with PDF & CSV export"
        actions={
          <>
            <Button variant="secondary" icon="refresh" onClick={() => reload()} loading={loading}>Refresh</Button>
            <Button variant="secondary" icon="fileText" onClick={handlePdf} loading={pdfBusy} disabled={!rows.length}>Export PDF</Button>
            <Button icon="download" onClick={handleExport} disabled={!rows.length}>Export CSV</Button>
          </>
        }
      />

      <Card className="mb-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            {REPORT_TYPES.map((r) => (
              <option key={r.key} value={r.key}>{r.label}</option>
            ))}
          </Select>
          <div className="relative">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter by keyword…" className="pl-10" />
          </div>
          {(activeMeta.group === "stock" || activeMeta.group === "expiry") && (
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">All Categories</option>
              {(meta?.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          )}
          {activeMeta.group === "purchase" && (
            <Select value={supplier} onChange={(e) => setSupplier(e.target.value)}>
              <option value="">All Suppliers</option>
              {(meta?.suppliers || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
          )}
          {(activeMeta.group === "movement" || activeMeta.group === "expiry") && (
            <Select value={locationId} onChange={(e) => setLocationId(e.target.value)}>
              <option value="">All Locations</option>
              {(meta?.locations || []).map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </Select>
          )}
          {activeMeta.group === "expiry" && (
            <Select value={nearDays} onChange={(e) => setNearDays(e.target.value)}>
              <option value="15">Within 15 days</option>
              <option value="30">Within 30 days</option>
              <option value="60">Within 60 days</option>
              <option value="90">Within 90 days</option>
            </Select>
          )}
          {(activeMeta.group === "purchase" || activeMeta.group === "movement") && (
            <>
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} title="From date" />
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} title="To date" />
            </>
          )}
        </div>
      </Card>

      {loading && !data ? (
        <Spinner label="Generating report…" />
      ) : error && !data ? (
        <ErrorState message={error.message} onRetry={reload} />
      ) : (
        <>
          {/* Summary KPI strip */}
          <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(data.summary || {}).map(([k, val]) => (
              <Card key={k} className="p-4" bodyClass="">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {k.replace(/([A-Z])/g, " $1").trim()}
                </p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                  {k.toLowerCase().includes("value") || k.toLowerCase().includes("paid") || k.toLowerCase().includes("outstanding")
                    ? formatMoney(val)
                    : Number(val).toLocaleString("en-IN")}
                </p>
              </Card>
            ))}
          </div>

          <Card title={activeMeta.label} subtitle={`${rows.length} row(s)`} bodyClass="p-0">
            {rows.length === 0 ? (
              <EmptyState icon="barChart" title="No data for selected filters" />
            ) : activeMeta.group === "stock" ? (
              <Table head={["Code", "Product", "Category", "Brand", { label: "Stock", className: "text-right" }, { label: "Min/Reorder", className: "text-right" }, { label: "Cost", className: "text-right" }, { label: "Cost Value", className: "text-right" }, { label: "Retail Value", className: "text-right" }, "Status"]}>
                {rows.map((r) => {
                  const sm = STOCK_STATUS_META[r.stockStatus] || { label: r.stockStatus, tone: "slate" };
                  return (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono text-xs font-bold text-indigo-700">{r.productCode}</td>
                      <td className="px-4 py-3 font-bold text-slate-800">{r.name}</td>
                      <td className="px-4 py-3 text-xs text-slate-600">{r.category}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{r.brand}</td>
                      <td className="px-4 py-3 text-right font-extrabold tabular-nums">{r.currentStock} {r.unit}</td>
                      <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-500">{r.minStock} / {r.reorderLevel}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatMoney(r.purchasePrice)}</td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums">{formatMoney(r.costValue)}</td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-600">{formatMoney(r.retailValue)}</td>
                      <td className="px-4 py-3"><Pill tone={sm.tone}>{sm.label}</Pill></td>
                    </tr>
                  );
                })}
              </Table>
            ) : activeMeta.group === "expiry" ? (
              <Table head={["Code", "Product", "Batch #", "Location", "Expiry Date", "Days Left", { label: "Available", className: "text-right" }, { label: "Value", className: "text-right" }, "State"]}>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-indigo-700">{r.productCode}</td>
                    <td className="px-4 py-3 font-bold text-slate-800">{r.productName}</td>
                    <td className="px-4 py-3 font-mono text-xs">{r.batchNumber}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.location}</td>
                    <td className="px-4 py-3 text-xs font-semibold">{formatDate(r.expiryDate)}</td>
                    <td className="px-4 py-3 text-xs font-bold">{r.daysLeft}d</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{r.availableQuantity} {r.unit}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{formatMoney(r.stockValue)}</td>
                    <td className="px-4 py-3"><Pill tone={r.expiryState === "expired" ? "rose" : "amber"}>{r.expiryState}</Pill></td>
                  </tr>
                ))}
              </Table>
            ) : activeMeta.group === "purchase" ? (
              <Table head={["PO #", "Order Date", "Supplier", "Status", "Payment", { label: "Subtotal", className: "text-right" }, { label: "Tax", className: "text-right" }, { label: "Grand Total", className: "text-right" }, { label: "Paid", className: "text-right" }, { label: "Balance", className: "text-right" }]}>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-indigo-700">{r.poNumber}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDate(r.orderDate)}</td>
                    <td className="px-4 py-3 font-bold text-slate-800">{r.supplier}</td>
                    <td className="px-4 py-3 text-xs capitalize">{r.status.replace("_", " ")}</td>
                    <td className="px-4 py-3 text-xs capitalize">{r.paymentStatus}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatMoney(r.subtotal)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatMoney(r.taxTotal)}</td>
                    <td className="px-4 py-3 text-right font-extrabold tabular-nums">{formatMoney(r.grandTotal)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-emerald-600">{formatMoney(r.paidAmount)}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-rose-600">{formatMoney(r.balanceDue)}</td>
                  </tr>
                ))}
              </Table>
            ) : (
              <Table head={["Txn #", "Product", "Location", "Type", "Batch", { label: "Qty", className: "text-right" }, { label: "Value", className: "text-right" }, { label: "Balance After", className: "text-right" }, "Reason", "By", "When"]}>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-700">{r.transactionNumber}</td>
                    <td className="px-4 py-3 font-bold text-slate-800">{r.productName}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{r.location}</td>
                    <td className="px-4 py-3 text-xs capitalize">{r.type.replace("_", " ")}</td>
                    <td className="px-4 py-3 font-mono text-xs">{r.batchNumber}</td>
                    <td className={`px-4 py-3 text-right font-extrabold tabular-nums ${r.direction === "in" ? "text-emerald-600" : "text-rose-600"}`}>
                      {r.direction === "in" ? "+" : "-"}{r.quantity} {r.unit}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatMoney(r.totalValue)}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{r.balanceAfter}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">{r.reason}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{r.performedBy}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">{formatDateTime(r.occurredAt)}</td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </>
      )}
    </>
  );
}
