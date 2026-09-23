import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  Home,
  LayoutDashboard,
  LogIn,
  LogOut,
  MessageCircle,
  Package,
  Search,
  Shield,
  ShoppingBag,
  Store,
  UserRound
} from 'lucide-react';
import { Suspense, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { api } from '../lib/api';
import { cx } from '../lib/cx';
import Assistant from './Assistant';
import { BrandMark, Sprig } from './Botanical';
import CartDrawer from './CartContents';
import { Avatar, ButtonLink, Spinner } from './ui';

function Logo({ light }) {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5 rounded-xl" aria-label="Toumaï Market home">
      <BrandMark className="h-9 w-9" />
      <span className={cx('font-display text-[1.35rem] font-semibold tracking-tight', light ? 'text-white' : 'text-leaf-950')}>
        Toumaï<span className={cx('font-medium italic', light ? 'text-leaf-300' : 'text-leaf-600')}> Market</span>
      </span>
    </Link>
  );
}

function SearchBox({ className }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const location = useLocation();
  const [value, setValue] = useState(params.get('q') || '');

  useEffect(() => {
    if (location.pathname === '/') setValue(params.get('q') || '');
  }, [location.pathname, params]);

  const submit = (event) => {
    event.preventDefault();
    const next = new URLSearchParams(location.pathname === '/' ? params : undefined);
    if (value.trim()) next.set('q', value.trim());
    else next.delete('q');
    navigate(`/?${next.toString()}`);
  };

  return (
    <form onSubmit={submit} className={cx('relative', className)} role="search">
      <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-sage-500" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search tomatoes, millet, fish, honey…"
        className="h-11 w-full rounded-full border border-transparent bg-sage-100 pl-11 pr-4 text-[15px] text-leaf-950 placeholder:text-sage-500 transition focus:border-leaf-500 focus:bg-white focus:outline-none focus:ring-4 focus:ring-leaf-500/15"
        aria-label="Search the market"
      />
    </form>
  );
}

const useUnreadCount = (user) =>
  useQuery({
    queryKey: ['unread-count'],
    queryFn: () => api('/api/conversations/unread-count').then((d) => d.count),
    enabled: Boolean(user),
    refetchInterval: 60_000
  }).data || 0;

function CountBadge({ count, className }) {
  if (!count) return null;
  return (
    <span
      className={cx(
        'flex h-5 min-w-5 items-center justify-center rounded-full bg-clay-500 px-1 text-[10px] font-bold text-white ring-2 ring-white',
        className
      )}
    >
      {count > 99 ? '99+' : count}
    </span>
  );
}

function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const location = useLocation();

  useEffect(() => setOpen(false), [location.pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (!ref.current?.contains(event.target)) setOpen(false);
    };
    const onKey = (event) => event.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const items = [
    user.role === 'seller' && { to: '/seller', label: 'Seller dashboard', icon: LayoutDashboard },
    user.role === 'seller' && { to: `/sellers/${user.id}`, label: 'My public shop', icon: Store },
    user.role === 'admin' && { to: '/admin', label: 'Admin', icon: Shield },
    user.role !== 'admin' && { to: '/orders', label: 'My orders', icon: Package },
    { to: '/messages', label: 'Messages', icon: MessageCircle },
    { to: '/account', label: 'Account settings', icon: UserRound }
  ].filter(Boolean);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 rounded-full p-1 pr-2 transition-colors hover:bg-sage-100"
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
      >
        <Avatar user={user} size="sm" />
        <ChevronDown className={cx('h-4 w-4 text-sage-500 transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-50 w-64 animate-fade-up overflow-hidden rounded-3xl border border-sage-200 bg-white p-2 shadow-pop" role="menu">
          <div className="flex items-center gap-3 px-3 py-3">
            <Avatar user={user} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-leaf-950">{user.name}</p>
              <p className="truncate text-xs text-sage-600">{user.email}</p>
            </div>
          </div>
          <div className="my-1 h-px bg-sage-100" />
          {items.map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} role="menuitem" className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-sage-800 hover:bg-sage-50 hover:text-leaf-950">
              <Icon className="h-4 w-4 text-sage-500" aria-hidden />
              {label}
            </Link>
          ))}
          <div className="my-1 h-px bg-sage-100" />
          <button
            type="button"
            role="menuitem"
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-sm font-medium text-sage-800 hover:bg-clay-50 hover:text-clay-700"
          >
            <LogOut className="h-4 w-4 text-sage-500" aria-hidden />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function Header({ showMobileSearch }) {
  const { user, logout } = useAuth();
  const cart = useCart();
  const navigate = useNavigate();
  const unread = useUnreadCount(user);

  const navPill = ({ isActive }) =>
    cx(
      'hidden rounded-full px-3.5 py-2 text-sm font-semibold transition-colors lg:block',
      isActive ? 'bg-leaf-50 text-leaf-800' : 'text-sage-700 hover:bg-sage-100 hover:text-leaf-950'
    );

  return (
    <header className="sticky top-0 z-40 border-b border-sage-200/70 bg-white/85 backdrop-blur-xl">
      <div className="container-page flex h-[72px] items-center gap-4 lg:gap-8">
        <Logo />
        <SearchBox className="hidden max-w-xl flex-1 md:block" />
        <nav className="ml-auto flex items-center gap-1.5" aria-label="Main">
          {user?.role === 'seller' && (
            <NavLink to="/seller" className={navPill}>
              Dashboard
            </NavLink>
          )}
          {user?.role === 'admin' && (
            <NavLink to="/admin" className={navPill}>
              Admin
            </NavLink>
          )}
          {!user && (
            <Link to="/register?role=seller" className="hidden rounded-full px-3.5 py-2 text-sm font-semibold text-sage-700 hover:bg-sage-100 hover:text-leaf-950 lg:block">
              Sell on Toumaï
            </Link>
          )}
          {user && (
            <NavLink
              to="/messages"
              className={({ isActive }) =>
                cx(
                  'relative hidden h-10 w-10 items-center justify-center rounded-full transition-colors md:flex',
                  isActive ? 'bg-leaf-50 text-leaf-700' : 'text-sage-700 hover:bg-sage-100'
                )
              }
              aria-label={unread ? `Messages (${unread} unread)` : 'Messages'}
            >
              <MessageCircle className="h-5 w-5" aria-hidden />
              <CountBadge count={unread} className="absolute -right-0.5 -top-0.5" />
            </NavLink>
          )}
          {user?.role !== 'admin' && (
            <button
              type="button"
              onClick={cart.openDrawer}
              className="relative hidden h-10 items-center gap-2 rounded-full bg-leaf-900 pl-3.5 pr-4 text-sm font-semibold text-white transition-colors hover:bg-leaf-800 md:flex"
              aria-label={cart.count ? `Cart (${cart.count} items)` : 'Cart'}
            >
              <ShoppingBag className="h-4 w-4" aria-hidden />
              {cart.count > 0 ? cart.count : 'Cart'}
            </button>
          )}
          {user ? (
            <div className="hidden md:block">
              <UserMenu
                user={user}
                onLogout={() => {
                  logout();
                  navigate('/');
                }}
              />
            </div>
          ) : (
            <>
              <ButtonLink to="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">
                Sign in
              </ButtonLink>
              <ButtonLink to="/register" size="sm">
                Join free
              </ButtonLink>
            </>
          )}
        </nav>
      </div>
      {showMobileSearch && (
        <div className="container-page pb-3 md:hidden">
          <SearchBox />
        </div>
      )}
    </header>
  );
}

function MobileTabBar() {
  const { user } = useAuth();
  const cart = useCart();
  const unread = useUnreadCount(user);

  const tab = ({ isActive }) =>
    cx('relative flex flex-1 flex-col items-center gap-1 py-2 text-[11px] font-semibold transition-colors', isActive ? 'text-leaf-700' : 'text-sage-500');

  const Indicator = ({ isActive }) =>
    isActive ? <span className="absolute top-0 h-0.5 w-8 rounded-full bg-leaf-600" aria-hidden /> : null;

  const items = [
    { to: '/', label: 'Market', icon: Home, end: true },
    user?.role === 'seller' && { to: '/seller', label: 'Dashboard', icon: LayoutDashboard },
    user?.role === 'buyer' && { to: '/orders', label: 'Orders', icon: Package },
    user?.role === 'admin' && { to: '/admin', label: 'Admin', icon: Shield },
    user?.role !== 'admin' && { cart: true, label: 'Cart', icon: ShoppingBag, count: cart.count },
    user && { to: '/messages', label: 'Messages', icon: MessageCircle, count: unread },
    user ? { to: '/account', label: 'Account', icon: UserRound } : { to: '/login', label: 'Sign in', icon: LogIn }
  ].filter(Boolean);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-sage-200 bg-white/95 pb-safe backdrop-blur-xl md:hidden" aria-label="Main">
      <div className="flex">
        {items.map(({ to, label, icon: Icon, count, end, cart: isCart }) =>
          isCart ? (
            <button key="cart" type="button" onClick={cart.openDrawer} className={tab({ isActive: false })}>
              <span className="relative">
                <Icon className="h-6 w-6" aria-hidden />
                <CountBadge count={count} className="absolute -right-2.5 -top-1.5" />
              </span>
              {label}
            </button>
          ) : (
            <NavLink key={to} to={to} end={end} className={tab}>
              {({ isActive }) => (
                <>
                  <Indicator isActive={isActive} />
                  <span className="relative">
                    <Icon className="h-6 w-6" aria-hidden />
                    <CountBadge count={count} className="absolute -right-2.5 -top-1.5" />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          )
        )}
      </div>
    </nav>
  );
}

function Footer() {
  const year = new Date().getFullYear();
  const columns = [
    {
      title: 'Marketplace',
      links: [
        ['Browse everything', '/?view=all'],
        ['Vegetables', '/?category=vegetables'],
        ['Fruits', '/?category=fruits'],
        ['Fish', '/?category=fish'],
        ['Grains & cereals', '/?category=grains']
      ]
    },
    {
      title: 'Sell',
      links: [
        ['Start selling', '/register?role=seller'],
        ['Seller dashboard', '/seller'],
        ['How it works', '/#how-it-works']
      ]
    },
    {
      title: 'Your account',
      links: [
        ['Orders', '/orders'],
        ['Messages', '/messages'],
        ['Settings', '/account']
      ]
    }
  ];

  return (
    <footer className="relative mt-24 overflow-hidden bg-leaf-950 text-leaf-100">
      <Sprig className="pointer-events-none absolute -bottom-10 right-6 h-72 rotate-12 text-leaf-900" veins={false} />
      <Sprig className="pointer-events-none absolute -bottom-16 right-40 hidden h-56 -rotate-12 text-leaf-900 sm:block" veins={false} />
      <div className="container-page relative grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo light />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-leaf-200/80">
            Fresh food straight from the people who grow, catch and make it. Chat with sellers, order in minutes, pay on delivery.
          </p>
        </div>
        {columns.map((column) => (
          <div key={column.title}>
            <h3 className="text-sm font-semibold text-white">{column.title}</h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              {column.links.map(([label, to]) => (
                <li key={label}>
                  <Link to={to} className="text-leaf-200/80 transition-colors hover:text-white">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="container-page relative flex flex-col gap-2 border-t border-white/10 py-6 text-xs text-leaf-300/70 sm:flex-row sm:justify-between">
        <p>© {year} Toumaï Market</p>
        <p>Made for farmers, fishers and food lovers across Chad.</p>
      </div>
    </footer>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  const inThread = /^\/messages\/\d+/.test(pathname);
  const inMessages = pathname.startsWith('/messages');
  const focused = pathname === '/checkout' || pathname === '/login' || pathname === '/register';
  // Product pages show their own sticky "Add to cart" bar on phones instead of the tab bar.
  const onProduct = pathname.startsWith('/products/');
  const showTabBar = !inThread && !focused && !onProduct;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="flex min-h-screen flex-col">
      <Header showMobileSearch={pathname === '/'} />
      <main className={cx('flex-1', (showTabBar || onProduct) && !inMessages && 'pb-24 md:pb-0')}>
        <Suspense fallback={<Spinner className="py-32" />}>
          <Outlet />
        </Suspense>
      </main>
      {!inMessages && !focused && <Footer />}
      {showTabBar && <MobileTabBar />}
      {!inMessages && <Assistant raised={showTabBar || onProduct} hideOnPhone={onProduct} />}
      <CartDrawer />
    </div>
  );
}
