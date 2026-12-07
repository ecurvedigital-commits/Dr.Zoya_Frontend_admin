import { Link } from "react-router-dom";
import { inventoryApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import StatCard from "../../components/StatCard";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, PageHeader, Pill } from "../../components/ui";
import { formatDate, formatDateTime, formatMoney } from "../../utils/format";
import { PO_STATUS_META, TXN_TYPE_META } from "../../utils/inventory";

export default function InventoryDashboard() {
  const { data, error, loading, reload } = useAsync(() => inventoryApi.dashboard(), []);

  if (loading && !data) return <Spinner label="Loading inventory dashboard…" />;
  if (error && !data) return <ErrorState message={error.message} onRetry={reload} />;

  const { summary, charts, alerts, recentTransactions, recentPurchases } = data;
  const maxTrend = Math.max(
    1,
    ...charts.last7Days.flatMap((d) => [d.inwardQty, d.outwardQty]),
  );
  const totalHealth = Math.max(
    1,
    charts.stockBreakdown.inStock + charts.stockBreakdown.lowStock + charts.stockBreakdown.outOfStock,
  );
  const maxCatVal = Math.max(1, ...charts.topCategories.map((c) => c.stockValue || 0));

  return (
    <>
      <PageHeader
        title="Inventory Dashboard"
        subtitle={`${formatDate(data.date, { weekday: "long" })} · real-time stock, valuation, purchases & expiry alerts`}
        actions={
          <>
            <Button variant="secondary" icon="refresh" onClick={() => reload()} loading={loading}>
              Refresh
            </Button>
            <Link to="/admin/inventory/inward">
              <Button variant="secondary" icon="download">Receive Stock</Button>
            </Link>
            <Link to="/admin/inventory/purchases?new=1">
              <Button icon="plus">New Purchase Order</Button>
            </Link>
          </>
        }
      />

      {/* Primary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Products"
          value={summary.totalProducts}
          icon="box"
          tone="indigo"
          hint={`${summary.activeProducts} active · ${summary.categoriesCount} categories · ${summary.suppliersCount} suppliers`}
          delay={0}
        />
        <StatCard
          label="Total Stock Items"
          value={summary.totalStockItems}
          icon="layers"
          tone="sky"
          hint={`${summary.inStockProducts} healthy SKUs`}
          delay={0.05}
        />
        <StatCard
          label="Stock Value (Cost)"
          value={Math.round(summary.totalStockValue)}
          prefix="₹"
          icon="wallet"
          tone="emerald"
          hint={`Retail value: ${formatMoney(summary.totalRetailValue)}`}
          delay={0.1}
        />
        <StatCard
          label="Low / Out of Stock"
          value={summary.lowStockProducts + summary.outOfStockProducts}
          icon="alert"
          tone="rose"
          ratio={summary.activeProducts ? (summary.lowStockProducts + summary.outOfStockProducts) / summary.activeProducts : 0}
          hint={`${summary.lowStockProducts} low stock · ${summary.outOfStockProducts} out of stock`}
          delay={0.15}
        />
      </div>

      {/* Secondary Alert KPIs */}
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <Link to="/admin/inventory/expiry" className="card flex items-center justify-between p-4 transition hover:-translate-y-0.5 hover:border-amber-200">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Near Expiry (30d)</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-600">{summary.nearExpiryProducts} products</p>
            <p className="text-xs text-slate-500">{summary.nearExpiryBatches} batch(es) expiring soon</p>
          </div>
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-amber-50 text-amber-600">
            <Icon name="clock" className="h-5 w-5" />
          </span>
        </Link>

        <Link to="/admin/inventory/expiry" className="card flex items-center justify-between p-4 transition hover:-translate-y-0.5 hover:border-rose-200">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Expired Stock</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-rose-600">{summary.expiredProducts} products</p>
            <p className="text-xs text-slate-500">{summary.expiredBatches} expired batch(es) on hand</p>
          </div>
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-rose-50 text-rose-600">
            <Icon name="alert" className="h-5 w-5" />
          </span>
        </Link>

        <Link to="/admin/inventory/purchases" className="card flex items-center justify-between p-4 transition hover:-translate-y-0.5 hover:border-indigo-200">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Open Purchase Orders</p>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-indigo-700">{summary.openPurchaseOrders}</p>
            <p className="text-xs text-slate-500">Value: {formatMoney(summary.openPurchaseValue)}</p>
          </div>
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Icon name="cart" className="h-5 w-5" />
          </span>
        </Link>
      </div>

      {/* Charts */}
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card
          title="7-Day Stock Movement"
          subtitle="Daily Inward vs Outward unit quantities"
          className="lg:col-span-2"
          action={
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Inward
              </span>
              <span className="inline-flex items-center gap-1.5 text-rose-600">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" /> Outward
              </span>
            </div>
          }
        >
          <div className="flex h-52 items-end gap-3 pt-4">
            {charts.last7Days.map((d, idx) => {
              const inPct = d.inwardQty ? Math.max(8, (d.inwardQty / maxTrend) * 100) : 4;
              const outPct = d.outwardQty ? Math.max(8, (d.outwardQty / maxTrend) * 100) : 4;
              return (
                <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <div className="flex h-40 w-full items-end justify-center gap-1.5">
                    <div
                      title={`Inward: ${d.inwardQty} units (${formatMoney(d.inwardValue)})`}
                      className="animate-bar w-3.5 sm:w-5 origin-bottom rounded-t-lg bg-emerald-500/90 transition hover:bg-emerald-600"
                      style={{ height: `${inPct}%`, animationDelay: `${idx * 0.05}s` }}
                    />
                    <div
                      title={`Outward: ${d.outwardQty} units (${formatMoney(d.outwardValue)})`}
                      className="animate-bar w-3.5 sm:w-5 origin-bottom rounded-t-lg bg-rose-500/85 transition hover:bg-rose-600"
                      style={{ height: `${outPct}%`, animationDelay: `${idx * 0.05 + 0.04}s` }}
                    />
                  </div>
                  <div className="text-center">
                    <p className="text-[11px] font-bold text-slate-600">{d.date.slice(5)}</p>
                    <p className="text-[10px] tabular-nums text-slate-400">+{d.inwardQty} / -{d.outwardQty}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <Card title="Stock Health & Categories" subtitle="Active SKUs by status & value">
          <div className="space-y-4">
            <div>
              <div className="mb-2 flex justify-between text-xs font-bold text-slate-600">
                <span>Stock Status</span>
                <span>{summary.activeProducts} active SKUs</span>
              </div>
              <div className="flex h-3 overflow-hidden rounded-full bg-slate-100">
                <div className="bg-emerald-500" style={{ width: `${(charts.stockBreakdown.inStock / totalHealth) * 100}%` }} />
                <div className="bg-amber-400" style={{ width: `${(charts.stockBreakdown.lowStock / totalHealth) * 100}%` }} />
                <div className="bg-rose-500" style={{ width: `${(charts.stockBreakdown.outOfStock / totalHealth) * 100}%` }} />
              </div>
              <div className="mt-2 flex flex-wrap gap-3 text-[11px] font-semibold text-slate-600">
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-emerald-500" /> In Stock ({charts.stockBreakdown.inStock})</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-amber-400" /> Low ({charts.stockBreakdown.lowStock})</span>
                <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-rose-500" /> Out ({charts.stockBreakdown.outOfStock})</span>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2.5 text-xs font-bold text-slate-600">Top Categories by Stock Value</p>
              {charts.topCategories.length === 0 ? (
                <p className="text-xs text-slate-400">No active stock categories yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {charts.topCategories.map((c) => (
                    <div key={c.categoryId}>
                      <div className="flex justify-between text-xs">
                        <span className="truncate font-semibold text-slate-700">{c.name}</span>
                        <span className="font-bold tabular-nums text-slate-800">{formatMoney(c.stockValue)}</span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.max(4, (c.stockValue / maxCatVal) * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* Alerts & Recent Activity */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card
          title="Low & Out of Stock Alerts"
          subtitle="Products at or below reorder threshold"
          bodyClass="p-0"
          action={<Link to="/admin/inventory/products?stockStatus=low_stock" className="text-xs font-bold text-indigo-600 hover:underline">View all →</Link>}
        >
          {alerts.lowStock.length === 0 ? (
            <EmptyState icon="check" title="All stock levels healthy" hint="No active products are below minimum or reorder levels." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {alerts.lowStock.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <Link to={`/admin/inventory/products/${p.id}`} className="truncate text-sm font-bold text-slate-800 hover:text-indigo-600">
                      {p.name}
                    </Link>
                    <p className="text-xs text-slate-400">
                      {p.productCode} · Min {p.minStock} / Reorder {p.reorderLevel} {p.unit}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-extrabold tabular-nums text-slate-900">{p.currentStock} {p.unit}</p>
                    <Pill tone={p.currentStock <= 0 ? "rose" : "amber"}>{p.currentStock <= 0 ? "Out of Stock" : "Low Stock"}</Pill>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title="Recent Stock Transactions"
          subtitle="Latest audited inventory movements"
          bodyClass="p-0"
          action={<Link to="/admin/inventory/stock" className="text-xs font-bold text-indigo-600 hover:underline">Full ledger →</Link>}
        >
          {recentTransactions.length === 0 ? (
            <EmptyState icon="activity" title="No stock movements yet" hint="Transactions appear here as soon as stock is received or adjusted." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentTransactions.map((tx) => {
                const tm = TXN_TYPE_META[tx.type] || { label: tx.type, tone: "slate", sign: "" };
                return (
                  <li key={tx.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-800">{tx.product?.name || "Product"}</p>
                      <p className="truncate text-xs text-slate-400">
                        {tx.transactionNumber} · {tx.location?.name || "Store"} · {formatDateTime(tx.occurredAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-extrabold tabular-nums ${tx.direction === "in" ? "text-emerald-600" : "text-rose-600"}`}>
                        {tm.sign}{tx.quantity} {tx.product?.unit || ""}
                      </p>
                      <Pill tone={tm.tone}>{tm.label}</Pill>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      {/* Recent Purchases & Expiry Alerts */}
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card
          title="Recent Purchase Orders"
          subtitle="Latest supplier orders"
          bodyClass="p-0"
          action={<Link to="/admin/inventory/purchases" className="text-xs font-bold text-indigo-600 hover:underline">All POs →</Link>}
        >
          {recentPurchases.length === 0 ? (
            <EmptyState icon="cart" title="No purchase orders yet" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentPurchases.map((po) => {
                const pm = PO_STATUS_META[po.status] || { label: po.status, tone: "slate" };
                return (
                  <li key={po.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <Link to={`/admin/inventory/purchases/${po.id}`} className="text-sm font-bold text-slate-800 hover:text-indigo-600">
                        {po.poNumber}
                      </Link>
                      <p className="truncate text-xs text-slate-400">
                        {po.supplier?.name || "Supplier"} · {formatDate(po.orderDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold tabular-nums text-slate-900">{formatMoney(po.grandTotal)}</p>
                      <Pill tone={pm.tone}>{pm.label}</Pill>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card
          title="Batch Expiry Alerts"
          subtitle="Expired and near-expiry batches"
          bodyClass="p-0"
          action={<Link to="/admin/inventory/expiry" className="text-xs font-bold text-indigo-600 hover:underline">Manage expiry →</Link>}
        >
          {alerts.expired.length === 0 && alerts.nearExpiry.length === 0 ? (
            <EmptyState icon="check" title="No expiry alerts" hint="No batches are expired or expiring in the next 30 days." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {alerts.expired.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 px-5 py-3 bg-rose-50/30">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-800">{b.product?.name}</p>
                    <p className="text-xs text-rose-600">Batch {b.batchNumber} · Expired {formatDate(b.expiryDate)} ({b.daysExpired}d ago)</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold tabular-nums text-slate-800">{b.availableQuantity} {b.product?.unit}</p>
                    <Pill tone="rose">Expired</Pill>
                  </div>
                </li>
              ))}
              {alerts.nearExpiry.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-800">{b.product?.name}</p>
                    <p className="text-xs text-amber-700">Batch {b.batchNumber} · Exp {formatDate(b.expiryDate)} ({b.daysLeft}d left)</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-bold tabular-nums text-slate-800">{b.availableQuantity} {b.product?.unit}</p>
                    <Pill tone="amber">Near Expiry</Pill>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
