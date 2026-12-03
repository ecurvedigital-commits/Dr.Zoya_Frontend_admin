import { Link } from "react-router-dom";
import Icon from "../Icon";
import { Avatar } from "../Brand";
import { useAuth } from "../../context/contexts";
import useNow from "../../hooks/useNow";
import { TZ } from "../../utils/format";

export default function Topbar({ onMenu }) {
  const { user, clinicName } = useAuth();
  const now = useNow(30000);

  const date = now.toLocaleDateString("en-IN", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const time = now.toLocaleTimeString("en-IN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: true });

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
