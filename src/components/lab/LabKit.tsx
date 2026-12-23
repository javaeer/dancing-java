import { useEffect, useState, type ReactNode } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';

export interface FollowUpItem {
  q: string;
  intent: string;
  answer: string;
}

export function LabHero({
  eyebrow,
  title,
  description,
  id,
}: {
  eyebrow: string;
  title: string;
  description: ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="max-w-4xl">
      <div className="text-xs font-mono font-medium text-[#64748B] mb-2">{eyebrow}</div>
      <h1 className="text-[clamp(1.65rem,3.3vw,2.75rem)] font-bold tracking-tight leading-[1.16] text-[#0F172A] [text-wrap:balance]">
        {title}
      </h1>
      <p className="mt-3 text-[14.5px] sm:text-[15px] leading-[1.72] text-[#475569] max-w-[70ch]">
        {description}
      </p>
    </section>
  );
}

export function StepController({
  step,
  total,
  label,
  isPlaying,
  onPrev,
  onNext,
  onTogglePlay,
  onReset,
}: {
  step: number;
  total: number;
  label: string;
  isPlaying: boolean;
  onPrev: () => void;
  onNext: () => void;
  onTogglePlay: () => void;
  onReset: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E6EC]">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={onPrev}
          disabled={step <= 0}
          aria-label="上一步"
          className="p-1.5 rounded border border-[#E2E6EC] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          className="px-3 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {isPlaying ? '暂停' : step >= total - 1 ? '重播' : '自动播放'}
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={step >= total - 1}
          aria-label="下一步"
          className="p-1.5 rounded border border-[#E2E6EC] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed transition-colors"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onReset}
          aria-label="重置"
          className="p-1.5 rounded border border-[#E2E6EC] bg-white text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer transition-colors"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex items-center gap-3 text-xs min-w-0">
        <span className="font-mono text-[#1D4ED8] font-semibold tabular-nums shrink-0">
          步骤 {step + 1} / {total}
        </span>
        <span className="text-[#334155] truncate">{label}</span>
      </div>
    </div>
  );
}

export function useAutoStep(total: number, intervalMs = 1700) {
  const [step, setStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setStep((prev) => {
        if (prev >= total - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, total, intervalMs]);

  const togglePlay = () => {
    if (step >= total - 1) {
      setStep(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((v) => !v);
    }
  };

  const reset = () => {
    setIsPlaying(false);
    setStep(0);
  };

  return {
    step,
    setStep: (n: number) => {
      setIsPlaying(false);
      setStep(Math.max(0, Math.min(total - 1, n)));
    },
    isPlaying,
    setIsPlaying,
    prev: () => {
      setIsPlaying(false);
      setStep((s) => Math.max(0, s - 1));
    },
    next: () => {
      setIsPlaying(false);
      setStep((s) => Math.min(total - 1, s + 1));
    },
    togglePlay,
    reset,
  };
}

const KEYWORDS = new Set([
  'public', 'private', 'protected', 'class', 'interface', 'return', 'if', 'else', 'for', 'while',
  'try', 'catch', 'finally', 'throw', 'throws', 'new', 'void', 'boolean', 'int', 'long', 'var',
  'final', 'static', 'null', 'true', 'false', 'local', 'then', 'end', 'SELECT', 'FROM', 'WHERE',
  'INSERT', 'INTO', 'UPDATE', 'DELETE', 'CREATE', 'TABLE', 'INDEX', 'ON', 'USING', 'WITH', 'AS',
  'ORDER', 'BY', 'LIMIT', 'PRIMARY', 'KEY', 'NOT', 'NULL', 'EXTENSION', 'EXISTS', 'PARTITION',
  'ENGINE', 'GROUP', 'AND', 'OR',
]);

function renderHighlightedLine(line: string, idx: number) {
  const trimmed = line.trimStart();
  if (
    trimmed.startsWith('//') ||
    trimmed.startsWith('--') ||
    trimmed.startsWith('#')
  ) {
    return (
      <div key={idx} className="text-[#64748B] italic">
        {line || ' '}
      </div>
    );
  }

  // Safe token splitter (no raw HTML injection)
  const parts = line.split(/(\s+|"[^"]*"|'[^']*'|[(){}[\],.;:=<>]+)/g);
  return (
    <div key={idx}>
      {parts.map((part, pIdx) => {
        if (!part) return null;
        if (
          (part.startsWith('"') && part.endsWith('"')) ||
          (part.startsWith("'") && part.endsWith("'"))
        ) {
          return (
            <span key={pIdx} className="text-[#0F766E]">
              {part}
            </span>
          );
        }
        if (part.startsWith('@') && part.length > 1) {
          return (
            <span key={pIdx} className="text-[#B45309] font-medium">
              {part}
            </span>
          );
        }
        if (KEYWORDS.has(part)) {
          return (
            <span key={pIdx} className="text-[#1D4ED8] font-semibold">
              {part}
            </span>
          );
        }
        if (/^\d+(\.\d+)?(ms|s|m)?$/.test(part)) {
          return (
            <span key={pIdx} className="text-[#B45309]">
              {part}
            </span>
          );
        }
        return <span key={pIdx}>{part}</span>;
      })}
    </div>
  );
}

export function CodeSnippet({
  title,
  lang,
  code,
  note,
}: {
  title: string;
  lang: string;
  code: string;
  note?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="rounded-lg border border-[#E2E6EC] bg-white overflow-hidden">
      <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#0F172A] truncate">{title}</span>
        <div className="flex items-center gap-2.5 shrink-0">
          <span className="font-mono text-[11px] text-[#64748B]">{lang}</span>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[#E2E6EC] bg-white hover:bg-[#F1F5F9] text-[11px] text-[#475569] hover:text-[#0F172A] cursor-pointer transition-colors"
            aria-label="复制代码"
          >
            {copied ? <Check className="w-3 h-3 text-[#0F766E]" /> : <Copy className="w-3 h-3" />}
            {copied ? '已复制' : '复制'}
          </button>
        </div>
      </div>
      <pre className="p-4 text-[12px] leading-[1.68] font-mono text-[#1E293B] bg-[#0F172A]/[0.02] overflow-x-auto subtle-scroll">
        <code>{code.split('\n').map((line, i) => renderHighlightedLine(line, i))}</code>
      </pre>
      {note && (
        <div className="px-4 py-2.5 border-t border-[#E2E6EC] bg-[#F8FAFC]/60 text-xs text-[#475569] leading-relaxed">
          {note}
        </div>
      )}
    </div>
  );
}

export function FollowUpPanel({
  title = '面试官连环追问与答题要点',
  items,
}: {
  title?: string;
  items: FollowUpItem[];
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
      <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
        <div className="text-xs font-mono text-[#1D4ED8] font-medium">深度自检 · 拒绝只看表面</div>
        <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{title}</h2>
      </div>
      <div className="divide-y divide-[#E2E6EC]">
        {items.map((item, idx) => {
          const isOpen = openIdx === idx;
          return (
            <div key={item.q}>
              <button
                type="button"
                onClick={() => setOpenIdx(isOpen ? null : idx)}
                className="w-full text-left px-4 sm:px-6 py-4 flex items-start justify-between gap-4 hover:bg-[#F8FAFC]/70 cursor-pointer transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <div className="text-sm font-semibold text-[#0F172A] leading-snug">
                    Q{idx + 1}. {item.q}
                  </div>
                  <div className="text-[11px] text-[#64748B]">考察意图：{item.intent}</div>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#64748B] shrink-0 mt-1 transition-transform ${
                    isOpen ? 'rotate-180 text-[#1D4ED8]' : ''
                  }`}
                />
              </button>
              {isOpen && (
                <div className="px-4 sm:px-6 pb-4 pt-1 text-xs sm:text-[13px] text-[#334155] leading-[1.75] bg-[#F8FAFC]/40">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
