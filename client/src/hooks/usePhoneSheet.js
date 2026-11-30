import { useEffect, useState } from 'react';
import { useIsPhone } from './useIsPhone';

/**
 * Keeps a full screen panel on a phone inside the part of the screen the keyboard leaves free,
 * and stops the page behind it from scrolling. Returns the panel's style, or undefined on larger screens.
 */
export function usePhoneSheet(open) {
  const isPhone = useIsPhone();
  const active = open && isPhone;
  const [style, setStyle] = useState();

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!active) return undefined;
    const fit = () => viewport && setStyle({ top: viewport.offsetTop, height: viewport.height });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    fit();
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    return () => {
      document.body.style.overflow = previousOverflow;
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
    };
  }, [active]);

  return active ? style : undefined;
}
