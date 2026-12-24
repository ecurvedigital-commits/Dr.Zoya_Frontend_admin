import { NavLink } from "react-router-dom";
import Brand, { Avatar } from "../Brand";
import Icon from "../Icon";
import { useAuth } from "../../context/contexts";

const NAV = [
  {
    section: "Overview",
    items: [{ to: "/admin", label: "Dashboard", icon: "dashboard", end: true }],
  },
  {
    section: "People",
    items: [
      { to: "/admin/employees", label: "Employees", icon: "users" },
      { to: "/admin/staff-access", label: "Staff Access", icon: "shield" },
      { to: "/admin/staff-tasks", label: "Staff Tasks", icon: "clipboard" },
      { to: "/admin/attendance", label: "Attendance", icon: "calendarCheck" },
      { to: "/admin/payroll", label: "Payroll", icon: "wallet" },
    ],
  },
  {
    section: "Clinic & Patients",
    items: [
      { to: "/admin/patients", label: "Patients", icon: "users" },
      { to: "/admin/appointments", label: "Appointments", icon: "calendar" },
      { to: "/admin/consultations", label: "Consultations", icon: "clipboard" },
    ],
  },
  {
    section: "Inventory",
    items: [
      { to: "/admin/inventory", label: "Inventory Overview", icon: "barChart", end: true },
      { to: "/admin/inventory/products", label: "Products", icon: "box" },
      { to: "/admin/inventory/categories", label: "Categories", icon: "tag" },
      { to: "/admin/inventory/suppliers", label: "Suppliers", icon: "truck" },
      { to: "/admin/inventory/purchases", label: "Purchase Orders", icon: "cart" },
      { to: "/admin/inventory/inward", label: "Stock Inward", icon: "download" },
      { to: "/admin/inventory/stock", label: "Stock & Movements", icon: "sliders" },
      { to: "/admin/inventory/batches", label: "Batches & Expiry", icon: "layers" },
      { to: "/admin/inventory/sales", label: "Product Sales", icon: "rupee" },
      { to: "/admin/inventory/reports", label: "Inventory Reports", icon: "fileText" },
    ],
  },
  {
    section: "Finance",
    items: [
      { to: "/admin/finance/expenses", label: "Clinic Expenses", icon: "wallet" },
      { to: "/admin/finance/pnl", label: "Profit & Loss", icon: "trending" },
    ],
  },
  {
    section: "System",
    items: [
      { to: "/admin/branches", label: "Branches & UPI", icon: "building" },
      { to: "/admin/settings", label: "Settings", icon: "settings" },
      { to: "/admin/audit-logs", label: "Audit Logs", icon: "history" },
      { to: "/admin/account", label: "My Account", icon: "shield" },
    ],
  },
];

function NavItem({ item, collapsed, index, onNavigate }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      style={{ animationDelay: `${0.05 + index * 0.05}s` }}
      className={({ isActive }) =>
        `animate-slide-left group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-semibold transition-all duration-300 ${collapsed ? "justify-center" : ""
        } ${isActive
          ? "bg-gradient-to-r from-indigo-500/90 to-violet-500/80 text-white shadow-lg shadow-indigo-900/50"
          : "text-indigo-100/70 hover:bg-white/5 hover:text-white"
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <span className="absolute -left-4 top-1/2 h-7 w-1.5 -translate-y-1/2 rounded-r-full bg-fuchsia-400 shadow-[0_0_12px_rgba(232,121,249,0.8)]" />
          )}
          <Icon name={item.icon} className="h-5 w-5 shrink-0 transition group-hover:scale-110" />
          {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
        </>
      )}
    </NavLink>
  );
}

export default function Sidebar({ collapsed, mobileOpen, onClose, onToggleCollapse }) {
  const { user, logout } = useAuth();
  let navIndex = 0;

  return (
    <>
      <div
        onClick={onClose}
        className={`fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-sm transition-opacity lg:hidden ${mobileOpen ? "opacity-100" : "pointer-events-none opacity-0"
          }`}
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col overflow-hidden bg-[#0b0a1f] text-white transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] lg:static lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"
          } ${collapsed ? "w-[88px]" : "w-[272px]"}`}
      >
        <div className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-indigo-600/30 blur-[90px]" />
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-64 w-64 rounded-full bg-fuchsia-600/20 blur-[90px]" />

        <div className={`relative flex items-center px-5 pb-4 pt-6 ${collapsed ? "justify-center" : "justify-between"}`}>
          <Brand dark compact={collapsed} size={40} />
          {!collapsed && (
            <button
              type="button"
              onClick={onClose}
              className="grid h-9 w-9 cursor-pointer place-items-center rounded-xl text-indigo-200/60 hover:bg-white/10 lg:hidden"
              aria-label="Close menu"
            >
              <Icon name="x" className="h-5 w-5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          className="absolute right-3 top-[4.6rem] hidden h-7 w-7 cursor-pointer place-items-center rounded-lg border border-white/10 bg-white/5 text-indigo-200/70 transition hover:bg-white/15 hover:text-white lg:grid"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <Icon name="chevronsLeft" className={`h-3.5 w-3.5 transition-transform duration-500 ${collapsed ? "rotate-180" : ""}`} />
        </button>

        <nav className="scrollbar-thin relative mt-6 flex-1 space-y-6 overflow-y-auto overflow-x-hidden px-4">
          {NAV.map((group) => (
            <div key={group.section}>
              {!collapsed ? (
                <p className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[0.22em] text-indigo-200/35">{group.section}</p>
              ) : (
                <div className="mx-auto mb-3 h-px w-8 bg-white/10" />
              )}
              <div className="space-y-1">
                {(group.items || []).map((item) => (
                  <NavItem key={item.to} item={item} collapsed={collapsed} index={navIndex++} onNavigate={onClose} />
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className={`relative m-4 flex items-center gap-3 rounded-2xl bg-white/5 p-2.5 ${collapsed ? "flex-col" : ""}`}>
          <Avatar name={user?.name} size={38} ring={false} />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{user?.name}</p>
              <p className="truncate text-[11px] text-indigo-100/50">{user?.email}</p>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-indigo-200/60 transition hover:bg-rose-500/20 hover:text-rose-300"
            title="Logout"
            aria-label="Logout"
          >
            <Icon name="logout" className="h-[18px] w-[18px]" />
          </button>
        </div>
      </aside>
    </>
  );
}
