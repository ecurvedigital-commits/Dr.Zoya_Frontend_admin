import { CLINIC } from "../utils/clinic";
import { initials } from "../utils/format";

/** Tooth emblem with a sparkle. */
export function Logo({ size = 44, animated = false }) {
  return (
    <div
<<<<<<< Updated upstream
      className="relative grid shrink-0 place-items-center bg-gradient-to-br from-sky-400 via-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/30 ring-1 ring-white/25"
      style={{ width: size, height: size, borderRadius: size * 0.3 }}
=======
      className={`relative grid shrink-0 place-items-center overflow-hidden bg-white shadow-md shadow-indigo-500/20 ring-1 ring-slate-200/80 ${animated ? "transition-transform duration-500" : ""
        }`}
      style={{ width: size, height: size, borderRadius: Math.round(size * 0.26) }}
>>>>>>> Stashed changes
    >
      <span className="absolute inset-0 bg-gradient-to-b from-white/30 to-transparent" style={{ borderRadius: size * 0.3 }} />
      <svg
        viewBox="0 0 48 48"
        fill="none"
        stroke="white"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={`relative ${animated ? "draw-path" : ""}`}
        style={{ width: size * 0.62, height: size * 0.62 }}
        aria-hidden="true"
      >
        <path
          pathLength="1"
          d="M24 9.5c-3.1-2.6-8.9-2.8-12.3.1-3.6 3.1-3.9 9-1.8 14.5 1.4 3.7 3 7.1 4.1 10.9.8 3 2 7.5 4.9 7.5 2.3 0 2.5-4.4 3.2-7.2.5-1.7 1.1-3.1 1.9-3.1s1.4 1.4 1.9 3.1c.7 2.8.9 7.2 3.2 7.2 2.9 0 4.1-4.5 4.9-7.5 1.1-3.8 2.7-7.2 4.1-10.9 2.1-5.5 1.8-11.4-1.8-14.5-3.4-2.9-9.2-2.7-12.3-.1Z"
        />
        <path pathLength="1" d="M15.5 15.5c-1.2 1.3-1.6 3.2-1.1 5.2" opacity="0.7" />
        <path pathLength="1" d="M37 4.5v6M34 7.5h6" strokeWidth="2.6" />
      </svg>
    </div>
  );
}

export default function Brand({ dark = false, compact = false, size = 40 }) {
  return (
<<<<<<< Updated upstream
    <div className="flex items-center gap-3" aria-label={`${CLINIC.name} ${CLINIC.portal}`}>
      <Logo size={size} />
      {!compact && (
        <div className="leading-none">
          <p className={`text-xl font-extrabold tracking-tight ${dark ? "text-white" : "text-slate-900"}`}>
            <span className="bg-gradient-to-r from-sky-400 via-indigo-400 to-violet-400 bg-clip-text text-transparent">
              {CLINIC.short}
            </span>
            <span className={`ml-1.5 rounded-md px-1.5 py-0.5 align-middle text-[9px] font-bold uppercase tracking-wider ${dark ? "bg-fuchsia-500/20 text-fuchsia-200" : "bg-indigo-50 text-indigo-600"}`}>
              Admin
            </span>
          </p>
          <p className={`mt-1 whitespace-nowrap text-[8.5px] font-bold tracking-[0.22em] ${dark ? "text-indigo-200/60" : "text-slate-400"}`}>
            {CLINIC.tagline}
          </p>
        </div>
      )}
=======
    <div className="flex items-center gap-2.5" aria-label={`${CLINIC.name} ${CLINIC.portal}`}>
      <div
        className={`inline-flex items-center rounded-xl bg-white px-2.5 py-1.5 shadow-sm ${dark ? "ring-1 ring-white/20" : "ring-1 ring-slate-200/80"
          }`}
      >
        <img
          src={clinicLogo}
          alt={CLINIC.name}
          className={`${imgHeightCls} w-auto max-w-[185px] object-contain select-none`}
          draggable={false}
        />
      </div>
>>>>>>> Stashed changes
    </div>
  );
}

export function Avatar({ name, size = 40, ring = true, className = "" }) {
  return (
    <div
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-gradient-to-br from-sky-500 via-indigo-500 to-violet-500 font-bold text-white ${ring ? "shadow-md shadow-indigo-500/20 ring-2 ring-white" : ""
        } ${className}`}
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials(name)}
    </div>
  );
}
