import { useEffect } from "react";
import { createPortal } from "react-dom";

export default function Modal({ open, onClose, children, maxWidth = "max-w-lg", label }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && onClose?.();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-3 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={label}
    >
      <div
        className="animate-fade-in absolute inset-0 bg-slate-950/55 backdrop-blur-md"
        onClick={onClose}
      />
      <div className={`animate-scale-in relative w-full ${maxWidth}`}>{children}</div>
    </div>,
    document.body,
  );
}
