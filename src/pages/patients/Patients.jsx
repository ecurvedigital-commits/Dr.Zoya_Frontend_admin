import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { patientsApi } from "../../api/services";
import { assetUrl } from "../../api/axios";
import useAsync from "../../hooks/useAsync";
import Icon from "../../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../../components/Loader";
import PatientFormModal from "../../components/patients/PatientFormModal";
import { Button, Card, Dialog, FormError, Input, PageHeader, Pill } from "../../components/ui";
import { useAuth, useToast } from "../../context/contexts";
import { formatMoney } from "../../utils/format";
import { exportCsvFile } from "../../utils/inventory";

const LIMIT = 24;

const SMART_GROUPS = [
  { key: "all", label: "All Patients", badge: "indigo" },
  { key: "female", label: "All Female Patients", badge: "emerald" },
  { key: "male", label: "All Male Patients", badge: "sky" },
  { key: "female_over_30", label: "Female Over 30", badge: "amber" },
  { key: "female_under_30", label: "Female Under 30", badge: "emerald" },
  { key: "male_over_30", label: "Male Over 30", badge: "sky" },
  { key: "male_under_30", label: "Male Under 30", badge: "indigo" },
  { key: "with_due", label: "With Pending Due", badge: "rose" },
];

function parseCsvRows(text) {
  const lines = String(text || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const splitLine = (line) => {
    const out = [];
    let cur = "";
    let inQ = false;
    for (let i = 0; i < line.length; i += 1) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else inQ = !inQ;
      } else if (ch === "," && !inQ) {
        out.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const headers = splitLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  return lines.slice(1).map((line) => {
    const cols = splitLine(line);
    const get = (...keys) => {
      for (const k of keys) {
        const idx = headers.indexOf(k);
        if (idx >= 0 && cols[idx]) return cols[idx];
      }
      return "";
    };
    const genderRaw = get("gender", "sex").toLowerCase();
    const gender = genderRaw.startsWith("m") ? "Male" : genderRaw.startsWith("o") ? "Other" : "Female";
    const ageRaw = get("age");
    return {
      patientCode: get("patientid", "patientcode", "id", "code") || undefined,
      firstName: get("firstname", "name", "patientname") || "Patient",
      middleName: get("middlename") || undefined,
      lastName: get("lastname") || undefined,
      gender,
      age: ageRaw ? Number(ageRaw) : undefined,
      dateOfBirth: get("dateofbirth", "dob") || undefined,
      phone: get("phone", "mobile", "phonenumber") || "",
      email: get("email") || undefined,
      address: get("address") || undefined,
      city: get("city") || undefined,
      locality: get("locality") || undefined,
    };
  });
}

function ImportPatientsModal({ onClose, onImported }) {
  const toast = useToast();
  const [rows, setRows] = useState([]);
  const [fileName, setFileName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const handleFile = async (e) => {
    setError("");
    const f = e.target.files?.[0];
    if (!f) return;
    setFileName(f.name);
    const text = await f.text();
    const parsed = parseCsvRows(text).filter((r) => r.firstName && r.phone);
    if (!parsed.length) {
      setError("No valid rows found. Ensure columns include First Name and Phone.");
      setRows([]);
      return;
    }
    setRows(parsed);
  };

  const downloadSample = () => {
    exportCsvFile(
      "patients-import-template.csv",
      ["Patient ID", "First Name", "Last Name", "Gender", "Age", "Phone", "Address", "Locality", "City"],
      [
        ["", "Afsha", "", "Female", "18", "9027404503", "Khalapar", "Muzaffarnagar", "Muzaffarnagar"],
        ["", "Parashant", "Bansal", "Male", "32", "9808521028", "Civil Lines", "Central", "Muzaffarnagar"],
      ],
    );
  };

  const handleImport = async () => {
    if (!rows.length) return;
    setSaving(true);
    setError("");
    try {
      const res = await patientsApi.importCsv(rows);
      toast.success(`Imported ${res.createdCount} patient(s)${res.skippedCount ? ` · ${res.skippedCount} skipped` : ""}`);
      onImported?.();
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
      title="Import Patients (CSV)"
      subtitle="Upload a CSV spreadsheet to bulk-create patient directory profiles"
      icon="upload"
      maxWidth="max-w-2xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button icon="check" loading={saving} disabled={!rows.length} onClick={handleImport}>
            Import {rows.length || 0} Patient(s)
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <FormError message={error} />
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="text-xs text-slate-600">
            <p className="font-bold text-slate-800">Upload CSV file</p>
            <p>Columns: First Name, Last Name, Gender, Age, Phone, Address, Locality, City</p>
          </div>
          <Button type="button" variant="secondary" size="sm" icon="download" onClick={downloadSample}>
            Download Template
          </Button>
        </div>

        <input
          type="file"
          accept=".csv,text/csv"
          onChange={handleFile}
          className="block w-full cursor-pointer rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
        />

        {rows.length > 0 && (
          <div className="rounded-xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700">
              Preview ({rows.length} valid row(s) from {fileName})
            </div>
            <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 text-xs">
              {rows.slice(0, 20).map((r, i) => (
                <div key={i} className="flex items-center justify-between px-3 py-2">
                  <span className="font-bold text-slate-800">
                    {[r.firstName, r.lastName].filter(Boolean).join(" ")} · {r.gender}, {r.age ?? "—"}y
                  </span>
                  <span className="font-mono text-slate-500">{r.phone}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}

export default function Patients() {
  const { user } = useAuth();
  const toast = useToast();
  const isAdmin = user?.role === "admin";
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState("all");
  const [page, setPage] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [permTarget, setPermTarget] = useState(null);
  const [busyId, setBusyId] = useState("");

  useEffect(() => {
    const id = window.setTimeout(() => {
      setSearch(q.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(id);
  }, [q]);

  const { data: configData, reload: reloadConfig } = useAsync(() => patientsApi.config(), []);
  const { data, loading, error, reload } = useAsync(
    () => patientsApi.list({ q: search || undefined, group, page, limit: LIMIT }),
    [search, group, page],
  );

  const items = data?.items || [];
  const total = data?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));
  const groups = data?.smartGroups || {};

  const exportCsv = () => {
    if (!items.length) return;
    exportCsvFile(
      `patients-${group}-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Patient ID", "Name", "Gender", "Age", "Phone", "City", "Total Billed", "Paid", "Pending Due"],
      items.map((p) => [
        p.patientCode,
        p.fullName,
        p.gender,
        p.age ?? "",
        p.phone,
        p.city || "",
        p.stats?.totalBilled ?? 0,
        p.stats?.totalPaid ?? 0,
        p.stats?.pendingDue ?? 0,
      ]),
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Patient Directory & Billing"
        title="Patients"
        subtitle="Manage patient profiles, clinical history, files, and phase-wise treatment invoices."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && (
              <>
                <Button
                  variant={group === "archived" ? "primary" : "secondary"}
                  icon="refresh"
                  onClick={() => {
                    setGroup((prev) => (prev === "archived" ? "all" : "archived"));
                    setPage(1);
                  }}
                >
                  Trash / Restore ({groups.archived ?? 0})
                </Button>
                <Button variant="secondary" icon="download" disabled={!items.length} onClick={exportCsv}>
                  Export CSV
                </Button>
                <Button variant="secondary" icon="upload" onClick={() => setShowImportModal(true)}>
                  Import Patients
                </Button>
              </>
            )}
            <Button icon="plus" onClick={() => setShowAddModal(true)}>
              Add Patient
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Sidebar: Search + Smart Groups */}
        <div className="lg:col-span-3">
          <Card className="space-y-4">
            <div>
              <p className="mb-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">Search</p>
              <div className="relative">
                <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  className="pl-9"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Name, phone, ID (P1)..."
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">Smart Groups</p>
              <div className="space-y-1">
                {SMART_GROUPS.map((g) => {
                  const active = group === g.key;
                  const count = groups[g.key] ?? 0;
                  return (
                    <button
                      key={g.key}
                      type="button"
                      onClick={() => {
                        setGroup(g.key);
                        setPage(1);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-bold transition ${
                        active
                          ? "bg-indigo-50 text-indigo-800 ring-1 ring-indigo-200"
                          : "text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <span className="truncate">{g.label}</span>
                      <Pill tone={active ? "indigo" : g.badge}>{count}</Pill>
                    </button>
                  );
                })}
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setGroup("archived");
                      setPage(1);
                    }}
                    className={`mt-2 flex w-full cursor-pointer items-center justify-between rounded-xl border-t border-slate-100 px-3 py-2.5 text-left text-xs font-bold transition ${
                      group === "archived"
                        ? "bg-amber-50 text-amber-900 ring-1 ring-amber-300"
                        : "text-slate-600 hover:bg-amber-50/40"
                    }`}
                  >
                    <span className="truncate">Trash / Restore</span>
                    <Pill tone={group === "archived" ? "amber" : "slate"}>{groups.archived ?? 0}</Pill>
                  </button>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* Right Grid: Patient Cards */}
        <div className="lg:col-span-9 space-y-4">
          {group === "archived" && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
              <p className="font-extrabold">Trash / Restore Panel (Archived Patients)</p>
              <p className="mt-0.5 text-amber-800">
                Accidentally deleted patients and their pending dues can be safely restored here. <b>Permanent Delete</b> erases the patient and all linked invoices/payment records permanently.
              </p>
            </div>
          )}
          {loading && !data ? (
            <div className="flex justify-center py-16">
              <Spinner label="Loading patients..." />
            </div>
          ) : error ? (
            <ErrorState message={error.message} onRetry={reload} />
          ) : !items.length ? (
            <Card>
              <EmptyState
                icon="users"
                title="No patients found"
                body={search || group !== "all" ? "Try clearing your search or choosing All Patients." : "Add your first clinic patient to start phase-wise billing and case tracking."}
                action={
                  <Button icon="plus" onClick={() => setShowAddModal(true)}>
                    Add Patient
                  </Button>
                }
              />
            </Card>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {items.map((p) => (
                  <div
                    key={p.id}
                    className={`rounded-2xl border bg-white p-4 shadow-sm transition ${
                      group === "archived"
                        ? "border-amber-200"
                        : "border-slate-200 hover:border-indigo-300 hover:shadow-md"
                    }`}
                  >
                    <Link to={`/admin/patients/${p.id}`} className="group flex items-center gap-3.5">
                      {p.photoUrl ? (
                        <img
                          src={assetUrl(p.photoUrl)}
                          alt={p.fullName}
                          className="h-16 w-16 shrink-0 rounded-xl border border-slate-200 object-cover"
                        />
                      ) : (
                        <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400 group-hover:bg-indigo-50 group-hover:text-indigo-500">
                          <Icon name="user" className="h-7 w-7" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-sm font-extrabold text-indigo-700 group-hover:underline">{p.fullName}</p>
                          {(p.stats?.pendingDue || 0) > 0 && (
                            <span className="shrink-0 rounded-lg bg-rose-50 px-1.5 py-0.5 text-[10px] font-extrabold text-rose-700">
                              Due {formatMoney(p.stats.pendingDue)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-medium text-slate-600">
                          {p.gender}
                          {p.age != null ? ` · ${p.age} yrs` : ""}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">{p.phone}</p>
                        <div className="mt-1 flex items-center gap-2 text-[11px] font-bold text-slate-400">
                          <span>{p.patientCode}</span>
                          {(p.stats?.totalPaid || 0) > 0 && (
                            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                              Paid {formatMoney(p.stats.totalPaid)}
                            </span>
                          )}
                          {p.medicalAlerts?.length > 0 && (
                            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                              {p.medicalAlerts.length} Alert{p.medicalAlerts.length > 1 ? "s" : ""}
                            </span>
                          )}
                        </div>
                      </div>
                    </Link>

                    {group === "archived" && isAdmin && (
                      <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3">
                        <Button
                          size="sm"
                          className="flex-1"
                          icon="refresh"
                          loading={busyId === p.id}
                          onClick={async () => {
                            setBusyId(p.id);
                            try {
                              await patientsApi.restore(p.id);
                              toast.success(`${p.fullName} restored to active patients`);
                              reload({ silent: true });
                            } catch (err) {
                              toast.error(err.message);
                            } finally {
                              setBusyId("");
                            }
                          }}
                        >
                          Restore
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          icon="trash"
                          disabled={busyId === p.id}
                          onClick={() => setPermTarget(p)}
                        >
                          Permanent Delete
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500">
                <span>
                  Page {page} of {totalPages} · {total} patient{total === 1 ? "" : "s"}
                </span>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((x) => x - 1)}>
                    Previous
                  </Button>
                  <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((x) => x + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {showAddModal && (
        <PatientFormModal
          open
          nextPatientCode={configData?.nextPatientCode || "P1"}
          alertPresets={configData?.alertPresets || []}
          canDeleteAlerts={isAdmin}
          onClose={() => setShowAddModal(false)}
          onSaved={() => {
            reload({ silent: true });
            reloadConfig();
          }}
        />
      )}

      {showImportModal && (
        <ImportPatientsModal
          onClose={() => setShowImportModal(false)}
          onImported={() => {
            reload({ silent: true });
            reloadConfig();
          }}
        />
      )}

      {permTarget && (
        <Dialog
          open
          onClose={() => setPermTarget(null)}
          title={`Permanently Delete ${permTarget.fullName}?`}
          icon="trash"
          footer={
            <>
              <Button variant="secondary" onClick={() => setPermTarget(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                icon="trash"
                loading={busyId === permTarget.id}
                onClick={async () => {
                  setBusyId(permTarget.id);
                  try {
                    await patientsApi.permanentRemove(permTarget.id);
                    toast.success(`${permTarget.fullName} permanently deleted`);
                    setPermTarget(null);
                    reload({ silent: true });
                  } catch (err) {
                    toast.error(err.message);
                  } finally {
                    setBusyId("");
                  }
                }}
              >
                Yes, Delete Permanently
              </Button>
            </>
          }
        >
          <div className="space-y-2 text-xs text-slate-700">
            <p>
              This action <b>cannot be undone</b>. It permanently deletes <b>{permTarget.fullName} ({permTarget.patientCode})</b>, all uploaded photos/files, and any linked patient invoices.
            </p>
            {((permTarget.stats?.totalPaid || 0) > 0 || (permTarget.stats?.pendingDue || 0) > 0) && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800">
                <b>Financial Warning:</b> Paid <b>{formatMoney(permTarget.stats?.totalPaid || 0)}</b> &amp; Pending Due{" "}
                <b>{formatMoney(permTarget.stats?.pendingDue || 0)}</b> will also be erased from Clinic Profit &amp; Loss reports.
              </div>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}
