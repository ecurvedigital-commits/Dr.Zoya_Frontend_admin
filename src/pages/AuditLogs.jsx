import { useState } from "react";
import { auditApi } from "../api/services";
import useAsync from "../hooks/useAsync";
import Icon from "../components/Icon";
import { EmptyState, ErrorState, Spinner } from "../components/Loader";
import { Button, Card, IconButton, PageHeader, Pill } from "../components/ui";
import { formatDateTime } from "../utils/format";

const LIMIT = 25;

const ACTION_TONE = (a = "") =>
  a.includes("delete") || a.includes("deactivate") ? "rose" : a.includes("create") || a.includes("finalize") ? "emerald" : a.includes("reopen") ? "amber" : "indigo";

/** Keys whose value changed between before and after. */
function diffKeys(before, after) {
  if (!before || !after || typeof before !== "object" || typeof after !== "object") return null;
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
}

const show = (v) => (v === undefined ? "—" : typeof v === "object" && v !== null ? JSON.stringify(v) : String(v));

function LogItem({ log }) {
  const [open, setOpen] = useState(false);
  const changed = diffKeys(log.before, log.after);
  const target = log.target?.label || log.target?.id;
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
          <Icon name="history" className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Pill tone={ACTION_TONE(log.action)}>{log.action}</Pill>
            <span className="text-sm font-semibold text-slate-700">
              {log.target?.type}
              {target && <span className="text-slate-400"> · {target}</span>}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {log.actor?.name || "System"} · {formatDateTime(log.at)}
          </p>
          {log.reason && <p className="mt-1.5 text-sm text-slate-600">“{log.reason}”</p>}
          {changed && changed.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {changed.slice(0, 6).map((k) => (
                <span key={k} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                  <b>{k}</b>: {show(log.before[k])} → {show(log.after[k])}
                </span>
              ))}
            </div>
          )}
        </div>
        {(log.before || log.after) && (
          <button type="button" onClick={() => setOpen((o) => !o)} className="cursor-pointer text-xs font-bold text-indigo-600 hover:underline">
            {open ? "Hide" : "Details"}
          </button>
        )}
      </div>
      {open && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {["before", "after"].map((k) => (
            <div key={k}>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">{k}</p>
              <pre className="scrollbar-thin max-h-64 overflow-auto rounded-xl bg-slate-900 p-3 text-[11px] leading-relaxed text-slate-100">
                {log[k] ? JSON.stringify(log[k], null, 2) : "null"}
              </pre>
            </div>
          ))}
        </div>
      )}
    </li>
  );
}

export default function AuditLogs() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useAsync(() => auditApi.list({ page, limit: LIMIT }), [page]);
  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <>
      <PageHeader title="Audit logs" subtitle="Every admin create or update, newest first · passwords are never stored" />
      <Card bodyClass="p-0" title={data ? `${data.total} entries` : "Entries"} action={<IconButton icon="refresh" title="Refresh" onClick={() => reload()} />}>
        {loading && !data ? (
          <Spinner label="Loading audit trail…" />
        ) : error && !data ? (
          <ErrorState message={error.message} onRetry={reload} />
        ) : data.items.length === 0 ? (
          <EmptyState icon="history" title="No audit entries yet" />
        ) : (
          <>
            <ul className={`divide-y divide-slate-100 ${loading ? "opacity-60" : ""}`}>
              {data.items.map((log) => (
                <LogItem key={log.id} log={log} />
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-1">
                <Button size="sm" variant="secondary" icon="chevronLeft" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  Prev
                </Button>
                <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
