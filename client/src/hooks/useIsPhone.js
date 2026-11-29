import { useSyncExternalStore } from 'react';

// Matches Tailwind's md breakpoint
const query = window.matchMedia('(max-width: 767.98px)');
const subscribe = (onChange) => {
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};

export const useIsPhone = () => useSyncExternalStore(subscribe, () => query.matches);
