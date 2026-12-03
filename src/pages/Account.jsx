import { useState } from "react";
import { Avatar } from "../components/Brand";
import { Button, Card, Field, FormError, PageHeader, PasswordInput } from "../components/ui";
import { useAuth, useToast } from "../context/contexts";
import { fieldErrors, formatDate } from "../utils/format";

export default function Account() {
  const { user, changePassword, logout } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (ev) => {
    ev.preventDefault();
    const v = {};
    if (!form.currentPassword) v.currentPassword = "Enter your current password";
    if (form.newPassword.length < 8 || !/[A-Za-z]/.test(form.newPassword) || !/\d/.test(form.newPassword))
      v.newPassword = "Min 8 characters with a letter and a digit";
    if (form.newPassword !== form.confirm) v.confirm = "Passwords do not match";
    setErrors(v);
    if (Object.keys(v).length) return;
    setSaving(true);
    setError(null);
    try {
      await changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      toast.success("Password changed. Please log in with the new password.");
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(err.code === "INVALID_CREDENTIALS" ? "Current password is incorrect." : err.message);
      setSaving(false);
    }
  };

  return (
    <>
      <PageHeader title="My account" subtitle="Admin profile and password" />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <Card className="h-fit">
          <div className="flex flex-col items-center text-center">
            <Avatar name={user?.name} size={76} />
            <h2 className="mt-3 text-xl font-extrabold text-slate-900">{user?.name}</h2>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-500">Administrator</p>
          </div>
          <dl className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-sm">
            {[
              ["Email", user?.email],
              ["Phone", user?.phone],
              ["Since", formatDate(user?.joiningDate)],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3">
                <dt className="text-xs font-bold uppercase tracking-wider text-slate-400">{k}</dt>
                <dd className="truncate font-semibold text-slate-700">{v || "—"}</dd>
              </div>
            ))}
          </dl>
          <Button variant="secondary" icon="logout" className="mt-5 w-full text-rose-600" onClick={logout}>
            Log out
          </Button>
        </Card>

        <Card title="Change password" subtitle="All admin sessions are logged out, including this one.">
          <form onSubmit={submit} className="max-w-md space-y-4" noValidate>
            <FormError error={error} />
            <Field label="Current password" error={errors.currentPassword}>
              <PasswordInput value={form.currentPassword} onChange={set("currentPassword")} autoComplete="current-password" invalid={!!errors.currentPassword} />
            </Field>
            <Field label="New password" error={errors.newPassword} hint="Min 8 characters with a letter and a digit">
              <PasswordInput value={form.newPassword} onChange={set("newPassword")} autoComplete="new-password" invalid={!!errors.newPassword} />
            </Field>
            <Field label="Confirm new password" error={errors.confirm}>
              <PasswordInput value={form.confirm} onChange={set("confirm")} autoComplete="new-password" invalid={!!errors.confirm} />
            </Field>
            <Button type="submit" icon="key" loading={saving}>
              Change password
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
