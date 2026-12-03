import { useState } from "react";
import AuthShell from "../components/layout/AuthShell";
import { Button, Field, FormError, Input, PasswordInput } from "../components/ui";
import { useAuth } from "../context/contexts";
import { fieldErrors } from "../utils/format";

function validate(f) {
  const e = {};
  if (f.name.trim().length < 2 || f.name.trim().length > 60) e.name = "Name must be 2-60 characters";
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = "Must be a valid email";
  if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password))
    e.password = "Min 8 characters with at least one letter and one digit";
  if (f.password !== f.confirm) e.confirm = "Passwords do not match";
  return e;
}

export default function SetupAdmin() {
  const { registerAdmin, clinicName } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirm: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    const v = validate(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    setLoading(true);
    setError(null);
    try {
      await registerAdmin({ name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim(), password: form.password });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Set up the admin" subtitle={`One-time setup for ${clinicName}. This account will manage all employees.`}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <FormError error={error} />
        <Field label="Full name" error={errors.name}>
          <Input placeholder="Dr. Zoya" value={form.name} onChange={set("name")} invalid={!!errors.name} autoFocus />
        </Field>
        <Field label="Email (used to log in)" error={errors.email}>
          <Input type="email" autoComplete="username" placeholder="drzoya@dnaclinic.in" value={form.email} onChange={set("email")} invalid={!!errors.email} />
        </Field>
        <Field label="Phone (optional)" error={errors.phone}>
          <Input type="tel" placeholder="98XXXXXXXX" value={form.phone} onChange={set("phone")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" error={errors.password}>
            <PasswordInput autoComplete="new-password" value={form.password} onChange={set("password")} invalid={!!errors.password} />
          </Field>
          <Field label="Confirm password" error={errors.confirm}>
            <PasswordInput autoComplete="new-password" value={form.confirm} onChange={set("confirm")} invalid={!!errors.confirm} />
          </Field>
        </div>
        <Button type="submit" loading={loading} icon="shield" className="w-full py-3">
          Create admin account
        </Button>
      </form>
    </AuthShell>
  );
}
