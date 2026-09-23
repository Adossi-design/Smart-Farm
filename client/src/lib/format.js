const numberFormat = new Intl.NumberFormat('fr-FR');

// French grouping uses a narrow no-break space (U+202F), which some display fonts lack;
// a regular no-break space renders everywhere and still never wraps.
export const formatNumber = (value) => numberFormat.format(value ?? 0).replace(/\u202f/g, '\u00a0');

export const formatCFA = (amount) => `${formatNumber(amount)}\u00a0CFA`;

export const formatDate = (value) =>
  new Date(value).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });

export const formatDateTime = (value) =>
  new Date(value).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export const formatTime = (value) => new Date(value).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

export function timeAgo(value) {
  if (!value) return '';
  const seconds = Math.round((Date.now() - new Date(value).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(value);
}

export const formatCompact = (value) =>
  new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value ?? 0);

/** "Today", "Yesterday" or a date — for message and timeline separators. */
export function dayLabel(value) {
  const date = new Date(value);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return formatDate(value);
}

/** "Online" or "Active 5m ago" for a conversation partner. */
export function presenceLabel(user) {
  if (!user) return '';
  if (user.online) return 'Online';
  return user.lastSeenAt ? `Active ${timeAgo(user.lastSeenAt)}` : 'Offline';
}

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
