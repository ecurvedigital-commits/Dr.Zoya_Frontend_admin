import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { branchesApi } from "../api/services";
import useAsync from "../hooks/useAsync";
import { EmptyState, ErrorState, Spinner } from "../components/Loader";
import { Button, Card, Dialog, Field, FormError, IconButton, Input, PageHeader, Pill, Table } from "../components/ui";
import { useAuth, useToast } from "../context/contexts";
import { fieldErrors } from "../utils/format";

const UPI_RE = /^[A-Za-z0-9._-]+@[A-Za-z0-9.-]+$/;

function BranchFormModal({ open, branch, defaultClinicUpiId, onClose, onSaved }) {
  const isEdit = Boolean(branch);
  const toast = useToast();
  const [form, setForm] = useState({
    name: branch?.name || "",
    code: branch?.code || "",
    city: branch?.city || "",
    phone: branch?.phone || "",
    address: branch?.address || "",
    upiId: branch?.upiId || "",
    upiMerchantName: branch?.upiMerchantName || "",
    isDefault: Boolean(branch?.isDefault),
  });
  const [qrPreview, setQrPreview] = useState("");
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const previewUpi = form.upiId.trim() || defaultClinicUpiId || "";
  const previewName = form.upiMerchantName.trim() || form.name.trim() || "DNA Skin & Dental Clinic";
  const isValidPreviewUpi = Boolean(previewUpi && UPI_RE.test(previewUpi));

  useEffect(() => {
    if (!isValidPreviewUpi) return;
    let cancelled = false;
    const uri = `upi://pay?pa=${encodeURIComponent(previewUpi)}&pn=${encodeURIComponent(previewName)}&am=100.00&cu=INR`;
    QRCode.toDataURL(uri, { width: 150, margin: 1 })
      .then((url) => {
        if (!cancelled) setQrPreview(url);
      })
      .catch(() => {
        if (!cancelled) setQrPreview("");
      });
    return () => {
      cancelled = true;
    };
  }, [isValidPreviewUpi, previewUpi, previewName]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (ev) => {
    ev.preventDefault();
    const v = {};
    if (form.name.trim().length < 2) v.name = "Branch name is required";
    if (form.code.trim() && !/^[A-Za-z0-9-_]{2,16}$/.test(form.code.trim())) {
      v.code = "Code must be 2-16 alphanumeric/dash chars";
    }
    if (form.upiId.trim() && !UPI_RE.test(form.upiId.trim())) {
      v.upiId = "Enter valid UPI ID (e.g. dehradun@okaxis)";
    }
    setErrors(v);
    if (Object.keys(v).length) return;

    setSaving(true);
    setError(null);
    try {
      const payload = {
        name: form.name.trim(),
        ...(form.code.trim() ? { code: form.code.trim().toUpperCase() } : {}),
        city: form.city.trim() || null,
        phone: form.phone.trim() || null,
        address: form.address.trim() || null,
        upiId: form.upiId.trim() || null,
        upiMerchantName: form.upiMerchantName.trim() || null,
        isDefault: form.isDefault,
      };
      if (isEdit) {
        await branchesApi.update(branch.id, payload);
        toast.success(`Updated ${payload.name}`);
      } else {
        await branchesApi.create(payload);
        toast.success(`Created branch ${payload.name}`);
      }
      onSaved?.();
      onClose();
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isEdit ? `Edit ${branch.name}` : "Add Clinic Branch"}
      subtitle="Each branch automatically maintains isolated products, stock, patients, and optional dedicated UPI QR."
      icon="building"
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="branch-form" loading={saving} icon="check">
            {isEdit ? "Save Changes" : "Create Branch"}
          </Button>
        </>
      }
    >
      <form id="branch-form" onSubmit={submit} className="space-y-4" noValidate>
        <FormError error={error} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Branch / Clinic Name *" error={errors.name} className="sm:col-span-2">
            <Input value={form.name} onChange={set("name")} placeholder="e.g. DNA Dehradun" invalid={!!errors.name} autoFocus />
          </Field>
          <Field label="Branch Code" error={errors.code} hint="Short unique code (e.g. DDN, MZN-DEN)">
            <Input value={form.code} onChange={set("code")} placeholder="Auto-generated if blank" invalid={!!errors.code} />
          </Field>
          <Field label="City" error={errors.city}>
            <Input value={form.city} onChange={set("city")} placeholder="e.g. Dehradun" />
          </Field>
          <Field label="Phone" error={errors.phone}>
            <Input value={form.phone} onChange={set("phone")} placeholder="Clinic branch phone" />
          </Field>
          <Field label="Address" error={errors.address}>
            <Input value={form.address} onChange={set("address")} placeholder="Optional branch address" />
          </Field>
        </div>

        <div className="rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
          <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">Branch UPI QR Configuration</p>
          <p className="mt-0.5 text-xs text-slate-500">
            Assign a separate UPI ID for this branch's payments (sales, appointments, consultations, patient invoices).
            Leave blank to use clinic default ({defaultClinicUpiId || "not configured in Settings"}).
          </p>
          <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_160px] items-center">
            <div className="space-y-3">
              <Field label="Branch UPI ID" error={errors.upiId}>
                <Input value={form.upiId} onChange={set("upiId")} placeholder={defaultClinicUpiId || "e.g. dehradun@okicici"} invalid={!!errors.upiId} />
              </Field>
              <Field label="UPI Display / Payee Name" error={errors.upiMerchantName}>
                <Input value={form.upiMerchantName} onChange={set("upiMerchantName")} placeholder={form.name || "DNA Skin & Dental Clinic"} />
              </Field>
            </div>
            <div className="flex flex-col items-center justify-center rounded-xl border border-indigo-100 bg-white p-3 text-center">
              {isValidPreviewUpi && qrPreview ? (
                <>
                  <img src={qrPreview} alt="Branch UPI QR preview" className="h-24 w-24 rounded-lg" />
                  <p className="mt-1.5 text-[10px] font-bold text-slate-600">{form.upiId.trim() ? "Branch UPI QR" : "Clinic Default QR"}</p>
                  <p className="max-w-full truncate text-[9px] text-slate-400">{previewUpi}</p>
                </>
              ) : (
                <p className="text-[11px] text-slate-400">Enter valid UPI ID to preview QR</p>
              )}
            </div>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
          <input
            type="checkbox"
            checked={form.isDefault}
            onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          Set as primary / default clinic branch
        </label>
      </form>
    </Dialog>
  );
}

export default function Branches() {
  const toast = useToast();
  const { activeBranchId, selectBranch, reloadBranches } = useAuth();
  const { data, error, loading, reload } = useAsync(() => branchesApi.list({ status: "all" }), []);
  const [modalBranch, setModalBranch] = useState(null); // null | {} | branch
  const [busyId, setBusyId] = useState("");

  const items = data?.items || [];
  const defaultClinicUpiId = data?.defaultClinicUpiId || null;

  const refreshAll = async () => {
    await Promise.all([reload(), reloadBranches()]);
  };

  const toggleActive = async (b) => {
    setBusyId(b.id);
    try {
      await branchesApi.update(b.id, { isActive: !b.isActive });
      toast.success(`${b.name} ${b.isActive ? "deactivated" : "activated"}`);
      await refreshAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId("");
    }
  };

  const handleDelete = async (b) => {
    setBusyId(b.id);
    try {
      await branchesApi.remove(b.id);
      toast.success(`Deleted ${b.name}`);
      await refreshAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId("");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clinic Branches & UPI"
        subtitle="Manage multi-city clinics, assign dedicated UPI QR IDs per branch, and isolate employee stock & patient lists."
        actions={
          <Button icon="plus" onClick={() => setModalBranch({})}>
            Add Branch
          </Button>
        }
      />

      <div className="rounded-2xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 text-xs text-indigo-900">
        <b>Default Clinic UPI ID:</b>{" "}
        {defaultClinicUpiId ? <span className="font-mono font-bold">{defaultClinicUpiId}</span> : <span className="text-amber-700">Not set in Settings</span>}
        {" · "}Branches without their own UPI ID automatically receive payments on the default Clinic UPI ID.
      </div>

      <Card bodyClass="p-0">
        {loading && !data ? (
          <Spinner label="Loading clinic branches…" />
        ) : error ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : !items.length ? (
          <EmptyState icon="building" title="No branches yet" body="Create your first clinic branch to enable location isolation." />
        ) : (
          <Table head={["Branch", "Store Location", "Staff / Data", "UPI QR Routing", "Status", { label: "Actions", className: "text-right" }]}>
            {items.map((b) => {
              const isCurrent = activeBranchId === b.id;
              return (
                <tr key={b.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-800">{b.name}</span>
                      {b.isDefault && <Pill tone="indigo">Default</Pill>}
                      {isCurrent && <Pill tone="emerald">Active View</Pill>}
                    </div>
                    <p className="text-xs text-slate-400">
                      <span className="font-mono font-bold text-indigo-600">{b.code}</span>
                      {b.city ? ` · ${b.city}` : ""}
                      {b.phone ? ` · ${b.phone}` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {b.defaultLocation?.name ? (
                      <>
                        <p className="font-semibold text-slate-700">{b.defaultLocation.name}</p>
                        <p className="font-mono text-[11px] text-slate-400">{b.defaultLocation.code}</p>
                      </>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">
                    <p><b>{b.employeeCount ?? 0}</b> staff · <b>{b.productCount ?? 0}</b> products</p>
                    <p className="text-slate-400"><b>{b.patientCount ?? 0}</b> patients</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {b.effectiveUpiId ? (
                      <div>
                        <p className="font-mono font-bold text-slate-800">{b.effectiveUpiId}</p>
                        <p className="text-[11px] text-slate-400">
                          {b.isBranchUpiOverride ? (
                            <span className="font-semibold text-indigo-600">Dedicated Branch UPI</span>
                          ) : (
                            "Uses Clinic Default"
                          )}
                          {b.effectiveUpiMerchantName ? ` · ${b.effectiveUpiMerchantName}` : ""}
                        </p>
                      </div>
                    ) : (
                      <Pill tone="amber">UPI Not Configured</Pill>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Pill tone={b.isActive ? "emerald" : "rose"}>{b.isActive ? "Active" : "Inactive"}</Pill>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant={isCurrent ? "secondary" : "primary"}
                        onClick={() => selectBranch(isCurrent ? "all" : b.id)}
                      >
                        {isCurrent ? "Show All" : "Switch"}
                      </Button>
                      <IconButton icon="edit" title="Edit branch & UPI" onClick={() => setModalBranch(b)} />
                      {!b.isDefault && (
                        <>
                          <IconButton
                            icon="power"
                            title={b.isActive ? "Deactivate" : "Activate"}
                            tone={b.isActive ? "amber" : "emerald"}
                            disabled={busyId === b.id}
                            onClick={() => toggleActive(b)}
                          />
                          <IconButton
                            icon="trash"
                            title="Delete unused branch"
                            tone="rose"
                            disabled={busyId === b.id}
                            onClick={() => handleDelete(b)}
                          />
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      {modalBranch !== null && (
        <BranchFormModal
          open
          branch={modalBranch.id ? modalBranch : null}
          defaultClinicUpiId={defaultClinicUpiId}
          onClose={() => setModalBranch(null)}
          onSaved={refreshAll}
        />
      )}
    </div>
  );
}
