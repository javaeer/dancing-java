/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import { Check, Copy, Download, Wrench } from 'lucide-react';
import { applyPatchOptions, type PatchFixOption } from '../lib/configPatchers';

interface ConfigPatchPanelProps {
  raw: string;
  fileLabel: string;
  options: PatchFixOption[];
  onApplyFixed?: (patchedText: string) => void;
}

export function ConfigPatchPanel({ raw, fileLabel, options, onApplyFixed }: ConfigPatchPanelProps) {
  const [selectedIds, setSelectedIds] = useState<string[]>(() => options.map((o) => o.id));
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const patch = useMemo(
    () => applyPatchOptions(raw, fileLabel, options, selectedIds),
    [raw, fileLabel, options, selectedIds]
  );

  if (!raw.trim() || options.length === 0) return null;

  const toggle = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDownloadPatch = () => {
    if (!patch.unifiedDiff) return;
    const blob = new Blob([patch.unifiedDiff], { type: 'text/x-diff;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileLabel.replace(/[^a-zA-Z0-9._-]/g, '_')}.patch`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    if (!patch.unifiedDiff) return;
    try {
      await navigator.clipboard.writeText(patch.unifiedDiff);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full px-4 py-2.5 bg-[#F8FAFC] hover:bg-[#F1F5F9] flex flex-wrap items-center justify-between gap-2 text-xs cursor-pointer"
      >
        <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
          <Wrench className="w-3.5 h-3.5 text-[#1D4ED8]" />
          自动修复补丁（Unified Diff）
          <span className="text-[#64748B] font-normal font-mono tabular-nums">
            · {patch.changedLines > 0 ? `变更 ${patch.changedLines} 行` : '当前无待变更行'}
          </span>
        </span>
        <span className="text-[#1D4ED8] font-medium whitespace-nowrap">
          {open ? '收起预览' : '勾选并预览补丁'}
        </span>
      </button>

      {open && (
        <div className="p-4 space-y-3 border-t border-[#E2E6EC]">
          <div className="flex flex-wrap gap-3 text-xs">
            {options.map((opt) => {
              const checked = selectedIds.includes(opt.id);
              return (
                <label key={opt.id} className="inline-flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(opt.id)}
                    className="mt-0.5 accent-[#1D4ED8]"
                  />
                  <span>
                    <span className="font-semibold text-[#0F172A]">{opt.label}</span>
                    <span className="block text-[11px] text-[#64748B]">{opt.description}</span>
                  </span>
                </label>
              );
            })}
          </div>

          {patch.unifiedDiff ? (
            <>
              <div className="flex flex-wrap items-center justify-end gap-2">
                {onApplyFixed && (
                  <button
                    type="button"
                    onClick={() => onApplyFixed(patch.patchedText)}
                    className="px-3 py-1.5 rounded border border-[#BFDBFE] bg-[#EFF6FF] hover:bg-[#DBEAFE] text-xs font-semibold text-[#1D4ED8] cursor-pointer whitespace-nowrap"
                  >
                    应用到左侧编辑框
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-[#E2E6EC] bg-white hover:bg-[#F8FAFC] text-xs font-medium text-[#334155] cursor-pointer whitespace-nowrap"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#0F766E]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? '已复制 Diff' : '复制 Diff'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPatch}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  下载 .patch
                </button>
              </div>
              <pre className="p-3 rounded-lg border border-[#E2E6EC] bg-[#0F172A] text-[#E2E8F0] font-mono text-[11.5px] leading-relaxed overflow-x-auto max-h-[260px]">
                {patch.unifiedDiff.split('\n').map((line, i) => (
                  <div
                    key={i}
                    className={
                      line.startsWith('+') && !line.startsWith('+++')
                        ? 'text-[#86EFAC]'
                        : line.startsWith('-') && !line.startsWith('---')
                          ? 'text-[#FCA5A5]'
                          : line.startsWith('@@')
                            ? 'text-[#93C5FD]'
                            : ''
                    }
                  >
                    {line}
                  </div>
                ))}
              </pre>
            </>
          ) : (
            <div className="text-xs text-[#64748B] py-2">
              当前选中的修复规则没有产生文本变更（可能已符合规范或未匹配到目标写法）。
            </div>
          )}
        </div>
      )}
    </div>
  );
}
