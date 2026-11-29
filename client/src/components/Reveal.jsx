import { useEffect, useRef, useState } from 'react';
import { cx } from '../lib/cx';

/** Lets its content rise into place the first time it is scrolled into view. */
export default function Reveal({ as: Tag = 'div', delay = 0, className, children, ...props }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShown(true);
        observer.disconnect();
      },
      { rootMargin: '0px 0px -40px 0px' }
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag ref={ref} className={cx('reveal', shown && 'reveal-in', className)} style={delay ? { transitionDelay: `${delay}ms` } : undefined} {...props}>
      {children}
    </Tag>
  );
}
