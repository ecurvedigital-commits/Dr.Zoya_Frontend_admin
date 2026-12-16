import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "../components/layout/Sidebar";
import Topbar from "../components/layout/Topbar";
import { useAuth } from "../context/contexts";

export default function AdminLayout() {
  const { activeBranchId = "all", activeBranch, selectBranch } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("dna.admin.sidebar") === "1");

  const toggleCollapse = () =>
    setCollapsed((c) => {
      localStorage.setItem("dna.admin.sidebar", c ? "0" : "1");
      return !c;
    });

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <Sidebar
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onClose={() => setMobileOpen(false)}
        onToggleCollapse={toggleCollapse}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onMenu={() => setMobileOpen(true)} />
        {activeBranch && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-teal-200/80 bg-teal-50/70 px-4 py-1.5 text-xs text-teal-900 sm:px-6 lg:px-8">
            <span>
              Viewing branch: <b>{activeBranch.name}</b>
              {activeBranch.city ? ` (${activeBranch.city})` : ""}
              {activeBranch.effectiveUpiId ? ` · UPI: ${activeBranch.effectiveUpiId}` : ""}
            </span>
            <button
              type="button"
              onClick={() => selectBranch("all")}
              className="cursor-pointer font-bold text-teal-700 underline hover:text-teal-900"
            >
              Show All Clinics
            </button>
          </div>
        )}
        <main className="scrollbar-thin bg-grid-light flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <Outlet key={activeBranchId} />
          </div>
        </main>
      </div>
    </div>
  );
}
