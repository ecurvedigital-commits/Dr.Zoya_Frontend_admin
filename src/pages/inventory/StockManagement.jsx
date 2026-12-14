import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { inventoryApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, Dialog, Field, FormError, IconButton, Input, PageHeader, Pill, Select, Table, Textarea } from "../../components/ui";
import { LocationFormModal, StockActionModal } from "../../components/inventory/InventoryModals";
import { useToast } from "../../context/contexts";
import { formatDateTime, formatMoney } from "../../utils/format";
import { STOCK_STATUS_META, TXN_TYPE_META } from "../../utils/inventory";

const TABS = [
  { key: "stock", label: "Current Stock", icon: "box" },
  { key: "movements", label: "Movement History", icon: "history" },
  { key: "adjustments", label: "Adjustments", icon: "sliders" },
  { key: "transfers", label: "Transfers", icon: "repeat" },
  { key: "discrepancies", label: "Discrepancy Reports", icon: "alert" },
  { key: "locations", label: "Locations", icon: "building" },
];

const DSC_STATUS_META = {
  open: { label: "Open Review", tone: "amber" },
  adjusted: { label: "Adjusted", tone: "emerald" },
  dismissed: { label: "Dismissed", tone: "slate" },
};

function ResolveDiscrepancyModal({ discrepancy, onClose, onSaved }) {
  const toast = useToast();
  const [action, setAction] = useState("adjust");
  const [targetQuantity, setTargetQuantity] = useState(String(discrepancy.physicalCount ?? 0));
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      await inventoryApi.resolveDiscrepancy(discrepancy.id, {
        action,
        targetQuantity: action === "adjust" ? Number(targetQuantity) : undefined,
        resolutionNotes: resolutionNotes.trim() || undefined,
      });
      toast.success(action === "adjust" ? "Stock adjusted & discrepancy resolved" : "Discrepancy dismissed");
      onSaved();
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
      title={`Resolve ${discrepancy.discrepancyNumber}`}
      subtitle={`${discrepancy.product?.name} · Reported by ${discrepancy.reportedBy?.name || "Staff"}`}
      icon="alert"
      maxWidth="max-w-lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="resolve-dsc-form" variant={action === "adjust" ? "primary" : "secondary"} loading={saving} icon="check">
            {action === "adjust" ? "Apply Stock Adjustment" : "Dismiss Report"}
          </Button>
        </>
      }
    >
      <form id="resolve-dsc-form" onSubmit={submit} className="space-y-4">
        <FormError message={error} />
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50 p-3 text-center text-xs">
          <div>
            <p className="font-bold text-slate-400">System Qty</p>
            <p className="mt-0.5 text-base font-extrabold text-slate-800">{discrepancy.systemQuantity}</p>
          </div>
          <div>
            <p className="font-bold text-slate-400">Physical Count</p>
            <p className="mt-0.5 text-base font-extrabold text-indigo-700">{discrepancy.physicalCount}</p>
          </div>
          <div>
            <p className="font-bold text-slate-400">Variance</p>
            <p className={`mt-0.5 text-base font-extrabold ${discrepancy.varianceQuantity < 0 ? "text-rose-600" : "text-emerald-600"}`}>
              {discrepancy.varianceQuantity > 0 ? `+${discrepancy.varianceQuantity}` : discrepancy.varianceQuantity}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-3 text-xs text-slate-600">
          <p><b>Reason:</b> {discrepancy.reason}</p>
          {discrepancy.batchNumber && <p className="mt-1"><b>Batch:</b> {discrepancy.batchNumber}</p>}
          {discrepancy.notes && <p className="mt-1"><b>Staff Notes:</b> {discrepancy.notes}</p>}
        </div>

        <Field label="Admin Decision">
          <Select value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="adjust">Approve &amp; Adjust Stock Balance</option>
            <option value="dismiss">Dismiss Report (No Stock Change)</option>
          </Select>
        </Field>

        {action === "adjust" && (
          <Field label="Target Quantity to Set (at Location)" hint="Defaults to staff's physical count">
            <Input
              type="number"
              min="0"
              step="0.01"
              value={targetQuantity}
              onChange={(e) => setTargetQuantity(e.target.value)}
            />
          </Field>
        )}

        <Field label="Admin Notes (optional)">
          <Textarea rows={2} value={resolutionNotes} onChange={(e) => setResolutionNotes(e.target.value)} placeholder="Audit note..." />
        </Field>
      </form>
    </Dialog>
  );
}

export default function StockManagement({ initialTab = "stock" }) {
  const toast = useToast();
  const [tab, setTab] = useState(initialTab);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [stockStatus, setStockStatus] = useState("all");
  const [txnType, setTxnType] = useState(() => (initialTab === "adjustments" ? "all" : initialTab === "transfers" ? "all" : "all"));
  const [page, setPage] = useState(1);
  const [actionModal, setActionModal] = useState(null); // { mode, product? }
  const [locModal, setLocModal] = useState(false);
  const [locationToDelete, setLocationToDelete] = useState(null);
  const [deletingLocation, setDeletingLocation] = useState(false);
  const [locationToToggle, setLocationToToggle] = useState(null);
  const [togglingLocation, setTogglingLocation] = useState(false);
  const [dscStatus, setDscStatus] = useState("open");
  const [resolveDsc, setResolveDsc] = useState(null);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setQuery(q.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(id);
  }, [q]);

  const { data: meta, reload: reloadMeta } = useAsync(
    () =>
      Promise.all([inventoryApi.listProducts({ status: "active", limit: 200 }), inventoryApi.listLocations()]).then(([p, l]) => ({
        products: p.items,
        locations: l.items,
      })),
    [],
  );

  const effectiveTxnType =
    tab === "adjustments" ? "adjustment_in" : tab === "transfers" ? "transfer_out" : txnType;

  const { data: stockData, error: stockErr, loading: stockLoad, reload: reloadStock } = useAsync(
    () => inventoryApi.listStock({ q: query || undefined, stockStatus, page, limit: 20 }),
    [query, stockStatus, page, tab],
  );

  const { data: txnData, error: txnErr, loading: txnLoad, reload: reloadTxns } = useAsync(
    () =>
      inventoryApi.listTransactions({
        q: query || undefined,
        type: tab === "movements" ? txnType : tab === "adjustments" ? undefined : tab === "transfers" ? undefined : undefined,
        page,
        limit: 25,
      }),
    [query, txnType, page, tab],
  );

  const { data: dscData, error: dscErr, loading: dscLoad, reload: reloadDsc } = useAsync(
    () => inventoryApi.listDiscrepancies({ status: dscStatus, q: query || undefined, page, limit: 25 }),
    [dscStatus, query, page, tab],
  );

  const products = meta?.products || [];
  const locations = meta?.locations || [];

  const reloadAll = () => {
    reloadMeta();
    reloadStock({ silent: true });
    reloadTxns({ silent: true });
    reloadDsc({ silent: true });
  };

  const deleteLocation = async () => {
    if (!locationToDelete) return;
    setDeletingLocation(true);
    try {
      await inventoryApi.deleteLocation(locationToDelete.id);
      toast.success(`${locationToDelete.name} deleted`);
      setLocationToDelete(null);
      reloadMeta();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeletingLocation(false);
    }
  };

  const toggleLocation = async () => {
    if (!locationToToggle) return;
    setTogglingLocation(true);
    try {
      await inventoryApi.updateLocation(locationToToggle.id, { isActive: !locationToToggle.isActive });
      toast.success(`${locationToToggle.name} ${locationToToggle.isActive ? "deactivated" : "activated"}`);
      setLocationToToggle(null);
      reloadMeta();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setTogglingLocation(false);
    }
  };

  const filteredTxns = (txnData?.items || []).filter((tx) => {
    if (tab === "adjustments") return tx.type === "adjustment_in" || tx.type === "adjustment_out";
    if (tab === "transfers") return tx.type === "transfer_in" || tx.type === "transfer_out";
    return true;
  });
  void effectiveTxnType;

  return (
    <>
      <PageHeader
        title="Stock Management"
        subtitle="Monitor live stock levels, outward dispensing, stock adjustments & multi-location transfers"
        actions={
          <>
            <Button variant="secondary" icon="download" onClick={() => setActionModal({ mode: "inward" })} disabled={!products.length}>
              Inward
            </Button>
            <Button variant="secondary" icon="upload" onClick={() => setActionModal({ mode: "outward" })} disabled={!products.length}>
              Outward
            </Button>
            <Button variant="secondary" icon="sliders" onClick={() => setActionModal({ mode: "adjustment" })} disabled={!products.length}>
              Adjust Stock
            </Button>
            {locations.filter((l) => l.isActive).length > 1 && (
              <Button icon="repeat" onClick={() => setActionModal({ mode: "transfer" })} disabled={!products.length}>
                Transfer
              </Button>
            )}
          </>
        }
      />

      {/* Tabs */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-2xl bg-slate-200/70 p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => { setTab(t.key); setPage(1); }}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                tab === t.key ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Icon name={t.icon} className="h-3.5 w-3.5" />
              {t.label}
              {t.key === "discrepancies" && (dscData?.openCount || 0) > 0 && (
                <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                  {dscData.openCount}
                </span>
              )}
            </button>
          ))}
        </div>
        {tab === "discrepancies" && (
        <Card bodyClass="p-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
            <div className="relative flex-1 min-w-[200px]">
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9" placeholder="Search discrepancy #, product, reason..." value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Select className="w-44" value={dscStatus} onChange={(e) => { setDscStatus(e.target.value); setPage(1); }}>
              <option value="open">Open Review</option>
              <option value="adjusted">Adjusted</option>
              <option value="dismissed">Dismissed</option>
              <option value="all">All Reports</option>
            </Select>
          </div>
          {dscLoad && !dscData ? (
            <Spinner label="Loading discrepancy reports…" />
          ) : dscErr && !dscData ? (
            <ErrorState message={dscErr.message} onRetry={reloadDsc} />
          ) : !(dscData?.items || []).length ? (
            <EmptyState icon="alert" title="No discrepancy reports" body="Staff discrepancy reports appear here for Admin review and stock adjustment." />
          ) : (
            <Table head={["Report #", "Product & Location", "System", "Physical", "Variance", "Reason & Staff", "Status", { label: "Action", className: "text-right" }]}>
              {dscData.items.map((d) => {
                const dm = DSC_STATUS_META[d.status] || { label: d.status, tone: "slate" };
                return (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-extrabold text-indigo-700">{d.discrepancyNumber}</p>
                      <p className="text-[11px] text-slate-400">{formatDateTime(d.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800">{d.product?.name}</p>
                      <p className="text-xs text-slate-400">
                        {d.location?.name}{d.batchNumber ? ` · Batch ${d.batchNumber}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-bold tabular-nums">{d.systemQuantity}</td>
                    <td className="px-4 py-3 font-extrabold tabular-nums text-indigo-700">{d.physicalCount}</td>
                    <td className={`px-4 py-3 font-extrabold tabular-nums ${d.varianceQuantity < 0 ? "text-rose-600" : "text-emerald-600"}`}>
                      {d.varianceQuantity > 0 ? `+${d.varianceQuantity}` : d.varianceQuantity}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                      <p className="font-semibold text-slate-800">{d.reason}</p>
                      <p className="text-slate-400">By {d.reportedBy?.name || "Staff"}</p>
                    </td>
                    <td className="px-4 py-3"><Pill tone={dm.tone}>{dm.label}</Pill></td>
                    <td className="px-4 py-3 text-right">
                      {d.status === "open" ? (
                        <Button size="sm" variant="secondary" icon="sliders" onClick={() => setResolveDsc(d)}>
                          Review
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400">{d.resolvedBy?.name || "Resolved"}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      )}

      {tab === "locations" && (
          <Button size="sm" icon="plus" onClick={() => setLocModal(true)}>Add Location</Button>
        )}
      </div>

      {tab === "stock" && (
        <Card bodyClass="p-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
            <div className="relative min-w-[220px] flex-1">
              <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search product, code or SKU" className="pl-10" />
            </div>
            <Select value={stockStatus} onChange={(e) => { setStockStatus(e.target.value); setPage(1); }} className="w-auto">
              <option value="all">All Stock Levels</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </Select>
            <IconButton icon="refresh" title="Refresh" onClick={() => reloadAll()} />
          </div>

          {stockLoad && !stockData ? (
            <Spinner label="Loading stock…" />
          ) : stockErr && !stockData ? (
            <ErrorState message={stockErr.message} onRetry={reloadStock} />
          ) : stockData.items.length === 0 ? (
            <EmptyState icon="box" title="No stock items match" />
          ) : (
            <Table head={["Product", "Category", "Locations", { label: "Min / Reorder", className: "text-right" }, { label: "Current Stock", className: "text-right" }, { label: "Valuation", className: "text-right" }, "Status", { label: "Actions", className: "text-right" }]}>
              {stockData.items.map((p) => {
                const sm = STOCK_STATUS_META[p.stockStatus] || { label: p.stockStatus, tone: "slate" };
                return (
                  <tr key={p.id} className="transition hover:bg-indigo-50/30">
                    <td className="px-4 py-3">
                      <Link to={`/admin/inventory/products/${p.id}`} className="font-bold text-slate-800 hover:text-indigo-600">{p.name}</Link>
                      <p className="font-mono text-xs text-slate-400">{p.productCode}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{p.category?.name || "—"}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {p.locationBalances?.length
                        ? p.locationBalances.filter((b) => b.quantity > 0).map((b) => `${b.locationName}: ${b.quantity}`).join(" · ") || "0"
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-right text-xs tabular-nums text-slate-500">{p.minStock} / {p.reorderLevel}</td>
                    <td className="px-4 py-3 text-right">
                      <p className="font-extrabold tabular-nums text-slate-900">{p.currentStock} {p.unit}</p>
                      {(p.quarantinedStock > 0 || p.expiredStock > 0) && (
                        <p className="text-[10px] font-semibold text-amber-700">
                          {p.sellableStock} sellable ({p.quarantinedStock > 0 ? `${p.quarantinedStock} quar.` : `${p.expiredStock} exp.`})
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-800">{formatMoney(p.stockValueCost)}</td>
                    <td className="px-4 py-3"><Pill tone={sm.tone}>{sm.label}</Pill></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-0.5">
                        <IconButton icon="download" title="Inward" tone="emerald" onClick={() => setActionModal({ mode: "inward", product: p })} />
                        <IconButton icon="upload" title="Outward" tone="rose" onClick={() => setActionModal({ mode: "outward", product: p })} />
                        <IconButton icon="sliders" title="Adjust" tone="amber" onClick={() => setActionModal({ mode: "adjustment", product: p })} />
                        {locations.filter((l) => l.isActive).length > 1 && (
                          <IconButton icon="repeat" title="Transfer" tone="indigo" onClick={() => setActionModal({ mode: "transfer", product: p })} />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      )}

      {(tab === "movements" || tab === "adjustments" || tab === "transfers") && (
        <Card bodyClass="p-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
            <div className="relative min-w-[220px] flex-1">
              <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search txn #, product, batch or reason" className="pl-10" />
            </div>
            {tab === "movements" && (
              <Select value={txnType} onChange={(e) => { setTxnType(e.target.value); setPage(1); }} className="w-auto">
                <option value="all">All Movement Types</option>
                <option value="inward">Stock Inward</option>
                <option value="outward">Stock Outward</option>
                <option value="adjustment_in">Adjustment (+)</option>
                <option value="adjustment_out">Adjustment (-)</option>
                <option value="transfer_out">Transfer Out</option>
                <option value="transfer_in">Transfer In</option>
                <option value="purchase_return">Purchase Return</option>
              </Select>
            )}
            <IconButton icon="refresh" title="Refresh" onClick={() => reloadAll()} />
          </div>

          {txnLoad && !txnData ? (
            <Spinner label="Loading transactions…" />
          ) : txnErr && !txnData ? (
            <ErrorState message={txnErr.message} onRetry={reloadTxns} />
          ) : filteredTxns.length === 0 ? (
            <EmptyState icon="history" title="No stock movements found" />
          ) : (
            <Table head={["Txn #", "Product", "Type", "Location", "Batch", { label: "Qty", className: "text-right" }, { label: "After", className: "text-right" }, "Reason / Ref", "By", "When"]}>
              {filteredTxns.map((tx) => {
                const tm = TXN_TYPE_META[tx.type] || { label: tx.type, tone: "slate", sign: "" };
                return (
                  <tr key={tx.id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold text-slate-700">{tx.transactionNumber}</td>
                    <td className="px-4 py-3">
                      <Link to={`/admin/inventory/products/${tx.product?.id}`} className="font-bold text-slate-800 hover:text-indigo-600">{tx.product?.name}</Link>
                      <p className="font-mono text-xs text-slate-400">{tx.product?.productCode}</p>
                    </td>
                    <td className="px-4 py-3"><Pill tone={tm.tone}>{tm.label}</Pill></td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {tx.location?.name}
                      {tx.targetLocation && ` → ${tx.targetLocation.name}`}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-500">{tx.batchNumber || "—"}</td>
                    <td className={`px-4 py-3 text-right font-extrabold tabular-nums ${tx.direction === "in" ? "text-emerald-600" : "text-rose-600"}`}>
                      {tm.sign}{tx.quantity}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{tx.balanceAfter}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">{tx.reason || tx.referenceNumber || "—"}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{tx.performedBy?.name || "—"}</td>
                    <td className="px-4 py-3 text-xs text-slate-400">{formatDateTime(tx.occurredAt)}</td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      )}

      {tab === "discrepancies" && (
        <Card bodyClass="p-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
            <div className="relative flex-1 min-w-[200px]">
              <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9" placeholder="Search discrepancy #, product, reason..." value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Select className="w-44" value={dscStatus} onChange={(e) => { setDscStatus(e.target.value); setPage(1); }}>
              <option value="open">Open Review</option>
              <option value="adjusted">Adjusted</option>
              <option value="dismissed">Dismissed</option>
              <option value="all">All Reports</option>
            </Select>
          </div>
          {dscLoad && !dscData ? (
            <Spinner label="Loading discrepancy reports…" />
          ) : dscErr && !dscData ? (
            <ErrorState message={dscErr.message} onRetry={reloadDsc} />
          ) : !(dscData?.items || []).length ? (
            <EmptyState icon="alert" title="No discrepancy reports" body="Staff discrepancy reports appear here for Admin review and stock adjustment." />
          ) : (
            <Table head={["Report #", "Product & Location", "System", "Physical", "Variance", "Reason & Staff", "Status", { label: "Action", className: "text-right" }]}>
              {dscData.items.map((d) => {
                const dm = DSC_STATUS_META[d.status] || { label: d.status, tone: "slate" };
                return (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-extrabold text-indigo-700">{d.discrepancyNumber}</p>
                      <p className="text-[11px] text-slate-400">{formatDateTime(d.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800">{d.product?.name}</p>
                      <p className="text-xs text-slate-400">
                        {d.location?.name}{d.batchNumber ? ` · Batch ${d.batchNumber}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-bold tabular-nums">{d.systemQuantity}</td>
                    <td className="px-4 py-3 font-extrabold tabular-nums text-indigo-700">{d.physicalCount}</td>
                    <td className={`px-4 py-3 font-extrabold tabular-nums ${d.varianceQuantity < 0 ? "text-rose-600" : "text-emerald-600"}`}>
                      {d.varianceQuantity > 0 ? `+${d.varianceQuantity}` : d.varianceQuantity}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                      <p className="font-semibold text-slate-800">{d.reason}</p>
                      <p className="text-slate-400">By {d.reportedBy?.name || "Staff"}</p>
                    </td>
                    <td className="px-4 py-3"><Pill tone={dm.tone}>{dm.label}</Pill></td>
                    <td className="px-4 py-3 text-right">
                      {d.status === "open" ? (
                        <Button size="sm" variant="secondary" icon="sliders" onClick={() => setResolveDsc(d)}>
                          Review
                        </Button>
                      ) : (
                        <span className="text-xs text-slate-400">{d.resolvedBy?.name || "Resolved"}</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      )}

      {tab === "locations" && (
        <Card title="Storage Locations & Clinic Rooms" subtitle="Enable multi-location stock tracking and inter-store transfers" bodyClass="p-0">
          <Table head={["Name", "Code", "Type", { label: "SKUs", className: "text-right" }, { label: "Total Units", className: "text-right" }, "Status", { label: "Actions", className: "text-right" }]}>
            {locations.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 font-bold text-slate-800">
                  {l.name} {l.isDefault && <Pill tone="indigo">Default</Pill>}
                </td>
                <td className="px-4 py-3 font-mono text-xs font-bold text-indigo-700">{l.code}</td>
                <td className="px-4 py-3 text-xs capitalize text-slate-600">{l.type.replace("_", " ")}</td>
                <td className="px-4 py-3 text-right font-bold tabular-nums">{l.skuCount}</td>
                <td className="px-4 py-3 text-right font-bold tabular-nums">{l.totalUnits}</td>
                <td className="px-4 py-3"><Pill tone={l.isActive ? "emerald" : "rose"}>{l.isActive ? "Active" : "Inactive"}</Pill></td>
                <td className="px-4 py-3 text-right">
                  {!l.isDefault && (
                    <>
                      <IconButton icon="power" title={l.isActive ? "Deactivate location" : "Activate location"} tone={l.isActive ? "amber" : "emerald"} onClick={() => setLocationToToggle(l)} />
                      <IconButton icon="trash" title="Delete location" tone="rose" onClick={() => setLocationToDelete(l)} />
                    </>
                  )}
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      )}

      {actionModal && (
        <StockActionModal
          open
          mode={actionModal.mode}
          product={actionModal.product || null}
          products={products}
          locations={locations}
          onClose={() => setActionModal(null)}
          onSaved={reloadAll}
        />
      )}

      {locModal && <LocationFormModal open onClose={() => setLocModal(false)} onSaved={reloadAll} />}
      {locationToDelete && (
        <Dialog
          open
          onClose={() => setLocationToDelete(null)}
          title="Delete storage location?"
          icon="trash"
          footer={
            <>
              <Button variant="secondary" onClick={() => setLocationToDelete(null)}>Cancel</Button>
              <Button variant="danger" loading={deletingLocation} onClick={deleteLocation}>Delete location</Button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            Delete <b>{locationToDelete.name}</b>? If it has stock or inventory history, deletion will be blocked to preserve those records; you can deactivate it instead.
          </p>
        </Dialog>
      )}
      {locationToToggle && (
        <Dialog
          open
          onClose={() => setLocationToToggle(null)}
          title={`${locationToToggle.isActive ? "Deactivate" : "Activate"} location?`}
          icon="power"
          footer={
            <>
              <Button variant="secondary" onClick={() => setLocationToToggle(null)}>Cancel</Button>
              <Button variant={locationToToggle.isActive ? "danger" : "success"} loading={togglingLocation} onClick={toggleLocation}>
                {locationToToggle.isActive ? "Deactivate" : "Activate"}
              </Button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            {locationToToggle.isActive
              ? <>Deactivate <b>{locationToToggle.name}</b>? Its stock history will stay saved, and it will no longer be available for new inventory activity.</>
              : <>Activate <b>{locationToToggle.name}</b> again for new inventory activity?</>}
          </p>
        </Dialog>
      )}
      {resolveDsc && <ResolveDiscrepancyModal discrepancy={resolveDsc} onClose={() => setResolveDsc(null)} onSaved={reloadAll} />}
    </>
  );
}
