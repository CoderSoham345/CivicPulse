import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp } from 'lucide-react';

export const BackToTop: React.FC = () => {
  const anchorRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  // The dashboard's content box usually scrolls; on some layouts the page does.
  const getBox = () => anchorRef.current?.closest('.overflow-y-auto') ?? null;

  useEffect(() => {
    const box = getBox();
    const onScroll = () => setVisible((box?.scrollTop ?? 0) > 300 || window.scrollY > 300);
    box?.addEventListener('scroll', onScroll);
    window.addEventListener('scroll', onScroll);
    onScroll();
    return () => {
      box?.removeEventListener('scroll', onScroll);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const scrollToTop = () => {
    getBox()?.scrollTo({ top: 0, behavior: 'smooth' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div ref={anchorRef} className="sticky bottom-4 flex justify-end print:hidden">
      {visible && (
        <button
          type="button"
          onClick={scrollToTop}
          aria-label="Back to top"
          className="p-3 rounded-full bg-cyan-600 text-white shadow-lg hover:bg-cyan-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-300"
        >
          <ArrowUp className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
};