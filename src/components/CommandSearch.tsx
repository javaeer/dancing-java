import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Search, X } from 'lucide-react';
import { DOMAINS, TOPICS, type TopicId } from '../data/topics';

interface CommandSearchProps {
  open: boolean;
  onClose: () => void;
  onSelect: (topicId: TopicId) => void;
  completed: TopicId[];
}

export function CommandSearch({ open, onClose, onSelect, completed }: CommandSearchProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return TOPICS;
    return TOPICS.filter((t) => {
      const hay = [t.label, t.subtitle, ...t.keywords].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }, [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(results.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && results[activeIndex]) {
        onSelect(results[activeIndex].id);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, results, activeIndex, onClose, onSelect]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-14 sm:pt-24 px-3 sm:px-6 bg-[#0F172A]/40 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="全局检索专题"
    >
      <div
        className="w-full max-w-2xl bg-white rounded-xl border border-[#E2E6EC] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E2E6EC]">
          <Search className="w-4 h-4 text-[#64748B] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索专题、概念或关键词（如：pgvector、PKCE、时间轮、死锁、LRU）..."
            className="flex-1 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none bg-transparent min-w-0"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭搜索"
            className="p-1 rounded hover:bg-[#F1F5F9] text-[#64748B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto subtle-scroll divide-y divide-[#F1F5F9]">
          {results.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-[#64748B]">
              未找到匹配「{query}」的专题，试试搜索 <span className="font-mono">Redis</span>、<span className="font-mono">TCP</span> 或 <span className="font-mono">MCP</span>。
            </div>
          ) : (
            results.map((item, idx) => {
              const domainLabel = DOMAINS.find((d) => d.id === item.domain)?.shortLabel ?? '';
              const isDone = completed.includes(item.id);
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    onSelect(item.id);
                    onClose();
                  }}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                    isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-[#64748B] shrink-0">
                        {domainLabel}
                      </span>
                      <span className="text-sm font-semibold text-[#0F172A] truncate">
                        {item.label}
                      </span>
                      {isDone && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                      )}
                    </div>
                    <div className="text-xs text-[#64748B] truncate">{item.subtitle}</div>
                  </div>
                  <ArrowRight className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#1D4ED8]' : 'text-[#CBD5E1]'}`} />
                </button>
              );
            })
          )}
        </div>

        <div className="hidden sm:flex items-center justify-between px-4 py-2 bg-[#F8FAFC] border-t border-[#E2E6EC] text-[11px] text-[#64748B] font-mono">
          <span>↑↓ 选择 · Enter 打开 · Esc 关闭</span>
          <span>共 {results.length} 个匹配结果</span>
        </div>
      </div>
    </div>
  );
}
