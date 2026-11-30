import { useMutation } from '@tanstack/react-query';
import { Check, ShoppingBasket, Store } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import AuthShell from '../components/AuthShell';
import { Alert, Button, Field, Input } from '../components/ui';
import { homeFor, useAuth } from '../context/AuthContext';
import { cx } from '../lib/cx';
import { safeNext } from '../lib/navigation';
import { PasswordInput } from './LoginPage';

const ROLE_OPTIONS = [
  { value: 'buyer', title: 'I want to buy', text: 'Order fresh food from local producers', icon: ShoppingBasket },
  { value: 'seller', title: 'I want to sell', text: 'List your produce and receive orders', icon: Store }
];

export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const [form, setForm] = useState({
    role: params.get('role') === 'seller' ? 'seller' : 'buyer',
    name: '',
    email: '',
    password: '',
    phone: '',
    location: ''
  });

  const submit = useMutation({
    mutationFn: () => register(form),
    onSuccess: (created) => navigate(next || homeFor(created), { replace: true })
  });

  if (user && !submit.isPending && !submit.isSuccess) return <Navigate to={next || homeFor(user)} replace />;

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });
  const fieldError = (field) => submit.error?.details?.find((d) => d.field === field)?.message;
  const isSeller = form.role === 'seller';

  return (
    <AuthShell
      title={isSeller ? 'Start selling today' : 'Create your account'}
      subtitle={isSeller ? 'Reach buyers throughout Chad. Listing is free, and buyers pay you in cash on delivery.' : 'You only need your name, email address and a password.'}
      footer={
        <>
          Already have an account?{' '}
          <Link to={`/login${next ? `?next=${encodeURIComponent(next)}` : ''}`} className="font-semibold text-leaf-700 hover:underline">
            Sign in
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
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-leaf-950">How will you use Toumaï Market?</legend>
          <div className="grid grid-cols-2 gap-3">
            {ROLE_OPTIONS.map(({ value, title, text, icon: Icon }) => {
              const selected = form.role === value;
              return (
                <label
                  key={value}
                  className={cx(
                    'relative flex cursor-pointer flex-col gap-1.5 rounded-3xl border-2 p-4 transition-all',
                    selected ? 'border-leaf-500 bg-leaf-50 shadow-ring' : 'border-sage-200 bg-white hover:border-sage-300'
                  )}
                >
                  <input type="radio" name="role" value={value} checked={selected} onChange={set('role')} className="sr-only" />
                  <span className={cx('flex h-10 w-10 items-center justify-center rounded-2xl', selected ? 'bg-leaf-600 text-white' : 'bg-sage-100 text-sage-600')}>
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="mt-1 text-sm font-bold text-leaf-950">{title}</span>
                  <span className="text-xs leading-snug text-sage-600">{text}</span>
                  {selected && (
                    <span className="absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full bg-leaf-600 text-white">
                      <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
                    </span>
                  )}
                </label>
              );
            })}
          </div>
        </fieldset>

        <Field label={isSeller ? 'Your name or farm name' : 'Full name'} error={fieldError('name')}>
          {(props) => <Input {...props} autoComplete="name" value={form.name} onChange={set('name')} required minLength={2} maxLength={80} />}
        </Field>
        <Field label="Email" error={fieldError('email')}>
          {(props) => <Input {...props} type="email" autoComplete="email" value={form.email} onChange={set('email')} required />}
        </Field>
        <Field label="Password" hint="At least 8 characters" error={fieldError('password')}>
          {(props) => <PasswordInput {...props} autoComplete="new-password" value={form.password} onChange={set('password')} required minLength={8} />}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Phone" optional>
            {(props) => <Input {...props} type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} maxLength={30} />}
          </Field>
          <Field label="Town or area" optional>
            {(props) => <Input {...props} value={form.location} onChange={set('location')} maxLength={80} placeholder="e.g. N'Djamena" />}
          </Field>
        </div>

        {submit.isError && !['name', 'email', 'password'].some((field) => fieldError(field)) && <Alert>{submit.error.message}</Alert>}
        <Button type="submit" block size="lg" loading={submit.isPending}>
          {isSeller ? 'Create seller account' : 'Create account'}
        </Button>
      </form>
    </AuthShell>
  );
}
