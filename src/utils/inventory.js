// Shared inventory formatting, status metadata, idempotency key & CSV export helpers.

export const STOCK_STATUS_META = {
  in_stock: { label: "In Stock", tone: "emerald" },
  low_stock: { label: "Low Stock", tone: "amber" },
  out_of_stock: { label: "Out of Stock", tone: "rose" },
};

export const PO_STATUS_META = {
  draft: { label: "Draft", tone: "slate" },
  ordered: { label: "Ordered", tone: "sky" },
  partially_received: { label: "Partially Received", tone: "amber" },
  received: { label: "Received", tone: "emerald" },
  cancelled: { label: "Cancelled", tone: "rose" },
};

export const PAYMENT_STATUS_META = {
  unpaid: { label: "Unpaid", tone: "rose" },
  partial: { label: "Partial", tone: "amber" },
  paid: { label: "Paid", tone: "emerald" },
};

export const BATCH_STATE_META = {
  active: { label: "Active", tone: "emerald" },
  near_expiry: { label: "Near Expiry", tone: "amber" },
  expired: { label: "Expired", tone: "rose" },
  depleted: { label: "Depleted", tone: "slate" },
  quarantined: { label: "Quarantined", tone: "indigo" },
};

export const TXN_TYPE_META = {
  inward: { label: "Stock Inward", tone: "emerald", sign: "+" },
  outward: { label: "Stock Outward", tone: "rose", sign: "-" },
  adjustment_in: { label: "Adjust (+)", tone: "sky", sign: "+" },
  adjustment_out: { label: "Adjust (-)", tone: "amber", sign: "-" },
  transfer_out: { label: "Transfer Out", tone: "indigo", sign: "-" },
  transfer_in: { label: "Transfer In", tone: "indigo", sign: "+" },
  purchase_return: { label: "Purchase Return", tone: "rose", sign: "-" },
};

export const PRODUCT_UNITS = [
  "pcs",
  "box",
  "pack",
  "strip",
  "bottle",
  "vial",
  "tube",
  "kit",
  "sachet",
  "ml",
  "g",
  "kg",
];

export function newIdempotencyKey(prefix = "inv") {
  const rand = crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}-${rand}`;
}

export function exportCsvFile(filename, headers, rows) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
