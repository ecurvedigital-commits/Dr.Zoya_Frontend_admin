import { useState } from "react";
import { BASE_URL } from "../api/config";
import { employeesApi, tasksApi } from "../api/services";

const API_ORIGIN = BASE_URL.replace(/\/api\/v\d+\/?$/, "");
import useAsync from "../hooks/useAsync";
import { useAuth, useToast } from "../context/contexts";
import Icon from "../components/Icon";
import StatCard from "../components/StatCard";
import { EmptyState, ErrorState, Spinner } from "../components/Loader";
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
} from "../components/ui";
import { WEEKDAYS_SHORT, clinicDateKey, formatDate, formatDateTime } from "../utils/format";

const CATEGORIES = [
  "Clinic Operations",
  "Sterilization & Hygiene",
  "Inventory & Stock",
  "Patient Follow-Up",
  "Equipment Maintenance",
  "Accounts & Desk",
  "Other",
];

const FREQ_LABEL = {
  once: "One-Time",
  daily: "Daily",
  weekly: "Weekly",
  monthly: "Monthly",
};

const PROOF_LABEL = {
  none: "Note / Checkbox Only",
  optional_camera: "Live Camera Optional",
  mandatory_camera: "Live Camera Mandatory",
};

const STATUS_META = {
  pending: { label: "Pending", tone: "slate" },
  submitted: { label: "Awaiting Check", tone: "amber" },
  verified: { label: "Verified", tone: "emerald" },
  rework: { label: "Rework Needed", tone: "rose" },
};

const PRIORITY_META = {
  normal: { label: "Normal", tone: "slate" },
  high: { label: "High", tone: "amber" },
  urgent: { label: "Urgent", tone: "rose" },
};

function proofFullUrl(rel) {
  if (!rel) return "";
  if (rel.startsWith("http")) return rel;
  return `${API_ORIGIN}${rel}`;
}

function scheduleSummary(tpl) {
  if (tpl.frequency === "once") return `On ${formatDate(tpl.oneTimeDate)}`;
  if (tpl.frequency === "daily") return tpl.skipSunday ? "Daily (Mon–Sat)" : "Daily (All days)";
  if (tpl.frequency === "weekly") return `Every ${WEEKDAYS_SHORT[tpl.weeklyDay ?? 1] || "Mon"}`;
  if (tpl.frequency === "monthly") {
    return tpl.monthlyMode === "end_of_month" ? "Monthly · End of Month" : `Monthly · Day ${tpl.monthlyDay || 1}`;
  }
  return tpl.frequency;
}

export default function StaffTasks() {
  const toast = useToast();
  const { branches = [], activeBranchId } = useAuth();
  const activeBranches = branches.filter((b) => b.isActive !== false);

  const [tab, setTab] = useState("verification"); // verification | schedules | report
  const [month, setMonth] = useState(() => clinicDateKey().slice(0, 7));
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [freqFilter, setFreqFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const [templateModal, setTemplateModal] = useState({ open: false, initial: null });
  const [reworkModal, setReworkModal] = useState(null);
  const [reworkNote, setReworkNote] = useState("");
  const [busyId, setBusyId] = useState("");
  const [previewImg, setPreviewImg] = useState(null);

  const { data: empData } = useAsync(() => employeesApi.list({ status: "active", limit: 200 }), []);
  const employees = empData?.items || [];

  const {
    data: reportData,
    loading: loadingReport,
    error: reportError,
    reload: reloadReport,
  } = useAsync(
    () =>
      tasksApi.listOccurrences({
        tab: "all",
        month,
        ...(employeeFilter !== "all" ? { employeeId: employeeFilter } : {}),
        ...(freqFilter !== "all" ? { frequency: freqFilter } : {}),
        ...(statusFilter !== "all" ? { status: statusFilter } : {}),
      }),
    [month, employeeFilter, freqFilter, statusFilter, activeBranchId],
  );

  const {
    data: queueData,
    loading: loadingQueue,
    error: queueError,
    reload: reloadQueue,
  } = useAsync(() => tasksApi.listOccurrences({ tab: "verification", month }), [month, activeBranchId]);

  const {
    data: tplData,
    loading: loadingTpls,
    error: tplError,
    reload: reloadTpls,
  } = useAsync(() => tasksApi.listTemplates(), [activeBranchId]);

  const refreshAll = () => {
    reloadQueue({ silent: true });
    reloadReport({ silent: true });
    reloadTpls({ silent: true });
  };

  const handleApprove = async (occ) => {
    setBusyId(occ.id);
    try {
      await tasksApi.verify(occ.id, { action: "approve" });
      toast.success(`Verified "${occ.title}" for ${occ.employee?.name}`);
      refreshAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId("");
    }
  };

  const handleSendRework = async (e) => {
    e.preventDefault();
    if (!reworkModal) return;
    if (!reworkNote.trim()) return toast.error("Please enter a reason for rework.");
    setBusyId(reworkModal.id);
    try {
      await tasksApi.verify(reworkModal.id, { action: "rework", reviewNote: reworkNote.trim() });
      toast.success(`Sent "${reworkModal.title}" back to ${reworkModal.employee?.name} for rework`);
      setReworkModal(null);
      setReworkNote("");
      refreshAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId("");
    }
  };

  const handleToggleTemplate = async (tpl) => {
    setBusyId(tpl.id);
    try {
      await tasksApi.updateTemplate(tpl.id, { isActive: !tpl.isActive });
      toast.success(tpl.isActive ? `Paused "${tpl.title}"` : `Activated "${tpl.title}"`);
      refreshAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId("");
    }
  };

  const handleDeleteTemplate = async (tpl) => {
    if (!window.confirm(`Delete schedule "${tpl.title}"? Unsubmitted pending tasks will be removed.`)) return;
    setBusyId(tpl.id);
    try {
      await tasksApi.deleteTemplate(tpl.id);
      toast.success(`Deleted "${tpl.title}"`);
      refreshAll();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusyId("");
    }
  };

  const summary = reportData?.summary || { total: 0, verified: 0, submitted: 0, rework: 0, overdue: 0, completionRate: 0 };
  const queueItems = queueData?.items || [];
  const templates = tplData?.items || [];
  const reportItems = reportData?.items || [];
  const scorecards = reportData?.scorecards || [];
  const verificationCount = queueItems.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Staff Tasks & Verification"
        subtitle="Assign daily, weekly or monthly tasks, verify live camera proof, and track staff performance"
        action={
          <Button icon="plus" onClick={() => setTemplateModal({ open: true, initial: null })}>
            Assign Task
          </Button>
        }
      />

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Needs Verification"
          value={verificationCount}
          icon="eye"
          tone={verificationCount > 0 ? "amber" : "slate"}
          hint="Submitted by staff awaiting check"
        />
        <StatCard
          label="Verified This Month"
          value={summary.verified}
          icon="check"
          tone="emerald"
          hint={`${summary.completionRate}% of ${summary.total} assigned tasks`}
        />
        <StatCard
          label="Rework / Overdue"
          value={summary.rework + summary.overdue}
          icon="alert"
          tone={summary.rework + summary.overdue > 0 ? "rose" : "slate"}
          hint={`${summary.rework} rework · ${summary.overdue} overdue`}
        />
        <StatCard
          label="Active Schedules"
          value={templates.filter((t) => t.isActive).length}
          icon="calendarCheck"
          tone="indigo"
          hint={`${templates.length} total task rules`}
        />
      </div>

      {/* 3 Internal Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { id: "verification", label: "Verification Queue", count: verificationCount, icon: "eye" },
          { id: "schedules", label: "Schedules & Assign", count: templates.length, icon: "calendar" },
          { id: "report", label: "Daily & Monthly Report", count: reportItems.length, icon: "barChart" },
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
                  active ? "bg-white/20 text-white" : t.id === "verification" && t.count > 0 ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"
                }`}
              >
                {t.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: VERIFICATION QUEUE */}
      {tab === "verification" && (
        <div className="space-y-4">
          {loadingQueue && !queueData ? (
            <div className="flex justify-center py-12"><Spinner /></div>
          ) : queueError ? (
            <ErrorState message={queueError.message} onRetry={reloadQueue} />
          ) : !queueItems.length ? (
            <Card>
              <EmptyState
                icon="check"
                title="All caught up!"
                body="No task submissions are waiting for verification right now."
              />
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {queueItems.map((occ) => (
                <Card key={occ.id} bodyClass="p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Pill tone="indigo">{FREQ_LABEL[occ.frequency] || occ.frequency}</Pill>
                        {occ.priority !== "normal" && (
                          <Pill tone={PRIORITY_META[occ.priority]?.tone || "amber"}>
                            {PRIORITY_META[occ.priority]?.label}
                          </Pill>
                        )}
                        {occ.branch?.name && <Pill tone="slate">{occ.branch.name}</Pill>}
                      </div>
                      <h3 className="mt-2 text-base font-extrabold text-slate-900">{occ.title}</h3>
                      <p className="text-xs text-slate-500">
                        Assigned to <b>{occ.employee?.name}</b>
                        {occ.employee?.employeeId ? ` (${occ.employee.employeeId})` : ""} · Due{" "}
                        <b>{formatDate(occ.dueDate)}</b>
                      </p>
                    </div>
                    <Pill tone="amber">Submitted {formatDateTime(occ.submittedAt)}</Pill>
                  </div>

                  {occ.checklist?.length > 0 && (
                    <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 space-y-1.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Checklist</p>
                      {occ.checklist.map((step) => (
                        <div key={step.id} className="flex items-center gap-2 text-xs">
                          <span
                            className={`grid h-4 w-4 place-items-center rounded text-[10px] font-bold ${
                              step.checked ? "bg-emerald-500 text-white" : "border border-slate-300 bg-white text-transparent"
                            }`}
                          >
                            ✓
                          </span>
                          <span className={step.checked ? "text-slate-800 font-medium" : "text-slate-400 line-through"}>
                            {step.label}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {occ.submissionNote && (
                    <div className="rounded-xl border border-slate-100 bg-white px-3.5 py-2.5 text-xs text-slate-700">
                      <span className="font-bold text-slate-500">Staff Note: </span>
                      {occ.submissionNote}
                    </div>
                  )}

                  {occ.proofUrl ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-500">
                        <span>Live Camera Proof</span>
                        {occ.proofLocation?.address && (
                          <span className="truncate max-w-[240px] text-emerald-700" title={occ.proofLocation.address}>
                            {occ.proofLocation.address}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewImg({ url: proofFullUrl(occ.proofUrl), title: occ.title, occ })}
                        className="block w-full cursor-pointer overflow-hidden rounded-2xl border border-slate-200 bg-slate-900"
                      >
                        <img
                          src={proofFullUrl(occ.proofUrl)}
                          alt={`${occ.title} proof`}
                          className="h-52 w-full object-cover transition hover:scale-[1.02]"
                        />
                      </button>
                    </div>
                  ) : (
                    <p className="rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-500">
                      No photo attached ({PROOF_LABEL[occ.proofMode] || occ.proofMode})
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
                    <Button
                      variant="secondary"
                      size="sm"
                      icon="x"
                      disabled={busyId === occ.id}
                      onClick={() => {
                        setReworkModal(occ);
                        setReworkNote("");
                      }}
                    >
                      Send for Rework
                    </Button>
                    <Button
                      variant="success"
                      size="sm"
                      icon="check"
                      loading={busyId === occ.id}
                      onClick={() => handleApprove(occ)}
                    >
                      Approve &amp; Verify
                    </Button>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SCHEDULES & ASSIGN */}
      {tab === "schedules" && (
        <Card
          title="Task Schedules & Assignments"
          subtitle="Daily, weekly, monthly, and one-time clinic task rules"
          action={
            <Button size="sm" icon="plus" onClick={() => setTemplateModal({ open: true, initial: null })}>
              Assign Task
            </Button>
          }
          bodyClass="p-0"
        >
          {loadingTpls && !tplData ? (
            <div className="flex justify-center py-12"><Spinner /></div>
          ) : tplError ? (
            <div className="p-5"><ErrorState message={tplError.message} onRetry={reloadTpls} /></div>
          ) : !templates.length ? (
            <div className="p-6">
              <EmptyState
                icon="calendar"
                title="No tasks assigned yet"
                body="Click Assign Task to create a daily, weekly, or monthly task for your staff."
                action={
                  <Button icon="plus" onClick={() => setTemplateModal({ open: true, initial: null })}>
                    Assign First Task
                  </Button>
                }
              />
            </div>
          ) : (
            <Table
              head={[
                "Task & Category",
                "Schedule",
                "Assigned Staff",
                "Live Camera",
                "Status",
                { label: "Actions", className: "text-right" },
              ]}
            >
              {templates.map((tpl) => (
                <tr key={tpl.id}>
                  <td className="px-4 py-3">
                    <p className="font-bold text-slate-900">{tpl.title}</p>
                    <p className="text-[11px] text-slate-500">
                      {tpl.category} {tpl.branch?.name ? `· ${tpl.branch.name}` : ""}
                      {tpl.checklist?.length ? ` · ${tpl.checklist.length} steps` : ""}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-slate-700">
                    <Pill tone="indigo">{FREQ_LABEL[tpl.frequency] || tpl.frequency}</Pill>
                    <p className="mt-1 text-[11px] text-slate-500">{scheduleSummary(tpl)}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="flex flex-wrap gap-1">
                      {(tpl.assignedTo || []).map((u) => (
                        <Pill key={u.id} tone="slate">{u.name}</Pill>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <Pill tone={tpl.proofMode === "mandatory_camera" ? "amber" : "slate"}>
                      {PROOF_LABEL[tpl.proofMode] || tpl.proofMode}
                    </Pill>
                  </td>
                  <td className="px-4 py-3">
                    <Pill tone={tpl.isActive ? "emerald" : "slate"}>
                      {tpl.isActive ? "Active" : "Paused"}
                    </Pill>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-1">
                      <IconButton
                        icon={tpl.isActive ? "power" : "check"}
                        tone={tpl.isActive ? "amber" : "emerald"}
                        title={tpl.isActive ? "Pause schedule" : "Resume schedule"}
                        disabled={busyId === tpl.id}
                        onClick={() => handleToggleTemplate(tpl)}
                      />
                      <IconButton
                        icon="edit"
                        tone="indigo"
                        title="Edit schedule"
                        onClick={() => setTemplateModal({ open: true, initial: tpl })}
                      />
                      <IconButton
                        icon="trash"
                        tone="rose"
                        title="Delete schedule"
                        disabled={busyId === tpl.id}
                        onClick={() => handleDeleteTemplate(tpl)}
                      />
                    </div>
                  </td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}

      {/* TAB 3: DAILY & MONTHLY PERFORMANCE REPORT */}
      {tab === "report" && (
        <div className="space-y-5">
          {/* Inline filter bar */}
          <Card bodyClass="p-4">
            <div className="flex flex-wrap items-end gap-3">
              <Field label="Month" className="w-44">
                <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
              </Field>
              <Field label="Employee" className="w-52">
                <Select value={employeeFilter} onChange={(e) => setEmployeeFilter(e.target.value)}>
                  <option value="all">All Staff</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name} ({e.employeeId})
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Frequency" className="w-40">
                <Select value={freqFilter} onChange={(e) => setFreqFilter(e.target.value)}>
                  <option value="all">All Frequencies</option>
                  <option value="daily">Daily</option>
                  <option value="monthly">Monthly</option>
                  <option value="weekly">Weekly</option>
                  <option value="once">One-Time</option>
                </Select>
              </Field>
              <Field label="Status" className="w-44">
                <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="all">All Statuses</option>
                  <option value="submitted">Awaiting Check</option>
                  <option value="verified">Verified</option>
                  <option value="rework">Rework Needed</option>
                  <option value="pending">Pending</option>
                </Select>
              </Field>
              <Button variant="secondary" icon="refresh" onClick={refreshAll}>
                Refresh
              </Button>
            </div>
          </Card>

          {/* Staff Monthly Scorecard */}
          <Card title={`Staff Completion Scorecard · ${month}`} bodyClass="p-0">
            {loadingReport && !reportData ? (
              <div className="flex justify-center py-10"><Spinner /></div>
            ) : reportError ? (
              <div className="p-5"><ErrorState message={reportError.message} onRetry={reloadReport} /></div>
            ) : !scorecards.length ? (
              <div className="p-6">
                <EmptyState icon="barChart" title="No task records for this month" body="Assign tasks to see per-employee completion scores." />
              </div>
            ) : (
              <Table
                head={[
                  "Employee",
                  "Assigned",
                  "Verified",
                  "Awaiting Check",
                  "Rework",
                  "Overdue",
                  "Completion %",
                ]}
              >
                {scorecards.map((s) => (
                  <tr key={s.employeeId}>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-900">{s.employeeName}</p>
                      <p className="text-[11px] text-slate-500">
                        {[s.employeeCode, s.designation].filter(Boolean).join(" · ")}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-bold tabular-nums">{s.total}</td>
                    <td className="px-4 py-3 font-bold tabular-nums text-emerald-700">{s.verified}</td>
                    <td className="px-4 py-3 font-bold tabular-nums text-amber-700">{s.submitted}</td>
                    <td className="px-4 py-3 font-bold tabular-nums text-rose-700">{s.rework}</td>
                    <td className="px-4 py-3 font-bold tabular-nums text-rose-600">{s.overdue}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${s.completionRate >= 80 ? "bg-emerald-500" : s.completionRate >= 50 ? "bg-amber-500" : "bg-rose-500"}`}
                            style={{ width: `${Math.min(100, s.completionRate)}%` }}
                          />
                        </div>
                        <span className="text-xs font-extrabold tabular-nums text-slate-800">{s.completionRate}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>

          {/* Detailed Ledger */}
          <Card title="Task Execution & Proof Ledger" bodyClass="p-0">
            {!reportItems.length ? (
              <div className="p-6">
                <EmptyState icon="list" title="No task occurrences match filters" />
              </div>
            ) : (
              <Table
                head={[
                  "Due Date",
                  "Task",
                  "Employee",
                  "Proof",
                  "Status",
                  { label: "Review", className: "text-right" },
                ]}
              >
                {reportItems.map((occ) => {
                  const st = STATUS_META[occ.status] || STATUS_META.pending;
                  return (
                    <tr key={occ.id}>
                      <td className="px-4 py-3 text-xs font-semibold whitespace-nowrap">
                        <p>{formatDate(occ.dueDate)}</p>
                        {occ.isOverdue && <span className="text-[10px] font-bold text-rose-600">OVERDUE</span>}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{occ.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {FREQ_LABEL[occ.frequency]} · {occ.category}
                          {occ.reviewNote ? ` · Note: ${occ.reviewNote}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-semibold text-slate-800">{occ.employee?.name}</p>
                        <p className="text-[11px] text-slate-400">{occ.branch?.name}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {occ.proofUrl ? (
                          <button
                            type="button"
                            onClick={() => setPreviewImg({ url: proofFullUrl(occ.proofUrl), title: occ.title, occ })}
                            className="cursor-pointer rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700 hover:bg-indigo-100"
                          >
                            View Photo
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Pill tone={st.tone}>{st.label}</Pill>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {occ.status === "submitted" ? (
                          <div className="flex justify-end gap-1">
                            <Button
                              size="sm"
                              variant="success"
                              icon="check"
                              loading={busyId === occ.id}
                              onClick={() => handleApprove(occ)}
                            >
                              Verify
                            </Button>
                            <IconButton
                              icon="x"
                              tone="rose"
                              title="Send for Rework"
                              onClick={() => {
                                setReworkModal(occ);
                                setReworkNote("");
                              }}
                            />
                          </div>
                        ) : occ.status === "verified" ? (
                          <IconButton
                            icon="x"
                            tone="rose"
                            title="Reopen for Rework"
                            onClick={() => {
                              setReworkModal(occ);
                              setReworkNote("");
                            }}
                          />
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </Table>
            )}
          </Card>
        </div>
      )}

      {/* Create / Edit Task Schedule Modal */}
      {templateModal.open && (
        <TaskTemplateModal
          initial={templateModal.initial}
          branches={activeBranches}
          defaultBranchId={activeBranchId !== "all" ? activeBranchId : activeBranches[0]?.id || ""}
          employees={employees}
          onClose={() => setTemplateModal({ open: false, initial: null })}
          onSaved={() => {
            setTemplateModal({ open: false, initial: null });
            refreshAll();
          }}
        />
      )}

      {/* Rework Reason Modal */}
      {reworkModal && (
        <Dialog
          open
          onClose={() => setReworkModal(null)}
          title={`Send for Rework · ${reworkModal.title}`}
          subtitle={`Assigned to ${reworkModal.employee?.name} (${formatDate(reworkModal.dueDate)})`}
          icon="alert"
          footer={
            <>
              <Button variant="secondary" onClick={() => setReworkModal(null)}>Cancel</Button>
              <Button type="submit" form="rework-form" variant="danger" icon="x" loading={busyId === reworkModal.id}>
                Send Back for Rework
              </Button>
            </>
          }
        >
          <form id="rework-form" onSubmit={handleSendRework} className="space-y-3">
            <Field label="Reason / Correction Required *">
              <Textarea
                rows={3}
                value={reworkNote}
                onChange={(e) => setReworkNote(e.target.value)}
                placeholder="e.g. Autoclave shelf is still unsealed, clean and upload fresh live camera photo."
                required
              />
            </Field>
          </form>
        </Dialog>
      )}

      {/* Proof Image Lightbox */}
      {previewImg && (
        <Dialog
          open
          onClose={() => setPreviewImg(null)}
          title={`Live Proof · ${previewImg.title}`}
          subtitle={`${previewImg.occ?.employee?.name || ""} · ${formatDateTime(previewImg.occ?.submittedAt)}`}
          icon="camera"
          maxWidth="max-w-2xl"
          footer={
            <>
              <Button variant="secondary" onClick={() => setPreviewImg(null)}>Close</Button>
              {previewImg.occ?.status === "submitted" && (
                <>
                  <Button
                    variant="danger"
                    icon="x"
                    onClick={() => {
                      const o = previewImg.occ;
                      setPreviewImg(null);
                      setReworkModal(o);
                      setReworkNote("");
                    }}
                  >
                    Rework
                  </Button>
                  <Button
                    variant="success"
                    icon="check"
                    loading={busyId === previewImg.occ?.id}
                    onClick={async () => {
                      const o = previewImg.occ;
                      await handleApprove(o);
                      setPreviewImg(null);
                    }}
                  >
                    Approve &amp; Verify
                  </Button>
                </>
              )}
            </>
          }
        >
          <div className="space-y-3">
            <img
              src={previewImg.url}
              alt="Task proof preview"
              className="max-h-[65vh] w-full rounded-2xl border border-slate-200 object-contain bg-slate-950"
            />
            {previewImg.occ?.proofLocation?.address && (
              <p className="text-xs font-medium text-emerald-700">
                Location captured: {previewImg.occ.proofLocation.address}
              </p>
            )}
            {previewImg.occ?.submissionNote && (
              <p className="rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                <b>Staff Note:</b> {previewImg.occ.submissionNote}
              </p>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}

function TaskTemplateModal({ initial, branches, defaultBranchId, employees, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(initial?.id);
  const [branchId, setBranchId] = useState(initial?.branch?.id || defaultBranchId || branches[0]?.id || "");
  const [title, setTitle] = useState(initial?.title || "");
  const [description, setDescription] = useState(initial?.description || "");
  const [category, setCategory] = useState(initial?.category || "Clinic Operations");
  const [priority, setPriority] = useState(initial?.priority || "normal");
  const [frequency, setFrequency] = useState(initial?.frequency || "daily");
  const [oneTimeDate, setOneTimeDate] = useState(initial?.oneTimeDate || clinicDateKey());
  const [weeklyDay, setWeeklyDay] = useState(String(initial?.weeklyDay ?? 1));
  const [monthlyMode, setMonthlyMode] = useState(initial?.monthlyMode || "day_of_month");
  const [monthlyDay, setMonthlyDay] = useState(String(initial?.monthlyDay ?? 1));
  const [skipSunday, setSkipSunday] = useState(initial?.skipSunday !== false);
  const [proofMode, setProofMode] = useState(initial?.proofMode || "mandatory_camera");
  const [assignedTo, setAssignedTo] = useState(() => (initial?.assignedTo || []).map((u) => u.id));
  const [checklist, setChecklist] = useState(() => initial?.checklist || []);
  const [newStep, setNewStep] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const toggleEmp = (id) => {
    setAssignedTo((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const addStep = () => {
    const label = newStep.trim();
    if (!label) return;
    setChecklist((prev) => [...prev, { id: `step_${Date.now()}_${prev.length}`, label }]);
    setNewStep("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!title.trim()) return setError("Task title is required.");
    if (!assignedTo.length) return setError("Select at least one employee to assign this task.");

    const payload = {
      branchId: branchId || undefined,
      title: title.trim(),
      description: description.trim(),
      category,
      priority,
      frequency,
      ...(frequency === "once" ? { oneTimeDate } : {}),
      ...(frequency === "weekly" ? { weeklyDay: Number(weeklyDay) } : {}),
      ...(frequency === "monthly" ? { monthlyMode, monthlyDay: Number(monthlyDay || 1) } : {}),
      ...(frequency === "daily" ? { skipSunday } : {}),
      proofMode,
      checklist,
      assignedTo,
    };

    setSaving(true);
    try {
      if (isEdit) {
        await tasksApi.updateTemplate(initial.id, payload);
        toast.success(`Updated task schedule "${title.trim()}"`);
      } else {
        await tasksApi.createTemplate(payload);
        toast.success(`Assigned "${title.trim()}" to ${assignedTo.length} staff member(s)`);
      }
      onSaved();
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
      title={isEdit ? `Edit Task · ${initial.title}` : "Assign Staff Task"}
      subtitle="Configure Daily / Weekly / Monthly schedule and live camera proof requirements"
      icon="clipboard"
      maxWidth="max-w-3xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="task-tpl-form" icon="check" loading={saving}>
            {isEdit ? "Save Changes" : "Create & Assign Task"}
          </Button>
        </>
      }
    >
      <form id="task-tpl-form" onSubmit={handleSubmit} className="space-y-4">
        <FormError error={error} />

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Task Title *">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Monthly Expiry & Stock Audit / Morning Autoclave Check"
              required
            />
          </Field>
          <Field label="Clinic Branch">
            <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Frequency *">
            <Select value={frequency} onChange={(e) => setFrequency(e.target.value)}>
              <option value="daily">Daily</option>
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
              <option value="once">One-Time</option>
            </Select>
          </Field>
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </Select>
          </Field>
          <Field label="Priority">
            <Select value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </Select>
          </Field>
        </div>

        {/* Schedule specific controls */}
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 sm:grid-cols-2">
          {frequency === "once" && (
            <Field label="Due Date *">
              <Input type="date" value={oneTimeDate} onChange={(e) => setOneTimeDate(e.target.value)} required />
            </Field>
          )}
          {frequency === "daily" && (
            <label className="flex cursor-pointer items-center gap-2.5 self-center text-xs font-bold text-slate-700">
              <input
                type="checkbox"
                checked={skipSunday}
                onChange={(e) => setSkipSunday(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600"
              />
              Skip Sundays (Weekly Off)
            </label>
          )}
          {frequency === "weekly" && (
            <Field label="Repeat Day">
              <Select value={weeklyDay} onChange={(e) => setWeeklyDay(e.target.value)}>
                {WEEKDAYS_SHORT.map((d, idx) => (
                  <option key={d} value={idx}>{d}</option>
                ))}
              </Select>
            </Field>
          )}
          {frequency === "monthly" && (
            <div className="grid grid-cols-2 gap-2">
              <Field label="Monthly Rule">
                <Select value={monthlyMode} onChange={(e) => setMonthlyMode(e.target.value)}>
                  <option value="day_of_month">Specific Day</option>
                  <option value="end_of_month">Month End</option>
                </Select>
              </Field>
              {monthlyMode === "day_of_month" && (
                <Field label="Day of Month (1-31)">
                  <Input
                    type="number"
                    min="1"
                    max="31"
                    value={monthlyDay}
                    onChange={(e) => setMonthlyDay(e.target.value)}
                  />
                </Field>
              )}
            </div>
          )}

          <Field label="Live Camera Proof Requirement">
            <Select value={proofMode} onChange={(e) => setProofMode(e.target.value)}>
              <option value="mandatory_camera">Live Camera Photo Mandatory</option>
              <option value="optional_camera">Live Camera Optional</option>
              <option value="none">No Photo Required (Checkbox/Note Only)</option>
            </Select>
          </Field>
        </div>

        <Field label="Instructions / SOP Notes (optional)">
          <Textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Clear instructions for what the staff should verify or capture..."
          />
        </Field>

        {/* Sub-Checklist Builder */}
        <div className="rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
          <p className="text-xs font-extrabold text-slate-700">Checklist Steps (optional)</p>
          <div className="flex gap-2">
            <Input
              value={newStep}
              onChange={(e) => setNewStep(e.target.value)}
              placeholder="Add checklist step e.g. Check expiry dates on top shelf"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addStep();
                }
              }}
            />
            <Button type="button" variant="secondary" icon="plus" onClick={addStep}>Add</Button>
          </div>
          {checklist.length > 0 && (
            <div className="space-y-1.5">
              {checklist.map((step, idx) => (
                <div key={step.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-1.5 text-xs">
                  <span className="font-medium text-slate-700">{idx + 1}. {step.label}</span>
                  <IconButton
                    icon="x"
                    tone="rose"
                    title="Remove step"
                    onClick={() => setChecklist((prev) => prev.filter((s) => s.id !== step.id))}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Assign To Employees */}
        <div className="rounded-2xl border border-slate-200 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-extrabold text-slate-700">
              Assign To Staff * ({assignedTo.length} selected)
            </p>
            <button
              type="button"
              onClick={() =>
                setAssignedTo(assignedTo.length === employees.length ? [] : employees.map((e) => e.id))
              }
              className="cursor-pointer text-[11px] font-bold text-indigo-600 hover:underline"
            >
              {assignedTo.length === employees.length ? "Clear All" : "Select All Active"}
            </button>
          </div>
          <div className="grid max-h-40 gap-2 overflow-y-auto sm:grid-cols-2 md:grid-cols-3">
            {employees.map((emp) => {
              const checked = assignedTo.includes(emp.id);
              return (
                <button
                  key={emp.id}
                  type="button"
                  onClick={() => toggleEmp(emp.id)}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                    checked
                      ? "border-indigo-500 bg-indigo-50 text-indigo-900 font-bold"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <span
                    className={`grid h-4 w-4 shrink-0 place-items-center rounded text-[10px] ${
                      checked ? "bg-indigo-600 text-white" : "border border-slate-300"
                    }`}
                  >
                    {checked ? "✓" : ""}
                  </span>
                  <span className="truncate">{emp.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </form>
    </Dialog>
  );
}
