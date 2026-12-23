/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

type SimCase = 'ok' | 'checksum' | 'manual';

const MIGRATIONS = [
  { ver: 'V1', desc: 'init_order_table.sql', checksum: 'a91f3c' },
  { ver: 'V2', desc: 'add_status_index.sql', checksum: '7c4e2b' },
  { ver: 'V3', desc: 'add_tenant_id_nullable.sql', checksum: '5d8b10' },
];

export function FlywayMigrationLab() {
  const [mode, setMode] = useState<SimCase>('ok');

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        eyebrow="交付与质量工程 · Schema 版本控制"
        title="Flyway 数据库迁移：把表结构变更纳入 Git 与 CI 门禁"
        description={
          <>
            手改生产数据库是环境漂移与“上线缺列报错”的头号根源。
            借助严格递增版本与 <strong className="text-[#0F172A]">Checksum 校验</strong>，每次应用启动前都能确认数据库状态与代码仓库严格对齐。
          </>
        }
      />

      <section
        id="flyway-sim"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 01 · flyway_schema_history 校验冲突模拟
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              切换“原地改脚本”或“人工改表”，观察启动校验如何卡住隐患
            </h2>
          </div>
          <div className="flex flex-wrap gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
            {(
              [
                ['ok', '正常增量 V4'],
                ['checksum', '原地修改 V2'],
                ['manual', '人工直改线上表'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setMode(k)}
                className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                  mode === k ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-4 canvas-grid">
          <div className="space-y-2">
            {MIGRATIONS.map((m) => {
              const bad = mode === 'checksum' && m.ver === 'V2';
              return (
                <div
                  key={m.ver}
                  className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg border text-xs ${
                    bad
                      ? 'bg-[#FEF2F2] border-[#FECACA]'
                      : 'bg-white border-[#E2E6EC]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {bad ? (
                      <XCircle className="w-4 h-4 text-[#B91C1C]" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[#0F766E]" />
                    )}
                    <span className="font-mono font-bold text-[#0F172A]">
                      {m.ver}__{m.desc}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#64748B]">
                    {bad
                      ? `历史 ${m.checksum} ≠ 当前 f29a0d (校验失败!)`
                      : `checksum: ${m.checksum} · APPLIED`}
                  </span>
                </div>
              );
            })}
          </div>

          <div
            className={`p-4 rounded-lg border text-xs sm:text-[13px] flex items-start gap-2.5 leading-relaxed ${
              mode === 'ok'
                ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'
            }`}
          >
            {mode === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <span>
              {mode === 'ok' &&
                'V1–V3 Checksum 全部匹配；按顺序执行新脚本 V4__create_outbox.sql，完成后写入 history 表。'}
              {mode === 'checksum' &&
                '启动阻断（Validate failed）：已应用的 V2 脚本被原地修改。不要手动改 history 表蒙混过关，应恢复 V2 原文并新增 V4 前向修复。'}
              {mode === 'manual' &&
                '隐形炸弹：手工直接在生产加了字段/索引导致 Flyway 历史表无记录，后续自动化测试库与预发库结构分裂；需在下次变更前用 baseline/新脚本对齐并通过 Hibernate ddl-auto: validate 校验。'}
            </span>
          </div>
        </div>
      </section>

      <section
        id="flyway-rules"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">
            实验 02 · 前向修复与 CI 破坏性 SQL 门禁
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            为什么生产环境不依赖自动 undo 回滚脚本？
          </h2>
        </div>

        <div className="p-4 sm:p-6">
          <CodeSnippet
            title="安全版本化迁移约定（兼容 Expand-Contract）"
            lang="sql"
            code={`-- 正确：V4 先增加可空新列（老版本代码无感知）
ALTER TABLE orders ADD COLUMN buyer_region VARCHAR(32) NULL;

-- 严禁在同一个发布窗口直接执行破坏性操作：
-- DROP TABLE legacy_orders;
-- ALTER TABLE orders DROP COLUMN old_col;
-- 大表无评估直接 ADD INDEX（应配合 Online DDL / gh-ost 限速执行）`}
            note="生产推荐将 spring.jpa.hibernate.ddl-auto 设为 validate，严禁 update 自动篡改线上结构。"
          />
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '大表加索引写在 Flyway 里直接随应用启动跑有什么风险？',
            intent: '考察版本管理与 Online DDL 安全边界的结合。',
            answer:
              '可能长时间占用 MDL 或磁盘 IO，甚至触发健康探针超时导致 Pod 被反复重启、锁队列雪崩。大表 DDL 应提前在变更窗口经 gh-ost/Online DDL 限速预跑，再通过 Flyway 做校验或小步元数据记录。',
          },
          {
            q: '为什么 Flyway 社区更推荐前向修复而非维护一套 undo 脚本？',
            intent: '考察数据变更不可逆性与工程维护成本。',
            answer:
              '一旦涉及 DROP/UPDATE 清洗或新数据写入，逆向 undo 往往无法无损还原且极少被真实测试。每次发现问题新增一个前向迁移脚本（V+1）更可审计、可复演且与 Git 历史一致。',
          },
        ]}
      />
    </div>
  );
}
