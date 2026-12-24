// Small shared UI building blocks.
import { useState } from "react";
import Icon from "./Icon";
import Modal from "./Modal";
import { statusMeta } from "../utils/status";

const BTN = {
  primary:
    "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/30 hover:from-indigo-700 hover:to-violet-700",
  secondary: "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
  danger: "bg-rose-600 text-white shadow-md shadow-rose-500/30 hover:bg-rose-700",
  success: "bg-emerald-600 text-white shadow-md shadow-emerald-500/30 hover:bg-emerald-700",
  ghost: "text-slate-600 hover:bg-slate-100",
};

export function Button({ variant = "primary", size = "md", icon, loading, children, className = "", ...rest }) {
  const sz = size === "sm" ? "px-3 py-1.5 text-xs rounded-lg" : "px-4 py-2.5 text-sm rounded-xl";
  return (
    <button
      type="button"
      {...rest}
      disabled={loading || rest.disabled}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 font-bold transition disabled:cursor-not-allowed disabled:opacity-60 ${sz} ${BTN[variant]} ${className}`}
    >
      {loading ? (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      ) : (
        icon && <Icon name={icon} className={size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4"} />
      )}
      {children}
    </button>
  );
}

export function IconButton({ icon, title, tone = "slate", className = "", ...rest }) {
  const tones = {
    slate: "text-slate-500 hover:bg-slate-100 hover:text-slate-800",
    indigo: "text-indigo-500 hover:bg-indigo-50 hover:text-indigo-700",
    rose: "text-rose-500 hover:bg-rose-50 hover:text-rose-700",
    emerald: "text-emerald-600 hover:bg-emerald-50 hover:text-emerald-700",
    amber: "text-amber-600 hover:bg-amber-50 hover:text-amber-700",
  };
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      {...rest}
      className={`grid h-8 w-8 cursor-pointer place-items-center rounded-lg transition disabled:opacity-40 ${tones[tone]} ${className}`}
    >
      <Icon name={icon} className="h-4 w-4" />
    </button>
  );
}

export function Field({ label, error, hint, children, className = "" }) {
  return (
    <label className={`block ${className}`}>
      {label && <span className="mb-1.5 block text-xs font-bold text-slate-600">{label}</span>}
      {children}
      {error ? (
        <span className="mt-1 block text-xs font-medium text-rose-600">{error}</span>
      ) : (
        hint && <span className="mt-1 block text-[11px] text-slate-400">{hint}</span>
      )}
    </label>
  );
}

const INPUT_BASE =
  "rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100 disabled:bg-slate-50 disabled:text-slate-400";

function inputBase(className = "") {
  const hasWidth = /(?:^|\s)(?:[a-z]+:)*w-(?:auto|full|fit|min|max|screen|\d+(?:\.\d+)?|\[[^\]]+\]|\d+\/\d+)(?=\s|$)/.test(
    className,
  );
  return hasWidth ? INPUT_BASE : `w-full ${INPUT_BASE}`;
}

export function Input({ className = "", invalid, ...rest }) {
  return <input {...rest} className={`${inputBase(className)} ${invalid ? "border-rose-300 focus:border-rose-400 focus:ring-rose-100" : ""} ${className}`} />;
}

export function PasswordInput({ className = "", ...rest }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...rest} type={show ? "text" : "password"} className={`pr-11 ${className}`} />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute right-2 top-1/2 grid h-8 w-8 -translate-y-1/2 cursor-pointer place-items-center rounded-lg text-slate-400 hover:text-slate-700"
        aria-label={show ? "Hide password" : "Show password"}
      >
        <Icon name={show ? "eyeOff" : "eye"} className="h-4 w-4" />
      </button>
    </div>
  );
}

export function Select({ className = "", children, ...rest }) {
  return (
    <select {...rest} className={`${inputBase(className)} cursor-pointer pr-8 ${className}`}>
      {children}
    </select>
  );
}

export function Textarea({ className = "", ...rest }) {
  return <textarea rows={3} {...rest} className={`${inputBase(className)} resize-none ${className}`} />;
}

export function Card({ title, subtitle, action, children, className = "", bodyClass = "p-5" }) {
  return (
    <section className={`card overflow-hidden ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div>
            {title && <h2 className="text-base font-extrabold text-slate-900">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={bodyClass}>{children}</div>
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="animate-fade-up mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function StatusBadge({ status, className = "" }) {
  const m = statusMeta(status);
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${m.badge} ${className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}

export function Pill({ tone = "slate", children }) {
  const tones = {
    slate: "bg-slate-100 text-slate-600",
    emerald: "bg-emerald-50 text-emerald-700",
    rose: "bg-rose-50 text-rose-700",
    amber: "bg-amber-50 text-amber-700",
    indigo: "bg-indigo-50 text-indigo-700",
    sky: "bg-sky-50 text-sky-700",
  };
  return <span className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${tones[tone]}`}>{children}</span>;
}

/** Modal panel with header, body and footer. */
export function Dialog({ open, onClose, title, subtitle, icon, children, footer, maxWidth = "max-w-lg" }) {
  return (
    <Modal open={open} onClose={onClose} maxWidth={maxWidth} label={title}>
      <div className="max-h-[90vh] overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-start gap-3 border-b border-slate-100 px-6 py-5">
          {icon && (
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-md shadow-indigo-500/30">
              <Icon name={icon} className="h-5 w-5" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-extrabold text-slate-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
          </div>
          <IconButton icon="x" title="Close" onClick={onClose} />
        </div>
        <div className="scrollbar-thin max-h-[65vh] overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-6 py-4">{footer}</div>}
      </div>
    </Modal>
  );
}

/** Error banner for a form-level API error. */
export function FormError({ error, message }) {
  const msg = error || message;
  if (!msg) return null;
  return (
    <div className="animate-shake mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
      <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{msg}</span>
    </div>
  );
}

/** Simple table wrapper with horizontal scroll. */
export function Table({ head, children, className = "" }) {
  return (
    <div className={`scrollbar-thin overflow-x-auto ${className}`}>
      <table className="w-full min-w-max text-left text-sm">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            {head.map((h, i) => (
              <th key={i} className={`px-4 py-3 ${typeof h === "object" ? h.className : ""}`}>
                {typeof h === "object" ? h.label : h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}

/** Previous / label / next control for months. */
export function MonthNav({ label, onPrev, onNext, nextDisabled }) {
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
      <IconButton icon="chevronLeft" title="Previous" onClick={onPrev} />
      <span className="min-w-[130px] px-2 text-center text-sm font-bold text-slate-700">{label}</span>
      <IconButton icon="chevronRight" title="Next" onClick={onNext} disabled={nextDisabled} />
    </div>
  );
}
