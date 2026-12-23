import { useEffect, useState } from 'react';
import type { NavAnchor } from '../data/topics';

export function ReadingProgressBar() {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const total = doc.scrollHeight - doc.clientHeight;
      if (total <= 0) {
        setPct(0);
        return;
      }
      setPct(Math.min(100, Math.max(0, (window.scrollY / total) * 100)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-50 h-[2px] pointer-events-none bg-transparent"
    >
      <div
        className="h-full bg-[#1D4ED8] transition-[width] duration-75"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function FloatingTopicToc({ anchors }: { anchors: NavAnchor[] }) {
  if (anchors.length < 2) return null;

  return (
    <aside
      aria-label="本页章节大纲"
      className="hidden 2xl:flex fixed right-6 top-36 z-30 flex-col gap-1.5 w-40 p-3 rounded-lg bg-white/90 backdrop-blur-sm border border-[#E2E6EC] shadow-xs"
    >
      <div className="text-[10px] font-mono font-semibold text-[#94A3B8] pb-1 border-b border-[#F1F5F9]">
        本页目录
      </div>
      {anchors.map((a) => (
        <button
          key={a.href}
          type="button"
          onClick={() => {
            const el = document.getElementById(a.href.slice(1));
            el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }}
          className="text-left text-[11px] text-[#475569] hover:text-[#1D4ED8] py-0.5 leading-snug cursor-pointer truncate transition-colors"
        >
          {a.label}
        </button>
      ))}
    </aside>
  );
}
