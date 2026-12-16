import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { inventoryApi } from "../../api/services";
import { assetUrl } from "../../api/axios";
import useAsync from "../../hooks/useAsync";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, Dialog, IconButton, Input, PageHeader, Pill, Select, Table } from "../../components/ui";
import { ProductFormModal, StockActionModal } from "../../components/inventory/InventoryModals";
import { useToast } from "../../context/contexts";
import { formatMoney } from "../../utils/format";
import { STOCK_STATUS_META } from "../../utils/inventory";

const LIMIT = 20;

export default function Products() {
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [brand, setBrand] = useState("");
  const [status, setStatus] = useState("active");
  const [stockStatus, setStockStatus] = useState(() => params.get("stockStatus") || "all");
  const [sort, setSort] = useState("name_asc");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(() => (params.get("new") === "1" ? { type: "create" } : null));
  const [busyDelete, setBusyDelete] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setQuery(q.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(id);
  }, [q]);

  useEffect(() => {
    if (params.get("new") === "1") setParams({}, { replace: true });
  }, [params, setParams]);

  const { data: metaData } = useAsync(
    () => Promise.all([inventoryApi.listCategories({ status: "all" }), inventoryApi.listLocations()]).then(([c, l]) => ({ categories: c.items, locations: l.items })),
    [],
  );

  const { data, error, loading, reload } = useAsync(
    () =>
      inventoryApi.listProducts({
        q: query || undefined,
        category: category || undefined,
        brand: brand || undefined,
        status,
        stockStatus,
        sort,
        page,
        limit: LIMIT,
      }),
    [query, category, brand, status, stockStatus, sort, page],
  );

  const categories = metaData?.categories || [];
  const locations = metaData?.locations || [];
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  const confirmDelete = async (product, permanent = false) => {
    setBusyDelete(true);
    try {
      const res = await inventoryApi.deleteProduct(product.id, permanent);
      toast.success(
        res.permanent
          ? `${product.name} permanently deleted (sales & P&L history preserved)`
          : res.deactivated
            ? `${product.name} moved to Trash`
            : `${product.name} deleted`,
      );
      setModal(null);
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyDelete(false);
    }
  };

  const restoreProduct = async (product) => {
    setBusyDelete(true);
    try {
      await inventoryApi.restoreProduct(product.id);
      toast.success(`${product.name} restored to active catalog`);
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyDelete(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Products"
        subtitle="Manage clinic products, SKUs, pricing, stock thresholds & batch/expiry tracking"
        actions={
          <>
            <Button
              variant={status === "inactive" ? "danger" : "secondary"}
              icon="trash"
              onClick={() => {
                setStatus((s) => (s === "inactive" ? "active" : "inactive"));
                setPage(1);
              }}
            >
              {status === "inactive" ? "Back to Active Products" : `Trash (${data?.archivedCount ?? 0})`}
            </Button>
            <Link to="/admin/inventory/categories">
              <Button variant="secondary" icon="tag">Categories</Button>
            </Link>
            <Button icon="plus" onClick={() => setModal({ type: "create" })} disabled={!categories.length}>
              Add Product
            </Button>
          </>
        }
      />

      {metaData && !categories.length && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-800">
          <span>Create at least one product category before adding products.</span>
          <Link to="/admin/inventory/categories">
            <Button size="sm" icon="plus">Create Category</Button>
          </Link>
        </div>
      )}

      <Card bodyClass="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, code, SKU, barcode or brand" className="pl-10" />
          </div>
          <Select value={category} onChange={(e) => { setCategory(e.target.value); setPage(1); }} className="w-auto">
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </Select>
          <Select value={brand} onChange={(e) => { setBrand(e.target.value); setPage(1); }} className="w-auto">
            <option value="">All Brands</option>
            {(data?.brands || []).map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </Select>
          <Select value={stockStatus} onChange={(e) => { setStockStatus(e.target.value); setPage(1); }} className="w-auto">
            <option value="all">All Stock Levels</option>
            <option value="in_stock">In Stock</option>
            <option value="low_stock">Low Stock</option>
            <option value="out_of_stock">Out of Stock</option>
          </Select>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-auto">
            <option value="active">Active Products</option>
            <option value="inactive">Trash / Archived ({data?.archivedCount ?? 0})</option>
            <option value="all">All (incl. Trash)</option>
          </Select>
          <Select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} className="w-auto">
            <option value="name_asc">Name (A–Z)</option>
            <option value="name_desc">Name (Z–A)</option>
            <option value="stock_asc">Stock (Low → High)</option>
            <option value="stock_desc">Stock (High → Low)</option>
            <option value="price_asc">Price (Low → High)</option>
            <option value="price_desc">Price (High → Low)</option>
            <option value="newest">Newest First</option>
          </Select>
          <IconButton icon="refresh" title="Refresh" onClick={() => reload()} />
        </div>

        {loading && !data ? (
          <Spinner label="Loading products…" />
        ) : error && !data ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon="box"
            title={query || category || brand || status !== "all" || stockStatus !== "all" ? "No products match" : "No products yet"}
            hint={categories.length ? "Add your first clinic product or consumable." : "Create a category first, then add products."}
            action={categories.length > 0 && <Button icon="plus" onClick={() => setModal({ type: "create" })}>Add Product</Button>}
          />
        ) : (
          <div className={loading ? "opacity-60 transition" : "transition"}>
            <Table
              head={[
                "Product",
                "Code / SKU",
                "Category",
                { label: "Purchase", className: "text-right" },
                { label: "Selling", className: "text-right" },
                { label: "Stock", className: "text-right" },
                "Tracking",
                "Status",
                { label: "Actions", className: "text-right" },
              ]}
            >
              {data.items.map((p) => {
                const sm = STOCK_STATUS_META[p.stockStatus] || { label: p.stockStatus, tone: "slate" };
                return (
                  <tr key={p.id} className={`group transition hover:bg-indigo-50/30 ${p.isActive ? "" : "bg-slate-50/60 opacity-75"}`}>
                    <td className="px-4 py-3">
                      <Link to={`/admin/inventory/products/${p.id}`} className="flex items-center gap-3">
                        {p.imageUrl ? (
                          <img src={assetUrl(p.imageUrl)} alt={p.name} className="h-10 w-10 shrink-0 rounded-xl border border-slate-200 object-cover" />
                        ) : (
                          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                            <Icon name="box" className="h-5 w-5" />
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-bold text-slate-800 group-hover:text-indigo-600">{p.name}</p>
                          <p className="truncate text-xs text-slate-400">
                            {[p.brand, p.subcategory].filter(Boolean).join(" · ") || p.unit}
                          </p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-bold text-indigo-700">{p.productCode}</p>
                      {p.sku && <p className="font-mono text-[11px] text-slate-400">SKU: {p.sku}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">{p.category?.name || "—"}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-600">{formatMoney(p.purchasePrice)}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-800">{formatMoney(p.sellingPrice)}</td>
                    <td className="px-4 py-3 text-right">
                      <p className="font-extrabold tabular-nums text-slate-900">{p.currentStock} <span className="text-xs font-semibold text-slate-400">{p.unit}</span></p>
                      {(p.quarantinedStock > 0 || p.expiredStock > 0) && (
                        <p className="text-[10px] font-semibold text-amber-700">
                          {p.sellableStock} sellable · {p.quarantinedStock > 0 ? `${p.quarantinedStock} quarantined` : `${p.expiredStock} expired`}
                        </p>
                      )}
                      <Pill tone={sm.tone}>{sm.label}</Pill>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      <div className="flex flex-wrap gap-1">
                        {p.trackBatch && <Pill tone="indigo">Batch</Pill>}
                        {p.trackExpiry && <Pill tone="amber">Expiry</Pill>}
                        {!p.trackBatch && !p.trackExpiry && <span className="text-slate-300">Standard</span>}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Pill tone={p.isActive ? "emerald" : "rose"}>{p.isActive ? "Active" : "Inactive"}</Pill>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-0.5">
                        <IconButton icon="eye" title="View details" tone="indigo" onClick={() => navigate(`/admin/inventory/products/${p.id}`)} />
                        {!p.isActive ? (
                          <>
                            <IconButton icon="refresh" title="Restore to Active" tone="emerald" onClick={() => restoreProduct(p)} />
                            <IconButton
                              icon="trash"
                              title={p.currentStock > 0 ? "Stock must be 0 to permanently delete" : "Permanent Delete"}
                              tone="rose"
                              disabled={p.currentStock > 0}
                              onClick={() => setModal({ type: "permanentDelete", product: p })}
                            />
                          </>
                        ) : (
                          <>
                            <IconButton icon="sliders" title="Adjust stock" tone="amber" onClick={() => setModal({ type: "adjust", product: p })} />
                            <IconButton icon="edit" title="Edit product" onClick={() => setModal({ type: "edit", product: p })} />
                            <IconButton icon="trash" title="Move to Trash / Delete" tone="rose" onClick={() => setModal({ type: "delete", product: p })} />
                          </>
                        )}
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
          </div>
        )}
      </Card>

      {(modal?.type === "create" || modal?.type === "edit") && (
        <ProductFormModal
          open
          product={modal.product}
          categories={categories}
          locations={locations}
          onClose={() => setModal(null)}
          onSaved={() => reload({ silent: true })}
        />
      )}

      {modal?.type === "adjust" && (
        <StockActionModal
          open
          mode="adjustment"
          product={modal.product}
          locations={locations}
          onClose={() => setModal(null)}
          onSaved={() => reload({ silent: true })}
        />
      )}

      {modal?.type === "delete" && (
        <Dialog
          open
          onClose={() => setModal(null)}
          title="Move Product to Trash?"
          icon="trash"
          footer={
            <>
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button variant="danger" loading={busyDelete} onClick={() => confirmDelete(modal.product, false)}>
                Move to Trash
              </Button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            <b>{modal.product.name}</b> will be hidden from Active Products, Stock &amp; POS billing. If stock or history exists, it goes safely to <b>Trash</b> (you can restore it or permanently delete it once stock is 0).
          </p>
        </Dialog>
      )}

      {modal?.type === "permanentDelete" && (
        <Dialog
          open
          onClose={() => setModal(null)}
          title="Permanently Delete Product?"
          icon="trash"
          footer={
            <>
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button variant="danger" loading={busyDelete} onClick={() => confirmDelete(modal.product, true)}>
                Delete Forever
              </Button>
            </>
          }
        >
          <div className="space-y-2 text-sm text-slate-600">
            <p>
              Are you sure you want to permanently remove <b>{modal.product.name}</b> ({modal.product.productCode})?
            </p>
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Historical sales revenue, purchase totals, P&amp;L figures, and stock transaction logs are preserved safely under this product name.
            </p>
          </div>
        </Dialog>
      )}
    </>
  );
}
