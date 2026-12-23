import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';

type CrashPoint = 'before_prepare' | 'after_prepare' | 'after_binlog';
type LruMode = 'naive' | 'innodb';

const CRASH_SPECS: Record<
  CrashPoint,
  {
    label: string;
    redoState: string;
    binlogState: string;
    recoveryAction: string;
    masterReplicaResult: string;
    note: string;
  }
> = {
  before_prepare: {
    label: 'A. Redo 写入前崩溃',
    redoState: '无完整记录',
    binlogState: '未写入',
    recoveryAction: '直接丢弃，事务回滚',
    masterReplicaResult: '主库无此事务 · 从库无此事务（严格一致）',
    note: '两份日志都没有落下，重启后事务自然回滚。',
  },
  after_prepare: {
    label: 'B. Redo Prepare 后、Binlog 前崩溃',
    redoState: 'PREPARE 状态（带 XID）',
    binlogState: '缺失（未写入成功）',
    recoveryAction: '按 XID 查 Binlog 发现缺失 → 回滚事务！',
    masterReplicaResult: '主库回滚 · 从库未同步（严格一致）',
    note: '为什么只看 Redo 不行？如果此刻强行提交主库，Binlog 却丢了，从库会永久少这一条数据！',
  },
  after_binlog: {
    label: 'C. Binlog 落盘后、Redo Commit 前崩溃',
    redoState: 'PREPARE 状态（带 XID）',
    binlogState: '已完整落盘（带相同 XID）',
    recoveryAction: '按 XID 校验 Binlog 完整 → 自动提交事务！',
    masterReplicaResult: '主库提交 · 从库同步提交（严格一致）',
    note: '只要 Binlog 已经完整写出（即使 Redo 还是 PREPARE 没改成 COMMIT），重启恢复仍会自动提交，确保主从绝对一致。',
  },
};

export function MysqlEngineLab() {
  const [crashPoint, setCrashPoint] = useState<CrashPoint>('after_binlog');
  const [lruMode, setLruMode] = useState<LruMode>('innodb');
  const [fullScanTriggered, setFullScanTriggered] = useState(true);

  const crash = CRASH_SPECS[crashPoint];

  const youngPages =
    lruMode === 'innodb'
      ? ['热页 P1 (orders)', '热页 P2 (users)', '热页 P3 (sku)', '热页 P4 (pay)', '热页 P5 (config)']
      : fullScanTriggered
        ? ['扫表 S99', '扫表 S98', '扫表 S97', '扫表 S96', '扫表 S95']
        : ['热页 P1 (orders)', '热页 P2 (users)', '热页 P3 (sku)', '热页 P4 (pay)', '热页 P5 (config)'];

  const oldPages =
    lruMode === 'innodb'
      ? fullScanTriggered
        ? ['扫表 S99 (停留<1s)', '扫表 S98 (停留<1s)', '扫表 S97 (即将淘汰)']
        : ['温页 W1', '温页 W2', '温页 W3']
      : fullScanTriggered
        ? ['扫表 S94', '热页 P1 (濒临挤出!)', '热页 P2 (已淘汰!)']
        : ['温页 W1', '温页 W2', '温页 W3'];

  return (
    <div id="mysql-2pc" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v3 专家第一波 · MySQL 生产内核补完
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          Redo / Binlog 两阶段提交与 Buffer Pool 冷热 LRU
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          在大型交易库中，除了索引和 MVCC，最能区分资深工程师的两个内核追问是：
          <strong>崩溃重启时 MySQL 如何靠 2PC 保证本地表与主从复制不裂脑？</strong>
          以及 <strong>一次全表扫描为什么不会把热数据缓冲池打穿？</strong>
        </p>
      </section>

      {/* Lab 1: 2PC Crash Recovery */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · WAL + Binlog 内部两阶段提交</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              选择宕机崩溃点，观察 InnoDB 重启恢复决策
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(Object.keys(CRASH_SPECS) as CrashPoint[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setCrashPoint(k)}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  crashPoint === k ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {CRASH_SPECS[k].label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
              <div className="font-mono font-semibold text-[#1D4ED8]">Redo Log 状态（物理页日志）</div>
              <div className="text-sm font-bold text-[#0F172A]">{crash.redoState}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
              <div className="font-mono font-semibold text-[#B45309]">Binlog 状态（逻辑归档日志）</div>
              <div className="text-sm font-bold text-[#0F172A]">{crash.binlogState}</div>
            </div>
            <div className="bg-[#F0FDFA] border border-[#99F6E4] rounded-md p-4 space-y-1">
              <div className="font-mono font-semibold text-[#0F766E]">重启恢复裁决</div>
              <div className="text-sm font-bold text-[#0F766E]">{crash.recoveryAction}</div>
            </div>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="text-[#334155] leading-relaxed">
              <strong className="text-[#0F172A]">设计精妙点：</strong>
              {crash.note}
            </div>
            <div className="shrink-0 inline-flex items-center gap-1.5 font-semibold text-[#0F766E]">
              <ShieldCheck className="w-4 h-4" />
              {crash.masterReplicaResult}
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: Buffer Pool LRU */}
      <section id="mysql-bufferpool" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · Buffer Pool 抗全表扫描污染</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              Young 区（5/8 热页）vs Old 区（3/8 新加载冷页）
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
              <button
                type="button"
                onClick={() => setLruMode('naive')}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  lruMode === 'naive' ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-[#475569]'
                }`}
              >
                普通 LRU（易被冲垮）
              </button>
              <button
                type="button"
                onClick={() => setLruMode('innodb')}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  lruMode === 'innodb' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'
                }`}
              >
                InnoDB 冷热分离 LRU
              </button>
            </div>

            <button
              type="button"
              onClick={() => setFullScanTriggered((v) => !v)}
              className="px-3 py-1.5 rounded-md border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#EFF6FF] text-xs font-semibold cursor-pointer"
            >
              {fullScanTriggered ? '已触发全表扫描（点击恢复）' : '模拟一次大表全表扫描'}
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 border border-[#0F766E]/40 bg-[#F0FDFA]/40 rounded-lg p-4 space-y-3">
              <div className="flex justify-between text-xs">
                <span className="font-mono font-semibold text-[#0F766E]">
                  {lruMode === 'innodb' ? 'Young 区（占 5/8 · 保护热数据）' : '单一 LRU 链表前半段'}
                </span>
                <span className="text-[#64748B]">命中率：{lruMode === 'naive' && fullScanTriggered ? '骤降至 ~12%!' : '维持 99%+'}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {youngPages.map((p) => (
                  <span
                    key={p}
                    className={`px-3 py-1.5 rounded border text-xs font-mono font-semibold ${
                      p.startsWith('扫表')
                        ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                        : 'bg-white border-[#99F6E4] text-[#0F766E]'
                    }`}
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 border border-[#B45309]/40 bg-[#FFFBEB]/50 rounded-lg p-4 space-y-3">
              <div className="text-xs font-mono font-semibold text-[#B45309]">
                {lruMode === 'innodb' ? 'Old 区（占 3/8 · midpoint 入口）' : '单一 LRU 链表淘汰尾段'}
              </div>
              <div className="flex flex-wrap gap-2">
                {oldPages.map((p) => (
                  <span
                    key={p}
                    className="px-3 py-1.5 rounded border border-[#FDE68A] bg-white text-xs font-mono text-[#B45309]"
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <p className="text-xs text-[#475569] leading-relaxed">
            <strong>关键参数 <code className="font-mono text-[#0F172A]">innodb_old_blocks_time = 1000ms</code>：</strong>
            新读入的数据页先挂在 Old 区头部；只有<strong>停留超过 1 秒后再次被访问</strong>才允许晋升进 Young 热区。因此一次性全表扫描的冷页只会在 Old 区互相替换，核心热页纹丝不动！
          </p>
        </div>
      </section>
    </div>
  );
}
