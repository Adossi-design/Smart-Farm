import { ChevronLeft, ChevronRight, Loader2, Star, X } from 'lucide-react';
import { forwardRef, useEffect, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import { assetUrl } from '../lib/api';
import { cx } from '../lib/cx';
import { formatCFA, initials } from '../lib/format';
import { SprigPair } from './Botanical';

const BUTTON_VARIANTS = {
  primary: 'bg-leaf-600 text-white shadow-sm shadow-leaf-900/20 hover:bg-leaf-700 active:bg-leaf-800 disabled:bg-leaf-600/50',
  dark: 'bg-leaf-900 text-white hover:bg-leaf-800 disabled:bg-leaf-900/50',
  sun: 'bg-sun-400 text-leaf-950 hover:bg-sun-300 disabled:bg-sun-400/60',
  secondary: 'border border-sage-300 bg-white text-leaf-950 hover:border-sage-400 hover:bg-sage-50 disabled:text-sage-400',
  soft: 'bg-leaf-50 text-leaf-800 hover:bg-leaf-100 disabled:text-leaf-800/50',
  ghost: 'text-sage-700 hover:bg-sage-100 hover:text-leaf-950 disabled:text-sage-400',
  white: 'bg-white text-leaf-950 shadow-sm hover:bg-sage-50',
  danger: 'bg-clay-600 text-white hover:bg-clay-700 disabled:bg-clay-600/50',
  'danger-outline': 'border border-clay-200 bg-white text-clay-600 hover:bg-clay-50'
};

const BUTTON_SIZES = {
  sm: 'h-9 px-3.5 text-sm gap-1.5',
  md: 'h-11 px-5 text-sm gap-2',
  lg: 'h-12 px-6 text-[15px] gap-2'
};

const buttonClasses = ({ variant = 'primary', size = 'md', block, className }) =>
  cx(
    'inline-flex shrink-0 items-center justify-center rounded-full font-semibold transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:active:scale-100',
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    block && 'w-full',
    className
  );

export const Button = forwardRef(function Button(
  { variant, size, block, loading, disabled, className, children, type = 'button', ...props },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={buttonClasses({ variant, size, block, className })}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

export function ButtonLink({ to, variant, size, block, className, children, ...props }) {
  return (
    <Link to={to} className={buttonClasses({ variant, size, block, className })} {...props}>
      {children}
    </Link>
  );
}

/** Round icon-only button. Always pass an aria-label. */
export const IconButton = forwardRef(function IconButton({ className, variant = 'ghost', size = 'md', children, ...props }, ref) {
  const sizes = { sm: 'h-8 w-8', md: 'h-10 w-10', lg: 'h-12 w-12' };
  return (
    <button
      ref={ref}
      type="button"
      className={cx(
        'inline-flex shrink-0 items-center justify-center rounded-full transition-colors disabled:opacity-40',
        BUTTON_VARIANTS[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
});

/** Label + control + hint/error. The control receives id, aria-invalid and aria-describedby. */
export function Field({ label, hint, error, optional, children, className }) {
  const id = useId();
  const describedBy = error || hint ? `${id}-desc` : undefined;
  return (
    <div className={className}>
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-leaf-950">
          {label}
          {optional && <span className="ml-1.5 font-normal text-sage-500">optional</span>}
        </label>
      )}
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {(error || hint) && (
        <p id={describedBy} className={cx('mt-1.5 text-xs', error ? 'font-medium text-clay-600' : 'text-sage-600')}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

export const Input = forwardRef(function Input({ className, ...props }, ref) {
  return (
    <input ref={ref} className={cx('field-input', props['aria-invalid'] && 'field-input-invalid', className)} {...props} />
  );
});

export const Textarea = forwardRef(function Textarea({ className, rows = 4, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cx('field-input resize-y', props['aria-invalid'] && 'field-input-invalid', className)}
      {...props}
    />
  );
});

export const Select = forwardRef(function Select({ className, children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={cx('field-input cursor-pointer pr-9', props['aria-invalid'] && 'field-input-invalid', className)}
      {...props}
    >
      {children}
    </select>
  );
});

/** Accessible on/off switch. */
export function Toggle({ checked, onChange, label, description, className }) {
  const id = useId();
  return (
    <label htmlFor={id} className={cx('flex cursor-pointer items-start justify-between gap-4', className)}>
      <span>
        <span className="block text-sm font-medium text-leaf-950">{label}</span>
        {description && <span className="block text-xs text-sage-600">{description}</span>}
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input id={id} type="checkbox" role="switch" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-6 w-11 rounded-full bg-sage-300 transition-colors peer-checked:bg-leaf-600 peer-focus-visible:ring-2 peer-focus-visible:ring-leaf-500 peer-focus-visible:ring-offset-2" />
        <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

const CARD_TONES = {
  default: 'border-sage-200/80 bg-white',
  amber: 'border-sun-200 bg-sun-50',
  clay: 'border-clay-200 bg-clay-50',
  leaf: 'border-leaf-100 bg-leaf-50'
};

export function Card({ tone = 'default', className, children, ...props }) {
  return (
    <div className={cx('rounded-3xl border shadow-card', CARD_TONES[tone], className)} {...props}>
      {children}
    </div>
  );
}

const BADGE_TONES = {
  green: 'bg-leaf-50 text-leaf-700 ring-leaf-600/15',
  amber: 'bg-sun-50 text-sun-700 ring-sun-500/25',
  sky: 'bg-sky-50 text-sky-700 ring-sky-600/15',
  violet: 'bg-violet-50 text-violet-700 ring-violet-600/15',
  red: 'bg-clay-50 text-clay-700 ring-clay-600/20',
  stone: 'bg-sage-100 text-sage-700 ring-sage-500/20',
  dark: 'bg-leaf-950/85 text-white ring-transparent backdrop-blur',
  white: 'bg-white/90 text-leaf-950 ring-transparent shadow-sm backdrop-blur'
};

export function Badge({ tone = 'stone', className, children }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset',
        BADGE_TONES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/** A filter pill with a remove button. */
export function Chip({ children, onRemove }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-leaf-50 py-1 pl-3 pr-1 text-sm font-medium text-leaf-800 ring-1 ring-inset ring-leaf-600/15">
      {children}
      <button type="button" onClick={onRemove} className="rounded-full p-0.5 hover:bg-leaf-100" aria-label={`Remove ${children}`}>
        <X className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

export function Spinner({ className, label = 'Loading' }) {
  return (
    <div className={cx('flex items-center justify-center py-12 text-leaf-500', className)} role="status">
      <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function Skeleton({ className }) {
  return <div className={cx('animate-pulse rounded-xl bg-sage-200/60', className)} aria-hidden />;
}

export function EmptyState({ icon: Icon, title, children, action, className, compact }) {
  return (
    <div className={cx('flex flex-col items-center text-center', compact ? 'px-4 py-10' : 'px-6 py-16', className)}>
      {Icon ? (
        <div className="relative mb-5 flex h-20 w-20 items-center justify-center">
          <SprigPair className="absolute -bottom-1 h-20 w-20 opacity-60" />
          <span className="relative flex h-14 w-14 items-center justify-center rounded-full bg-white text-leaf-600 shadow-card ring-1 ring-sage-200">
            <Icon className="h-6 w-6" aria-hidden />
          </span>
        </div>
      ) : (
        <SprigPair className="mb-5 h-16 w-16" />
      )}
      <h3 className="font-display text-xl font-semibold text-leaf-950">{title}</h3>
      {children && <p className="mt-1.5 max-w-sm text-sm text-sage-600">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <EmptyState
      title="Something went wrong"
      action={
        onRetry && (
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        )
      }
    >
      {error?.message || 'Please try again in a moment.'}
    </EmptyState>
  );
}

export function Alert({ tone = 'red', children, className }) {
  const tones = {
    red: 'border-clay-200 bg-clay-50 text-clay-700',
    amber: 'border-sun-200 bg-sun-50 text-sun-700',
    green: 'border-leaf-200 bg-leaf-50 text-leaf-800',
    sky: 'border-sky-200 bg-sky-50 text-sky-800'
  };
  return <div className={cx('rounded-2xl border px-4 py-3 text-sm', tones[tone], className)}>{children}</div>;
}

const AVATAR_TINTS = [
  'bg-leaf-100 text-leaf-800',
  'bg-sun-100 text-sun-700',
  'bg-clay-100 text-clay-700',
  'bg-sage-200 text-sage-800',
  'bg-lime-100 text-lime-800',
  'bg-emerald-100 text-emerald-800'
];

const tintFor = (name = '') => AVATAR_TINTS[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % AVATAR_TINTS.length];

export function Avatar({ user, size = 'md', online, className }) {
  const sizes = {
    xs: 'h-6 w-6 text-[10px]',
    sm: 'h-8 w-8 text-xs',
    md: 'h-10 w-10 text-sm',
    lg: 'h-14 w-14 text-base',
    xl: 'h-24 w-24 text-2xl',
    '2xl': 'h-28 w-28 text-3xl'
  };
  const dot = { xs: 'h-2 w-2', sm: 'h-2.5 w-2.5', md: 'h-3 w-3', lg: 'h-3.5 w-3.5', xl: 'h-5 w-5', '2xl': 'h-5 w-5' };
  const src = assetUrl(user?.avatarUrl);
  return (
    <span className={cx('relative inline-flex shrink-0', className)}>
      {src ? (
        <img src={src} alt="" className={cx('rounded-full object-cover', sizes[size])} />
      ) : (
        <span
          className={cx('inline-flex items-center justify-center rounded-full font-semibold', sizes[size], tintFor(user?.name))}
          aria-hidden
        >
          {initials(user?.name) || '?'}
        </span>
      )}
      {online !== undefined && (
        <span
          className={cx(
            'absolute bottom-0 right-0 rounded-full ring-2 ring-white',
            dot[size],
            online ? 'bg-leaf-500' : 'bg-sage-300'
          )}
          aria-label={online ? 'Online' : 'Offline'}
        />
      )}
    </span>
  );
}

export function Stars({ value = 0, size = 'sm', className }) {
  const px = { xs: 'h-3 w-3', sm: 'h-3.5 w-3.5', md: 'h-4 w-4', lg: 'h-5 w-5' }[size];
  return (
    <span className={cx('inline-flex items-center gap-0.5', className)} aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={cx(px, n <= Math.round(value) ? 'fill-sun-400 text-sun-400' : 'fill-sage-200 text-sage-200')}
          aria-hidden
        />
      ))}
    </span>
  );
}

/** Compact rating: ★ 4.8 (12). */
export function Rating({ value, count, className, showEmpty = true }) {
  if (!count) {
    return showEmpty ? <span className={cx('text-xs text-sage-500', className)}>New seller</span> : null;
  }
  return (
    <span className={cx('inline-flex items-center gap-1 text-sm text-sage-700', className)}>
      <Star className="h-3.5 w-3.5 fill-sun-400 text-sun-400" aria-hidden />
      <span className="font-semibold text-leaf-950">{Number(value).toFixed(1)}</span>
      <span className="text-sage-500">({count})</span>
    </span>
  );
}

export function StarInput({ value, onChange }) {
  return (
    <div className="flex gap-1" role="radiogroup" aria-label="Rating">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? 's' : ''}`}
          onClick={() => onChange(n)}
          className="rounded-lg p-0.5 transition-transform hover:scale-110"
        >
          <Star className={cx('h-9 w-9 transition-colors', n <= value ? 'fill-sun-400 text-sun-400' : 'fill-sage-100 text-sage-300 hover:text-sun-300')} />
        </button>
      ))}
    </div>
  );
}

/** "600 CFA / kg" with the unit de-emphasised. */
export function Price({ amount, unit, size = 'md', className }) {
  const sizes = { sm: 'text-sm', md: 'text-lg', lg: 'text-2xl', xl: 'text-4xl' };
  return (
    <span className={cx('inline-flex items-baseline gap-1 whitespace-nowrap', className)}>
      <span className={cx('font-bold tracking-tight text-leaf-950', sizes[size])}>{formatCFA(amount)}</span>
      {unit && <span className="text-sm font-medium text-sage-500">/ {unit}</span>}
    </span>
  );
}

export function Pagination({ page, totalPages, onChange, className }) {
  if (!totalPages || totalPages <= 1) return null;
  return (
    <nav className={cx('flex items-center justify-center gap-3', className)} aria-label="Pagination">
      <IconButton variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Previous page">
        <ChevronLeft className="h-4 w-4" />
      </IconButton>
      <span className="text-sm font-medium text-sage-700">
        Page {page} of {totalPages}
      </span>
      <IconButton variant="secondary" disabled={page >= totalPages} onClick={() => onChange(page + 1)} aria-label="Next page">
        <ChevronRight className="h-4 w-4" />
      </IconButton>
    </nav>
  );
}

function useDialogBehaviour(open, onClose, panelRef) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const previousFocus = document.activeElement;
    panelRef.current?.querySelector('input, textarea, select, button:not([data-close])')?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [open, onClose, panelRef]);
}

/** Centered dialog on desktop, bottom sheet on phones. */
export function Modal({ open, onClose, title, description, children, footer, size = 'md' }) {
  const panelRef = useRef(null);
  useDialogBehaviour(open, onClose, panelRef);
  if (!open) return null;
  const widths = { sm: 'sm:max-w-sm', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl' };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 animate-fade-up bg-leaf-950/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        ref={panelRef}
        className={cx('relative w-full animate-sheet-up rounded-t-4xl bg-white shadow-pop sm:animate-fade-up sm:rounded-4xl', widths[size])}
      >
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-sage-200 sm:hidden" aria-hidden />
        <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-5">
          <div>
            <h2 className="font-display text-xl font-semibold">{title}</h2>
            {description && <p className="mt-1 text-sm text-sage-600">{description}</p>}
          </div>
          <IconButton size="sm" onClick={onClose} aria-label="Close" data-close>
            <X className="h-5 w-5" />
          </IconButton>
        </div>
        <div className="max-h-[70vh] overflow-y-auto px-6 py-4">{children}</div>
        {footer && <div className="flex flex-col-reverse gap-2 border-t border-sage-100 px-6 py-4 pb-safe sm:flex-row sm:justify-end">{footer}</div>}
      </div>
    </div>
  );
}

/** Slide-over panel from the right (full width on phones). */
export function Drawer({ open, onClose, title, children, footer }) {
  const panelRef = useRef(null);
  useDialogBehaviour(open, onClose, panelRef);
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 animate-fade-up bg-leaf-950/40 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div ref={panelRef} className="absolute inset-y-0 right-0 flex w-full max-w-md animate-slide-in flex-col bg-white shadow-pop">
        <div className="flex items-center justify-between border-b border-sage-100 px-5 py-4">
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          <IconButton size="sm" onClick={onClose} aria-label="Close" data-close>
            <X className="h-5 w-5" />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
        {footer && <div className="border-t border-sage-100 px-5 py-4 pb-safe">{footer}</div>}
      </div>
    </div>
  );
}

/** Segmented pill tabs. */
export function Tabs({ tabs, value, onChange, className }) {
  return (
    <div className={cx('scrollbar-none inline-flex max-w-full gap-1 overflow-x-auto rounded-full bg-sage-100 p-1', className)} role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.value}
          type="button"
          role="tab"
          aria-selected={value === tab.value}
          onClick={() => onChange(tab.value)}
          className={cx(
            'flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-all',
            value === tab.value ? 'bg-white text-leaf-950 shadow-sm' : 'text-sage-600 hover:text-leaf-950'
          )}
        >
          {tab.label}
          {tab.count > 0 && (
            <span className="rounded-full bg-clay-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">{tab.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

export function PageHeader({ eyebrow, title, subtitle, actions, className }) {
  return (
    <div className={cx('mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sage-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function SectionHeader({ eyebrow, title, action, className }) {
  return (
    <div className={cx('mb-5 flex items-end justify-between gap-4', className)}>
      <div>
        {eyebrow && <p className="eyebrow mb-1.5">{eyebrow}</p>}
        <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-[1.75rem]">{title}</h2>
      </div>
      {action}
    </div>
  );
}

export function QuantityStepper({ value, onChange, max, min = 1, size = 'md' }) {
  const h = size === 'sm' ? 'h-9' : 'h-12';
  const w = size === 'sm' ? 'w-9' : 'w-11';
  return (
    <div className={cx('inline-flex items-center rounded-full border border-sage-300 bg-white', h)}>
      <button
        type="button"
        className={cx('flex h-full items-center justify-center rounded-l-full text-lg text-leaf-900 hover:bg-sage-50 disabled:text-sage-300', w)}
        onClick={() => onChange(Math.max(min, value - 1))}
        disabled={value <= min}
        aria-label="Decrease quantity"
      >
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={value}
        onChange={(event) => {
          const next = Number.parseInt(event.target.value, 10);
          if (Number.isFinite(next)) onChange(Math.min(Math.max(min, next), max ?? next));
        }}
        className="h-full w-12 bg-transparent text-center text-sm font-semibold text-leaf-950 [appearance:textfield] focus:outline-none [&::-webkit-inner-spin-button]:appearance-none"
        aria-label="Quantity"
      />
      <button
        type="button"
        className={cx('flex h-full items-center justify-center rounded-r-full text-lg text-leaf-900 hover:bg-sage-50 disabled:text-sage-300', w)}
        onClick={() => onChange(max ? Math.min(max, value + 1) : value + 1)}
        disabled={max !== undefined && value >= max}
        aria-label="Increase quantity"
      >
        +
      </button>
    </div>
  );
}
