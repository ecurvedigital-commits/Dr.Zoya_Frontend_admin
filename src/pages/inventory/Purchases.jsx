import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { inventoryApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, IconButton, Input, PageHeader, Pill, Select, Table } from "../../components/ui";
import { PurchaseOrderModal } from "../../components/inventory/PurchaseModals";
import { formatDate, formatMoney } from "../../utils/format";
import { PAYMENT_STATUS_META, PO_STATUS_META } from "../../utils/inventory";

const LIMIT = 20;

export default function Purchases() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [supplier, setSupplier] = useState("");
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(() => params.get("new") === "1");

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

  const { data: meta } = useAsync(
    () =>
      Promise.all([
        inventoryApi.listSuppliers({ status: "all", limit: 200 }),
        inventoryApi.listProducts({ status: "active", limit: 200 }),
        inventoryApi.listLocations(),
      ]).then(([s, p, l]) => ({ suppliers: s.items, products: p.items, locations: l.items })),
    [],
  );

  const { data, error, loading, reload } = useAsync(
    () => inventoryApi.listPurchases({ q: query || undefined, status, supplier: supplier || undefined, page, limit: LIMIT }),
    [query, status, supplier, page],
  );

  const suppliers = meta?.suppliers || [];
  const products = meta?.products || [];
  const locations = meta?.locations || [];
  const canCreate = suppliers.some((s) => s.isActive) && products.length > 0;
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <>
      <PageHeader
        title="Purchase Orders"
        subtitle="Create purchase orders, manage drafts, track receipts & supplier payments"
        actions={
          <Button icon="plus" onClick={() => setCreateOpen(true)} disabled={!canCreate}>
            New Purchase Order
          </Button>
        }
      />

      {meta && !canCreate && (
        <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-800">
          Add at least one active supplier and one active product before creating a purchase order.
        </div>
      )}

      <Card bodyClass="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search PO number, supplier or product" className="pl-10" />
          </div>
          <Select value={supplier} onChange={(e) => { setSupplier(e.target.value); setPage(1); }} className="w-auto">
            <option value="">All Suppliers</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-auto">
            <option value="all">All Status</option>
            <option value="draft">Draft</option>
            <option value="ordered">Ordered</option>
            <option value="partially_received">Partially Received</option>
            <option value="received">Received</option>
            <option value="cancelled">Cancelled</option>
          </Select>
          <IconButton icon="refresh" title="Refresh" onClick={() => reload()} />
        </div>

        {loading && !data ? (
          <Spinner label="Loading purchase orders…" />
        ) : error && !data ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon="cart"
            title={query || status !== "all" || supplier ? "No matching purchase orders" : "No purchase orders yet"}
            hint="Create a purchase order to order stock from a supplier."
            action={canCreate && <Button icon="plus" onClick={() => setCreateOpen(true)}>New Purchase Order</Button>}
          />
        ) : (
          <>
            <Table head={["PO Number", "Supplier", "Order Date", "Items", "Status", "Payment", { label: "Grand Total", className: "text-right" }, { label: "Balance Due", className: "text-right" }, { label: "Actions", className: "text-right" }]}>
              {data.items.map((po) => {
                const sm = PO_STATUS_META[po.status] || { label: po.status, tone: "slate" };
                const pm = PAYMENT_STATUS_META[po.paymentStatus] || { label: po.paymentStatus, tone: "slate" };
                return (
                  <tr key={po.id} className="transition hover:bg-indigo-50/30">
                    <td className="px-4 py-3 font-mono text-xs font-bold">
                      <Link to={`/admin/inventory/purchases/${po.id}`} className="text-indigo-700 hover:underline">{po.poNumber}</Link>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800">{po.supplier?.name || "—"}</p>
                      <p className="text-xs text-slate-400">{po.location?.name}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDate(po.orderDate)}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">{po.itemCount} items</td>
                    <td className="px-4 py-3"><Pill tone={sm.tone}>{sm.label}</Pill></td>
                    <td className="px-4 py-3"><Pill tone={pm.tone}>{pm.label}</Pill></td>
                    <td className="px-4 py-3 text-right font-extrabold tabular-nums text-slate-900">{formatMoney(po.grandTotal)}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-rose-600">
                      {po.status === "cancelled" ? "—" : formatMoney(po.balanceDue)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <IconButton icon="eye" title="Open PO" tone="indigo" onClick={() => navigate(`/admin/inventory/purchases/${po.id}`)} />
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

      {createOpen && (
        <PurchaseOrderModal
          open
          suppliers={suppliers}
          products={products}
          locations={locations}
          onClose={() => setCreateOpen(false)}
          onSaved={() => reload({ silent: true })}
        />
      )}
    </>
  );
}
