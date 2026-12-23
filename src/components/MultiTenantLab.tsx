/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

const SAMPLE_ORDERS = [
  { id: 'O-101', tenant: 'tenant_a', item: '企业版年包', amount: 12000 },
  { id: 'O-102', tenant: 'tenant_b', item: '基础版月包', amount: 800 },
  { id: 'O-103', tenant: 'tenant_a', item: '存储扩容包', amount: 2400 },
  { id: 'O-104', tenant: 'tenant_c', item: '专业版季包', amount: 3600 },
];

export function MultiTenantLab() {
  const [injectFilter, setInjectFilter] = useState(true);
  const [isolation, setIsolation] = useState<'db' | 'schema' | 'row'>('row');

  const currentTenant = 'tenant_a';
  const visibleRows = injectFilter
    ? SAMPLE_ORDERS.filter((o) => o.tenant === currentTenant)
    : SAMPLE_ORDERS;

  const isoInfo = {
    db: { label: '独立数据库 (Silo)', cost: '高（连接池与运维随租户线性膨胀）', safety: '极高（满足金融/合规物理隔离）' },
    schema: { label: '独立 Schema (Bridge)', cost: '中（迁移与备份脚本需循环多 Schema）', safety: '高（表结构与逻辑隔离）' },
    row: { label: '共享表 + tenant_id (Pool)', cost: '低（资源复用率最高，适合万级中小租户）', safety: '中（高度依赖自动拦截与测试防漏条件）' },
  }[isolation];

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        eyebrow="Spring 与分布式 · SaaS 多租户架构"
        title="多租户不是加一个 tenant_id：隔离矩阵与防串数据五坑"
        description={
          <>
            SaaS 系统最严重的故障不是宕机，而是<strong className="text-[#B91C1C]">跨租户串数据</strong>。
            真正可靠的隔离必须贯通“入口解析 → 线程/异步上下文 → 持久层自动拦截 → 缓存 Key → 导出审计”全链路。
          </>
        }
      />

      {/* Lab 1: Isolation Matrix */}
      <section
        id="mt-matrix"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 01 · 三档隔离模型权衡
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              在成本效率与合规隔离之间按客户等级分层选型（支持混合模式）
            </h2>
          </div>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
            {(['row', 'schema', 'db'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setIsolation(k)}
                className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                  isolation === k ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {k === 'row' ? '共享表' : k === 'schema' ? '独立 Schema' : '独立库'}
              </button>
            ))}
          </div>
        </div>
        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="font-mono text-[#64748B]">当前模式</div>
            <div className="mt-1 text-sm font-bold text-[#0F172A]">{isoInfo.label}</div>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="font-mono text-[#64748B]">运维与资源成本</div>
            <div className="mt-1 text-sm font-semibold text-[#B45309]">{isoInfo.cost}</div>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="font-mono text-[#64748B]">隔离强度</div>
            <div className="mt-1 text-sm font-semibold text-[#0F766E]">{isoInfo.safety}</div>
          </div>
        </div>
      </section>

      {/* Lab 2: Missing tenant_id Leak Simulator */}
      <section
        id="mt-leak"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 02 · 漏写 tenant_id 串数据现场演示（当前登录：{currentTenant}）
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              {injectFilter
                ? `安全拦截生效：仅返回 ${currentTenant} 的 ${visibleRows.length} 条记录`
                : `严重越权：泄漏了其他租户数据（返回 ${visibleRows.length} 条记录）`}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setInjectFilter((v) => !v)}
            className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
              injectFilter
                ? 'bg-[#0F766E] text-white'
                : 'bg-[#B91C1C] text-white'
            }`}
          >
            {injectFilter ? <CheckCircle2 className="w-3.5 h-3.5" /> : <ShieldAlert className="w-3.5 h-3.5" />}
            {injectFilter ? '关闭拦截器（看漏条件后果）' : '开启持久层租户拦截'}
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          <div className="overflow-x-auto subtle-scroll">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E6EC] text-[#64748B] font-mono">
                  <th className="py-2 pr-4">订单 ID</th>
                  <th className="py-2 pr-4">所属租户</th>
                  <th className="py-2 pr-4">订阅套餐</th>
                  <th className="py-2">金额</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {visibleRows.map((row) => {
                  const leaked = row.tenant !== currentTenant;
                  return (
                    <tr key={row.id} className={leaked ? 'bg-[#FEF2F2]' : ''}>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-[#0F172A]">{row.id}</td>
                      <td className={`py-2.5 pr-4 font-mono font-bold ${leaked ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                        {row.tenant} {leaked && '(越权泄漏!)'}
                      </td>
                      <td className="py-2.5 pr-4 text-[#334155]">{row.item}</td>
                      <td className="py-2.5 font-mono text-[#334155]">¥{row.amount}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="p-3.5 rounded-lg bg-[#FFFBEB]/70 border border-[#FDE68A] flex items-start gap-2 text-xs text-[#78350F] leading-relaxed">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
            <span>
              <strong>串数据五高频坑：</strong>① 手写原生 SQL 漏带 tenant_id；② Redis 缓存 Key 未加租户前缀；③ 异步线程池/MQ 丢失 TenantContext；④ 异步导出报表未校验任务所属租户；⑤ 仅靠前端传参而不从可信令牌解析租户身份（IDOR）。
            </span>
          </div>

          <CodeSnippet
            title="缓存 Key 与数据库联合索引规范"
            lang="sql"
            code={`-- 共享表复合索引将 tenant_id 置于最左前缀，既加速隔离查询也防止跨租户扫表
CREATE INDEX idx_orders_tenant_created ON orders (tenant_id, created_at DESC);

-- Redis Key 统一封装前缀：app:{env}:t:{tenantId}:order:{orderId}`}
            note="对大客户定制需求优先使用元数据扩展、SPI 扩展点与 Feature Flag 控制，严禁长期拉出多条独立客户分支。"
          />
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '共享表模式下存在上万个租户，如何兼顾查询性能与定制化需求？',
            intent: '考察多租户索引设计与主干收敛策略。',
            answer:
              '查询侧强制所有业务联合索引以 tenant_id 作为最左前缀，必要时配合按 tenant_id 哈希分片；定制侧禁止为每个租户复制代码分支，通过配置化元数据、策略 SPI 与 Feature Flag 收敛回同一主干。',
          },
          {
            q: '数据库有自动 SQL 拦截插件了，还需要做越权自动化测试吗？',
            intent: '考察纵深防御意识。',
            answer:
              '必须做。自定义批量 XML/原生 SQL、缓存层、对象存储下载与异步导出往往绕过 ORM 插件；在集成测试里用租户 A 的凭证尝试访问租户 B 的 ID 断言 403/404，是最直接的防线。',
          },
        ]}
      />
    </div>
  );
}
