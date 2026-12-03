import Brand from "../Brand";
import Icon from "../Icon";
import { CLINIC } from "../../utils/clinic";

const POINTS = [
  { icon: "users", text: "Create employee IDs, passwords & salaries" },
  { icon: "calendarCheck", text: "Live attendance with selfies & corrections" },
  { icon: "wallet", text: "Auto payroll with finalize & lock" },
];

/** Split layout for the login / setup screens. */
export default function AuthShell({ title, subtitle, children }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-[#060816] p-12 text-white lg:flex lg:flex-col">
        <div className="bg-grid mask-radial absolute inset-0" />
        <div className="animate-blob absolute -left-24 top-10 h-80 w-80 rounded-full bg-indigo-600/40 blur-[100px]" />
        <div className="animate-blob absolute -bottom-20 right-0 h-80 w-80 rounded-full bg-fuchsia-600/30 blur-[100px]" style={{ animationDelay: "-5s" }} />

        <div className="relative">
          <Brand dark size={46} />
        </div>

        <div className="relative mt-auto max-w-md">
          <p className="animate-fade-up text-xs font-bold uppercase tracking-[0.3em] text-indigo-300/70">{CLINIC.portal}</p>
          <h2 className="animate-fade-up mt-3 text-4xl font-extrabold leading-tight" style={{ animationDelay: "0.1s" }}>
            Run the clinic team <span className="text-shine">from one place.</span>
          </h2>
          <ul className="mt-8 space-y-3">
            {POINTS.map((p, i) => (
              <li
                key={p.text}
                className="animate-slide-left glass flex items-center gap-3 rounded-2xl px-4 py-3 text-sm text-indigo-50/90"
                style={{ animationDelay: `${0.25 + i * 0.1}s` }}
              >
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-white/10">
                  <Icon name={p.icon} className="h-[18px] w-[18px]" />
                </span>
                {p.text}
              </li>
            ))}
          </ul>
          <p className="font-signature mt-10 text-lg text-indigo-200/70">— {CLINIC.doctor}</p>
        </div>
      </aside>

      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="animate-fade-up w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Brand size={42} />
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-slate-500">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}
