/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

const LAYERS = [
  {
    id: 'e2e',
    label: '端到端 (E2E)',
    share: '5%',
    speed: '分钟级',
    cost: '高（易 Flaky）',
    scope: '仅兜底极少数核心业务主链路（如下单→支付→回调）',
    widthClass: 'w-1/2 sm:w-2/5',
    tone: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
  },
  {
    id: 'contract',
    label: '契约测试 (Contract)',
    share: '10%',
    speed: '数秒级',
    cost: '中',
    scope: '治理微服务/前后端接口漂移，防止“一方改字段没人知道”',
    widthClass: 'w-2/3 sm:w-3/5',
    tone: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
  },
  {
    id: 'integration',
    label: '集成测试 (Testcontainers)',
    share: '20%',
    speed: '10~40 秒',
    cost: '中低',
    scope: '用真实 MySQL/Redis/Kafka 容器验证 SQL、事务、隔离级别与序列化',
    widthClass: 'w-5/6 sm:w-4/5',
    tone: 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1E3A8A]',
  },
  {
    id: 'unit',
    label: '单元测试 (Unit)',
    share: '65%',
    speed: '毫秒级',
    cost: '极低',
    scope: '纯领域逻辑、状态机、边界计算、校验规则与算法不变量',
    widthClass: 'w-full',
    tone: 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]',
  },
] as const;

const MOCK_MATRIX = [
  { scenario: '纯价格/税费/折扣计算', mock: 'ok', reason: '无外部依赖，直接用纯函数单测最快最稳。' },
  { scenario: 'MySQL 悲观锁 / 唯一索引防重', mock: 'no', reason: 'Mock 或 H2 内存库根本无法还原 InnoDB 锁语义与 SQL 方言。' },
  { scenario: '@Transactional 回滚与懒加载', mock: 'no', reason: '需真实 Spring 代理容器且禁用测试方法外层自动回滚。' },
  { scenario: '第三方短信/支付网关客户端', mock: 'ok', reason: '用 WireMock/Stub 模拟超时、500、限流与验签失败，避免扣真实费用。' },
  { scenario: 'Redis Lua 原子扣库存脚本', mock: 'no', reason: '脚本语法、数据类型与原子性必须在真实 Redis 容器内验证。' },
];

export function TestPyramidLab() {
  const [activeLayer, setActiveLayer] = useState<(typeof LAYERS)[number]>(LAYERS[2]);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        eyebrow="交付与质量工程 · 自动化验证体系"
        title="测试金字塔与 Testcontainers：把缺陷挡在合并前"
        description={
          <>
            没有验证的质量承诺只是许愿。高覆盖率不等于高质量——真正的关键是<strong className="text-[#0F172A]">在合适的层级用真实的依赖验证最脆弱的边界</strong>，同时避免脆弱的 Flaky 测试拖垮流水线信任度。
          </>
        }
      />

      {/* Lab 1: Interactive Test Pyramid */}
      <section
        id="test-pyr"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">
            实验 01 · 测试金字塔（点击各层查看成本与定位）
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            自上而下反馈越来越慢、维护成本越来越高，置信度也逐步贴近真实生产
          </h2>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center canvas-grid">
          <div className="lg:col-span-7 flex flex-col items-center gap-2.5">
            {LAYERS.map((layer) => {
              const selected = activeLayer.id === layer.id;
              return (
                <button
                  key={layer.id}
                  type="button"
                  onClick={() => setActiveLayer(layer)}
                  className={`${layer.widthClass} px-4 py-3.5 rounded-lg border text-xs sm:text-sm font-bold flex items-center justify-between gap-2 cursor-pointer transition-all ${
                    layer.tone
                  } ${selected ? 'ring-2 ring-[#1D4ED8] ring-offset-2' : 'opacity-90 hover:opacity-100'}`}
                >
                  <span className="truncate">{layer.label}</span>
                  <span className="font-mono text-[11px] shrink-0">{layer.share}</span>
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-3 text-xs">
            <div className="text-sm font-bold text-[#0F172A]">{activeLayer.label}</div>
            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
                <div className="text-[#64748B]">反馈时长</div>
                <div className="mt-0.5 font-mono font-bold text-[#0F172A]">
                  {activeLayer.speed}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
                <div className="text-[#64748B]">维护成本</div>
                <div className="mt-0.5 font-mono font-bold text-[#1D4ED8]">
                  {activeLayer.cost}
                </div>
              </div>
            </div>
            <p className="text-[#334155] leading-relaxed pt-1">{activeLayer.scope}</p>
          </div>
        </div>
      </section>

      {/* Lab 2: When NOT to Mock */}
      <section
        id="test-mock"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">
            实验 02 · 何时应该 Mock，何时必须起真实容器
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            过度 Mock 只是在测试自己想象中的依赖行为
          </h2>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          <div className="divide-y divide-[#F1F5F9] border border-[#E2E6EC] rounded-lg overflow-hidden">
            {MOCK_MATRIX.map((row) => (
              <div
                key={row.scenario}
                className="px-4 py-3 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="font-semibold text-[#0F172A]">{row.scenario}</div>
                <div className="flex items-start sm:items-center gap-2 sm:max-w-[55%]">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-mono font-semibold shrink-0 ${
                      row.mock === 'ok'
                        ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]'
                        : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                    }`}
                  >
                    {row.mock === 'ok' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <AlertTriangle className="w-3 h-3" />
                    )}
                    {row.mock === 'ok' ? '适合 Mock/Stub' : '禁止 Mock'}
                  </span>
                  <span className="text-[#475569]">{row.reason}</span>
                </div>
              </div>
            ))}
          </div>

          <CodeSnippet
            title="Testcontainers + JUnit 5 启动真实 MySQL 8 示例"
            lang="java"
            code={`@Testcontainers
@SpringBootTest
class OrderRepoIT {
  @Container
  static MySQLContainer<?> mysql = new MySQLContainer<>("mysql:8.0");

  @DynamicPropertySource
  static void props(DynamicPropertyRegistry r) {
    r.add("spring.datasource.url", mysql::getJdbcUrl);
    r.add("spring.datasource.username", mysql::getUsername);
    r.add("spring.datasource.password", mysql::getPassword);
  }
  // 真实执行 Flyway 迁移与 InnoDB 唯一约束并发防重断言
}`}
            note="治理 Flaky 测试四法则：注入可控 Clock 替代 Thread.sleep、随机端口隔离、每测独立数据/Schema、杜绝依赖执行顺序。"
          />
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '在 Spring 集成测试方法上加 @Transactional 自动回滚会掩盖哪些真实 Bug？',
            intent: '考察对 Hibernate flush 时机与真实事务边界的理解。',
            answer:
              '外层事务不会触发真实 commit，因此延迟到提交才暴露的唯一/外键约束冲突可能被漏掉；同时整个测试共用同一持久化上下文，也会掩盖业务代码里常见的 LazyInitializationException。',
          },
          {
            q: '为什么说行覆盖率 90% 仍可能漏掉关键生产事故？',
            intent: '考察断言有效性与边界思维。',
            answer:
              '代码执行过不代表断言验证了正确不变量。若大量测试只是“跑通不报错”或 Mock 掉了数据库/并发条件，依然无法捕捉锁冲突、金额精度、空指针与越权漏洞。',
          },
        ]}
      />
    </div>
  );
}
