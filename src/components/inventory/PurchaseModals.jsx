import { useMemo, useState } from "react";
import { inventoryApi } from "../../api/services";
import { useToast } from "../../context/contexts";
import { clinicDateKey, compact, formatMoney } from "../../utils/format";
import { newIdempotencyKey } from "../../utils/inventory";
import { Button, Dialog, Field, FormError, IconButton, Input, Select, Textarea } from "../ui";

/* ------------------------------------------------------------------ */
/* Create / Edit Draft Purchase Order Modal                            */
/* ------------------------------------------------------------------ */

export function PurchaseOrderModal({ open, purchaseOrder = null, suppliers = [], products = [], locations = [], onClose, onSaved }) {
  const isEdit = !!purchaseOrder;
  const toast = useToast();

  const [supplier, setSupplier] = useState(purchaseOrder?.supplier?.id || suppliers.find((s) => s.isActive)?.id || "");
  const [location, setLocation] = useState(purchaseOrder?.location?.id || locations.find((l) => l.isDefault)?.id || locations[0]?.id || "");
  const [orderDate, setOrderDate] = useState(purchaseOrder?.orderDate || clinicDateKey());
  const [expectedDate, setExpectedDate] = useState(purchaseOrder?.expectedDate || "");
  const [shippingCharges, setShippingCharges] = useState(String(purchaseOrder?.shippingCharges ?? "0"));
  const [notes, setNotes] = useState(purchaseOrder?.notes || "");
  const [items, setItems] = useState(() =>
    purchaseOrder?.items?.length
      ? purchaseOrder.items.map((it) => ({
          product: it.product,
          quantity: String(it.quantity),
          unitPrice: String(it.unitPrice),
          discountPercent: String(it.discountPercent ?? 0),
          taxPercent: String(it.taxPercent ?? 0),
        }))
      : [{ product: products[0]?.id || "", quantity: "1", unitPrice: String(products[0]?.purchasePrice ?? 0), discountPercent: "0", taxPercent: String(products[0]?.taxPercent ?? 0) }],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const prodMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const totals = useMemo(() => {
    let subtotal = 0;
    let discountTotal = 0;
    let taxTotal = 0;
    for (const it of items) {
      const q = Number(it.quantity || 0);
      const u = Number(it.unitPrice || 0);
      const d = Number(it.discountPercent || 0);
      const tx = Number(it.taxPercent || 0);
      const gross = q * u;
      const disc = (gross * d) / 100;
      const taxable = Math.max(0, gross - disc);
      const tax = (taxable * tx) / 100;
      subtotal += gross;
      discountTotal += disc;
      taxTotal += tax;
    }
    const ship = Number(shippingCharges || 0);
    return {
      subtotal,
      discountTotal,
      taxTotal,
      grandTotal: Math.max(0, subtotal - discountTotal + taxTotal + ship),
    };
  }, [items, shippingCharges]);

  const updateItem = (idx, patch) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));

  const onSelectProduct = (idx, productId) => {
    const p = prodMap.get(productId);
    updateItem(idx, {
      product: productId,
      unitPrice: p ? String(p.purchasePrice ?? 0) : "0",
      taxPercent: p ? String(p.taxPercent ?? 0) : "0",
    });
  };

  const addLine = () => {
    const first = products[0];
    setItems((prev) => [
      ...prev,
      {
        product: first?.id || "",
        quantity: "1",
        unitPrice: String(first?.purchasePrice ?? 0),
        discountPercent: "0",
        taxPercent: String(first?.taxPercent ?? 0),
      },
    ]);
  };

  const removeLine = (idx) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== idx));
  };

  const submit = async (targetStatus) => {
    if (!supplier) return setError("Please select a supplier.");
    if (!items.length || items.some((it) => !it.product || Number(it.quantity) <= 0)) {
      return setError("Each line item must have a product and quantity greater than 0.");
    }
    setSaving(true);
    setError(null);
    try {
      const payload = compact({
        supplier,
        location,
        orderDate,
        expectedDate,
        status: targetStatus,
        shippingCharges: Number(shippingCharges || 0),
        notes: notes.trim(),
        items: items.map((it) => ({
          product: it.product,
          quantity: Number(it.quantity),
          unitPrice: Number(it.unitPrice || 0),
          discountPercent: Number(it.discountPercent || 0),
          taxPercent: Number(it.taxPercent || 0),
        })),
      });
      const res = isEdit
        ? await inventoryApi.updatePurchase(purchaseOrder.id, payload)
        : await inventoryApi.createPurchase(payload);
      toast.success(isEdit ? "Purchase order updated" : `Purchase order ${res.purchaseOrder.poNumber} created`);
      onSaved?.(res.purchaseOrder);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit Draft ${purchaseOrder.poNumber}` : "Create Purchase Order"}
      subtitle="Select supplier, add products, apply discounts & taxes"
      icon="cart"
      maxWidth="max-w-4xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button variant="secondary" loading={saving} onClick={() => submit("draft")}>Save as Draft</Button>
          <Button loading={saving} icon="check" onClick={() => submit("ordered")}>Place Purchase Order</Button>
        </>
      }
    >
      <div className="space-y-5">
        <FormError error={error} />
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3.5 py-2.5 text-xs text-indigo-900">
          Quantity and unit price must use the product stock unit. For tablets, order 1 strip of 10 as <b>10 tab</b> and enter the price per tab.
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <Field label="Supplier *" className="sm:col-span-2">
            <Select value={supplier} onChange={(e) => setSupplier(e.target.value)}>
              <option value="">Select supplier…</option>
              {suppliers.filter((s) => s.isActive || s.id === supplier).map((s) => (
                <option key={s.id} value={s.id}>{s.code} · {s.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Receiving Store *">
            <Select value={location} onChange={(e) => setLocation(e.target.value)}>
              {locations.filter((l) => l.isActive).map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="Order Date *">
            <Input type="date" value={orderDate} onChange={(e) => setOrderDate(e.target.value)} />
          </Field>
        </div>

        <div className="rounded-2xl border border-slate-200 overflow-hidden">
          <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 border-b border-slate-200">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600">Order Line Items</span>
            <Button size="sm" variant="secondary" icon="plus" onClick={addLine}>Add Item</Button>
          </div>
          <div className="divide-y divide-slate-100">
            {items.map((it, idx) => {
              const q = Number(it.quantity || 0);
              const u = Number(it.unitPrice || 0);
              const unit = prodMap.get(it.product)?.unit || "unit";
              const d = Number(it.discountPercent || 0);
              const tx = Number(it.taxPercent || 0);
              const taxable = Math.max(0, q * u * (1 - d / 100));
              const lineTotal = taxable * (1 + tx / 100);
              return (
                <div key={idx} className="grid items-end gap-2 p-3 sm:grid-cols-12">
                  <Field label={idx === 0 ? "Product" : undefined} className="sm:col-span-4">
                    <Select value={it.product} onChange={(e) => onSelectProduct(idx, e.target.value)}>
                      <option value="">Select product…</option>
                      {products.map((p) => (
                        <option key={p.id} value={p.id}>{p.productCode} · {p.name}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={idx === 0 ? `Qty (${unit})` : undefined} className="sm:col-span-2">
                    <Input type="number" min="0.01" step={["tab", "tabs", "tablet", "tablets", "cap", "caps", "capsule", "capsules"].includes(unit.trim().toLowerCase()) ? "1" : "0.01"} value={it.quantity} onChange={(e) => updateItem(idx, { quantity: e.target.value })} />
                  </Field>
                  <Field label={idx === 0 ? `Unit Price (INR/${unit})` : undefined} className="sm:col-span-2">
                    <Input type="number" min="0" step="0.01" value={it.unitPrice} onChange={(e) => updateItem(idx, { unitPrice: e.target.value })} />
                  </Field>
                  <Field label={idx === 0 ? "Disc %" : undefined} className="sm:col-span-1">
                    <Input type="number" min="0" max="100" step="0.1" value={it.discountPercent} onChange={(e) => updateItem(idx, { discountPercent: e.target.value })} />
                  </Field>
                  <Field label={idx === 0 ? "Tax %" : undefined} className="sm:col-span-1">
                    <Input type="number" min="0" max="100" step="0.1" value={it.taxPercent} onChange={(e) => updateItem(idx, { taxPercent: e.target.value })} />
                  </Field>
                  <div className="sm:col-span-2 flex items-center justify-between gap-2 pb-1.5">
                    <span className="text-sm font-extrabold tabular-nums text-slate-800">{formatMoney(lineTotal)}</span>
                    <IconButton icon="trash" title="Remove" tone="rose" disabled={items.length <= 1} onClick={() => removeLine(idx)} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Expected Delivery">
                <Input type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
              </Field>
              <Field label="Shipping Charges (₹)">
                <Input type="number" min="0" step="0.01" value={shippingCharges} onChange={(e) => setShippingCharges(e.target.value)} />
              </Field>
            </div>
            <Field label="Notes">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Delivery terms or instructions" />
            </Field>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600"><span>Subtotal</span><span className="font-bold tabular-nums">{formatMoney(totals.subtotal)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Discount</span><span className="font-bold tabular-nums text-emerald-600">-{formatMoney(totals.discountTotal)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Tax (GST)</span><span className="font-bold tabular-nums">{formatMoney(totals.taxTotal)}</span></div>
            <div className="flex justify-between text-slate-600"><span>Shipping</span><span className="font-bold tabular-nums">{formatMoney(Number(shippingCharges || 0))}</span></div>
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-slate-900">
              <span>Grand Total</span>
              <span className="tabular-nums text-indigo-700">{formatMoney(totals.grandTotal)}</span>
            </div>
          </div>
        </div>
      </div>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Goods Receipt (Stock Inward) Modal                                  */
/* ------------------------------------------------------------------ */

export function GoodsReceiptModal({ open, purchaseOrder, onClose, onSaved }) {
  const toast = useToast();
  const pendingItems = useMemo(
    () => (purchaseOrder?.items || []).filter((it) => it.pendingQuantity > 0),
    [purchaseOrder],
  );

  const [receivedDate, setReceivedDate] = useState(clinicDateKey());
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState(() =>
    pendingItems.map((it) => ({
      poItemId: it.id,
      productName: it.productName,
      productCode: it.productCode,
      unit: it.unit,
      pendingQuantity: it.pendingQuantity,
      trackBatch: it.trackBatch,
      trackExpiry: it.trackExpiry,
      receivedQuantity: String(it.pendingQuantity),
      damagedQuantity: "0",
      purchasePrice: String(it.unitPrice),
      batchNumber: "",
      manufacturingDate: "",
      expiryDate: "",
    })),
  );
  const [idempotencyKey] = useState(() => newIdempotencyKey("grn"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const updateRow = (idx, patch) => setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));

  const submit = async (ev) => {
    ev.preventDefault();
    const active = rows.filter((r) => Number(r.receivedQuantity || 0) > 0 || Number(r.damagedQuantity || 0) > 0);
    if (!active.length) return setError("Enter received or damaged quantity for at least one item.");
    for (const r of active) {
      const total = Number(r.receivedQuantity || 0) + Number(r.damagedQuantity || 0);
      if (total > r.pendingQuantity + 0.0001) {
        return setError(`${r.productName}: received + damaged (${total}) exceeds pending (${r.pendingQuantity}).`);
      }
      if (Number(r.receivedQuantity || 0) > 0 && r.trackBatch && !r.batchNumber.trim()) {
        return setError(`${r.productName}: batch number is required.`);
      }
      if (Number(r.receivedQuantity || 0) > 0 && r.trackExpiry && !r.expiryDate) {
        return setError(`${r.productName}: expiry date is required.`);
      }
    }

    setSaving(true);
    setError(null);
    try {
      const res = await inventoryApi.createGoodsReceipt(
        compact({
          purchaseOrderId: purchaseOrder.id,
          receivedDate,
          invoiceNumber: invoiceNumber.trim(),
          notes: notes.trim(),
          idempotencyKey,
          items: active.map((r) =>
            compact({
              poItemId: r.poItemId,
              receivedQuantity: Number(r.receivedQuantity || 0),
              damagedQuantity: Number(r.damagedQuantity || 0),
              purchasePrice: Number(r.purchasePrice || 0),
              batchNumber: r.batchNumber.trim(),
              manufacturingDate: r.manufacturingDate,
              expiryDate: r.expiryDate,
            }),
          ),
        }),
      );
      toast.success(`Goods receipt ${res.receipt.grnNumber} recorded`);
      onSaved?.(res.receipt);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Receive Goods · ${purchaseOrder.poNumber}`}
      subtitle={`Supplier: ${purchaseOrder.supplier?.name} · Stock increases only on valid receipt`}
      icon="download"
      maxWidth="max-w-4xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="grn-form" variant="success" loading={saving} icon="check">
            Confirm Receipt &amp; Update Stock
          </Button>
        </>
      }
    >
      <form id="grn-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormError error={error} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Received Date *">
            <Input type="date" value={receivedDate} onChange={(e) => setReceivedDate(e.target.value)} />
          </Field>
          <Field label="Vendor Invoice / Challan No.">
            <Input value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} placeholder="INV-2026-001" />
          </Field>
          <Field label="Notes">
            <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Inspection notes" />
          </Field>
        </div>

        <div className="space-y-3">
          {rows.map((r, idx) => (
            <div key={r.poItemId} className="rounded-2xl border border-slate-200 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-slate-800">{r.productName}</p>
                  <p className="text-xs text-slate-400">
                    {r.productCode} · Pending: <b>{r.pendingQuantity} {r.unit}</b>
                    {r.trackBatch && " · Batch tracked"}
                    {r.trackExpiry && " · Expiry tracked"}
                  </p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-6">
                <Field label="Received Qty">
                  <Input type="number" min="0" max={r.pendingQuantity} step="0.01" value={r.receivedQuantity} onChange={(e) => updateRow(idx, { receivedQuantity: e.target.value })} />
                </Field>
                <Field label="Damaged Qty">
                  <Input type="number" min="0" max={r.pendingQuantity} step="0.01" value={r.damagedQuantity} onChange={(e) => updateRow(idx, { damagedQuantity: e.target.value })} />
                </Field>
                <Field label="Unit Price (₹)">
                  <Input type="number" min="0" step="0.01" value={r.purchasePrice} onChange={(e) => updateRow(idx, { purchasePrice: e.target.value })} />
                </Field>
                <Field label={`Batch No.${r.trackBatch ? " *" : ""}`}>
                  <Input value={r.batchNumber} onChange={(e) => updateRow(idx, { batchNumber: e.target.value })} placeholder="Optional" />
                </Field>
                <Field label="Mfg Date">
                  <Input type="date" value={r.manufacturingDate} onChange={(e) => updateRow(idx, { manufacturingDate: e.target.value })} />
                </Field>
                <Field label={`Expiry Date${r.trackExpiry ? " *" : ""}`}>
                  <Input type="date" value={r.expiryDate} onChange={(e) => updateRow(idx, { expiryDate: e.target.value })} />
                </Field>
              </div>
            </div>
          ))}
        </div>
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Purchase Return Modal                                               */
/* ------------------------------------------------------------------ */

export function PurchaseReturnModal({ open, purchaseOrder, onClose, onSaved }) {
  const toast = useToast();
  const returnable = useMemo(
    () => (purchaseOrder?.items || []).filter((it) => it.returnableQuantity > 0),
    [purchaseOrder],
  );
  const [returnDate, setReturnDate] = useState(clinicDateKey());
  const [reason, setReason] = useState("");
  const [qtys, setQtys] = useState(() => Object.fromEntries(returnable.map((it) => [it.id, "0"])));
  const [idempotencyKey] = useState(() => newIdempotencyKey("pr"));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (ev) => {
    ev.preventDefault();
    if (reason.trim().length < 3) return setError("Return reason is required.");
    const items = returnable
      .map((it) => ({ poItemId: it.id, quantity: Number(qtys[it.id] || 0), max: it.returnableQuantity, name: it.productName }))
      .filter((x) => x.quantity > 0);
    if (!items.length) return setError("Enter a return quantity for at least one item.");
    for (const x of items) {
      if (x.quantity > x.max + 0.0001) return setError(`${x.name}: return quantity exceeds returnable (${x.max}).`);
    }

    setSaving(true);
    setError(null);
    try {
      const res = await inventoryApi.createPurchaseReturn({
        purchaseOrderId: purchaseOrder.id,
        returnDate,
        reason: reason.trim(),
        idempotencyKey,
        items: items.map(({ poItemId, quantity }) => ({ poItemId, quantity })),
      });
      toast.success(`Purchase return ${res.purchaseReturn.returnNumber} processed`);
      onSaved?.(res.purchaseReturn);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Purchase Return · ${purchaseOrder.poNumber}`}
      subtitle="Deducts returned stock and logs a purchase return transaction"
      icon="repeat"
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="pr-form" variant="danger" loading={saving} icon="check">Submit Return</Button>
        </>
      }
    >
      <form id="pr-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormError error={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Return Date">
            <Input type="date" value={returnDate} onChange={(e) => setReturnDate(e.target.value)} />
          </Field>
          <Field label="Reason *">
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Defective / wrong batch / near expiry" />
          </Field>
        </div>
        <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200">
          {returnable.map((it) => (
            <div key={it.id} className="flex items-center justify-between gap-4 p-3">
              <div>
                <p className="text-sm font-bold text-slate-800">{it.productName}</p>
                <p className="text-xs text-slate-400">Returnable: {it.returnableQuantity} {it.unit} · {formatMoney(it.unitPrice)}/{it.unit}</p>
              </div>
              <div className="w-32">
                <Input
                  type="number"
                  min="0"
                  max={it.returnableQuantity}
                  step="0.01"
                  value={qtys[it.id] || "0"}
                  onChange={(e) => setQtys((q) => ({ ...q, [it.id]: e.target.value }))}
                />
              </div>
            </div>
          ))}
        </div>
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------------------ */
/* Record Payment Modal                                                */
/* ------------------------------------------------------------------ */

export function POPaymentModal({ open, purchaseOrder, onClose, onSaved }) {
  const toast = useToast();
  const [amount, setAmount] = useState(String(purchaseOrder.balanceDue || 0));
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (ev) => {
    ev.preventDefault();
    const val = Number(amount);
    if (!(val > 0)) return setError("Enter a payment amount greater than 0.");
    setSaving(true);
    setError(null);
    try {
      const res = await inventoryApi.recordPayment(purchaseOrder.id, compact({ amount: val, note: note.trim() }));
      toast.success("Payment recorded");
      onSaved?.(res.purchaseOrder);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={`Record Payment · ${purchaseOrder.poNumber}`}
      subtitle={`Balance due: ${formatMoney(purchaseOrder.balanceDue)}`}
      icon="wallet"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="po-pay-form" loading={saving} icon="check">Record Payment</Button>
        </>
      }
    >
      <form id="po-pay-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormError error={error} />
        <Field label="Amount (₹) *">
          <Input type="number" min="0.01" max={purchaseOrder.balanceDue} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        </Field>
        <Field label="Payment Note / Reference">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="NEFT / UPI / Cheque reference" />
        </Field>
      </form>
    </Dialog>
  );
}
