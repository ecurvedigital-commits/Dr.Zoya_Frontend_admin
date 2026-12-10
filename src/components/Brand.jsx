import clinicLogo from "../assets/clinic-logo.png";
import clinicMark from "../assets/clinic-mark.png";
import { CLINIC } from "../utils/clinic";
import { initials } from "../utils/format";

/** Official DNA Skin & Dental square emblem (D + Tooth). */
export function Logo({ size = 44, animated = false }) {
  return (
    <div
      className={`relative grid shrink-0 place-items-center overflow-hidden bg-white shadow-md shadow-indigo-500/20 ring-1 ring-slate-200/80 ${
        animated ? "transition-transform duration-500" : ""
      }`}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.26) }}
    >
      <img
        src={clinicMark}
        alt={CLINIC.name}
        className="h-[84%] w-[84%] object-contain select-none"
        draggable={false}
      />
    </div>
  );
}

/** Official full horizontal DNA Skin & Dental Clinic logo (falls back to square emblem when sidebar is collapsed). */
export default function Brand({ dark = false, compact = false, size = 40 }) {
  if (compact) {
    return (
      <div className="flex items-center justify-center" aria-label={`${CLINIC.name} ${CLINIC.portal}`}>
        <Logo size={size} />
      </div>
    );
  }

  const imgHeightCls = size >= 44 ? "h-11" : "h-9";

  return (
    <div className="flex items-center gap-2.5" aria-label={`${CLINIC.name} ${CLINIC.portal}`}>
      <div
        className={`inline-flex items-center rounded-xl bg-white px-2.5 py-1.5 shadow-sm ${
          dark ? "ring-1 ring-white/20" : "ring-1 ring-slate-200/80"
        }`}
      >
        <img
          src={clinicLogo}
          alt={CLINIC.name}
          className={`${imgHeightCls} w-auto max-w-[185px] object-contain select-none`}
          draggable={false}
        />
      </div>
    </div>
  );
}

export function Avatar({ name, size = 40, ring = true, className = "" }) {
  return (
    <div
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-500 font-bold text-white ${
        ring ? "shadow-md shadow-indigo-500/20 ring-2 ring-white" : ""
      } ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials(name)}
    </div>
  );
}
