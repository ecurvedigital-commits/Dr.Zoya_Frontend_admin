import { Logo } from "./Brand";
import Icon from "./Icon";

/** Full-page loader while the session is being restored. */
export function FullScreenLoader({ label = "Loading admin panel…" }) {
  return (
    <div className="grid min-h-screen place-items-center bg-[#060816] text-white">
      <div className="flex flex-col items-center gap-5">
        <div className="relative">
          <span className="animate-pulse-ring absolute inset-0 rounded-[18px] bg-indigo-500/40" />
          <Logo size={60} />
        </div>
        <p className="text-sm text-indigo-100/70">{label}</p>
      </div>
    </div>
  );
}

/** Inline spinner block for cards and sections. */
export function Spinner({ label = "Loading…", className = "py-16" }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 text-sm text-slate-400 ${className}`}>
      <span className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-100 border-t-indigo-500" />
      {label}
    </div>
  );
}

/** Error block with a retry button. */
export function ErrorState({ message, onRetry, className = "py-14" }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-3 text-center ${className}`}>
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-500">
        <Icon name="alert" className="h-6 w-6" />
      </span>
      <p className="max-w-sm text-sm font-medium text-slate-600">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={() => onRetry()}
          className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-md shadow-indigo-500/30 transition hover:bg-indigo-700"
        >
          <Icon name="refresh" className="h-4 w-4" /> Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon = "clipboard", title, hint, action, className = "py-14" }) {
  return (
    <div className={`flex flex-col items-center justify-center gap-2 text-center ${className}`}>
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-500">
        <Icon name={icon} className="h-6 w-6" />
      </span>
      <p className="mt-1 text-sm font-bold text-slate-700">{title}</p>
      {hint && <p className="max-w-sm text-xs text-slate-400">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
