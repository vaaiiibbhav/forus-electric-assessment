import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { InputField } from '../components/ui/Field';
import { useAuth } from '../hooks/useAuth';
import { toRequestError } from '../lib/errors';
import { AuthLayout } from './AuthLayout';

/** Mirrors the server's signup rules so mistakes surface without a round trip. */
function validate(values: { name: string; email: string; password: string }) {
  const errors: Record<string, string> = {};

  if (values.name.trim().length < 2) errors.name = 'Name must be at least 2 characters';
  if (!values.email.trim()) errors.email = 'Email is required';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
    errors.email = 'Enter a valid email address';
  }

  if (values.password.length < 8) errors.password = 'Password must be at least 8 characters';
  else if (!/[a-zA-Z]/.test(values.password)) errors.password = 'Password must contain a letter';
  else if (!/[0-9]/.test(values.password)) errors.password = 'Password must contain a number';

  return errors;
}

export function SignupPage() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const setField = (field: keyof typeof values) => (event: { target: { value: string } }) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const { [field]: _removed, ...rest } = current;
      return rest;
    });
  };

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    const clientErrors = validate(values);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setFormError(null);
      return;
    }

    setSubmitting(true);
    setFormError(null);

    try {
      await signup({ ...values, name: values.name.trim(), email: values.email.trim() });
      navigate('/dashboard', { replace: true });
    } catch (caught) {
      const requestError = toRequestError(caught);
      // A taken email comes back as a 409 naming the field.
      setErrors(requestError.fieldErrors);
      setFormError(Object.keys(requestError.fieldErrors).length > 0 ? null : requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Set up a stockroom and start tracking parts."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-signal-500 hover:text-signal-600">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        {formError && (
          <p role="alert" className="rounded-md bg-stock-out-soft px-3 py-2 text-sm text-stock-out">
            {formError}
          </p>
        )}

        <InputField
          label="Name"
          name="name"
          autoComplete="name"
          placeholder="Alex Mercer"
          value={values.name}
          onChange={setField('name')}
          error={errors.name}
        />

        <InputField
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={values.email}
          onChange={setField('email')}
          error={errors.email}
        />

        <InputField
          label="Password"
          type="password"
          name="password"
          autoComplete="new-password"
          placeholder="••••••••"
          value={values.password}
          onChange={setField('password')}
          error={errors.password}
          hint="At least 8 characters, with a letter and a number."
        />

        <Button type="submit" loading={submitting} className="mt-1 w-full">
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
