import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { inventoryApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, Pill, Table } from "../../components/ui";
import { ReasonDialog } from "../../components/employees/EmployeeModals";
import { GoodsReceiptModal, POPaymentModal, PurchaseOrderModal, PurchaseReturnModal } from "../../components/inventory/PurchaseModals";
import { useToast } from "../../context/contexts";
import { formatDate, formatDateTime, formatMoney } from "../../utils/format";
import { PAYMENT_STATUS_META, PO_STATUS_META } from "../../utils/inventory";

export default function PurchaseDetail() {
  const { id } = useParams();
  const toast = useToast();
  const [modal, setModal] = useState(null);
  const [busySubmit, setBusySubmit] = useState(false);

  const { data: meta } = useAsync(
    () =>
      Promise.all([
        inventoryApi.listSuppliers({ status: "all", limit: 200 }),
        inventoryApi.listProducts({ status: "all", limit: 200 }),
        inventoryApi.listLocations(),
      ]).then(([s, p, l]) => ({ suppliers: s.items, products: p.items, locations: l.items })),
    [],
  );

  const { data, error, loading, reload } = useAsync(() => inventoryApi.getPurchase(id), [id]);

  if (loading && !data) return <Spinner label="Loading purchase order…" />;
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;

  const { purchaseOrder: po, receipts, returns } = data;
  const sm = PO_STATUS_META[po.status] || { label: po.status, tone: "slate" };
  const pm = PAYMENT_STATUS_META[po.paymentStatus] || { label: po.paymentStatus, tone: "slate" };
  const canReceive = ["ordered", "partially_received"].includes(po.status) && po.items.some((it) => it.pendingQuantity > 0);
  const canReturn = ["partially_received", "received"].includes(po.status) && po.items.some((it) => it.returnableQuantity > 0);
  const canCancel = po.status === "draft" || (po.status === "ordered" && po.items.every((it) => it.receivedQuantity === 0 && it.damagedQuantity === 0));

  const submitDraft = async () => {
    setBusySubmit(true);
    try {
      await inventoryApi.submitPurchase(po.id);
      toast.success("Purchase order placed");
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusySubmit(false);
    }
  };

  return (
    <>
      <Link to="/admin/inventory/purchases" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-indigo-600">
        <Icon name="chevronLeft" className="h-4 w-4" /> All purchase orders
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold font-mono text-slate-900">{po.poNumber}</h1>
            <Pill tone={sm.tone}>{sm.label}</Pill>
            <Pill tone={pm.tone}>{pm.label}</Pill>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Supplier: <Link to={`/admin/inventory/suppliers/${po.supplier?.id}`} className="font-bold text-indigo-600 hover:underline">{po.supplier?.name}</Link>
            {" · "}Store: <b>{po.location?.name}</b>
            {" · "}Ordered: {formatDate(po.orderDate)}
            {po.expectedDate && ` · Expected: ${formatDate(po.expectedDate)}`}
          </p>
          {po.cancelReason && <p className="mt-1 text-xs font-semibold text-rose-600">Cancelled reason: {po.cancelReason}</p>}
        </div>

        <div className="flex flex-wrap gap-2">
          {po.status === "draft" && (
            <>
              <Button variant="secondary" icon="edit" onClick={() => setModal("edit")}>Edit Draft</Button>
              <Button icon="check" loading={busySubmit} onClick={submitDraft}>Place Order</Button>
            </>
          )}
          {canReceive && (
            <Button variant="success" icon="download" onClick={() => setModal("receive")}>Receive Goods (GRN)</Button>
          )}
          {canReturn && (
            <Button variant="secondary" icon="repeat" onClick={() => setModal("return")}>Purchase Return</Button>
          )}
          {po.status !== "cancelled" && po.balanceDue > 0 && (
            <Button variant="secondary" icon="wallet" onClick={() => setModal("payment")}>Record Payment</Button>
          )}
          {canCancel && (
            <Button variant="danger" icon="x" onClick={() => setModal("cancel")}>Cancel PO</Button>
          )}
        </div>
      </div>

      {/* Totals */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="p-4" bodyClass=""><p className="text-xs font-bold uppercase text-slate-400">Subtotal</p><p className="mt-1 text-xl font-extrabold tabular-nums">{formatMoney(po.subtotal)}</p></Card>
        <Card className="p-4" bodyClass=""><p className="text-xs font-bold uppercase text-slate-400">Tax &amp; Discount</p><p className="mt-1 text-xl font-extrabold tabular-nums">+{formatMoney(po.taxTotal)} / -{formatMoney(po.discountTotal)}</p></Card>
        <Card className="p-4" bodyClass=""><p className="text-xs font-bold uppercase text-slate-400">Grand Total</p><p className="mt-1 text-xl font-extrabold tabular-nums text-indigo-700">{formatMoney(po.grandTotal)}</p></Card>
        <Card className="p-4" bodyClass=""><p className="text-xs font-bold uppercase text-slate-400">Paid / Balance</p><p className="mt-1 text-xl font-extrabold tabular-nums text-emerald-600">{formatMoney(po.paidAmount)} <span className="text-sm text-rose-600">({formatMoney(po.balanceDue)} due)</span></p></Card>
      </div>

      {/* Items */}
      <Card className="mt-6" title="Purchase Items" bodyClass="p-0">
        <Table head={["Product", { label: "Ordered", className: "text-right" }, { label: "Received", className: "text-right" }, { label: "Damaged", className: "text-right" }, { label: "Returned", className: "text-right" }, { label: "Unit Price", className: "text-right" }, { label: "Disc %", className: "text-right" }, { label: "Tax %", className: "text-right" }, { label: "Line Total", className: "text-right" }]}>
          {po.items.map((it) => (
            <tr key={it.id}>
              <td className="px-4 py-3">
                <Link to={`/admin/inventory/products/${it.product}`} className="font-bold text-slate-800 hover:text-indigo-600">{it.productName}</Link>
                <p className="font-mono text-xs text-slate-400">{it.productCode} · {it.unit}</p>
              </td>
              <td className="px-4 py-3 text-right font-bold tabular-nums">{it.quantity}</td>
              <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-600">{it.receivedQuantity}</td>
              <td className="px-4 py-3 text-right tabular-nums text-amber-600">{it.damagedQuantity}</td>
              <td className="px-4 py-3 text-right tabular-nums text-rose-600">{it.returnedQuantity}</td>
              <td className="px-4 py-3 text-right tabular-nums">{formatMoney(it.unitPrice)}</td>
              <td className="px-4 py-3 text-right tabular-nums">{it.discountPercent}%</td>
              <td className="px-4 py-3 text-right tabular-nums">{it.taxPercent}%</td>
              <td className="px-4 py-3 text-right font-extrabold tabular-nums">{formatMoney(it.lineTotal)}</td>
            </tr>
          ))}
        </Table>
      </Card>

      {/* Goods Receipts & Returns */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Goods Receipts (Stock Inward)" bodyClass="p-0">
          {receipts.length === 0 ? (
            <EmptyState icon="download" title="No receipts recorded yet" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {receipts.map((r) => (
                <li key={r.id} className="px-5 py-4">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-sm font-extrabold text-emerald-700">{r.grnNumber}</p>
                    <p className="text-sm font-bold tabular-nums">{formatMoney(r.totalValue)}</p>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Date: {formatDate(r.receivedDate)} · Received: <b>{r.totalReceivedQty}</b> · Damaged: <b>{r.totalDamagedQty}</b>
                    {r.invoiceNumber && ` · Inv: ${r.invoiceNumber}`}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">By {r.receivedBy?.name || "Admin"} · {formatDateTime(r.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Purchase Returns" bodyClass="p-0">
          {returns.length === 0 ? (
            <EmptyState icon="repeat" title="No purchase returns" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {returns.map((ret) => (
                <li key={ret.id} className="px-5 py-4">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-sm font-extrabold text-rose-700">{ret.returnNumber}</p>
                    <p className="text-sm font-bold tabular-nums">{formatMoney(ret.totalAmount)}</p>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{ret.reason}</p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Date: {formatDate(ret.returnDate)} · By {ret.createdBy?.name || "Admin"}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {modal === "edit" && meta && (
        <PurchaseOrderModal
          open
          purchaseOrder={po}
          suppliers={meta.suppliers}
          products={meta.products}
          locations={meta.locations}
          onClose={() => setModal(null)}
          onSaved={() => reload({ silent: true })}
        />
      )}
      {modal === "receive" && (
        <GoodsReceiptModal open purchaseOrder={po} onClose={() => setModal(null)} onSaved={() => reload({ silent: true })} />
      )}
      {modal === "return" && (
        <PurchaseReturnModal open purchaseOrder={po} onClose={() => setModal(null)} onSaved={() => reload({ silent: true })} />
      )}
      {modal === "payment" && (
        <POPaymentModal open purchaseOrder={po} onClose={() => setModal(null)} onSaved={() => reload({ silent: true })} />
      )}
      {modal === "cancel" && (
        <ReasonDialog
          open
          onClose={() => setModal(null)}
          title={`Cancel ${po.poNumber}?`}
          confirmLabel="Cancel Purchase Order"
          description="Cancelled purchase orders cannot be received or edited."
          onConfirm={async (reason) => {
            await inventoryApi.cancelPurchase(po.id, reason);
            toast.success(`${po.poNumber} cancelled`);
            reload({ silent: true });
          }}
        />
      )}
    </>
  );
}
