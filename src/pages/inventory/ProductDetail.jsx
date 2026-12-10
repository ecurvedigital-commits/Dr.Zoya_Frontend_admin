import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { inventoryApi } from "../../api/services";
import { assetUrl } from "../../api/axios";
import useAsync from "../../hooks/useAsync";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, Pill, Table } from "../../components/ui";
import { ProductFormModal, StockActionModal } from "../../components/inventory/InventoryModals";
import { formatDate, formatDateTime, formatMoney } from "../../utils/format";
import { BATCH_STATE_META, STOCK_STATUS_META, TXN_TYPE_META } from "../../utils/inventory";

export default function ProductDetail() {
  const { id } = useParams();
  const [modal, setModal] = useState(null);

  const { data: meta } = useAsync(
    () => Promise.all([inventoryApi.listCategories({ status: "all" }), inventoryApi.listLocations()]).then(([c, l]) => ({ categories: c.items, locations: l.items })),
    [],
  );
  const { data, error, loading, reload } = useAsync(() => inventoryApi.getProduct(id), [id]);

  if (loading && !data) return <Spinner label="Loading product details…" />;
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;

  const { product: p, locations, batches, recentTransactions } = data;
  const sm = STOCK_STATUS_META[p.stockStatus] || { label: p.stockStatus, tone: "slate" };
  const allLocations = meta?.locations || [];
  const categories = meta?.categories || [];

  return (
    <>
      <Link to="/admin/inventory/products" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-indigo-600">
        <Icon name="chevronLeft" className="h-4 w-4" /> All products
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          {p.imageUrl ? (
            <img src={assetUrl(p.imageUrl)} alt={p.name} className="h-16 w-16 rounded-2xl border border-slate-200 object-cover" />
          ) : (
            <span className="grid h-16 w-16 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Icon name="box" className="h-8 w-8" />
            </span>
          )}
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold text-slate-900">{p.name}</h1>
              <Pill tone={sm.tone}>{sm.label}</Pill>
              <Pill tone={p.isActive ? "emerald" : "rose"}>{p.isActive ? "Active" : "Inactive"}</Pill>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              <span className="font-mono font-bold text-indigo-700">{p.productCode}</span>
              {p.sku && ` · SKU: ${p.sku}`}
              {p.barcode && ` · Barcode: ${p.barcode}`}
              {p.category?.name && ` · ${p.category.name}`}
              {p.brand && ` · ${p.brand}`}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" icon="edit" onClick={() => setModal("edit")}>Edit</Button>
          <Button variant="secondary" icon="download" onClick={() => setModal("inward")}>Inward</Button>
          <Button variant="secondary" icon="upload" onClick={() => setModal("outward")}>Outward</Button>
          <Button variant="secondary" icon="sliders" onClick={() => setModal("adjustment")}>Adjust</Button>
          {allLocations.filter((l) => l.isActive).length > 1 && (
            <Button variant="secondary" icon="repeat" onClick={() => setModal("transfer")}>Transfer</Button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4" bodyClass="">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Current Stock</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">{p.currentStock} {p.unit}</p>
          <p className="mt-1 text-xs text-slate-500">
            Sellable: <b>{p.sellableStock ?? p.currentStock}</b>
            {p.quarantinedStock > 0 && <span className="text-amber-700"> · {p.quarantinedStock} quarantined</span>}
            {p.expiredStock > 0 && <span className="text-rose-600"> · {p.expiredStock} expired</span>}
            {` · Min: ${p.minStock}`}
          </p>
        </Card>
        <Card className="p-4" bodyClass="">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Pricing &amp; Tax</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">{formatMoney(p.sellingPrice)}</p>
          <p className="mt-1 text-xs text-slate-500">Cost: {formatMoney(p.purchasePrice)} · Tax: {p.taxPercent}%</p>
        </Card>
        <Card className="p-4" bodyClass="">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Stock Valuation (Cost)</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-600">{formatMoney(p.stockValueCost)}</p>
          <p className="mt-1 text-xs text-slate-500">Retail: {formatMoney(p.stockValueRetail)}</p>
        </Card>
        <Card className="p-4" bodyClass="">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Tracking Rules</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Pill tone={p.trackBatch ? "indigo" : "slate"}>{p.trackBatch ? "Batch Tracked" : "No Batch"}</Pill>
            <Pill tone={p.trackExpiry ? "amber" : "slate"}>{p.trackExpiry ? "Expiry (FEFO)" : "No Expiry"}</Pill>
          </div>
          {p.hsnCode && <p className="mt-2 text-xs text-slate-500">HSN: {p.hsnCode}</p>}
        </Card>
      </div>

      {p.description && (
        <Card className="mt-6" title="Description">
          <p className="text-sm text-slate-600">{p.description}</p>
        </Card>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Stock by Location" bodyClass="p-0">
          {locations.length === 0 ? (
            <EmptyState icon="building" title="No location balances" hint="Receive or adjust stock to allocate to a location." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {locations.map((loc) => (
                <li key={loc.location?.id || loc.quantity} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-sm font-bold text-slate-800">{loc.location?.name || "Store"}</p>
                    <p className="text-xs text-slate-400">{loc.location?.code}</p>
                  </div>
                  <p className="text-sm font-extrabold tabular-nums text-slate-900">{loc.quantity} {p.unit}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Batches &amp; Expiry" className="lg:col-span-2" bodyClass="p-0">
          {batches.length === 0 ? (
            <EmptyState icon="layers" title="No batches recorded" hint={p.trackBatch ? "Batches will appear when stock is received." : "Batch tracking is disabled for this product."} />
          ) : (
            <Table head={["Batch No.", "Location", "Mfg Date", "Expiry Date", { label: "Available", className: "text-right" }, "Status"]}>
              {batches.map((b) => {
                const bm = BATCH_STATE_META[b.expiryState] || { label: b.expiryState, tone: "slate" };
                return (
                  <tr key={b.id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-800">{b.batchNumber}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{b.location?.name || "—"}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(b.manufacturingDate)}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">{formatDate(b.expiryDate)}</td>
                    <td className="px-4 py-3 text-right font-extrabold tabular-nums">{b.availableQuantity} {p.unit}</td>
                    <td className="px-4 py-3"><Pill tone={bm.tone}>{bm.label}</Pill></td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      </div>

      <Card className="mt-6" title="Recent Stock Movements" subtitle="Immutable transaction ledger for this product" bodyClass="p-0">
        {recentTransactions.length === 0 ? (
          <EmptyState icon="history" title="No transactions yet" />
        ) : (
          <Table head={["Txn #", "Type", "Location", "Batch", { label: "Qty", className: "text-right" }, { label: "Balance", className: "text-right" }, "Reason", "When"]}>
            {recentTransactions.map((tx) => {
              const tm = TXN_TYPE_META[tx.type] || { label: tx.type, tone: "slate", sign: "" };
              return (
                <tr key={tx.id}>
                  <td className="px-4 py-3 font-mono text-xs font-bold text-slate-700">{tx.transactionNumber}</td>
                  <td className="px-4 py-3"><Pill tone={tm.tone}>{tm.label}</Pill></td>
                  <td className="px-4 py-3 text-xs text-slate-600">{tx.location?.name || "—"}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{tx.batchNumber || "—"}</td>
                  <td className={`px-4 py-3 text-right font-extrabold tabular-nums ${tx.direction === "in" ? "text-emerald-600" : "text-rose-600"}`}>
                    {tm.sign}{tx.quantity}
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-800">{tx.balanceAfter}</td>
                  <td className="px-4 py-3 text-xs text-slate-500">{tx.reason || tx.referenceNumber || "—"}</td>
                  <td className="px-4 py-3 text-xs text-slate-400">{formatDateTime(tx.occurredAt)}</td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      {modal === "edit" && (
        <ProductFormModal open product={p} categories={categories} locations={allLocations} onClose={() => setModal(null)} onSaved={() => reload({ silent: true })} />
      )}
      {["inward", "outward", "adjustment", "transfer"].includes(modal) && (
        <StockActionModal open mode={modal} product={p} locations={allLocations} onClose={() => setModal(null)} onSaved={() => reload({ silent: true })} />
      )}
    </>
  );
}
