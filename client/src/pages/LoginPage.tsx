import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { InputField } from '../components/ui/Field';
import { useAuth } from '../hooks/useAuth';
import { toRequestError } from '../lib/errors';
import { AuthLayout } from './AuthLayout';

interface LocationState {
  from?: { pathname: string };
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Set by ProtectedRoute when it intercepted a deep link.
  const redirectTo = (location.state as LocationState | null)?.from?.pathname ?? '/dashboard';

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    const nextErrors: Record<string, string> = {};
    if (!email.trim()) nextErrors.email = 'Email is required';
    if (!password) nextErrors.password = 'Password is required';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setFormError(null);
      return;
    }

    setSubmitting(true);
    setErrors({});
    setFormError(null);

    try {
      await login({ email: email.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (caught) {
      const requestError = toRequestError(caught);
      setErrors(requestError.fieldErrors);
      // A 401 has no field errors: the server won't say which half was wrong.
      setFormError(Object.keys(requestError.fieldErrors).length > 0 ? null : requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Log in"
      subtitle="Pick up where you left off in the stockroom."
      footer={
        <>
          No account yet?{' '}
          <Link to="/signup" className="font-medium text-signal-500 hover:text-signal-600">
            Create one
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
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          placeholder="you@company.com"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={errors.email}
        />

        <InputField
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          placeholder="••••••••"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
        />

        <Button type="submit" loading={submitting} className="mt-1 w-full">
          Log in
        </Button>
      </form>
    </AuthLayout>
  );
}
