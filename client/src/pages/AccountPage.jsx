import { useMutation } from '@tanstack/react-query';
import { Camera, LayoutDashboard, LogOut, Package, Shield, Store } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LeafPattern } from '../components/Botanical';
import { Alert, Avatar, Badge, Button, Card, Field, Input, Textarea } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../lib/api';
import { formatDate } from '../lib/format';
import { PasswordInput } from './LoginPage';

function ProfileCard() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '', location: user.location || '', bio: user.bio || '' });

  const save = useMutation({
    mutationFn: () => api('/api/me', { method: 'PATCH', body: form }),
    onSuccess: (data) => {
      setUser(data.user);
      toast.success('Profile saved');
    }
  });

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  return (
    <Card id="profile" className="scroll-mt-28 p-6 sm:p-8">
      <h2 className="font-display text-2xl font-semibold">Profile</h2>
      <p className="mt-1 text-sm text-sage-600">
        {user.role === 'seller' ? 'This information appears on your public shop page.' : 'Sellers can see your name when you order from them or send them a message.'}
      </p>
      <form
        className="mt-6 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <Field label="Full name">{(props) => <Input {...props} value={form.name} onChange={set('name')} maxLength={80} required minLength={2} />}</Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Phone" optional hint={user.role === 'seller' ? 'Shared with buyers after they place an order' : 'Completed automatically at checkout'}>
            {(props) => <Input {...props} type="tel" value={form.phone} onChange={set('phone')} maxLength={30} />}
          </Field>
          <Field label="Town or area" optional>
            {(props) => <Input {...props} value={form.location} onChange={set('location')} maxLength={80} />}
          </Field>
        </div>
        {user.role === 'seller' && (
          <Field label="About your farm or business" optional hint={`${form.bio.length}/500 · Describe what you grow or make and how you deliver`}>
            {(props) => <Textarea {...props} value={form.bio} onChange={set('bio')} maxLength={500} rows={4} />}
          </Field>
        )}
        {save.isError && <Alert>{save.error.message}</Alert>}
        <div className="flex justify-end">
          <Button type="submit" loading={save.isPending}>
            Save profile
          </Button>
        </div>
      </form>
    </Card>
  );
}

function PasswordCard() {
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [mismatch, setMismatch] = useState(false);

  const change = useMutation({
    mutationFn: () => api('/api/me/password', { method: 'PUT', body: { currentPassword: form.currentPassword, newPassword: form.newPassword } }),
    onSuccess: () => {
      toast.success('Password changed');
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
    }
  });

  const set = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  return (
    <Card id="password" className="scroll-mt-28 p-6 sm:p-8">
      <h2 className="font-display text-2xl font-semibold">Password</h2>
      <p className="mt-1 text-sm text-sage-600">Use at least 8 characters. A longer phrase is more secure.</p>
      <form
        className="mt-6 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          const differs = form.newPassword !== form.confirm;
          setMismatch(differs);
          if (!differs) change.mutate();
        }}
      >
        <Field label="Current password">
          {(props) => <PasswordInput {...props} autoComplete="current-password" value={form.currentPassword} onChange={set('currentPassword')} required />}
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="New password">
            {(props) => <PasswordInput {...props} autoComplete="new-password" value={form.newPassword} onChange={set('newPassword')} minLength={8} required />}
          </Field>
          <Field label="Repeat new password" error={mismatch ? 'The passwords do not match' : undefined}>
            {(props) => <PasswordInput {...props} autoComplete="new-password" value={form.confirm} onChange={set('confirm')} required />}
          </Field>
        </div>
        {change.isError && <Alert>{change.error.message}</Alert>}
        <div className="flex justify-end">
          <Button type="submit" variant="secondary" loading={change.isPending}>
            Change password
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default function AccountPage() {
  const { user, setUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileInput = useRef(null);

  const uploadAvatar = useMutation({
    mutationFn: (file) => {
      const body = new FormData();
      body.append('image', file);
      return api('/api/me/avatar', { method: 'PUT', body });
    },
    onSuccess: (data) => {
      setUser(data.user);
      toast.success('Photo updated');
    },
    onError: (error) => toast.error(error.message)
  });

  const links = [
    user.role === 'seller' && { to: '/seller', label: 'Seller dashboard', icon: LayoutDashboard },
    user.role === 'seller' && { to: `/sellers/${user.id}`, label: 'My public shop', icon: Store },
    user.role === 'admin' && { to: '/admin', label: 'Admin', icon: Shield },
    user.role !== 'admin' && { to: '/orders', label: 'My orders', icon: Package }
  ].filter(Boolean);

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="mb-8">
        <p className="eyebrow mb-2">Account</p>
        <h1 className="font-display text-4xl font-semibold tracking-tight">Settings</h1>
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[300px_1fr] lg:items-start">
        <aside className="space-y-4 lg:sticky lg:top-28">
          <Card className="overflow-hidden">
            <div className="relative h-20 bg-leaf-900">
              <LeafPattern className="text-white opacity-[0.06]" size={60} />
            </div>
            <div className="px-6 pb-6">
              <div className="relative -mt-12 inline-block">
                <Avatar user={user} size="xl" className="rounded-full ring-4 ring-white" />
                <button
                  type="button"
                  onClick={() => fileInput.current?.click()}
                  className="absolute bottom-0 right-0 flex h-9 w-9 items-center justify-center rounded-full bg-leaf-600 text-white shadow-lift ring-4 ring-white hover:bg-leaf-700"
                  aria-label="Change profile photo"
                  disabled={uploadAvatar.isPending}
                >
                  <Camera className="h-4 w-4" />
                </button>
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) uploadAvatar.mutate(file);
                  }}
                />
              </div>
              <p className="mt-3 text-lg font-semibold text-leaf-950">{user.name}</p>
              <p className="truncate text-sm text-sage-600">{user.email}</p>
              <div className="mt-3 flex items-center gap-2">
                <Badge tone={user.role === 'seller' ? 'green' : user.role === 'admin' ? 'violet' : 'sky'} className="capitalize">
                  {user.role}
                </Badge>
                <span className="text-xs text-sage-500">Member since {formatDate(user.createdAt)}</span>
              </div>
            </div>
          </Card>
          <Card className="p-2">
            {links.map(({ to, label, icon: Icon }) => (
              <Link key={to} to={to} className="flex items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-sage-800 hover:bg-sage-50 hover:text-leaf-950">
                <Icon className="h-4 w-4 text-leaf-600" aria-hidden />
                {label}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/');
              }}
              className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-sm font-semibold text-clay-600 hover:bg-clay-50"
            >
              <LogOut className="h-4 w-4" aria-hidden />
              Sign out
            </button>
          </Card>
        </aside>
        <div className="space-y-6">
          <ProfileCard />
          <PasswordCard />
        </div>
      </div>
    </div>
  );
}
