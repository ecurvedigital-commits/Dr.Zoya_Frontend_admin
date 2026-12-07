import { useState } from "react";
import { Link } from "react-router-dom";
import { inventoryApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, IconButton, PageHeader, Pill, Table } from "../../components/ui";
import { StockActionModal } from "../../components/inventory/InventoryModals";
import { GoodsReceiptModal } from "../../components/inventory/PurchaseModals";
import { formatDate, formatMoney } from "../../utils/format";
import { PO_STATUS_META } from "../../utils/inventory";

export default function StockInward() {
  const [selectedPO, setSelectedPO] = useState(null);
  const [manualOpen, setManualOpen] = useState(false);

  const { data, error, loading, reload } = useAsync(
    () =>
      Promise.all([
        inventoryApi.listPurchases({ status: "ordered", limit: 50 }),
        inventoryApi.listPurchases({ status: "partially_received", limit: 50 }),
        inventoryApi.listGoodsReceipts({ limit: 30 }),
        inventoryApi.listProducts({ status: "active", limit: 200 }),
        inventoryApi.listLocations(),
      ]).then(([o, pr, grn, p, l]) => ({
        pendingPOs: [...(pr.items || []), ...(o.items || [])],
        receipts: grn.items || [],
        products: p.items || [],
        locations: l.items || [],
      })),
    [],
  );

  const openReceiptForPO = async (poSummary) => {
    const detail = await inventoryApi.getPurchase(poSummary.id);
    setSelectedPO(detail.purchaseOrder);
  };

  if (loading && !data) return <Spinner label="Loading stock inward…" />;
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;

  return (
    <>
      <PageHeader
        title="Goods Receipt & Stock Inward"
        subtitle="Receive purchased orders with batch/expiry/damaged tracking or log manual inward"
        actions={
          <>
            <IconButton icon="refresh" title="Refresh" onClick={() => reload()} />
            <Button variant="secondary" icon="plus" onClick={() => setManualOpen(true)} disabled={!data.products.length}>
              Manual Stock Inward
            </Button>
          </>
        }
      />

      <Card title="Purchase Orders Ready to Receive" subtitle="Ordered and partially received POs awaiting delivery" bodyClass="p-0">
        {data.pendingPOs.length === 0 ? (
          <EmptyState
            icon="download"
            title="No pending purchase orders"
            hint="Create and place a purchase order to receive goods against it."
            action={
              <Link to="/admin/inventory/purchases?new=1">
                <Button icon="plus">Create Purchase Order</Button>
              </Link>
            }
          />
        ) : (
          <Table head={["PO Number", "Supplier", "Order Date", "Store", "Status", { label: "Grand Total", className: "text-right" }, { label: "Action", className: "text-right" }]}>
            {data.pendingPOs.map((po) => {
              const sm = PO_STATUS_META[po.status] || { label: po.status, tone: "slate" };
              return (
                <tr key={po.id} className="transition hover:bg-indigo-50/30">
                  <td className="px-4 py-3 font-mono text-xs font-bold">
                    <Link to={`/admin/inventory/purchases/${po.id}`} className="text-indigo-700 hover:underline">{po.poNumber}</Link>
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-800">{po.supplier?.name}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{formatDate(po.orderDate)}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">{po.location?.name}</td>
                  <td className="px-4 py-3"><Pill tone={sm.tone}>{sm.label}</Pill></td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">{formatMoney(po.grandTotal)}</td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="success" icon="download" onClick={() => openReceiptForPO(po)}>
                      Receive Goods
                    </Button>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      <Card className="mt-6" title="Recent Goods Receipts (GRN)" subtitle="Completed inward receipts (duplicate submissions prevented automatically)" bodyClass="p-0">
        {data.receipts.length === 0 ? (
          <EmptyState icon="fileText" title="No goods receipts yet" />
        ) : (
          <Table head={["GRN #", "PO #", "Supplier", "Received Date", "Invoice #", { label: "Received", className: "text-right" }, { label: "Damaged", className: "text-right" }, { label: "Value", className: "text-right" }, "Received By"]}>
            {data.receipts.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-mono text-xs font-bold text-emerald-700">{r.grnNumber}</td>
                <td className="px-4 py-3 font-mono text-xs">
                  {r.purchaseOrder ? (
                    <Link to={`/admin/inventory/purchases/${r.purchaseOrder.id}`} className="text-indigo-700 hover:underline">
                      {r.purchaseOrder.poNumber}
                    </Link>
                  ) : "—"}
                </td>
                <td className="px-4 py-3 text-sm font-semibold text-slate-800">{r.supplier?.name || "—"}</td>
                <td className="px-4 py-3 text-xs text-slate-600">{formatDate(r.receivedDate)}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.invoiceNumber || "—"}</td>
                <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-600">{r.totalReceivedQty}</td>
                <td className="px-4 py-3 text-right tabular-nums text-amber-600">{r.totalDamagedQty}</td>
                <td className="px-4 py-3 text-right font-bold tabular-nums">{formatMoney(r.totalValue)}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{r.receivedBy?.name || "—"}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {selectedPO && (
        <GoodsReceiptModal
          open
          purchaseOrder={selectedPO}
          onClose={() => setSelectedPO(null)}
          onSaved={() => reload({ silent: true })}
        />
      )}

      {manualOpen && (
        <StockActionModal
          open
          mode="inward"
          products={data.products}
          locations={data.locations}
          onClose={() => setManualOpen(false)}
          onSaved={() => reload({ silent: true })}
        />
      )}
    </>
  );
}
