import { useEffect, useState } from "react";
import { BASE_URL } from "../../api/config";
import { financeApi } from "../../api/services";

const API_ORIGIN = BASE_URL.replace(/\/api\/v\d+\/?$/, "");
const receiptHref = (rel) => (!rel ? "" : rel.startsWith("http") ? rel : `${API_ORIGIN}${rel}`);
import useAsync from "../../hooks/useAsync";
import StatCard from "../../components/StatCard";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import {
  Button,
  Card,
  Dialog,
  Field,
  FormError,
  IconButton,
  Input,
  PageHeader,
  Pill,
  Select,
  Table,
  Textarea,
} from "../../components/ui";
import { useAuth, useToast } from "../../context/contexts";
import { clinicDateKey, formatDate, formatDateTime, formatMoney } from "../../utils/format";
import { exportCsvFile } from "../../utils/inventory";

const LIMIT = 25;

const PAY_METHOD_META = {
  cash: { label: "Cash", tone: "emerald" },
  upi: { label: "UPI", tone: "indigo" },
  bank_transfer: { label: "Bank Transfer", tone: "sky" },
  card: { label: "Card", tone: "amber" },
};

const DEFAULT_CATEGORIES = [
  "Rent",
  "Electricity & Utilities",
  "Equipment & Maintenance",
  "Lab & Doctor Fees",
  "Marketing",
  "Housekeeping",
  "Stationery & Supplies",
  "Staff Welfare",
  "Miscellaneous",
];

function ExpenseModal({ expense, categories, onClose, onSaved }) {
  const toast = useToast();
  const { branches = [], activeBranchId = "all" } = useAuth();
  const activeBranches = branches.filter((b) => b.isActive !== false);
  const isEdit = Boolean(expense);
  const [branchId, setBranchId] = useState(
    expense?.branch?.id ||
      (activeBranchId !== "all" ? activeBranchId : "") ||
      activeBranches.find((b) => b.isDefault)?.id ||
      activeBranches[0]?.id ||
      "",
  );
  const [title, setTitle] = useState(expense?.title || "");
  const [category, setCategory] = useState(expense?.category || categories[0] || "Miscellaneous");
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [expenseDate, setExpenseDate] = useState(expense?.expenseDate || clinicDateKey());
  const [paymentMethod, setPaymentMethod] = useState(expense?.paymentMethod || "cash");
  const [paidTo, setPaidTo] = useState(expense?.paidTo || "");
  const [referenceNumber, setReferenceNumber] = useState(expense?.referenceNumber || "");
  const [notes, setNotes] = useState(expense?.notes || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!title.trim()) {
      setError("Expense title is required.");
      return;
    }
    const amt = Number(amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      setError("Amount must be greater than 0.");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...(!isEdit && branchId ? { branchId } : {}),
        title: title.trim(),
        category,
        amount: amt,
        expenseDate,
        paymentMethod,
        paidTo: paidTo.trim() || undefined,
        referenceNumber: referenceNumber.trim() || undefined,
        notes: notes.trim() || undefined,
      };
      if (isEdit) {
        await financeApi.updateExpense(expense.id, payload);
        toast.success("Expense updated");
      } else {
        await financeApi.createExpense(payload);
        toast.success("Expense recorded");
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={isEdit ? `Edit Expense · ${expense.expenseNumber}` : "Record Clinic Expense"}
      subtitle="Log rent, electricity, lab charges, equipment repair, or other operating costs"
      icon="wallet"
      maxWidth="max-w-lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="clinic-expense-form" icon="check" loading={saving}>
            {isEdit ? "Update Expense" : "Save Expense"}
          </Button>
        </>
      }
    >
      <form id="clinic-expense-form" onSubmit={handleSubmit} className="space-y-4">
        <FormError error={error} />
        {!isEdit && activeBranches.length > 1 && (
          <Field label="Clinic Branch" required>
            <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              {activeBranches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Expense Title" required>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Clinic Rent - December, Electricity Bill"
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Category" required>
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Amount (₹)" required>
            <Input
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Expense Date" required>
            <Input type="date" value={expenseDate} onChange={(e) => setExpenseDate(e.target.value)} />
          </Field>
          <Field label="Payment Method">
            <Select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="bank_transfer">Bank Transfer</option>
              <option value="card">Card</option>
            </Select>
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Paid To / Vendor">
            <Input value={paidTo} onChange={(e) => setPaidTo(e.target.value)} placeholder="Payee name" />
          </Field>
          <Field label="Bill / Ref #">
            <Input value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} placeholder="Invoice or UTR" />
          </Field>
        </div>
        <Field label="Notes">
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional details..." />
        </Field>
      </form>
    </Dialog>
  );
}

export default function Expenses() {
  const toast = useToast();
  const [tab, setTab] = useState("clinic"); // clinic | claims
  const [claimStatus, setClaimStatus] = useState("all");
  const [reviewClaimTarget, setReviewClaimTarget] = useState(null);
  const [receiptPreview, setReceiptPreview] = useState(null);

  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const [modalExpense, setModalExpense] = useState(null); // null | {} (create) | expense (edit)
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => {
      setSearch(q);
      setPage(1);
    }, 250);
    return () => clearTimeout(id);
  }, [q]);

  const { data, loading, error, reload } = useAsync(
    () =>
      financeApi.listExpenses({
        q: search || undefined,
        category: category || undefined,
        paymentMethod,
        from: from || undefined,
        to: to || undefined,
        page,
        limit: LIMIT,
      }),
    [search, category, paymentMethod, from, to, page],
  );

  const {
    data: claimsData,
    loading: loadingClaims,
    error: claimsError,
    reload: reloadClaims,
  } = useAsync(() => financeApi.listClaims({ status: claimStatus }), [claimStatus]);

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await financeApi.deleteExpense(confirmDelete.id);
      toast.success(`Deleted ${confirmDelete.expenseNumber}`);
      setConfirmDelete(null);
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const exportCsv = () => {
    const items = data?.items || [];
    if (!items.length) return;
    exportCsvFile(
      `clinic-expenses-${clinicDateKey()}.csv`,
      ["Expense #", "Date", "Title", "Category", "Paid To", "Payment Method", "Ref #", "Amount", "Recorded By", "Notes"],
      items.map((e) => [
        e.expenseNumber,
        e.expenseDate,
        e.title,
        e.category,
        e.paidTo || "",
        e.paymentMethod,
        e.referenceNumber || "",
        e.amount,
        e.recordedBy?.name || "",
        e.notes || "",
      ]),
    );
  };

  const categories = data?.categories?.length ? data.categories : DEFAULT_CATEGORIES;
  const items = data?.items || [];
  const totalPages = Math.max(1, Math.ceil((data?.total || 0) / LIMIT));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Finance"
        title="Clinic Expenses"
        subtitle="Track clinic overheads such as rent, electricity, lab fees, equipment maintenance, and miscellaneous costs."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon="download" onClick={exportCsv} disabled={!items.length}>
              Export CSV
            </Button>
            <Button icon="plus" onClick={() => setModalExpense({})}>
              Add Expense
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { id: "clinic", label: "Clinic Expenses", count: data?.total ?? 0, icon: "wallet" },
          { id: "claims", label: "Staff Expense Claims", count: claimsData?.counts?.pending ?? 0, highlight: (claimsData?.counts?.pending ?? 0) > 0, icon: "users" },
        ].map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-xs font-extrabold transition ${
                active
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              <Icon name={t.icon} className="h-4 w-4" />
              <span>{t.label}</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  active ? "bg-white/20 text-white" : t.highlight ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"
                }`}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {tab === "claims" ? (
        <StaffClaimsSection
          data={claimsData}
          loading={loadingClaims}
          error={claimsError}
          status={claimStatus}
          onStatusChange={setClaimStatus}
          onReload={() => reloadClaims()}
          onReview={setReviewClaimTarget}
          onViewReceipt={setReceiptPreview}
        />
      ) : (
        <>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Filtered Total Expenses"
          value={data?.totalAmount ?? 0}
          prefix="₹"
          icon="wallet"
          tone="rose"
          hint={`${data?.total ?? 0} expense entries`}
        />
        <StatCard
          label="Expense Categories"
          value={categories.length}
          icon="tag"
          tone="indigo"
          hint="Operating cost heads"
        />
        <StatCard
          label="Page Entries"
          value={items.length}
          icon="fileText"
          tone="slate"
          hint={from || to ? `${from || "Start"} to ${to || "Today"}` : "All dates"}
        />
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              className="pl-9"
              placeholder="Search title, payee, bill ref, #..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select
            className="w-auto"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
          <Select
            className="w-auto"
            value={paymentMethod}
            onChange={(e) => {
              setPaymentMethod(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Payment Methods</option>
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="bank_transfer">Bank Transfer</option>
            <option value="card">Card</option>
          </Select>
          <Input
            type="date"
            title="From date"
            className="w-auto"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
          <Input
            type="date"
            title="To date"
            className="w-auto"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
          {(q || category || paymentMethod !== "all" || from || to) && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setQ("");
                setSearch("");
                setCategory("");
                setPaymentMethod("all");
                setFrom("");
                setTo("");
                setPage(1);
              }}
            >
              Reset
            </Button>
          )}
        </div>

        {loading && !data ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : error ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : !items.length ? (
          <EmptyState
            icon="wallet"
            title="No clinic expenses recorded"
            body="Add rent, electricity bills, lab fees, or other clinic overheads to include them in your Profit & Loss statement."
          />
        ) : (
          <>
            <Table
              head={[
                "Expense #",
                "Date",
                "Title & Payee",
                "Category",
                "Method",
                { label: "Amount", className: "text-right" },
                "Recorded By",
                { label: "Actions", className: "text-right" },
              ]}
            >
              {items.map((exp) => {
                const pm = PAY_METHOD_META[exp.paymentMethod] || { label: exp.paymentMethod, tone: "slate" };
                return (
                  <tr key={exp.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs font-extrabold text-indigo-700">
                      <p>{exp.expenseNumber}</p>
                      {exp.sourceClaimNumber && (
                        <p className="mt-0.5 text-[10px] font-bold text-sky-700">{exp.sourceClaimNumber}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      <p className="font-semibold text-slate-800">Spent: {formatDate(exp.expenseDate)}</p>
                      {exp.approvedAt && (
                        <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                          Approved: {formatDateTime(exp.approvedAt)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800">{exp.title}</p>
                      <p className="text-xs text-slate-400">
                        {[exp.paidTo, exp.referenceNumber ? `Ref: ${exp.referenceNumber}` : null].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Pill tone="indigo">{exp.category}</Pill>
                    </td>
                    <td className="px-4 py-3">
                      <Pill tone={pm.tone}>{pm.label}</Pill>
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold tabular-nums text-rose-700">
                      {formatMoney(exp.amount)}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      <p>{exp.recordedBy?.name || "—"}</p>
                      {exp.approvedByName && (
                        <p className="mt-0.5 text-[11px] text-slate-400">Approved by {exp.approvedByName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <IconButton icon="edit" title="Edit expense" onClick={() => setModalExpense(exp)} />
                        <IconButton icon="trash" title="Delete expense" tone="rose" onClick={() => setConfirmDelete(exp)} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </Table>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>
                Page {page} of {totalPages} · {data.total} item{data.total === 1 ? "" : "s"}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>

      {modalExpense !== null && (
        <ExpenseModal
          expense={modalExpense.id ? modalExpense : null}
          categories={categories}
          onClose={() => setModalExpense(null)}
          onSaved={() => reload({ silent: true })}
        />
      )}

      {confirmDelete && (
        <Dialog
          open
          onClose={() => setConfirmDelete(null)}
          title="Delete Expense Entry"
          subtitle={`Are you sure you want to delete ${confirmDelete.expenseNumber} (${confirmDelete.title})?`}
          icon="trash"
          maxWidth="max-w-md"
          footer={
            <>
              <Button variant="secondary" onClick={() => setConfirmDelete(null)}>
                Cancel
              </Button>
              <Button variant="danger" loading={deleting} onClick={handleDelete}>
                Delete Expense
              </Button>
            </>
          }
        >
          <p className="text-sm text-slate-600">
            This removes <b>{formatMoney(confirmDelete.amount)}</b> from your clinic expenses and recalculates Profit & Loss totals.
          </p>
        </Dialog>
      )}
        </>
      )}

      {reviewClaimTarget && (
        <ReviewClaimModal
          claim={reviewClaimTarget}
          onClose={() => setReviewClaimTarget(null)}
          onReviewed={() => {
            setReviewClaimTarget(null);
            reloadClaims({ silent: true });
            reload({ silent: true });
          }}
        />
      )}

      {receiptPreview && (
        <Dialog
          open
          onClose={() => setReceiptPreview(null)}
          title={`Bill Receipt · ${receiptPreview.claimNumber}`}
          subtitle={`${receiptPreview.employee?.name} · ${formatMoney(receiptPreview.amount)}`}
          icon="fileText"
          maxWidth="max-w-2xl"
          footer={<Button variant="secondary" onClick={() => setReceiptPreview(null)}>Close</Button>}
        >
          {receiptPreview.receiptMimeType === "application/pdf" ? (
            <div className="space-y-3 text-center">
              <p className="text-xs text-slate-600">PDF receipt uploaded by employee.</p>
              <a
                href={receiptHref(receiptPreview.receiptUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-indigo-700"
              >
                Open PDF Receipt in New Tab
              </a>
            </div>
          ) : (
            <img
              src={receiptHref(receiptPreview.receiptUrl)}
              alt="Claim receipt"
              className="max-h-[68vh] w-full rounded-2xl border border-slate-200 object-contain bg-slate-950"
            />
          )}
        </Dialog>
      )}
    </div>
  );
}

const CLAIM_STATUS_META = {
  pending: { label: "Pending Review", tone: "amber" },
  approved_salary: { label: "Added to Salary", tone: "indigo" },
  paid_direct: { label: "Paid Directly", tone: "emerald" },
  approved_clinic: { label: "Added to Clinic Expenses", tone: "sky" },
  rejected: { label: "Rejected", tone: "rose" },
};

function StaffClaimsSection({ data, loading, error, status, onStatusChange, onReload, onReview, onViewReceipt }) {
  const counts = data?.counts || { pending: 0, approved_salary: 0, paid_direct: 0, approved_clinic: 0, rejected: 0, pendingAmount: 0 };
  const items = data?.items || [];

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Pending Review" value={counts.pending} icon="clock" tone={counts.pending > 0 ? "amber" : "slate"} hint={`Total ${formatMoney(counts.pendingAmount)}`} />
        <StatCard label="Clinic Expenses" value={counts.approved_clinic || 0} icon="building" tone="sky" hint="Paid via Clinic Money" />
        <StatCard label="Added to Salary" value={counts.approved_salary} icon="wallet" tone="indigo" />
        <StatCard label="Paid Directly" value={counts.paid_direct} icon="check" tone="emerald" />
        <StatCard label="Rejected" value={counts.rejected} icon="x" tone="rose" />
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {[
              ["all", "All Claims"],
              ["pending", `Pending (${counts.pending})`],
              ["approved_clinic", "Clinic Expenses"],
              ["approved_salary", "Added to Salary"],
              ["paid_direct", "Paid Directly"],
              ["rejected", "Rejected"],
            ].map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => onStatusChange(val)}
                className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  status === val ? "bg-indigo-600 text-white" : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
          <Button size="sm" variant="secondary" icon="refresh" loading={loading} onClick={onReload}>Refresh</Button>
        </div>

        {loading && !data ? (
          <div className="flex justify-center py-12"><Spinner /></div>
        ) : error ? (
          <ErrorState message={error.message} onRetry={onReload} />
        ) : !items.length ? (
          <EmptyState icon="wallet" title="No staff expense claims" body="Staff expense claims and clinic-funded expense requests appear here for Admin approval." />
        ) : (
          <Table head={["Claim #", "Employee", "Expense Details", "Receipt", "Amount", "Settlement / Dates", { label: "Action", className: "text-right" }]}>
            {items.map((c) => {
              const st = CLAIM_STATUS_META[c.status] || CLAIM_STATUS_META.pending;
              return (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 text-xs">
                    <p className="font-mono font-extrabold text-indigo-700">{c.claimNumber}</p>
                    <p className="font-semibold text-slate-600">Spent: {formatDate(c.expenseDate)}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="font-bold text-slate-800">{c.employee?.name}</p>
                    <p className="text-slate-400">{[c.employee?.employeeId, c.branch?.name].filter(Boolean).join(" · ")}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-bold text-slate-800">{c.title}</p>
                      {c.paymentSource === "clinic_money" ? (
                        <Pill tone="sky">Clinic Money{c.clinicPaymentMethod ? ` · ${c.clinicPaymentMethod.toUpperCase()}` : ""}</Pill>
                      ) : (
                        <Pill tone="slate">Paid by Staff</Pill>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">
                      {c.category} {c.notes ? `· ${c.notes}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {c.receiptUrl ? (
                      <button
                        type="button"
                        onClick={() => onViewReceipt(c)}
                        className="cursor-pointer rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                      >
                        View Bill
                      </button>
                    ) : (
                      <span className="text-slate-400">No bill</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-extrabold tabular-nums text-slate-900">{formatMoney(c.amount)}</td>
                  <td className="px-4 py-3 text-xs">
                    <Pill tone={st.tone}>{st.label}</Pill>
                    {c.reviewedAt && (
                      <p className="mt-1 text-[11px] font-semibold text-slate-600">
                        {c.status === "rejected" ? "Rejected" : "Approved"}: {formatDateTime(c.reviewedAt)}
                      </p>
                    )}
                    {c.status === "approved_salary" && (
                      <p className="mt-0.5 text-[11px] text-indigo-700 font-semibold">
                        Payroll {c.payrollYear}-{String(c.payrollMonth).padStart(2, "0")}
                      </p>
                    )}
                    {c.status === "paid_direct" && (
                      <p className="mt-0.5 text-[11px] text-emerald-700 font-semibold">
                        {(c.directPaymentMethod || "cash").toUpperCase()} · {formatDate(c.directPaidDate)}
                      </p>
                    )}
                    {c.status === "approved_clinic" && (
                      <p className="mt-0.5 text-[11px] text-sky-700 font-semibold">
                        {(c.clinicPaymentMethod || "cash").toUpperCase()} · Added to Clinic Expenses
                      </p>
                    )}
                    {c.status === "rejected" && c.reviewNote && (
                      <p className="mt-0.5 text-[11px] text-rose-600">{c.reviewNote}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {c.status === "pending" ? (
                      <Button size="sm" onClick={() => onReview(c)}>Review / Pay</Button>
                    ) : (
                      <span className="text-xs text-slate-400">{c.reviewedByName || "Reviewed"}</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </div>
  );
}

function ReviewClaimModal({ claim, onClose, onReviewed }) {
  const toast = useToast();
  const initialAction = claim?.paymentSource === "clinic_money" ? "approve_clinic" : "approve_salary";
  const [action, setAction] = useState(initialAction); // approve_clinic | approve_salary | pay_direct | reject
  const [clinicMethod, setClinicMethod] = useState(claim?.clinicPaymentMethod || "cash");
  const [salaryMonth, setSalaryMonth] = useState(() => clinicDateKey().slice(0, 7));
  const [directMethod, setDirectMethod] = useState("cash");
  const [directPaidDate, setDirectPaidDate] = useState(() => clinicDateKey());
  const [directRef, setDirectRef] = useState("");
  const [reviewNote, setReviewNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isSwitchingSource =
    (claim?.paymentSource === "clinic_money" && (action === "approve_salary" || action === "pay_direct")) ||
    (claim?.paymentSource !== "clinic_money" && action === "approve_clinic");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (action === "reject" && !reviewNote.trim()) {
      return setError("Please enter a rejection reason.");
    }
    const [py, pm] = salaryMonth.split("-").map(Number);

    setSaving(true);
    try {
      await financeApi.reviewClaim(claim.id, {
        action,
        ...(action === "approve_clinic" ? { clinicPaymentMethod: clinicMethod } : {}),
        ...(action === "approve_salary" ? { payrollYear: py, payrollMonth: pm } : {}),
        ...(action === "pay_direct"
          ? { directPaymentMethod: directMethod, directPaidDate, directReferenceNumber: directRef.trim() || undefined }
          : {}),
        reviewNote: reviewNote.trim() || undefined,
      });
      toast.success(
        action === "approve_clinic"
          ? `Approved & added ${formatMoney(claim.amount)} to Clinic Expenses (No salary impact)`
          : action === "approve_salary"
            ? `Approved & added ${formatMoney(claim.amount)} to ${salaryMonth} Payroll`
            : action === "pay_direct"
              ? `Settled ${formatMoney(claim.amount)} directly & logged to Clinic Expenses`
              : `Rejected ${claim.claimNumber}`,
      );
      onReviewed();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Review Expense · ${claim.claimNumber}`}
      subtitle={`${claim.employee?.name} · ${claim.title} · ${formatMoney(claim.amount)}`}
      icon="wallet"
      maxWidth="max-w-lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button
            type="submit"
            form="review-claim-form"
            variant={action === "reject" ? "danger" : "success"}
            icon="check"
            loading={saving}
          >
            {action === "approve_clinic"
              ? "Approve & Add to Clinic Expenses"
              : action === "approve_salary"
                ? "Add to Monthly Salary"
                : action === "pay_direct"
                  ? "Mark Paid Directly"
                  : "Reject Claim"}
          </Button>
        </>
      }
    >
      <form id="review-claim-form" onSubmit={handleSubmit} className="space-y-4">
        <FormError error={error} />

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
          <div>
            <span className="text-slate-500">Submitted As: </span>
            <b className={claim.paymentSource === "clinic_money" ? "text-sky-700" : "text-slate-800"}>
              {claim.paymentSource === "clinic_money"
                ? `Clinic Money (${(claim.clinicPaymentMethod || "cash").toUpperCase()})`
                : "Paid by Staff (Personal Pocket)"}
            </b>
          </div>
          <span className="font-semibold text-slate-600">Spent: {formatDate(claim.expenseDate)}</span>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { id: "approve_clinic", label: "Clinic Expense" },
            { id: "approve_salary", label: "Add to Salary" },
            { id: "pay_direct", label: "Pay Directly" },
            { id: "reject", label: "Reject" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setAction(opt.id)}
              className={`cursor-pointer rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                action === opt.id
                  ? opt.id === "reject"
                    ? "border-rose-500 bg-rose-50 text-rose-700"
                    : opt.id === "approve_clinic"
                      ? "border-sky-500 bg-sky-50 text-sky-700"
                      : "border-indigo-500 bg-indigo-50 text-indigo-700"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {isSwitchingSource && (
          <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
            Note: You are switching the payment source from the employee&apos;s selection. Approval will update this entry cleanly.
          </p>
        )}

        {action === "approve_clinic" && (
          <div className="rounded-2xl border border-sky-200 bg-sky-50/60 p-3.5 space-y-2.5 text-xs">
            <p className="font-bold text-sky-900">
              Adds directly to Clinic Expenses (₹0 added to Employee Salary).
            </p>
            <Field label="Clinic Payment Method *">
              <Select value={clinicMethod} onChange={(e) => setClinicMethod(e.target.value)}>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="card">Card</option>
              </Select>
            </Field>
            <p className="text-[11px] text-sky-800">
              Records both <b>Spent Date ({formatDate(claim.expenseDate)})</b> and <b>Approval Date (Today)</b>.
            </p>
          </div>
        )}

        {action === "approve_salary" && (
          <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-3.5 space-y-2">
            <Field label="Target Payroll Month *" hint="Added into employee's Earned Salary + Net Payable for this open month">
              <Input type="month" value={salaryMonth} onChange={(e) => setSalaryMonth(e.target.value)} required />
            </Field>
          </div>
        )}

        {action === "pay_direct" && (
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-3.5 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Payment Method *">
                <Select value={directMethod} onChange={(e) => setDirectMethod(e.target.value)}>
                  <option value="cash">Cash</option>
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="card">Card</option>
                </Select>
              </Field>
              <Field label="Paid Date *">
                <Input type="date" value={directPaidDate} onChange={(e) => setDirectPaidDate(e.target.value)} required />
              </Field>
            </div>
            <Field label="UTR / Voucher Ref (optional)">
              <Input value={directRef} onChange={(e) => setDirectRef(e.target.value)} placeholder="Optional ref #" />
            </Field>
          </div>
        )}

        <Field label={action === "reject" ? "Rejection Reason *" : "Approval Note (optional)"}>
          <Textarea
            rows={2}
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder={action === "reject" ? "Why is this claim rejected?" : "Optional note for employee..."}
            required={action === "reject"}
          />
        </Field>
      </form>
    </Dialog>
  );
}
