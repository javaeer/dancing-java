/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw } from 'lucide-react';
import { FollowUpPanel, LabHero } from './lab/LabKit';

interface RecordRow {
  id: string;
  oldAmt: number;
  newAmt: number | null;
  verOld: number;
  verNew: number;
  cause: string;
}

const INITIAL_ROWS: RecordRow[] = [
  { id: 'ORD-1001', oldAmt: 199, newAmt: 199, verOld: 2, verNew: 2, cause: '一致' },
  { id: 'ORD-1002', oldAmt: 350, newAmt: null, verOld: 1, verNew: 0, cause: '异步双写超时漏写' },
  { id: 'ORD-1003', oldAmt: 420, newAmt: 380, verOld: 4, verNew: 3, cause: '并发更新乱序覆盖' },
  { id: 'ORD-1004', oldAmt: 89, newAmt: 89, verOld: 1, verNew: 1, cause: '一致' },
];

export function DataValidateLab() {
  const [rows, setRows] = useState<RecordRow[]>(INITIAL_ROWS);
  const [fault, setFault] = useState<'none' | 'drop' | 'reorder'>('drop');
  const [reconciled, setReconciled] = useState(false);

  const applyFault = (mode: 'none' | 'drop' | 'reorder') => {
    setFault(mode);
    setReconciled(false);
    if (mode === 'none') {
      setRows(
        INITIAL_ROWS.map((r) => ({ ...r, newAmt: r.oldAmt, verNew: r.verOld, cause: '一致' }))
      );
    } else if (mode === 'drop') {
      setRows(INITIAL_ROWS);
    } else {
      setRows([
        INITIAL_ROWS[0],
        { id: 'ORD-1002', oldAmt: 500, newAmt: 350, verOld: 3, verNew: 2, cause: '延迟重投旧状态覆盖' },
        INITIAL_ROWS[2],
        { id: 'ORD-1004', oldAmt: 89, newAmt: 178, verOld: 1, verNew: 1, cause: '非幂等重试双写' },
      ]);
    }
  };

  const runCompensation = () => {
    setRows((prev) =>
      prev.map((r) => ({ ...r, newAmt: r.oldAmt, verNew: r.verOld, cause: '已以旧库为准补齐' }))
    );
    setReconciled(true);
  };

  const diffCount = rows.filter((r) => r.oldAmt !== r.newAmt).length;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        eyebrow="交付与质量工程 · 数据迁移验证"
        title="双写校验与对账：证明迁移正确，往往比写完迁移代码更难"
        description={
          <>
            平滑迁移（如分表/换库）不是开关一拨就结束。必须经历
            <strong className="text-[#0F172A]">“双写路径 → 故障注入 → 多层校验 → 差异归因与回滚判据”</strong>；
            当验证通过但收益窗口不足或风险高于收益时，<strong className="text-[#0F766E]">暂不切换同样是理性的工程决策</strong>。
          </>
        }
      />

      {/* Lab 1: Dual-write fault injection & reconciliation */}
      <section
        id="dv-dual"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 01 · 双写不一致注入与对账补偿
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              当前差异笔数：<span className={diffCount > 0 ? 'text-[#B91C1C]' : 'text-[#0F766E]'}>{diffCount}</span> / {rows.length}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
              {(
                [
                  ['none', '理想一致'],
                  ['drop', '漏写+乱序'],
                  ['reorder', '旧覆盖+双写'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => applyFault(k)}
                  className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${
                    fault === k ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={runCompensation}
              disabled={diffCount === 0}
              className="px-3 py-1.5 rounded bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              执行对账补偿
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 overflow-x-auto subtle-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E2E6EC] text-[#64748B] font-mono">
                <th className="py-2 pr-4">订单 ID</th>
                <th className="py-2 pr-4">源库 (金额 / ver)</th>
                <th className="py-2 pr-4">新库 (金额 / ver)</th>
                <th className="py-2 pr-4">校验状态</th>
                <th className="py-2">差异归因</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {rows.map((r) => {
                const ok = r.oldAmt === r.newAmt;
                return (
                  <tr key={r.id}>
                    <td className="py-3 pr-4 font-mono font-semibold text-[#0F172A]">{r.id}</td>
                    <td className="py-3 pr-4 font-mono text-[#334155]">
                      ¥{r.oldAmt} / v{r.verOld}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[#334155]">
                      {r.newAmt === null ? 'NULL (缺失)' : `¥${r.newAmt} / v${r.verNew}`}
                    </td>
                    <td className="py-3 pr-4">
                      {ok ? (
                        <span className="inline-flex items-center gap-1 text-[#0F766E] font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          通过
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#B91C1C] font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          不一致
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-[#475569]">{r.cause}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {reconciled && (
            <div className="mt-4 p-3 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] text-xs text-[#115E59]">
              补偿完成：已按版本号（version / updated_at）幂等覆盖差异行，下一步需再次执行全量或窗口校验和确认零残留。
            </div>
          )}
        </div>
      </section>

      {/* Lab 2: Verification Layers & Stop/Go Criteria */}
      <section
        id="dv-reconcile"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">
            实验 02 · 五层校验与“切还是不切”决策框架
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            行数一致不代表数据一致；切流前先写死止损判据
          </h2>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1.5">
            <div className="font-mono font-bold text-[#1D4ED8]">01 · 校验层次</div>
            <p className="text-[#334155] leading-relaxed">
              总行数对比 → 分片分布均匀度 → 核心金额/状态聚合汇总 → 随机抽样字段级 Hash → 关键时间窗口全量逐行比对。
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#FEF2F2]/70 border border-[#FECACA] space-y-1.5">
            <div className="font-mono font-bold text-[#B91C1C]">02 · 回滚判据</div>
            <p className="text-[#334155] leading-relaxed">
              核心接口错误率上升、差异率连续两个周期不为 0、跨分片慢查询压满连接池，任一命中即在约定窗口内切回源库读取。
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] space-y-1.5">
            <div className="font-mono font-bold text-[#0F766E]">03 · Go / No-Go</div>
            <p className="text-[#334155] leading-relaxed">
              若压测显示当前归档与索引优化已留足余量，而切换窗口风险与运维成本偏高，验证后“暂缓切换、保留方案”反而是最稳妥的工程决策。
            </p>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '双写发现新老库数据不一致，应该先补数据还是先回滚切流？',
            intent: '考察止血优先与避免二次污染的排障原则。',
            answer:
              '若已把读流量切向新库且差异持续扩大，优先将读流量切回源库止血；查明是漏写、乱序还是重试放大并修复双写代码后，再依据源库版本号重跑增量补数与二次对账。',
          },
          {
            q: '双写校验只对比 count(*) 为什么极其危险？',
            intent: '考察数据校验完备性意识。',
            answer:
              '删一条同时插一条、金额字段精度截断、状态机乱序覆盖都会在总行数完全相等时溜过去。必须同时检查主键集合、关键列摘要（CRC32/MD5）与业务聚合值。',
          },
        ]}
      />
    </div>
  );
}
