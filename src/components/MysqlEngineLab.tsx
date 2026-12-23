import { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

type CrashPoint = 'after_prepare' | 'after_binlog' | 'after_commit';

const CRASH_CASES: Record<
  CrashPoint,
  {
    label: string;
    redo: string;
    binlog: string;
    verdict: string;
    detail: string;
    safe: boolean;
  }
> = {
  after_prepare: {
    label: '崩点 A：Redo Prepare 后、写 Binlog 前宕机',
    redo: 'PREPARE（有 XID=101）',
    binlog: '缺失（尚未落盘）',
    verdict: '自动回滚（ROLLBACK）',
    detail: '重启扫描 Redo 发现 XID=101 处于 PREPARE 状态，再去 Binlog 查不到对应 XID，说明事务未成功持久化，直接回滚！主库与从库均无此数据，完全一致。',
    safe: true,
  },
  after_binlog: {
    label: '崩点 B：写完 Binlog 后、Redo Commit 前宕机',
    redo: 'PREPARE（有 XID=101）',
    binlog: '完整存在（有 XID=101）',
    verdict: '自动补提交（COMMIT）',
    detail: '重启发现 Redo 处于 PREPARE 且 Binlog 中已经完整记录了 XID=101，说明从库随时可能已经拉走这条 Binlog！MySQL 主动补提交该事务，确保主从绝对一致。',
    safe: true,
  },
  after_commit: {
    label: '崩点 C：Redo Commit 完成后宕机',
    redo: 'COMMIT（已完成）',
    binlog: '完整存在（有 XID=101）',
    verdict: '已提交（无需处理）',
    detail: 'Redo 与 Binlog 均已落盘提交，事务 100% 持久化成功。',
    safe: true,
  },
};

export function MysqlEngineLab() {
  const [crashPoint, setCrashPoint] = useState<CrashPoint>('after_binlog');
  const [youngList, setYoungList] = useState<string[]>(['P1(热)', 'P2(热)', 'P3(热)', 'P4(热)']);
  const [oldList, setOldList] = useState<string[]>(['P9', 'P10', 'P11', 'P12']);
  const [scanMsg, setScanMsg] = useState('点击下方按钮体验 MySQL 改良版 LRU 如何防止全表扫描冲垮热点页！');

  const cc = CRASH_CASES[crashPoint];

  const simulateHotHit = () => {
    setYoungList(['P2(热)', 'P1(热)', 'P3(热)', 'P4(热)']);
    setScanMsg('热点页 P2 再次被访问，直接挪回 Young 区头部，命中率保持极高。');
  };

  const simulateFullScan = () => {
    setOldList(['S_99(冷)', 'S_98(冷)', 'S_97(冷)', 'S_96(冷)']);
    setScanMsg(
      '全表扫描一口气读取大量冷页：所有新页先进入 Old 区头部（5/8 与 3/8 midpoint 分界）；若 1 秒内无二次访问（innodb_old_blocks_time=1000ms），它们只在 Old 区相互挤出，Young 区 4 个热点页毫发无损！'
    );
  };

  const resetPool = () => {
    setYoungList(['P1(热)', 'P2(热)', 'P3(热)', 'P4(热)']);
    setOldList(['P9', 'P10', 'P11', 'P12']);
    setScanMsg('Buffer Pool 已复位为初始状态。');
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="mysql-2pc"
        eyebrow="v3 专家架构 · MySQL InnoDB 存储引擎内核"
        title="Redo / Binlog 两阶段提交（2PC）与 Buffer Pool 冷热 LRU"
        description={
          <>
            MySQL 更新一行数据时同时写 InnoDB 的 <span className="font-mono text-[#0F172A]">redo log</span> 与 Server 层的{' '}
            <span className="font-mono text-[#0F172A]">binlog</span>。亲手切换三大崩溃时机验证崩溃恢复决策，再模拟一次全表扫描看 Buffer Pool 如何保护热数据。
          </>
        }
      />

      {/* Lab 1: 2PC Crash Recovery */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 崩溃恢复决策矩阵</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            模拟在 2PC 任意一刻掉电重启，InnoDB 如何决定提交还是回滚
          </h2>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(Object.keys(CRASH_CASES) as CrashPoint[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setCrashPoint(k)}
                className={`text-left p-3.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                  crashPoint === k
                    ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                    : 'border-[#E2E6EC] bg-white text-[#475569] hover:border-[#CBD5E1]'
                }`}
              >
                {CRASH_CASES[k].label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
              <div className="text-[#64748B]">Redo Log 状态</div>
              <div className="mt-1 font-mono font-bold text-[#0F172A]">{cc.redo}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
              <div className="text-[#64748B]">Binlog 状态</div>
              <div className="mt-1 font-mono font-bold text-[#0F172A]">{cc.binlog}</div>
            </div>
            <div className="bg-[#F0FDFA] border border-[#99F6E4] rounded-lg p-4">
              <div className="text-[#0F766E]">重启恢复结论</div>
              <div className="mt-1 font-bold text-[#0F766E] inline-flex items-center gap-1">
                {cc.safe ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                {cc.verdict}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 text-xs sm:text-[13px] text-[#334155] leading-relaxed">
            {cc.detail}
          </div>
        </div>
      </section>

      {/* Lab 2: Buffer Pool Midpoint LRU */}
      <section id="mysql-bufferpool" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · Buffer Pool 改良冷热 LRU（5/8 Young + 3/8 Old）</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              为什么一次全表扫描不会把业务热点页全挤出内存？
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={simulateHotHit}
              className="px-3 py-1.5 rounded border border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] text-xs font-semibold cursor-pointer"
            >
              访问热页 P2
            </button>
            <button
              type="button"
              onClick={simulateFullScan}
              className="px-3 py-1.5 rounded bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
            >
              模拟全表扫描
            </button>
            <button
              type="button"
              onClick={resetPool}
              className="px-3 py-1.5 rounded border border-[#E2E6EC] bg-white text-[#475569] text-xs cursor-pointer"
            >
              复位
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg border border-[#99F6E4] bg-[#F0FDFA]/50 space-y-2">
              <div className="text-xs font-bold text-[#0F766E]">Young 区（前 5/8 · 热点常驻）</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {youngList.map((p) => (
                  <div key={p} className="p-2.5 rounded bg-white border border-[#99F6E4] text-center font-mono text-xs font-bold text-[#0F766E]">
                    {p}
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded-lg border border-[#FDE68A] bg-[#FFFBEB]/50 space-y-2">
              <div className="text-xs font-bold text-[#B45309]">Old 区（后 3/8 · midpoint 防冲刷缓冲）</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {oldList.map((p) => (
                  <div key={p} className="p-2.5 rounded bg-white border border-[#FDE68A] text-center font-mono text-xs font-bold text-[#92400E]">
                    {p}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="text-xs sm:text-[13px] text-[#334155] leading-relaxed bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-3.5">
            {scanMsg}
          </div>
        </div>
      </section>

      <CodeSnippet
        title="双 1 强一致持久化配置（金融/交易核心库基线）"
        lang="INI"
        code={`innodb_flush_log_at_trx_commit = 1   # 每次事务提交都将 redo log fsync 落盘
sync_binlog = 1                      # 每次事务提交都将 binlog fsync 落盘
innodb_old_blocks_pct = 37           # Old 区默认占 LRU 链表 37%（约 3/8）
innodb_old_blocks_time = 1000        # 首次进 Old 区需停留 >1s 再被访问才晋升 Young 区`}
        note="如果把两参数改成 0 或 2/1000 可以大幅提升写 QPS，但在操作系统断电时可能丢失最近 1 秒事务数据，需根据业务等级权衡。"
      />

      <FollowUpPanel
        items={[
          {
            q: 'Redo Log 已经有 crash-safe 能力了，为什么 MySQL 还要单独维护 Binlog？',
            intent: '考察 Server 层与存储引擎分工',
            answer:
              '历史与职责分离：① Binlog 在 Server 层实现，支持所有引擎（不仅是 InnoDB），且是逻辑日志、支持追加写归档，用于主从复制与基于时间点的数据恢复（PITR）；② Redo Log 是 InnoDB 物理循环写日志，写满覆盖，专精于宕机恢复与 WAL 顺序写性能。',
          },
          {
            q: '既然 2PC 要两次刷盘，怎么解决高并发下的磁盘 fsync 性能瓶颈？',
            intent: '考察 MySQL 组提交优化',
            answer:
              'MySQL 5.6+ 引入「组提交（Group Commit）」：把并行到达的多个事务分成 Flush、Sync、Commit 三个队列阶段，Leader 线程一次性把一整批事务的 redo/binlog 打包 fsync 刷盘，极大降低磁盘随机同步次数。',
          },
          {
            q: 'InnoDB 的 Change Buffer 是干嘛的？什么索引能用它？',
            intent: '考察二级索引写放大优化',
            answer:
              '当修改「非唯一二级索引」且目标页不在 Buffer Pool 时，InnoDB 不立即随机读盘，而是先把变更缓存在 Change Buffer，等未来读取该页时再 merge。注意：唯一索引无法使用 Change Buffer，因为插入前必须先读盘校验唯一性。',
          },
        ]}
      />
    </div>
  );
}
