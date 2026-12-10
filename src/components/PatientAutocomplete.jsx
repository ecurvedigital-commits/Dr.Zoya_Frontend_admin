import { useEffect, useRef, useState } from "react";
import { financeApi } from "../api/services";
import { Input } from "./ui";

export default function PatientAutocomplete({
  name,
  phone,
  onChangeName,
  onChangePhone,
  onSelectPatient,
  placeholder = "Enter patient name",
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const timerRef = useRef(null);
  const wrapRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const fetchSuggestions = (q) => {
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      financeApi
        .suggestPatients(q)
        .then((res) => setSuggestions(res.items || []))
        .catch(() => setSuggestions([]));
    }, 180);
  };

  return (
    <div ref={wrapRef} className="grid gap-3 sm:grid-cols-2">
      <div className="relative">
        <span className="mb-1.5 block text-xs font-bold text-slate-600">Patient *</span>
        <Input
          value={name}
          onFocus={() => {
            setOpen(true);
            fetchSuggestions(name);
          }}
          onChange={(e) => {
            const val = e.target.value;
            onChangeName(val);
            setOpen(true);
            fetchSuggestions(val);
          }}
          placeholder={placeholder}
          autoComplete="off"
        />
        {open && suggestions.length > 0 && (
          <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
            <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Recent Patients
            </p>
            {suggestions.map((s, idx) => (
              <button
                key={`${s.patientName}-${s.patientPhone || idx}`}
                type="button"
                onMouseDown={(ev) => {
                  ev.preventDefault();
                  onChangeName(s.patientName);
                  if (s.patientPhone) onChangePhone(s.patientPhone);
                  onSelectPatient?.(s);
                  setOpen(false);
                }}
                className="flex w-full cursor-pointer items-center justify-between px-3 py-2 text-left text-xs hover:bg-indigo-50"
              >
                <span className="flex items-center gap-1.5 font-bold text-slate-800">
                  {s.patientCode && (
                    <span className="rounded bg-indigo-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-700">
                      {s.patientCode}
                    </span>
                  )}
                  {s.patientName}
                </span>
                {s.patientPhone && <span className="font-mono text-slate-500">{s.patientPhone}</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <span className="mb-1.5 block text-xs font-bold text-slate-600">Patient Phone</span>
        <Input
          value={phone}
          onChange={(e) => onChangePhone(e.target.value)}
          placeholder="10-digit mobile"
        />
      </div>
    </div>
  );
}
