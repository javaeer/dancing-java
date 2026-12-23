import { useState } from 'react';
import { FollowUpPanel, LabHero } from './lab/LabKit';

export function LsmTreeLab() {
  const [memTable, setMemTable] = useState<string[]>(['k10:v1', 'k42:v1']);
  const [l0Files, setL0Files] = useState<string[][]>([['k01..k50 (SST-1)']]);
  const [l1Files, setL1Files] = useState<string[]>(['k00..k30 (L1-A)', 'k31..k99 (L1-B)']);
  const [seq, setSeq] = useState(55);
  const [note, setNote] = useState('所有写入只追加 WAL + 写入内存 MemTable（跳表），零磁盘随机寻道！');

  const putKey = () => {
    const key = `k${seq}:v${memTable.length + 1}`;
    setSeq((s) => s + 7);
    if (memTable.length >= 3) {
      setL0Files((prev) => [[`MemFlush(${memTable.join(',')})`], ...prev].slice(0, 4));
      setMemTable([key]);
      setNote('MemTable 已满！冻结为 Immutable MemTable 顺序刷盘生成 L0 SSTable（不可变文件，键区间允许重叠）。');
    } else {
      setMemTable((prev) => [...prev, key]);
      setNote(`追加 WAL + 写入内存 MemTable：${key}（写入极快，无 B+ 树页分裂开销！）`);
    }
  };

  const compact = () => {
    if (l0Files.length === 0) {
      setNote('当前 L0 为空，无需 Compaction。');
      return;
    }
    setL1Files(['k00..k40 (归并去重后)', 'k41..k99 (归并去重后)']);
    setL0Files([]);
    setNote('后台执行 Compaction：将重叠的 L0 SSTable 归并排序、清理被覆盖的旧版本与墓碑（Tombstone）写入有序不重叠的 L1，大幅加速后续查询！');
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="lsm-engine"
        eyebrow="v5 补齐存储引擎双雄 · RocksDB / TiKV / Cassandra"
        title="LSM-Tree 写放大优化 vs MySQL B+ 树原地更新"
        description={
          <>
            同样是磁盘引擎，为什么 <strong className="text-[#0F172A]">RocksDB / Flink State / Cassandra / HBase</strong> 不选 B+ 树而选 LSM-Tree？
            亲手写入、Flush 与 Compaction，看清「读放大 / 写放大 / 空间放大」的经典三角权衡。
          </>
        }
      />

      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap gap-2 text-xs">
          <button type="button" onClick={putKey} className="px-3.5 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold cursor-pointer">
            写入新 Key（顺序追加）
          </button>
          <button type="button" onClick={compact} className="px-3.5 py-1.5 rounded border border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-semibold cursor-pointer">
            触发 L0 → L1 Compaction
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-white border-2 border-[#1D4ED8] rounded-lg p-4 space-y-2">
              <div className="font-bold text-[#1D4ED8]">内存 · MemTable（跳表 + WAL）</div>
              <div className="flex flex-wrap gap-1.5">
                {memTable.map((k) => (
                  <span key={k} className="px-2 py-1 rounded bg-[#EFF6FF] font-mono text-[11px] text-[#1D4ED8]">{k}</span>
                ))}
              </div>
              <div className="text-[10px] text-[#64748B]">满 4 个触发 Flush 到磁盘 L0</div>
            </div>

            <div className="bg-white border-2 border-[#B45309] rounded-lg p-4 space-y-2">
              <div className="font-bold text-[#B45309]">磁盘 · L0 SSTable（区间重叠）</div>
              <div className="space-y-1">
                {l0Files.length === 0 ? (
                  <div className="text-[#94A3B8] font-mono">已归并清空</div>
                ) : (
                  l0Files.map((f, i) => (
                    <div key={i} className="px-2 py-1 rounded bg-[#FFFBEB] font-mono text-[10px] text-[#92400E] truncate">
                      {f[0]}
                    </div>
                  ))
                )}
              </div>
              <div className="text-[10px] text-[#64748B]">每个 SSTable 附带布隆过滤器防空查</div>
            </div>

            <div className="bg-white border-2 border-[#0F766E] rounded-lg p-4 space-y-2">
              <div className="font-bold text-[#0F766E]">磁盘 · L1 SSTable（全局有序不重叠）</div>
              <div className="space-y-1">
                {l1Files.map((f) => (
                  <div key={f} className="px-2 py-1 rounded bg-[#F0FDFA] font-mono text-[10px] text-[#115E59]">
                    {f}
                  </div>
                ))}
              </div>
              <div className="text-[10px] text-[#64748B]">点查只需二分命中至多 1 个文件</div>
            </div>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 text-xs sm:text-[13px] text-[#334155]">
            {note}
          </div>
        </div>
      </section>

      <section id="lsm-compare" className="bg-white border border-[#E2E6EC] rounded-xl p-4 sm:p-6 overflow-x-auto subtle-scroll">
        <table className="w-full min-w-[520px] text-xs text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E2E6EC] text-[#64748B]">
              <th className="py-2.5 pr-4">对比维度</th>
              <th className="py-2.5 px-4">B+ 树（MySQL InnoDB）</th>
              <th className="py-2.5 pl-4">LSM-Tree（RocksDB / TiKV）</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9] text-[#334155]">
            <tr><td className="py-2.5 pr-4 font-semibold text-[#0F172A]">写入模式</td><td className="py-2.5 px-4">原地随机修改 16KB 页（可能页分裂）</td><td className="py-2.5 pl-4 font-semibold text-[#0F766E]">顺序追加写（吞吐量高数倍）</td></tr>
            <tr><td className="py-2.5 pr-4 font-semibold text-[#0F172A]">点查 / 范围读</td><td className="py-2.5 px-4 font-semibold text-[#0F766E]">稳定 3–4 层树高，无后台合并抖动</td><td className="py-2.5 pl-4">需逐层合并（靠布隆过滤器大幅加速点查）</td></tr>
            <tr><td className="py-2.5 pr-4 font-semibold text-[#0F172A]">删除实现</td><td className="py-2.5 px-4">原地标记释放页内空间</td><td className="py-2.5 pl-4">写入墓碑标记（Tombstone），等 Compaction 物理删除</td></tr>
            <tr><td className="py-2.5 pr-4 font-semibold text-[#0F172A]">最适场景</td><td className="py-2.5 px-4">读多写少、低延迟事务 OLTP</td><td className="py-2.5 pl-4">高写吞吐、时序日志、Flink 本地大状态</td></tr>
          </tbody>
        </table>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'LSM-Tree 里为什么给每个 SSTable 挂一个布隆过滤器（Bloom Filter）？',
            intent: '考察读放大优化手段',
            answer:
              'L0 和多层 SSTable 可能存在大量重叠区间，如果查一个不存在的 Key，不加布隆过滤器就要把每一层 SSTable 的索引块和磁盘页全读一遍；布隆过滤器能用极小内存 100% 精准过滤“一定不在这个文件里”的查询，极大降低磁盘随机 IO。',
          },
          {
            q: 'RUM 猜想（读放大/写放大/空间放大）说明了什么工程哲理？',
            intent: '考察存储架构权衡思维',
            answer:
              '没有银弹：任何存储引擎都无法同时把读放大、写放大和空间放大降到理论最低，只能根据业务是“重读”还是“重写”做取舍（例如 B+ 树偏向低读放大，LSM-Tree 偏向低写放大）。',
          },
        ]}
      />
    </div>
  );
}
