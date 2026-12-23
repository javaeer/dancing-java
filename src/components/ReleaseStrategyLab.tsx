/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { FollowUpPanel, LabHero, StepController, useAutoStep } from './lab/LabKit';

const STEPS = [
  { label: '启动新 Pod（v2）', detail: 'maxSurge=1 先拉起新副本，旧 v1 仍承接全部流量。' },
  { label: 'Startup / Readiness 门禁', detail: '新 Pod 正在初始化连接池与预热，尚未通过 readinessProbe。' },
  { label: '切流至 v2 并观察', detail: '仅当 readiness 持续通过且观察窗错误率稳定，才推进下一批次。' },
  { label: '发送 SIGTERM + preStop', detail: '旧 v1 从 EndpointSlice 摘流，等待在途请求优雅完成。' },
  { label: '全量固化与回滚备选', detail: '保留上一个不可变镜像标签与发布单，随时准备秒级 undo。' },
];

export function ReleaseStrategyLab() {
  const auto = useAutoStep(STEPS.length, 1500);
  const [readinessPass, setReadinessPass] = useState(true);
  const [strategy, setStrategy] = useState<'rolling' | 'bluegreen' | 'canary'>('canary');

  const strategyMeta = {
    rolling: {
      name: '滚动更新（Rolling）',
      cost: '低（仅需 maxSurge 余量）',
      rollback: '分钟级（逐批退回旧镜像）',
      risk: '新旧版本长时间并存，要求接口与表结构双向兼容',
    },
    bluegreen: {
      name: '蓝绿部署（Blue-Green）',
      cost: '高（瞬间需双倍集群资源）',
      rollback: '秒级（入口切回蓝环境）',
      risk: '流量一次性全切，难以在小比例下发现长尾缺陷',
    },
    canary: {
      name: '金丝雀灰度（Canary）',
      cost: '中（少量灰度实例 + 流量调度）',
      rollback: '秒级（权重归零）',
      risk: '需要可靠的指标对比与观测体系，否则灰度流于形式',
    },
  }[strategy];

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        eyebrow="交付与质量工程 · 生产发布状态机"
        title="发布不是覆盖部署，而是一次带门禁与退路的状态迁移"
        description={
          <>
            大多数线上 P1 事故源于发布窗口。核心铁律只有两条：
            <strong className="text-[#0F172A]">让未就绪的新实例绝对接不到流量</strong>，以及永远记住
            <strong className="text-[#B91C1C]">“代码通常可回滚，破坏性数据变更不可直接回滚”</strong>。
          </>
        }
      />

      {/* Lab 1: Rollout & Readiness Gate Simulator */}
      <section
        id="rel-rollout"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 01 · 滚动更新时序与 Readiness 门禁仿真
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              切换 Readiness 失败状态，观察流量是否被阻断在旧版本上
            </h2>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={readinessPass}
              onChange={(e) => setReadinessPass(e.target.checked)}
              className="accent-[#0F766E]"
            />
            新 Pod Readiness 探针通过
          </label>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
            {STEPS.map((s, idx) => {
              const blocked = !readinessPass && idx >= 2;
              const active = idx === auto.step && !blocked;
              const done = idx < auto.step && !blocked;
              return (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => auto.setStep(idx)}
                  className={`text-left p-3.5 rounded-lg border text-xs cursor-pointer transition-colors space-y-1 ${
                    blocked
                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                      : active
                      ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1E3A8A]'
                      : done
                      ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
                      : 'bg-white border-[#E2E6EC] text-[#475569]'
                  }`}
                >
                  <div className="font-mono text-[10px] font-bold">
                    {blocked ? 'GATE BLOCKED' : `STEP 0${idx + 1}`}
                  </div>
                  <div className="font-semibold leading-snug">{s.label}</div>
                </button>
              );
            })}
          </div>

          <div
            className={`p-4 rounded-lg border text-xs sm:text-[13px] flex items-start gap-2.5 ${
              !readinessPass && auto.step >= 1
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'
                : 'bg-white border-[#E2E6EC] text-[#334155]'
            }`}
          >
            {!readinessPass && auto.step >= 1 ? (
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E]" />
            )}
            <span>
              {!readinessPass && auto.step >= 1
                ? '门禁生效：新 Pod v2 Readiness 未通过，Kubernetes 立即暂停后续批次推进，线上 100% 流量仍由健康旧 Pod v1 承接，避免了故障扩大。'
                : STEPS[auto.step].detail}
            </span>
          </div>
        </div>

        <StepController
          step={auto.step}
          total={STEPS.length}
          label={STEPS[auto.step].label}
          isPlaying={auto.isPlaying}
          onPrev={auto.prev}
          onNext={auto.next}
          onTogglePlay={auto.togglePlay}
          onReset={auto.reset}
        />
      </section>

      {/* Lab 2: Strategy & Rollback Decision Matrix */}
      <section
        id="rel-rollback"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 02 · 发布策略对比与不可逆回滚边界
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              对比资源成本、回滚速度与数据库兼容性风险
            </h2>
          </div>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
            {(['rolling', 'bluegreen', 'canary'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setStrategy(k)}
                className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                  strategy === k ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {k === 'rolling' ? '滚动更新' : k === 'bluegreen' ? '蓝绿' : '金丝雀'}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1">
              <div className="font-mono text-[#64748B]">临时资源成本</div>
              <div className="text-sm font-bold text-[#0F172A]">{strategyMeta.cost}</div>
            </div>
            <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1">
              <div className="font-mono text-[#64748B]">回滚速度</div>
              <div className="text-sm font-bold text-[#0F766E]">{strategyMeta.rollback}</div>
            </div>
            <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1">
              <div className="font-mono text-[#64748B]">主要风险</div>
              <div className="text-sm font-semibold text-[#B45309]">{strategyMeta.risk}</div>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#FFFBEB]/70 border border-[#FDE68A] flex items-start gap-2.5 text-xs text-[#78350F] leading-relaxed">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
            <span>
              <strong>发布 Checklist 必查项：</strong>① 明确变更范围与观察窗口时长；② 预设自动/人工回滚阈值（5xx 错误率、P99 延迟、业务转化跌破基线）；③ 确认回滚命令已演练可用；④ 若包含 DB 结构变更，必须确认兼容上一个版本代码（Expand-Contract）。
            </span>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '只靠滚动更新和 readinessProbe，就能保证发布期间完全没有 502 吗？',
            intent: '考察对 Pod 退出摘流异步性的理解。',
            answer:
              '不能。readiness 解决的是“新 Pod 没准备好不接流量”，但旧 Pod 退出时 kube-proxy/Ingress 更新存在秒级传播延迟。若无 preStop sleep 等待端点摘流完成，仍会出现旧 Pod 已停服务但流量刚转发过来的 502。',
          },
          {
            q: '灰度期间遇到一个涉及删列或改字段语义的发布，回滚代码能恢复吗？',
            intent: '考察代码与数据可逆性的工程意识。',
            answer:
              '不能。若新版已经写入新格式或删除了旧列，直接回滚旧镜像反而会大面积报错。正确做法是拆分为 Expand（加新字段兼容双读/双写）→ 全量稳定后再 Contract（清理旧字段）。',
          },
        ]}
      />
    </div>
  );
}
