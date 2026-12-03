import { useCallback, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Icon from "../components/Icon";
import { ToastContext } from "./contexts";

const TONES = {
  success: { icon: "check", cls: "bg-emerald-500" },
  error: { icon: "alert", cls: "bg-rose-500" },
  info: { icon: "bell", cls: "bg-indigo-500" },
};

export default function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const push = useCallback(
    (type, message) => {
      const id = ++idRef.current;
      setToasts((t) => [...t.slice(-3), { id, type, message }]);
      window.setTimeout(() => dismiss(id), type === "error" ? 6000 : 3500);
    },
    [dismiss],
  );

  const api = useMemo(
    () => ({
      success: (m) => push("success", m),
      error: (m) => push("error", m),
      info: (m) => push("info", m),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      {createPortal(
        <div className="pointer-events-none fixed inset-x-0 top-4 z-[60] flex flex-col items-center gap-2 px-4 sm:items-end sm:pr-6">
          {toasts.map((t) => {
            const tone = TONES[t.type];
            return (
              <div
                key={t.id}
                role="status"
                className="animate-slide-right pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl shadow-slate-900/10"
              >
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-white ${tone.cls}`}>
                  <Icon name={tone.icon} className="h-4 w-4" strokeWidth={2.4} />
                </span>
                <p className="flex-1 pt-0.5 text-sm font-medium text-slate-700">{t.message}</p>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  className="cursor-pointer text-slate-400 hover:text-slate-700"
                  aria-label="Dismiss"
                >
                  <Icon name="x" className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}
