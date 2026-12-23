/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { FollowUpPanel, LabHero } from './lab/LabKit';

export function SloAlertingLab() {
  const [sloPct, setSloPct] = useState(99.9);
  const [failedMins, setFailedMins] = useState(18);
  const [windowDays] = useState(30);

  const totalMins = windowDays * 24 * 60;
  const budgetMins = totalMins * ((100 - sloPct) / 100);
  const consumedPct = budgetMins > 0 ? Math.min(100, (failedMins / budgetMins) * 100) : 100;
  const freezeRelease = failedMins >= budgetMins;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        eyebrow="高并发与稳定性 · SRE 告警与预算"
        title="SLI / SLO 与错误预算：治好告警疲劳的真正解药"
        description={
          <>
            告警太多最终等于没有告警。好体系只紧盯<strong className="text-[#0F172A]">用户正在受损的症状</strong>（可用率、P99 延迟），
            并用<strong className="text-[#0F766E]">错误预算</strong>在“快速迭代”与“稳定性治理”之间给出客观刻度。
          </>
        }
      />

      <section
        id="slo-budget"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 01 · 30 天错误预算消耗模拟器
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              调整 SLO 目标与累计故障时长，观察何时触发“冻结高风险发布”
            </h2>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
              freezeRelease ? 'text-[#B91C1C]' : 'text-[#0F766E]'
            }`}
          >
            {freezeRelease ? <ShieldAlert className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            {freezeRelease ? '预算耗尽 → 冻结新特性发布' : `剩余 ${(budgetMins - failedMins).toFixed(1)} 分钟`}
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="bg-white border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">30 天目标 SLO</span>
                <span className="font-mono font-bold text-[#1D4ED8]">{sloPct.toFixed(2)}%</span>
              </div>
              <input
                type="range"
                min={99.0}
                max={99.95}
                step={0.05}
                value={sloPct}
                onChange={(e) => setSloPct(Number(e.target.value))}
                className="w-full accent-[#1D4ED8]"
              />
            </label>
            <label className="bg-white border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">累计等效不可用时长</span>
                <span className={`font-mono font-bold ${freezeRelease ? 'text-[#B91C1C]' : 'text-[#B45309]'}`}>
                  {failedMins} min / {budgetMins.toFixed(1)} min
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={120}
                step={2}
                value={failedMins}
                onChange={(e) => setFailedMins(Number(e.target.value))}
                className="w-full accent-[#B91C1C]"
              />
            </label>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-2">
            <div className="flex justify-between text-[11px] font-mono text-[#64748B]">
              <span>错误预算消耗率</span>
              <span className={consumedPct >= 100 ? 'text-[#B91C1C] font-bold' : 'text-[#0F172A]'}>
                {consumedPct.toFixed(1)}%
              </span>
            </div>
            <div className="h-4 bg-[#F1F5F9] rounded-full overflow-hidden">
              <div
                style={{ width: `${consumedPct}%` }}
                className={`h-full transition-all duration-300 ${
                  consumedPct >= 100
                    ? 'bg-[#B91C1C]'
                    : consumedPct >= 75
                    ? 'bg-[#B45309]'
                    : 'bg-[#0F766E]'
                }`}
              />
            </div>
          </div>
        </div>
      </section>

      <section
        id="slo-alerts"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">
            实验 02 · 告警分级（P1–P4）与噪声抑制
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            区分“需半夜叫醒的症状”与“上班再看的工单”
          </h2>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          {[
            { lvl: 'P1 紧急', tone: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]', rule: '核心业务不可用 / 高燃烧率烧穿预算 → 立即电话/值班响应并启动止血。' },
            { lvl: 'P2 严重', tone: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]', rule: '局部功能降级或延迟显著飙升 → 工作时段立即响应，非核心可抑制。' },
            { lvl: 'P3 预警', tone: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]', rule: '磁盘预计数天后满、重试升高 → 飞书/邮件汇总，纳入本周排期。' },
            { lvl: 'P4 原因参考', tone: 'bg-[#F8FAFC] border-[#E2E6EC] text-[#475569]', rule: '单机 CPU 瞬时高但无用户受损 → 仅作排障仪表盘，不单独发通知。' },
          ].map((item) => (
            <div key={item.lvl} className={`p-4 rounded-lg border space-y-1.5 ${item.tone}`}>
              <div className="font-mono font-bold">{item.lvl}</div>
              <p className="leading-relaxed">{item.rule}</p>
            </div>
          ))}
        </div>
        <div className="px-4 sm:px-6 pb-5">
          <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] flex items-start gap-2 text-xs text-[#475569]">
            <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
            <span>
              <strong>告警治理三板斧：</strong>同根因告警聚合（Grouping）、父故障触发时抑制子告警（Inhibition）、维护窗口静默（Silence）；每条告警消息必须附带处置 Runbook 链接。
            </span>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'CPU 使用率达到 85% 要不要半夜叫醒值班工程师？',
            intent: '考察症状告警与原因告警的区分能力。',
            answer:
              '通常不要。如果接口成功率与 P99 延迟仍完全达标，单机 CPU 高说明资源利用充分；应作为容量预警记录（原因指标）。只有当错误率/延迟真正突破 SLO 燃烧率阈值（症状指标）才应触发电话告警。',
          },
          {
            q: '为什么延迟指标要看 P95 / P99 而不是平均值？',
            intent: '考察长尾延迟对用户体验与级联超时的影响。',
            answer:
              '平均值会完全掩盖最慢的 1%~5% 请求。在微服务扇出调用中，只要单个上游请求需要并发调用 20 个下游，哪怕每个下游仅有 1% 概率慢，整条链路撞上慢请求的比例也会接近 18%。',
          },
        ]}
      />
    </div>
  );
}
