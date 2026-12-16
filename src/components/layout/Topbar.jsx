import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Icon from "../Icon";
import { Avatar } from "../Brand";
import { useAuth } from "../../context/contexts";
import useNow from "../../hooks/useNow";
import { TZ } from "../../utils/format";

export default function Topbar({ onMenu }) {
  const { user, clinicName, branches = [], activeBranchId = "all", activeBranch, selectBranch } = useAuth();
  const now = useNow(30000);
  const [branchMenuOpen, setBranchMenuOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setBranchMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const date = now.toLocaleDateString("en-IN", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const time = now.toLocaleTimeString("en-IN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: true });
  const activeBranches = branches.filter((b) => b.isActive !== false);

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-3 border-b border-slate-200/70 bg-white/80 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onMenu}
        className="grid h-10 w-10 cursor-pointer place-items-center rounded-xl text-slate-600 hover:bg-slate-100 lg:hidden"
        aria-label="Open menu"
      >
        <Icon name="menu" className="h-5 w-5" />
      </button>

      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-slate-800">{clinicName}</p>
        <p className="hidden truncate text-xs text-slate-400 sm:block">
          {date} · {time} IST
        </p>
      </div>

      {/* Clinic Branch Switcher (Cliniify-style) */}
      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setBranchMenuOpen((o) => !o)}
          className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-teal-500/50 bg-white px-3.5 py-1.5 text-xs font-bold text-teal-700 shadow-sm transition hover:border-teal-600 hover:bg-teal-50/50"
          title="Switch clinic / branch view"
        >
          <Icon name="building" className="h-4 w-4 text-teal-600" />
          <span className="max-w-[160px] truncate sm:max-w-[220px]">
            {activeBranch ? activeBranch.name : "All Clinics"}
          </span>
          <span className="text-[10px] text-teal-600">▼</span>
        </button>

        {branchMenuOpen && (
          <div className="absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white py-1.5 shadow-xl shadow-slate-900/15">
            <div className="border-b border-slate-100 px-3.5 py-2">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Clinic / Branch View</p>
            </div>
            <div className="max-h-64 overflow-y-auto py-1">
              <button
                type="button"
                onClick={() => { selectBranch("all"); setBranchMenuOpen(false); }}
                className={`flex w-full cursor-pointer items-center justify-between px-3.5 py-2 text-left text-xs font-bold transition ${
                  activeBranchId === "all" ? "bg-indigo-600 text-white" : "text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span>All Clinics &amp; Branches</span>
                <span className={`text-[10px] ${activeBranchId === "all" ? "text-indigo-100" : "text-slate-400"}`}>Combined</span>
              </button>
              {activeBranches.map((b) => {
                const selected = b.id === activeBranchId;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => { selectBranch(b.id); setBranchMenuOpen(false); }}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2 text-left text-xs font-semibold transition ${
                      selected ? "bg-indigo-600 text-white" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate font-bold">{b.name}</p>
                      <p className={`truncate text-[10px] ${selected ? "text-indigo-100" : "text-slate-400"}`}>
                        {[b.code, b.city, b.isBranchUpiOverride ? `UPI: ${b.upiId}` : null].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    {selected && <Icon name="check" className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
            <div className="border-t border-slate-100 px-2 pt-1.5 pb-0.5">
              <Link
                to="/admin/branches"
                onClick={() => setBranchMenuOpen(false)}
                className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-xs font-bold text-indigo-600 hover:bg-indigo-50"
              >
                <Icon name="settings" className="h-3.5 w-3.5" /> Manage Branches &amp; UPI
              </Link>
            </div>
          </div>
        )}
      </div>

      <Link to="/admin/account" className="flex items-center gap-3 rounded-2xl p-1.5 pr-3 transition hover:bg-slate-100">
        <Avatar name={user?.name} size={34} />
        <div className="hidden leading-tight sm:block">
          <p className="text-sm font-bold text-slate-800">{user?.name}</p>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-500">Administrator</p>
        </div>
      </Link>
    </header>
  );
}
