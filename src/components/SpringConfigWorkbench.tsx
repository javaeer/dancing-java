/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  FileUp,
  Info,
  Trash2,
} from 'lucide-react';
import { TOPIC_MAP, type TopicId } from '../data/topics';
import { SPRING_PATCH_OPTIONS } from '../lib/configPatchers';
import type { NodeReportSummary, PreflightSeverity, SpringFacts } from '../lib/preflightTypes';
import {
  MAX_SPRING_BYTES,
  SPRING_PRESETS,
  analyzeSpringConfig,
  buildSpringMarkdownReport,
  buildSpringNodeSummary,
} from '../lib/springConfigAnalyzer';
import { ConfigPatchPanel } from './ConfigPatchPanel';

interface SpringConfigWorkbenchProps {
  onSelectTopic: (topicId: TopicId) => void;
  value?: string;
  onChange?: (val: string) => void;
  onReport?: (summary: NodeReportSummary, facts: SpringFacts | null) => void;
}

const SEV_META: Record<PreflightSeverity, { label: string; textClass: string; rowBg: string }> = {
  critical: { label: '严重', textClass: 'text-[#B91C1C]', rowBg: 'bg-[#FEF2F2]' },
  warn: { label: '高危', textClass: 'text-[#B45309]', rowBg: 'bg-[#FFFBEB]' },
  info: { label: '建议', textClass: 'text-[#1D4ED8]', rowBg: 'bg-[#EFF6FF]' },
};

function SeverityIcon({ severity }: { severity: PreflightSeverity }) {
  if (severity === 'critical') return <AlertOctagon className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" />;
  if (severity === 'warn') return <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] shrink-0" />;
  return <Info className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />;
}

function CopyBtn({ text, label = '复制' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1500);
        } catch {
          setCopied(false);
        }
      }}
      className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#E2E6EC] bg-white hover:bg-[#F1F5F9] text-[11px] font-medium text-[#334155] whitespace-nowrap cursor-pointer"
    >
      {copied ? <Check className="w-3 h-3 text-[#0F766E]" /> : <Copy className="w-3 h-3" />}
      {copied ? '已复制' : label}
    </button>
  );
}

export function SpringConfigWorkbench({
  onSelectTopic,
  value,
  onChange,
  onReport,
}: SpringConfigWorkbenchProps) {
  const [localInput, setLocalInput] = useState(SPRING_PRESETS[0].input);
  const input = value !== undefined ? value : localInput;
  const setInput = (next: string) => {
    if (onChange) onChange(next);
    else setLocalInput(next);
  };

  const [debounced, setDebounced] = useState(input);
  const [activePresetId, setActivePresetId] = useState<string>('');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [exported, setExported] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(input), 120);
    return () => window.clearTimeout(t);
  }, [input]);

  const result = useMemo(() => analyzeSpringConfig(debounced), [debounced]);

  useEffect(() => {
    if (onReport) {
      onReport(buildSpringNodeSummary(result), result.facts);
    }
  }, [result, onReport]);

  const loadFile = (file: File) => {
    setFileError(null);
    if (file.size > MAX_SPRING_BYTES) {
      setFileError(`文件超过 ${Math.round(MAX_SPRING_BYTES / 1024)}KB 上限。`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setInput(reader.result);
        setActivePresetId('');
        setSelectedKey(null);
      }
    };
    reader.readAsText(file);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files?.[0];
    if (f) loadFile(f);
  };

  const handleExport = () => {
    const md = buildSpringMarkdownReport(result);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'spring-config-audit.md';
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    window.setTimeout(() => setExported(false), 1500);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-2">
            <span>支持 application.yml / .properties</span>
            <span aria-hidden="true">·</span>
            <span>自动同步优雅停机与连接池参数至 K8s 与超时节点</span>
          </div>
          <h1 className="text-[clamp(1.6rem,3vw,2.35rem)] font-bold tracking-tight leading-[1.18] text-[#0F172A] [text-wrap:balance]">
            Spring Boot 生产配置体检器
          </h1>
          <p className="text-sm text-[#475569] leading-relaxed">
            聚焦上线高频事故点：优雅停机开关与窗口、Actuator 敏感端点暴露、Hibernate ddl-auto / open-in-view、HikariCP 超时倒挂与明文密钥检查（报告绝不回显原始密码值）。
          </p>
        </div>

        <button
          type="button"
          onClick={handleExport}
          disabled={!result.facts}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-40 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          {exported ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
          {exported ? '已导出' : '导出体检单'}
        </button>
      </div>

      {/* Presets & File Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-lg">
          {SPRING_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              title={p.summary}
              onClick={() => {
                setInput(p.input);
                setActivePresetId(p.id);
                setSelectedKey(null);
                setFileError(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                activePresetId === p.id ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".yml,.yaml,.properties,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) loadFile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] whitespace-nowrap cursor-pointer"
          >
            <FileUp className="w-3.5 h-3.5 text-[#64748B]" />
            打开本地配置
          </button>
          <button
            type="button"
            onClick={() => {
              setInput('');
              setActivePresetId('');
              setSelectedKey(null);
              setFileError(null);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#E2E6EC] bg-white hover:bg-[#FEF2F2] hover:border-[#FECACA] text-xs font-medium text-[#475569] hover:text-[#B91C1C] whitespace-nowrap cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            清空
          </button>
        </div>
      </div>

      {/* Main Split Workbench */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`lg:col-span-6 flex flex-col border-b lg:border-b-0 lg:border-r border-[#E2E6EC] min-w-0 ${
            dragging ? 'bg-[#EFF6FF]/60' : 'bg-white'
          }`}
        >
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex items-center justify-between text-xs text-[#475569]">
            <span className="font-semibold text-[#0F172A]">输入 application.yml / .properties</span>
            <span className="font-mono tabular-nums text-[11px] text-[#64748B]">
              格式 {result.format} · {input ? input.split('\n').length : 0} 行
            </span>
          </div>
          {fileError && (
            <div className="px-4 py-2 bg-[#FEF2F2] border-b border-[#FECACA] text-xs text-[#B91C1C]">{fileError}</div>
          )}
          <textarea
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              setActivePresetId('');
            }}
            spellCheck={false}
            aria-label="Spring Boot 配置文件输入框"
            placeholder="在此粘贴 application.yml 或 application.properties，或拖入本地文件..."
            className="flex-1 w-full min-h-[380px] max-h-[560px] p-4 font-mono text-[12px] leading-[1.6] text-[#0F172A] bg-[#0F172A]/[0.015] outline-none resize-none overflow-auto subtle-scroll whitespace-pre"
          />
          <div className="px-4 py-2 bg-[#F8FAFC] border-t border-[#E2E6EC] text-[11px] text-[#64748B]">
            原始配置仅驻留当前浏览器内存，绝不上传或写入 localStorage
          </div>
        </div>

        <div className="lg:col-span-6 flex flex-col min-w-0">
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#B91C1C]">严重 {result.counts.critical}</span>
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <span className="font-semibold text-[#B45309]">高危 {result.counts.warn}</span>
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <span className="font-semibold text-[#1D4ED8]">建议 {result.counts.info}</span>
              <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
              <span className="text-[#0F766E]">通过 {result.passedRuleCount}/{result.totalRuleCount}</span>
            </div>
          </div>

          {/* Synced Cross-Node Facts Strip */}
          {result.facts && (
            <div className="px-4 py-2.5 bg-[#EFF6FF]/60 border-b border-[#BFDBFE]/60 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#1E3A8A] font-mono tabular-nums">
              <span className="font-semibold font-sans">已提取联动参数：</span>
              <span>graceful={result.facts.gracefulEnabled ? `${result.facts.gracefulTimeoutSec ?? 30}s` : '关闭'}</span>
              <span>tomcat={result.facts.tomcatMaxThreads ?? '默认'}</span>
              <span>hikari={result.facts.hikariMaxPoolSize ?? '默认'}</span>
              <span>connTimeout={result.facts.hikariConnTimeoutMs != null ? `${result.facts.hikariConnTimeoutMs}ms` : '默认'}</span>
            </div>
          )}

          {result.notices.length > 0 && (
            <div className="divide-y divide-[#E2E6EC] border-b border-[#E2E6EC]">
              {result.notices.map((n, i) => (
                <div
                  key={i}
                  className={`px-4 py-2.5 text-xs ${
                    n.level === 'error' ? 'bg-[#FEF2F2] text-[#991B1B]' : 'bg-[#FFFBEB] text-[#92400E]'
                  }`}
                >
                  {n.message}
                </div>
              ))}
            </div>
          )}

          <div className="flex-1 overflow-y-auto subtle-scroll max-h-[480px] divide-y divide-[#E2E6EC]">
            {!input.trim() ? (
              <div className="px-6 py-14 text-center space-y-3">
                <div className="text-sm font-semibold text-[#0F172A]">等待输入 Spring Boot 配置</div>
                <p className="text-xs text-[#64748B]">载入后会自动把优雅停机与连接池参数同步至「发布总览」、K8s 与超时预算节点。</p>
                <button
                  type="button"
                  onClick={() => {
                    setInput(SPRING_PRESETS[0].input);
                    setActivePresetId(SPRING_PRESETS[0].id);
                  }}
                  className="px-3.5 py-2 rounded-md bg-[#1D4ED8] text-white text-xs font-semibold cursor-pointer hover:bg-[#1E40AF]"
                >
                  载入高危配置反例
                </button>
              </div>
            ) : result.findings.length === 0 ? (
              <div className="px-6 py-12 text-center space-y-2">
                <CheckCircle2 className="w-7 h-7 text-[#0F766E] mx-auto" />
                <div className="text-sm font-semibold text-[#0F172A]">10 条生产配置基线全部通过</div>
                <p className="text-xs text-[#64748B]">可切换到「发布总览」继续对照 K8s 宽限期与全链路超时是否对齐。</p>
              </div>
            ) : (
              result.findings.map((f, idx) => {
                const key = `${f.ruleId}-${idx}`;
                const open = selectedKey === key;
                const meta = SEV_META[f.severity];
                const topic = TOPIC_MAP[f.relatedTopicId];
                return (
                  <div key={key} className="bg-white">
                    <button
                      type="button"
                      onClick={() => setSelectedKey(open ? null : key)}
                      className={`w-full text-left px-4 py-3 flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                        open ? meta.rowBg : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-[11px] text-[#64748B]">
                          <SeverityIcon severity={f.severity} />
                          <span className={`font-semibold ${meta.textClass}`}>{meta.label}</span>
                          <span aria-hidden="true">·</span>
                          <span>{f.group}</span>
                        </div>
                        <div className="text-[13px] font-semibold text-[#0F172A] leading-snug">{f.title}</div>
                        <div className="text-[11px] text-[#64748B] truncate font-mono">{f.evidence}</div>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-[#64748B] shrink-0 mt-1 transition-transform ${
                          open ? 'rotate-180 text-[#0F172A]' : ''
                        }`}
                      />
                    </button>
                    {open && (
                      <div className="px-4 pb-4 pt-2 bg-[#F8FAFC]/70 border-t border-[#E2E6EC]/70 space-y-3 text-xs">
                        <p className="text-[#334155] leading-relaxed">
                          <span className="font-semibold text-[#0F172A]">原因：</span>
                          {f.why}
                        </p>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#0F172A]">推荐配置补丁</span>
                            <CopyBtn text={f.patchSnippet} label="复制 YAML" />
                          </div>
                          <pre className="p-3 rounded border border-[#E2E6EC] bg-white font-mono text-[11.5px] text-[#0F172A] overflow-x-auto subtle-scroll">
                            <code>{f.patchSnippet}</code>
                          </pre>
                        </div>
                        {topic && (
                          <button
                            type="button"
                            onClick={() => onSelectTopic(topic.id)}
                            className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-semibold cursor-pointer"
                          >
                            延伸阅读：{topic.label}
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {debounced.trim() && !result.notices.some((n) => n.level === 'error') && (
        <ConfigPatchPanel
          raw={input}
          fileLabel="application.yml"
          options={SPRING_PATCH_OPTIONS}
          onApplyFixed={(patched) => {
            setInput(patched);
            setActivePresetId('');
          }}
        />
      )}
    </div>
  );
}
