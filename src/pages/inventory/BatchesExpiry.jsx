import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { inventoryApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, IconButton, Input, PageHeader, Pill, Select, Table } from "../../components/ui";
import { useToast } from "../../context/contexts";
import { formatDate, formatMoney } from "../../utils/format";
import { BATCH_STATE_META } from "../../utils/inventory";

export default function BatchesExpiry({ initialTab = "batches" }) {
  const toast = useToast();
  const [tab, setTab] = useState(initialTab);
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [nearDays, setNearDays] = useState("30");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setQuery(q.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(id);
  }, [q]);

  const { data: batchData, error: batchErr, loading: batchLoad, reload: reloadBatches } = useAsync(
    () => inventoryApi.listBatches({ q: query || undefined, status, nearDays, page, limit: 25 }),
    [query, status, nearDays, page],
  );

  const { data: expiryData, error: expiryErr, loading: expiryLoad, reload: reloadExpiry } = useAsync(
    () => inventoryApi.expiryAlerts({ days: nearDays }),
    [nearDays],
  );

  const toggleQuarantine = async (batch) => {
    const next = batch.status === "quarantined" ? "active" : "quarantined";
    try {
      await inventoryApi.updateBatchStatus(batch.id, { status: next });
      toast.success(next === "quarantined" ? `Batch ${batch.batchNumber} quarantined` : `Batch ${batch.batchNumber} reactivated`);
      reloadBatches({ silent: true });
      reloadExpiry({ silent: true });
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <PageHeader
        title="Batch & Expiry Management"
        subtitle="Track batch numbers, manufacturing/expiry dates, FEFO priority & quarantine status"
        actions={
          <Select value={nearDays} onChange={(e) => setNearDays(e.target.value)} className="w-auto">
            <option value="15">Near Expiry: 15 days</option>
            <option value="30">Near Expiry: 30 days</option>
            <option value="60">Near Expiry: 60 days</option>
            <option value="90">Near Expiry: 90 days</option>
          </Select>
        }
      />

      <div className="mb-5 inline-flex rounded-2xl bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => setTab("batches")}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === "batches" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Icon name="layers" className="h-3.5 w-3.5" /> All Batches
        </button>
        <button
          type="button"
          onClick={() => setTab("expiry")}
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
            tab === "expiry" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Icon name="clock" className="h-3.5 w-3.5" /> Expiry Alerts
          {expiryData && (expiryData.expiredCount + expiryData.nearExpiryCount > 0) && (
            <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] text-white">
              {expiryData.expiredCount + expiryData.nearExpiryCount}
            </span>
          )}
        </button>
      </div>

      {tab === "batches" && (
        <Card bodyClass="p-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
            <div className="relative min-w-[220px] flex-1">
              <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search batch number or product" className="pl-10" />
            </div>
            <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-auto">
              <option value="all">All Batches</option>
              <option value="active">Active (Available)</option>
              <option value="near_expiry">Near Expiry</option>
              <option value="expired">Expired</option>
              <option value="depleted">Depleted</option>
              <option value="quarantined">Quarantined</option>
            </Select>
            <IconButton icon="refresh" title="Refresh" onClick={() => reloadBatches()} />
          </div>

          {batchLoad && !batchData ? (
            <Spinner label="Loading batches…" />
          ) : batchErr && !batchData ? (
            <ErrorState message={batchErr.message} onRetry={reloadBatches} />
          ) : batchData.items.length === 0 ? (
            <EmptyState icon="layers" title="No batches found" hint="Receive batch-tracked products to see batch records here." />
          ) : (
            <Table head={["Batch #", "Product", "Location", "Mfg Date", "Expiry Date", { label: "Initial", className: "text-right" }, { label: "Available", className: "text-right" }, "Status", { label: "Action", className: "text-right" }]}>
              {batchData.items.map((b) => {
                const bm = BATCH_STATE_META[b.expiryState] || { label: b.expiryState, tone: "slate" };
                return (
                  <tr key={b.id} className="transition hover:bg-indigo-50/30">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-indigo-700">{b.batchNumber}</td>
                    <td className="px-4 py-3">
                      <Link to={`/admin/inventory/products/${b.product?.id}`} className="font-bold text-slate-800 hover:text-indigo-600">{b.product?.name}</Link>
                      <p className="font-mono text-xs text-slate-400">{b.product?.productCode}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{b.location?.name || "—"}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">{formatDate(b.manufacturingDate)}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                      {formatDate(b.expiryDate)}
                      {b.daysLeft != null && b.availableQuantity > 0 && (
                        <span className={`ml-1.5 text-[11px] ${b.daysLeft < 0 ? "text-rose-600" : b.daysLeft <= Number(nearDays) ? "text-amber-600" : "text-slate-400"}`}>
                          ({b.daysLeft < 0 ? `${Math.abs(b.daysLeft)}d ago` : `${b.daysLeft}d`})
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-500">{b.initialQuantity}</td>
                    <td className="px-4 py-3 text-right font-extrabold tabular-nums text-slate-900">{b.availableQuantity} {b.product?.unit}</td>
                    <td className="px-4 py-3"><Pill tone={bm.tone}>{bm.label}</Pill></td>
                    <td className="px-4 py-3 text-right">
                      {b.availableQuantity > 0 && (
                        <Button size="sm" variant="secondary" onClick={() => toggleQuarantine(b)}>
                          {b.status === "quarantined" ? "Release" : "Quarantine"}
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </Table>
          )}
        </Card>
      )}

      {tab === "expiry" && (
        <div className="space-y-6">
          {expiryLoad && !expiryData ? (
            <Spinner label="Checking expiry alerts…" />
          ) : expiryErr && !expiryData ? (
            <ErrorState message={expiryErr.message} onRetry={reloadExpiry} />
          ) : (
            <>
              <Card title={`Expired Batches (${expiryData.expiredCount})`} subtitle="Blocked from FEFO auto-dispensing · quarantine or write off via adjustment" bodyClass="p-0">
                {expiryData.expired.length === 0 ? (
                  <EmptyState icon="check" title="No expired batches on hand" />
                ) : (
                  <Table head={["Batch #", "Product", "Location", "Expired On", "Days Overdue", { label: "Available", className: "text-right" }, { label: "Value at Risk", className: "text-right" }]}>
                    {expiryData.expired.map((b) => (
                      <tr key={b.id} className="bg-rose-50/30">
                        <td className="px-4 py-3 font-mono text-xs font-bold text-rose-700">{b.batchNumber}</td>
                        <td className="px-4 py-3 font-bold text-slate-800">{b.product?.name}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">{b.location?.name}</td>
                        <td className="px-4 py-3 text-xs font-bold text-rose-600">{formatDate(b.expiryDate)}</td>
                        <td className="px-4 py-3 text-xs font-bold text-rose-600">{b.daysExpired} days</td>
                        <td className="px-4 py-3 text-right font-extrabold tabular-nums">{b.availableQuantity} {b.product?.unit}</td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums text-rose-700">{formatMoney(b.stockValue)}</td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Card>

              <Card title={`Near Expiry (${expiryData.nearExpiryCount})`} subtitle={`Expiring within ${expiryData.nearDays} days (prioritized first by FEFO)`} bodyClass="p-0">
                {expiryData.nearExpiry.length === 0 ? (
                  <EmptyState icon="check" title="No near-expiry batches" />
                ) : (
                  <Table head={["Batch #", "Product", "Location", "Expiry Date", "Days Left", { label: "Available", className: "text-right" }, { label: "Stock Value", className: "text-right" }]}>
                    {expiryData.nearExpiry.map((b) => (
                      <tr key={b.id}>
                        <td className="px-4 py-3 font-mono text-xs font-bold text-amber-700">{b.batchNumber}</td>
                        <td className="px-4 py-3 font-bold text-slate-800">{b.product?.name}</td>
                        <td className="px-4 py-3 text-xs text-slate-600">{b.location?.name}</td>
                        <td className="px-4 py-3 text-xs font-bold text-amber-700">{formatDate(b.expiryDate)}</td>
                        <td className="px-4 py-3"><Pill tone="amber">{b.daysLeft} days</Pill></td>
                        <td className="px-4 py-3 text-right font-extrabold tabular-nums">{b.availableQuantity} {b.product?.unit}</td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums">{formatMoney(b.stockValue)}</td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Card>
            </>
          )}
        </div>
      )}
    </>
  );
}
