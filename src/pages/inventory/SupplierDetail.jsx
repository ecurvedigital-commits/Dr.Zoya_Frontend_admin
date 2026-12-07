import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { inventoryApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, Pill, Table } from "../../components/ui";
import { SupplierFormModal } from "../../components/inventory/InventoryModals";
import { POPaymentModal } from "../../components/inventory/PurchaseModals";
import { formatDate, formatMoney } from "../../utils/format";
import { PAYMENT_STATUS_META, PO_STATUS_META } from "../../utils/inventory";

export default function SupplierDetail() {
  const { id } = useParams();
  const [editOpen, setEditOpen] = useState(false);
  const [payPO, setPayPO] = useState(null);

  const { data, error, loading, reload } = useAsync(() => inventoryApi.getSupplier(id), [id]);

  if (loading && !data) return <Spinner label="Loading supplier details…" />;
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;

  const { supplier: s, purchaseOrders } = data;

  return (
    <>
      <Link to="/admin/inventory/suppliers" className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-indigo-600">
        <Icon name="chevronLeft" className="h-4 w-4" /> All suppliers
      </Link>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900">{s.name}</h1>
            <Pill tone={s.isActive ? "emerald" : "rose"}>{s.isActive ? "Active" : "Inactive"}</Pill>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            <span className="font-mono font-bold text-indigo-700">{s.code}</span>
            {s.gstin && ` · GSTIN: ${s.gstin}`}
            {s.paymentTerms && ` · Terms: ${s.paymentTerms}`}
          </p>
        </div>
        <Button variant="secondary" icon="edit" onClick={() => setEditOpen(true)}>Edit Supplier</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card className="p-4" bodyClass="">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Purchase Orders</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">{s.totalOrders}</p>
        </Card>
        <Card className="p-4" bodyClass="">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Purchased</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">{formatMoney(s.totalPurchased)}</p>
        </Card>
        <Card className="p-4" bodyClass="">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Paid</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-600">{formatMoney(s.totalPaid)}</p>
        </Card>
        <Card className="p-4" bodyClass="">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Outstanding</p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-rose-600">{formatMoney(s.outstandingAmount)}</p>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card title="Contact &amp; Tax Information">
          <dl className="space-y-3 text-sm">
            <div><dt className="text-xs font-bold uppercase text-slate-400">Contact Person</dt><dd className="font-semibold text-slate-800">{s.contactPerson || "—"}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-400">Phone</dt><dd className="font-semibold text-slate-800">{[s.phone, s.alternatePhone].filter(Boolean).join(" / ") || "—"}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-400">Email</dt><dd className="font-semibold text-slate-800">{s.email || "—"}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-400">Address</dt><dd className="text-slate-700">{[s.address, s.city, s.state, s.pincode].filter(Boolean).join(", ") || "—"}</dd></div>
            <div><dt className="text-xs font-bold uppercase text-slate-400">GSTIN / PAN</dt><dd className="font-mono text-slate-700">{[s.gstin, s.pan].filter(Boolean).join(" · ") || "—"}</dd></div>
            {s.notes && <div><dt className="text-xs font-bold uppercase text-slate-400">Notes</dt><dd className="text-slate-600">{s.notes}</dd></div>}
          </dl>
        </Card>

        <Card title="Purchase History" className="lg:col-span-2" bodyClass="p-0">
          {purchaseOrders.length === 0 ? (
            <EmptyState icon="cart" title="No purchase orders yet" />
          ) : (
            <Table head={["PO #", "Date", "Status", "Payment", { label: "Total", className: "text-right" }, { label: "Balance", className: "text-right" }, ""]}>
              {purchaseOrders.map((po) => {
                const sm = PO_STATUS_META[po.status] || { label: po.status, tone: "slate" };
                const pm = PAYMENT_STATUS_META[po.paymentStatus] || { label: po.paymentStatus, tone: "slate" };
                return (
                  <tr key={po.id}>
                    <td className="px-4 py-3 font-mono text-xs font-bold">
                      <Link to={`/admin/inventory/purchases/${po.id}`} className="text-indigo-700 hover:underline">{po.poNumber}</Link>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{formatDate(po.orderDate)}</td>
                    <td className="px-4 py-3"><Pill tone={sm.tone}>{sm.label}</Pill></td>
                    <td className="px-4 py-3"><Pill tone={pm.tone}>{pm.label}</Pill></td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums">{formatMoney(po.grandTotal)}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-rose-600">{formatMoney(po.balanceDue)}</td>
                    <td className="px-4 py-3 text-right">
                      {po.status !== "cancelled" && po.balanceDue > 0 && (
                        <Button size="sm" variant="secondary" onClick={() => setPayPO(po)}>Pay</Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      </div>

      {editOpen && <SupplierFormModal open supplier={s} onClose={() => setEditOpen(false)} onSaved={() => reload({ silent: true })} />}
      {payPO && <POPaymentModal open purchaseOrder={payPO} onClose={() => setPayPO(null)} onSaved={() => reload({ silent: true })} />}
    </>
  );
}
