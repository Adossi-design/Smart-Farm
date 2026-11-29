import { useEffect } from 'react';

/** A line that fills as the page is scrolled. It also shares the scroll position with the banner photos. */
export default function ScrollProgress() {
  useEffect(() => {
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
      frame = 0;
      const room = root.scrollHeight - window.innerHeight;
      root.style.setProperty('--progress', room > 0 ? Math.min(window.scrollY / room, 1) : 0);
      root.style.setProperty('--scroll', Math.min(window.scrollY, 500));
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return <div className="scroll-progress absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-leaf-600 to-sun-400" aria-hidden />;
}
