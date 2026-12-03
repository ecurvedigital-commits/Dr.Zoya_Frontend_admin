import Icon from "./Icon";
import useCountUp from "../hooks/useCountUp";

const TONES = {
  emerald: { icon: "from-emerald-400 to-teal-500 shadow-emerald-500/30", bar: "from-emerald-400 to-teal-500", glow: "bg-emerald-400/15" },
  rose: { icon: "from-rose-400 to-pink-500 shadow-rose-500/30", bar: "from-rose-400 to-pink-500", glow: "bg-rose-400/15" },
  amber: { icon: "from-amber-400 to-orange-500 shadow-amber-500/30", bar: "from-amber-400 to-orange-500", glow: "bg-amber-400/15" },
  indigo: { icon: "from-indigo-500 to-violet-500 shadow-indigo-500/30", bar: "from-indigo-500 to-violet-500", glow: "bg-indigo-400/15" },
  slate: { icon: "from-slate-400 to-slate-500 shadow-slate-500/30", bar: "from-slate-300 to-slate-400", glow: "bg-slate-400/15" },
  sky: { icon: "from-sky-400 to-cyan-500 shadow-sky-500/30", bar: "from-sky-400 to-cyan-500", glow: "bg-sky-400/15" },
};

export default function StatCard({ label, value = 0, prefix = "", suffix = "", hint, icon, tone = "indigo", ratio, delay = 0 }) {
  const n = useCountUp(Number(value) || 0);
  const t = TONES[tone] || TONES.indigo;
  return (
    <div
      className="animate-fade-up card group relative overflow-hidden p-5 transition duration-300 hover:-translate-y-1"
      style={{ animationDelay: `${delay}s` }}
    >
      <div className={`absolute -right-10 -top-10 h-32 w-32 rounded-full ${t.glow} blur-2xl transition duration-500 group-hover:scale-150`} />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-2 truncate text-3xl font-extrabold tabular-nums tracking-tight text-slate-900">
            {prefix}
            {n.toLocaleString("en-IN")}
            <span className="ml-0.5 text-lg text-slate-400">{suffix}</span>
          </p>
        </div>
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg transition group-hover:rotate-6 group-hover:scale-110 ${t.icon}`}>
          <Icon name={icon} className="h-5 w-5" />
        </span>
      </div>
      {ratio != null && (
        <div className="relative mt-4 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className={`animate-grow-x h-full origin-left rounded-full bg-gradient-to-r ${t.bar}`}
            style={{ width: `${Math.min(100, Math.max(0, ratio * 100))}%`, animationDelay: `${delay + 0.2}s` }}
          />
        </div>
      )}
      {hint && <p className="relative mt-3 text-xs text-slate-400">{hint}</p>}
    </div>
  );
}
