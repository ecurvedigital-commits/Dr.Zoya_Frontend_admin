import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { inventoryApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, Dialog, IconButton, Input, PageHeader, Pill, Select, Table } from "../../components/ui";
import { SupplierFormModal } from "../../components/inventory/InventoryModals";
import { useToast } from "../../context/contexts";
import { formatMoney } from "../../utils/format";

const LIMIT = 20;

export default function Suppliers() {
  const navigate = useNavigate();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState(null);
  const [busyDelete, setBusyDelete] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => {
      setQuery(q.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(id);
  }, [q]);

  const { data, error, loading, reload } = useAsync(
    () => inventoryApi.listSuppliers({ q: query || undefined, status, page, limit: LIMIT }),
    [query, status, page],
  );

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  const confirmDelete = async (sup) => {
    setBusyDelete(true);
    try {
      const res = await inventoryApi.deleteSupplier(sup.id);
      toast.success(res.deactivated ? `${sup.name} deactivated (purchase history preserved)` : `${sup.name} deleted`);
      setModal(null);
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
        title="Suppliers"
        subtitle="Manage vendors, GSTIN details, purchase history & outstanding balances"
        actions={<Button icon="plus" onClick={() => setModal({ type: "create" })}>Add Supplier</Button>}
      />

      <Card bodyClass="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search supplier, code, phone, email or GSTIN" className="pl-10" />
          </div>
          <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-auto">
            <option value="all">All Suppliers</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
          <IconButton icon="refresh" title="Refresh" onClick={() => reload()} />
        </div>

        {loading && !data ? (
          <Spinner label="Loading suppliers…" />
        ) : error && !data ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState
            icon="truck"
            title={query || status !== "all" ? "No suppliers match" : "No suppliers yet"}
            hint="Add your clinic's medical and dental product suppliers."
            action={!query && status === "all" && <Button icon="plus" onClick={() => setModal({ type: "create" })}>Add Supplier</Button>}
          />
        ) : (
          <>
            <Table head={["Supplier", "Code", "Contact", "GSTIN", { label: "Orders", className: "text-right" }, { label: "Total Purchased", className: "text-right" }, { label: "Outstanding", className: "text-right" }, "Status", { label: "Actions", className: "text-right" }]}>
              {data.items.map((s) => (
                <tr key={s.id} className="group transition hover:bg-indigo-50/30">
                  <td className="px-4 py-3">
                    <Link to={`/admin/inventory/suppliers/${s.id}`} className="font-bold text-slate-800 group-hover:text-indigo-600">
                      {s.name}
                    </Link>
                    <p className="text-xs text-slate-400">{[s.city, s.state].filter(Boolean).join(", ") || s.address || "—"}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs font-bold text-indigo-700">{s.code}</td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <p className="font-semibold text-slate-700">{s.contactPerson || "—"}</p>
                    <p>{[s.phone, s.email].filter(Boolean).join(" · ") || "—"}</p>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{s.gstin || "—"}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums">{s.totalOrders}</td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-800">{formatMoney(s.totalPurchased)}</td>
                  <td className="px-4 py-3 text-right font-extrabold tabular-nums text-rose-600">
                    {s.outstandingAmount > 0 ? formatMoney(s.outstandingAmount) : <span className="text-emerald-600">₹0</span>}
                  </td>
                  <td className="px-4 py-3"><Pill tone={s.isActive ? "emerald" : "rose"}>{s.isActive ? "Active" : "Inactive"}</Pill></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-0.5">
                      <IconButton icon="eye" title="View details" tone="indigo" onClick={() => navigate(`/admin/inventory/suppliers/${s.id}`)} />
                      <IconButton icon="edit" title="Edit" onClick={() => setModal({ type: "edit", supplier: s })} />
                      <IconButton icon="trash" title="Delete / Deactivate" tone="rose" onClick={() => setModal({ type: "delete", supplier: s })} />
                    </div>
                  </td>
                </tr>
              ))}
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

      {(modal?.type === "create" || modal?.type === "edit") && (
        <SupplierFormModal open supplier={modal.supplier} onClose={() => setModal(null)} onSaved={() => reload({ silent: true })} />
      )}

      {modal?.type === "delete" && (
        <Dialog
          open
          onClose={() => setModal(null)}
          title={`Delete or Deactivate "${modal.supplier.name}"?`}
          icon="trash"
          footer={
            <>
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button variant="danger" loading={busyDelete} onClick={() => confirmDelete(modal.supplier)}>Confirm</Button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            Suppliers with existing purchase orders are safely deactivated to preserve purchase history; otherwise they are permanently removed.
          </p>
        </Dialog>
      )}
    </>
  );
}
