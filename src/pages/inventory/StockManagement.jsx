import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { inventoryApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, IconButton, Input, PageHeader, Pill, Select, Table } from "../../components/ui";
import { LocationFormModal, StockActionModal } from "../../components/inventory/InventoryModals";
import { formatDateTime, formatMoney } from "../../utils/format";
import { STOCK_STATUS_META, TXN_TYPE_META } from "../../utils/inventory";

const TABS = [
  { key: "stock", label: "Current Stock", icon: "box" },
  { key: "movements", label: "Movement History", icon: "history" },
  { key: "adjustments", label: "Adjustments", icon: "sliders" },
  { key: "transfers", label: "Transfers", icon: "repeat" },
  { key: "locations", label: "Locations", icon: "building" },
];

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
<<<<<<< Updated upstream
=======
  const [locationToDelete, setLocationToDelete] = useState(null);
  const [deletingLocation, setDeletingLocation] = useState(false);
  const [locationToToggle, setLocationToToggle] = useState(null);
  const [togglingLocation, setTogglingLocation] = useState(false);
  const [dscStatus, setDscStatus] = useState("open");
  const [resolveDsc, setResolveDsc] = useState(null);
>>>>>>> Stashed changes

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

  const products = meta?.products || [];
  const locations = meta?.locations || [];

  const reloadAll = () => {
    reloadMeta();
    reloadStock({ silent: true });
    reloadTxns({ silent: true });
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
            </button>
          ))}
        </div>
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
                    <td className="px-4 py-3 text-right font-extrabold tabular-nums text-slate-900">{p.currentStock} {p.unit}</td>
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
<<<<<<< Updated upstream
=======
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
>>>>>>> Stashed changes
    </>
  );
}
