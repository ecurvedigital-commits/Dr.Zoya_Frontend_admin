import { useEffect, useState } from "react";
import { inventoryApi } from "../../api/services";
import useAsync from "../../hooks/useAsync";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import { Button, Card, Dialog, IconButton, Input, PageHeader, Pill, Table } from "../../components/ui";
import { CategoryFormModal } from "../../components/inventory/InventoryModals";
import { useToast } from "../../context/contexts";
import { formatMoney } from "../../utils/format";

export default function Categories() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [modal, setModal] = useState(null);
  const [busyDelete, setBusyDelete] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setQuery(q.trim()), 300);
    return () => window.clearTimeout(id);
  }, [q]);

  const { data, error, loading, reload } = useAsync(
    () => inventoryApi.listCategories({ q: query || undefined }),
    [query],
  );

  const categories = data?.items || [];

  const confirmDelete = async (cat) => {
    setBusyDelete(true);
    try {
      await inventoryApi.deleteCategory(cat.id);
      toast.success(`Category "${cat.name}" deleted`);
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
        title="Categories"
        subtitle="Organize clinic products and view category-wise product counts & stock value"
        actions={
          <Button icon="plus" onClick={() => setModal({ type: "create" })}>
            Add Category
          </Button>
        }
      />

      <Card bodyClass="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-[220px] flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search categories…" className="pl-10" />
          </div>
          <IconButton icon="refresh" title="Refresh" onClick={() => reload()} />
        </div>

        {loading && !data ? (
          <Spinner label="Loading categories…" />
        ) : error && !data ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : categories.length === 0 ? (
          <EmptyState
            icon="tag"
            title={query ? "No matching categories" : "No categories yet"}
            hint="Create categories like Skincare, Dental Consumables, Injectables, or Equipment."
            action={!query && <Button icon="plus" onClick={() => setModal({ type: "create" })}>Add Category</Button>}
          />
        ) : (
          <Table head={["Category", "Parent", "Description", { label: "Products", className: "text-right" }, { label: "Stock Units", className: "text-right" }, { label: "Stock Value", className: "text-right" }, "Status", { label: "Actions", className: "text-right" }]}>
            {categories.map((c) => (
              <tr key={c.id} className="transition hover:bg-indigo-50/30">
                <td className="px-4 py-3 font-bold text-slate-800">{c.name}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{c.parent?.name || "—"}</td>
                <td className="px-4 py-3 text-xs text-slate-500 max-w-xs truncate">{c.description || "—"}</td>
                <td className="px-4 py-3 text-right font-bold tabular-nums text-indigo-700">{c.productCount}</td>
                <td className="px-4 py-3 text-right tabular-nums text-slate-700">{c.totalStock}</td>
                <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-800">{formatMoney(c.stockValue)}</td>
                <td className="px-4 py-3"><Pill tone={c.isActive ? "emerald" : "rose"}>{c.isActive ? "Active" : "Inactive"}</Pill></td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-0.5">
                    <IconButton icon="edit" title="Edit" onClick={() => setModal({ type: "edit", category: c })} />
                    <IconButton icon="trash" title="Delete" tone="rose" onClick={() => setModal({ type: "delete", category: c })} />
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {(modal?.type === "create" || modal?.type === "edit") && (
        <CategoryFormModal
          open
          category={modal.category}
          categories={categories}
          onClose={() => setModal(null)}
          onSaved={() => reload({ silent: true })}
        />
      )}

      {modal?.type === "delete" && (
        <Dialog
          open
          onClose={() => setModal(null)}
          title={`Delete "${modal.category.name}"?`}
          icon="trash"
          footer={
            <>
              <Button variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button variant="danger" loading={busyDelete} onClick={() => confirmDelete(modal.category)}>Delete</Button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            Categories with linked products cannot be deleted until products are reassigned.
          </p>
        </Dialog>
      )}
    </>
  );
}
