import { useMutation } from '@tanstack/react-query';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Alert, Button, Field, Input } from '../components/ui';
import { homeFor, useAuth } from '../context/AuthContext';
import { safeNext } from '../lib/navigation';

export function PasswordInput(props) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={visible ? 'text' : 'password'} className="pr-12" />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full text-sage-500 hover:bg-sage-100 hover:text-leaf-950"
        aria-label={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [form, setForm] = useState({ email: '', password: '' });

  const submit = useMutation({
    mutationFn: () => login(form),
    onSuccess: (signedIn) => navigate(next || homeFor(signedIn), { replace: true })
  });

  if (user && !submit.isPending && !submit.isSuccess) return <Navigate to={next || homeFor(user)} replace />;

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to order, sell and chat on Toumaï Market."
      footer={
        <>
          New to Toumaï Market?{' '}
          <Link to={`/register${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold text-leaf-700 hover:underline">
            Create a free account
          </Link>
        </>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          submit.mutate();
        }}
      >
        <Field label="Email">
          {(props) => (
            <Input {...props} type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          )}
        </Field>
        <Field label="Password">
          {(props) => (
            <PasswordInput
              {...props}
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          )}
        </Field>
        {submit.isError && <Alert>{submit.error.message}</Alert>}
        <Button type="submit" block size="lg" loading={submit.isPending}>
          Sign in
        </Button>
      </form>
    </AuthShell>
  );
}
