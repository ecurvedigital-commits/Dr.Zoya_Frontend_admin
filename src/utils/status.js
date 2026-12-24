// Day status → label, short code and colours (API reference: "Day status & pay weights").
export const STATUS = {
  full_day: { label: "Full Day", short: "P", badge: "bg-emerald-50 text-emerald-700 ring-emerald-200", dot: "bg-emerald-500", cell: "bg-emerald-500 text-white" },
  short_leave: { label: "Short Leave", short: "SL", badge: "bg-amber-50 text-amber-700 ring-amber-200", dot: "bg-amber-500", cell: "bg-amber-400 text-white" },
  half_day: { label: "Half Day", short: "HD", badge: "bg-orange-50 text-orange-700 ring-orange-200", dot: "bg-orange-500", cell: "bg-orange-500 text-white" },
  absent: { label: "Absent", short: "A", badge: "bg-rose-50 text-rose-700 ring-rose-200", dot: "bg-rose-500", cell: "bg-rose-500 text-white" },
  paid_leave: { label: "Paid Leave", short: "PL", badge: "bg-indigo-50 text-indigo-700 ring-indigo-200", dot: "bg-indigo-500", cell: "bg-indigo-500 text-white" },
  unpaid_leave: { label: "Unpaid Leave", short: "UL", badge: "bg-slate-100 text-slate-600 ring-slate-200", dot: "bg-slate-400", cell: "bg-slate-400 text-white" },
  weekly_off: { label: "Weekly Off", short: "WO", badge: "bg-slate-100 text-slate-600 ring-slate-200", dot: "bg-slate-400", cell: "bg-slate-300 text-slate-700" },
  missed_punch: { label: "Missed Punch", short: "MP", badge: "bg-red-50 text-red-700 ring-red-300", dot: "bg-red-600", cell: "bg-red-600 text-white" },
  on_duty: { label: "On Duty", short: "OD", badge: "bg-sky-50 text-sky-700 ring-sky-200", dot: "bg-sky-500 animate-pulse", cell: "bg-sky-500 text-white" },
  pending: { label: "Not Punched", short: "—", badge: "bg-slate-50 text-slate-500 ring-slate-200", dot: "bg-slate-300", cell: "bg-slate-100 text-slate-400" },
  upcoming: { label: "Upcoming", short: "", badge: "bg-white text-slate-400 ring-slate-200", dot: "bg-slate-200", cell: "bg-slate-50 text-slate-300" },
  not_joined: { label: "Not Joined", short: "", badge: "bg-white text-slate-400 ring-slate-200", dot: "bg-slate-200", cell: "bg-slate-50 text-slate-300" },
  inactive: { label: "Inactive", short: "", badge: "bg-white text-slate-400 ring-slate-200", dot: "bg-slate-200", cell: "bg-slate-50 text-slate-300" },
};

export const statusMeta = (s) => STATUS[s] || { label: s || "—", short: "?", badge: "bg-slate-50 text-slate-500 ring-slate-200", dot: "bg-slate-300", cell: "bg-slate-100 text-slate-500" };

/** Statuses that appear in the payroll `counts` object, in display order. */
export const COUNT_KEYS = ["full_day", "short_leave", "half_day", "absent", "weekly_off", "missed_punch"];
