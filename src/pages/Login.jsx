import { useState } from "react";
import AuthShell from "../components/layout/AuthShell";
import { Button, Field, FormError, Input, PasswordInput } from "../components/ui";
import Icon from "../components/Icon";
import { useAuth } from "../context/contexts";

export default function Login() {
  const { login, bootError, retry } = useAuth();
  const [form, setForm] = useState({ loginId: "", password: "", remember: true });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (!form.loginId.trim() || !form.password) return setError("Enter your email and password.");
    setLoading(true);
    setError(null);
    try {
      await login(form);
    } catch (err) {
      setError(err.code === "TOO_MANY_REQUESTS" ? "Too many attempts. Please wait a minute and try again." : err.message);
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Admin login" subtitle="Sign in with the admin email and password.">
      {bootError && (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">{bootError.message}</p>
            <button type="button" onClick={retry} className="mt-1 cursor-pointer text-xs font-bold underline">
              Retry connection
            </button>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError error={error} />
        <Field label="Email">
          <Input type="email" autoComplete="username" placeholder="admin@clinic.in" value={form.loginId} onChange={set("loginId")} autoFocus />
        </Field>
        <Field label="Password">
          <PasswordInput autoComplete="current-password" placeholder="••••••••" value={form.password} onChange={set("password")} />
        </Field>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={form.remember} onChange={set("remember")} className="h-4 w-4 accent-indigo-600" />
          Keep me signed in for 30 days
        </label>
        <Button type="submit" loading={loading} icon="login" className="w-full py-3">
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
}
