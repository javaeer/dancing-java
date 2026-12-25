/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { buildTrendMarkdownTable } from '../lib/preflightEngine';
import type { SanitizedSnapshot } from '../lib/preflightTypes';

interface SnapshotTrendChartProps {
  snapshots: SanitizedSnapshot[];
}

export function SnapshotTrendChart({ snapshots }: SnapshotTrendChartProps) {
  const services = useMemo(() => {
    const set = new Set<string>();
    for (const s of snapshots) {
      set.add(s.serviceName ?? '未分组');
    }
    return Array.from(set);
  }, [snapshots]);

  const [selectedService, setSelectedService] = useState<string>('__all__');

  const series = useMemo(() => {
    const filtered = snapshots.filter(
      (s) => selectedService === '__all__' || (s.serviceName ?? '未分组') === selectedService
    );
    return [...filtered].sort((a, b) => Date.parse(a.savedAt) - Date.parse(b.savedAt));
  }, [snapshots, selectedService]);

  if (series.length < 2) {
    return (
      <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E6EC] text-[11px] text-[#64748B]">
        再保存至少 1 条快照（建议填写「服务名」与「版本号」），即可自动渲染多版本风险趋势折线图。
      </div>
    );
  }

  const width = 680;
  const height = 164;
  const padL = 34;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const maxVal = Math.max(
    1,
    ...series.map((s) => Math.max(s.counts.critical, s.counts.warn, s.conflictIds.length))
  );
  const xAt = (idx: number) => padL + (series.length === 1 ? innerW / 2 : (idx / (series.length - 1)) * innerW);
  const yAt = (val: number) => padT + innerH - (val / maxVal) * innerH;

  const toPath = (vals: number[]) =>
    vals.map((v, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(v).toFixed(1)}`).join(' ');

  const criticalVals = series.map((s) => s.counts.critical);
  const warnVals = series.map((s) => s.counts.warn);
  const conflictVals = series.map((s) => s.conflictIds.length);
  const yTicks = [0, Math.round(maxVal / 2), maxVal].filter((v, i, arr) => arr.indexOf(v) === i);

  const handleExportTrend = () => {
    const md = buildTrendMarkdownTable(snapshots, selectedService);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'dancing-java-preflight-trend.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E6EC] space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-semibold text-[#0F172A]">多版本风险趋势</span>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#B91C1C]">
            <span className="w-2.5 h-0.5 bg-[#B91C1C] inline-block" /> 严重
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#B45309]">
            <span className="w-2.5 h-0.5 bg-[#B45309] inline-block" /> 高危
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#1D4ED8]">
            <span className="w-2.5 h-0.5 bg-[#1D4ED8] inline-block" /> 跨层冲突
          </span>
        </div>

        <div className="flex items-center gap-2">
          {services.length > 1 && (
            <select
              aria-label="按服务筛选趋势"
              value={selectedService}
              onChange={(e) => setSelectedService(e.target.value)}
              className="h-7 px-2 rounded border border-[#E2E6EC] bg-white text-[11px] text-[#0F172A] cursor-pointer"
            >
              <option value="__all__">全部服务（{snapshots.length}）</option>
              {services.map((svc) => (
                <option key={svc} value={svc}>
                  {svc}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={handleExportTrend}
            className="h-7 inline-flex items-center gap-1 px-2 rounded border border-[#E2E6EC] bg-white hover:bg-[#F1F5F9] text-[11px] font-medium text-[#334155] whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3 h-3" />
            导出趋势 MD
          </button>
        </div>
      </div>

      <div className="overflow-x-auto subtle-scroll">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[460px] h-auto block" role="img" aria-label="多版本发布风险趋势图">
          {yTicks.map((t) => {
            const y = yAt(t);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="#E2E6EC" strokeDasharray={t === 0 ? undefined : '3 3'} />
                <text x={padL - 6} y={y + 3.5} textAnchor="end" fontSize={10} fill="#64748B" fontFamily="monospace">
                  {t}
                </text>
              </g>
            );
          })}

          <path d={toPath(warnVals)} fill="none" stroke="#B45309" strokeWidth={1.75} />
          <path d={toPath(conflictVals)} fill="none" stroke="#1D4ED8" strokeWidth={1.75} strokeDasharray="4 3" />
          <path d={toPath(criticalVals)} fill="none" stroke="#B91C1C" strokeWidth={2} />

          {series.map((s, idx) => {
            const x = xAt(idx);
            const tag = s.appVersion || s.label.slice(0, 8);
            const showLabel = series.length <= 10 || idx === 0 || idx === series.length - 1 || idx % Math.ceil(series.length / 8) === 0;
            return (
              <g key={s.id}>
                <circle cx={x} cy={yAt(s.counts.critical)} r={3} fill="#B91C1C" />
                <circle cx={x} cy={yAt(s.counts.warn)} r={2.5} fill="#B45309" />
                <circle cx={x} cy={yAt(s.conflictIds.length)} r={2.5} fill="#1D4ED8" />
                {showLabel && (
                  <text x={x} y={height - 10} textAnchor="middle" fontSize={9.5} fill="#475569" fontFamily="monospace">
                    {tag}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
