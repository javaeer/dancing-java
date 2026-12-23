import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { CodeSnippet, FollowUpPanel } from './lab/LabKit';

type DdlMode = 'naive' | 'ghost';

const EXPAND_CONTRACT_STEPS = [
  {
    phase: 'Step 1 · Expand（向后兼容扩展）',
    schema: '表 orders 新增可空列 amount_cents BIGINT NULL（不删旧列 amount_yuan）',
    app: 'v1 旧实例正常运行，只读写旧列',
    rollback: '随时一键回滚（旧代码完全无感知）',
    status: 'ok' as const,
    note: '核心原则：新旧代码必须能同时安全读写同一个数据库版本。',
  },
  {
    phase: 'Step 2 · Dual-Write（应用双写）',
    schema: '保持新旧两列共存',
    app: '发布 v2 代码：写入同时更新 amount_yuan 与 amount_cents，读取优先旧列',
    rollback: '可安全回滚到 v1（回滚期新数据可再次补齐）',
    status: 'ok' as const,
    note: '切记先发双写代码，再回填历史数据，避免回填结束后又漏掉增量写入。',
  },
  {
    phase: 'Step 3 · Backfill & Verify（异步分批回填与校验）',
    schema: '离线批任务按主键区间每批 2000 行限速回填历史 NULL 记录，并对比双列一致性',
    app: '切换读流量到 amount_cents，观察 24~72 小时无异常',
    rollback: '只需切换读开关回 amount_yuan，秒级降级',
    status: 'ok' as const,
    note: '回填任务必须控制 QPS 并监控主从复制延迟（Seconds_Behind_Master < 2s）。',
  },
  {
    phase: 'Step 4 · Contract（收缩清理旧列）',
    schema: '确认全量实例已停读写旧列后，下线旧列写入并最终通过 gh-ost 删除 amount_yuan',
    app: '只保留 v3 干净代码逻辑',
    rollback: '⚠ 不可逆分界点：一旦 DROP 旧列，旧版本镜像彻底无法回滚！',
    status: 'warn' as const,
    note: '生产规范要求：Contract 清理必须与功能上线拆分成两次独立发版，中间留足稳定观察期。',
  },
];

export function ZeroDowntimeLab() {
  const [ddlMode, setDdlMode] = useState<DdlMode>('ghost');
  const [progress, setProgress] = useState(65);
  const [ecStep, setEcStep] = useState(1);

  const stepObj = EXPAND_CONTRACT_STEPS[ecStep];

  return (
    <div id="ddl-ghost" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v7 真实生产 · 零停机变更与数据迁移工程边界
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          大表 Online DDL（gh-ost / pt-osc）与 Expand-Contract 无损发布
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          在亿级交易表上直接敲一条 <code className="font-mono text-[#B91C1C]">ALTER TABLE</code> 是最常见的 P0 事故源头之一。
          真正成熟的高级工程师必须同时掌握 <strong>MDL 元数据锁雪崩防护、无触发器 Binlog 影子表迁移（gh-ost）</strong> 以及 <strong>数据库改字段时的零回滚事故边界</strong>。
        </p>
      </section>

      {/* Lab 1: Naive ALTER vs gh-ost */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 5,000 万行订单表加字段/改字段类型对比</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">直接 ALTER TABLE 锁表 vs gh-ost 基于 Binlog 的无锁影子表切换</h2>
          </div>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            <button
              type="button"
              onClick={() => setDdlMode('naive')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                ddlMode === 'naive' ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              直接 ALTER TABLE（事故现场）
            </button>
            <button
              type="button"
              onClick={() => setDdlMode('ghost')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                ddlMode === 'ghost' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'
              }`}
            >
              gh-ost 影子表（生产标准）
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 canvas-grid">
          {ddlMode === 'ghost' && (
            <label className="flex flex-wrap items-center gap-3 text-xs text-[#475569]">
              <span className="font-semibold text-[#0F172A]">拖动模拟历史数据拷贝进度</span>
              <input
                type="range"
                min={0}
                max={100}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="w-60 accent-[#0F766E]"
              />
              <span className="font-mono font-bold text-[#0F766E] tabular-nums">{progress}%</span>
              <span className="text-[11px] text-[#64748B]">
                {progress === 100 ? '→ 正在执行原子 RENAME TABLE（毫秒级切流！）' : '→ 线上读写照常打向原表，零锁阻塞'}
              </span>
            </label>
          )}

          <div className="overflow-x-auto subtle-scroll bg-white border border-[#E2E6EC] rounded-lg p-4">
            <svg viewBox="0 0 780 180" className="w-full min-w-[600px] block" role="img" aria-label="Online DDL 架构对比图">
              {/* Online App */}
              <rect x="20" y="58" width="140" height="62" rx="8" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.6" />
              <text x="90" y="84" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#1D4ED8">线上 Java 集群</text>
              <text x="90" y="102" textAnchor="middle" fontSize="9.5" fill="#475569">QPS 12,000 读写</text>

              {ddlMode === 'naive' ? (
                <>
                  <line x1="160" y1="89" x2="290" y2="89" stroke="#B91C1C" strokeWidth="2.5" strokeDasharray="5 4" />
                  <text x="225" y="79" textAnchor="middle" fontSize="10" fontWeight="700" fill="#B91C1C">MDL 排队堵死!</text>
                  <rect x="290" y="34" width="240" height="110" rx="8" fill="#FEF2F2" stroke="#B91C1C" strokeWidth="2" />
                  <text x="410" y="62" textAnchor="middle" fontSize="12" fontWeight="700" fill="#991B1B">原表 orders（被 COPY 锁死）</text>
                  <text x="410" y="86" textAnchor="middle" fontSize="10" fill="#7F1D1D">Waiting for table metadata lock</text>
                  <text x="410" y="110" textAnchor="middle" fontSize="10" fontWeight="600" fill="#B91C1C">连接池 5 秒内被打满 → 全站雪崩!</text>
                  <rect x="570" y="52" width="190" height="74" rx="8" fill="#FFFBEB" stroke="#D97706" />
                  <text x="665" y="82" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#92400E">即使只改 1 个小字段</text>
                  <text x="665" y="102" textAnchor="middle" fontSize="9.5" fill="#78350F">碰到长事务也会触发 MDL 雪崩</text>
                </>
              ) : (
                <>
                  <line x1="160" y1="89" x2="250" y2="89" stroke="#0F766E" strokeWidth="2.2" />
                  <rect x="250" y="28" width="175" height="122" rx="8" fill="#F0FDFA" stroke="#0F766E" strokeWidth="1.8" />
                  <text x="337" y="54" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F766E">
                    {progress === 100 ? 'orders_old (已切走)' : '原表 orders (正常读写)'}
                  </text>
                  <text x="337" y="76" textAnchor="middle" fontSize="9.5" fill="#334155">不加任何 Trigger 触发器</text>
                  <text x="337" y="96" textAnchor="middle" fontSize="9.5" fill="#334155">写性能零额外抖动</text>
                  <rect x="268" y="112" width="140" height="22" rx="4" fill="#CCFBF1" stroke="#5EEAD4" />
                  <text x="338" y="127" textAnchor="middle" fontSize="9" fontWeight="700" fill="#115E59">持续产生 Binlog 增量</text>

                  <line x1="425" y1="62" x2="545" y2="62" stroke="#1D4ED8" strokeWidth="2" />
                  <text x="485" y="53" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#1D4ED8">1. 分块拷贝 {progress}%</text>
                  <line x1="425" y1="120" x2="545" y2="120" stroke="#D97706" strokeWidth="2" strokeDasharray="4 3" />
                  <text x="485" y="138" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#B45309">2. 模拟从库消费 Binlog</text>

                  <rect x="545" y="28" width="215" height="122" rx="8" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.8" />
                  <text x="652" y="54" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F172A">
                    {progress === 100 ? '新表 orders (已接管 ✓)' : '影子表 _orders_gho'}
                  </text>
                  <rect x="565" y="70" width="175" height="14" rx="3" fill="#E2E8F0" />
                  <rect x="565" y="70" width={Math.max(6, (175 * progress) / 100)} height="14" rx="3" fill="#0F766E" />
                  <text x="652" y="106" textAnchor="middle" fontSize="9.5" fill="#475569">实时监控主从延迟自动降速/暂停</text>
                  <text x="652" y="128" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#0F766E">
                    3. Cut-over 仅 5~50ms 原子 Rename
                  </text>
                </>
              )}
            </svg>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-md bg-white border border-[#E2E6EC] space-y-1">
              <div className="font-bold text-[#0F172A]">pt-osc（Percona）</div>
              <p className="text-[#475569]">通过给原表建 <strong>INSERT/UPDATE/DELETE 三个触发器</strong> 同步增量。实现简单，但在高并发写表上会放大写延迟且无法动态暂停。</p>
            </div>
            <div className="p-4 rounded-md bg-[#F0FDFA] border border-[#99F6E4] space-y-1">
              <div className="font-bold text-[#0F766E]">gh-ost（GitHub 主流）</div>
              <p className="text-[#334155]">伪装成 MySQL 从库直接解析 <strong>ROW 格式 Binlog</strong> 追平增量，原表零触发器负担，支持动态限速、随时暂停/中止与极速切换。</p>
            </div>
            <div className="p-4 rounded-md bg-white border border-[#E2E6EC] space-y-1">
              <div className="font-bold text-[#0F172A]">MySQL 8.0 INSTANT DDL</div>
              <p className="text-[#475569]">在表末尾增删列等元数据操作已支持毫秒级 <code className="font-mono">ALGORITHM=INSTANT</code>，仅修改数据字典不重写表文件（但仍需警惕短时 MDL 锁！）。</p>
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: Expand-Contract */}
      <section id="ddl-expand" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · Expand-Contract（扩展-收缩）零停机改字段与回滚边界</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">案例：将订单金额从元 (DECIMAL) 平滑迁移至分 (BIGINT)</h2>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setEcStep((s) => Math.max(0, s - 1))}
              disabled={ecStep === 0}
              className="p-1.5 rounded border border-[#CBD5E1] bg-white disabled:opacity-40 cursor-pointer"
              aria-label="上一步"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono text-[#475569] px-1">
              {ecStep + 1} / {EXPAND_CONTRACT_STEPS.length}
            </span>
            <button
              type="button"
              onClick={() => setEcStep((s) => Math.min(EXPAND_CONTRACT_STEPS.length - 1, s + 1))}
              disabled={ecStep === EXPAND_CONTRACT_STEPS.length - 1}
              className="px-3 py-1.5 rounded bg-[#1D4ED8] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
            >
              下一步 <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setEcStep(0)}
              className="p-1.5 rounded border border-[#CBD5E1] bg-white cursor-pointer"
              aria-label="重置"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            {EXPAND_CONTRACT_STEPS.map((st, idx) => (
              <button
                key={st.phase}
                type="button"
                onClick={() => setEcStep(idx)}
                className={`p-3.5 rounded-md border text-left cursor-pointer transition-colors ${
                  idx === ecStep
                    ? st.status === 'warn'
                      ? 'bg-[#FFFBEB] border-[#D97706]'
                      : 'bg-[#EFF6FF] border-[#1D4ED8]'
                    : 'bg-[#F8FAFC] border-[#E2E6EC] hover:border-[#CBD5E1]'
                }`}
              >
                <div className="font-mono font-bold text-[#0F172A]">{st.phase.split(' · ')[0]}</div>
                <div className="text-[#475569] mt-1">{st.phase.split(' · ')[1]}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC] space-y-1">
              <div className="font-mono font-semibold text-[#1D4ED8]">数据库 Schema 状态</div>
              <p className="text-[#0F172A] leading-relaxed">{stepObj.schema}</p>
            </div>
            <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC] space-y-1">
              <div className="font-mono font-semibold text-[#0F766E]">滚动发布中的应用版本</div>
              <p className="text-[#0F172A] leading-relaxed">{stepObj.app}</p>
            </div>
            <div
              className={`p-4 rounded-md border space-y-1 ${
                stepObj.status === 'warn' ? 'bg-[#FFFBEB] border-[#FDE68A]' : 'bg-[#F0FDFA] border-[#99F6E4]'
              }`}
            >
              <div className="font-mono font-semibold text-[#0F172A] flex items-center gap-1.5">
                {stepObj.status === 'warn' ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-[#B45309]" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E]" />
                )}
                回滚安全边界
              </div>
              <p className="text-[#0F172A] leading-relaxed">{stepObj.rollback}</p>
            </div>
          </div>

          <CodeSnippet
            title="生产级 gh-ost 推荐关键参数示例（防打爆主从延迟）"
            lang="bash"
            code={`gh-ost --host=db-master --database=trade --table=orders \\
  --alter="ADD COLUMN amount_cents BIGINT NULL COMMENT '金额(分)'" \\
  --chunk-size=1000 --max-lag-millis=1500 \\
  --max-load="Threads_running=40" --critical-load="Threads_running=120" \\
  --allow-on-master --execute`}
          />
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '为什么即使 MySQL 8.0 支持 ALGORITHM=INSTANT，线上执行 DDL 仍可能把全站打挂？',
            intent: '考察 MDL 元数据锁排队雪崩机制',
            answer:
              '任何 DDL 开始和结束时都必须申请表级 MDL 写锁。如果表上正有一个未提交的长查询持有 MDL 读锁，DDL 就会阻塞排队，而后续所有正常 SELECT/UPDATE 都会排在这个 DDL 写锁后面，几秒内打爆 Tomcat 和数据库连接池！规范做法：DDL 前务必设置 lock_wait_timeout = 3s 并检查 information_schema.innodb_trx。',
          },
          {
            q: '为什么严禁在同一个发布版本里既重命名列（RENAME COLUMN）又改业务代码？',
            intent: '考察滚动发布兼容性意识',
            answer:
              'K8s 滚动发布期间，旧 Pod 和新 Pod 会同时在线几分钟。数据库列名一旦变更，在线旧 Pod 的所有 SQL 都会瞬间报 Unknown column 错误导致大规模 500；只有遵循 Expand → 双写 → 回填 → Contract 才能全程零中断且随时可回滚。',
          },
        ]}
      />
    </div>
  );
}
