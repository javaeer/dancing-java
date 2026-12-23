import { useState } from 'react';

const MIGRATION_STEPS = [
  '1. 开启双写（新旧库同时写，以旧库为准）',
  '2. 异步全量回填历史存量数据至分片新库',
  '3. 启动增量校对脚本（Binlog 比对修复差异行）',
  '4. 灰度切读（1% → 10% → 100% 流量切向新库读）',
  '5. 正式切写（以新库为主，反向同步旧库作应急回滚）',
  '6. 稳定观察 1~2 周后停双写，下线旧库资源',
];

export function ShardingLab() {
  const [userId, setUserId] = useState(10023);
  const [orderSeq, setOrderSeq] = useState(8840);
  const [shardCount, setShardCount] = useState(4);
  const [migrationIdx, setMigrationIdx] = useState(2);

  const userShard = Math.abs(userId) % shardCount;
  // Gene method: embed userShard into the lowest bits of orderId
  const orderIdWithGene = Math.floor(orderSeq / shardCount) * shardCount + userShard;
  const orderShard = orderIdWithGene % shardCount;

  return (
    <div id="sharding-gene" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v3 专家第一波 · 高频中间件内核（ShardingSphere 分库分表）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          基因法分片路由、Snowflake 时钟回拨与不停机迁移
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          单表突破数千万行后，分库分表最怕<strong>按 user_id 查不慢、按 order_id 查却变成全库广播</strong>。
          本页用交互计算器拆解基因法路由、分布式 ID 时钟回拨与平滑迁移全流程。
        </p>
      </section>

      {/* Lab 1: Gene Method Sharding Router */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 基因法分片路由计算器</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              将 userId 的分片基因嵌入 orderId 末尾比特，双维度均单库直达
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-2">
              <span className="text-[#64748B]">userId</span>
              <input
                type="number"
                value={userId}
                onChange={(e) => setUserId(Number(e.target.value) || 0)}
                className="w-24 px-2 py-1 rounded border border-[#E2E6EC] font-mono text-[#0F172A]"
              />
            </label>
            <label className="inline-flex items-center gap-2">
              <span className="text-[#64748B]">订单序号</span>
              <input
                type="number"
                value={orderSeq}
                onChange={(e) => setOrderSeq(Number(e.target.value) || 0)}
                className="w-24 px-2 py-1 rounded border border-[#E2E6EC] font-mono text-[#0F172A]"
              />
            </label>
            <select
              value={shardCount}
              onChange={(e) => setShardCount(Number(e.target.value))}
              className="px-2 py-1 rounded border border-[#E2E6EC] bg-white font-mono text-[#0F172A]"
            >
              {[2, 4, 8].map((n) => (
                <option key={n} value={n}>
                  {n} 库分片
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-6 space-y-6 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
              <div className="text-[#64748B]">提取用户分片基因（userId % {shardCount}）</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#1D4ED8]">DB_{userShard}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
              <div className="text-[#64748B]">生成的带基因订单号（orderId）</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#0F766E]">{orderIdWithGene}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
              <div className="text-[#64748B]">按 orderId % {shardCount} 路由结果</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#0F766E]">
                DB_{orderShard}（精准单库命中）
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {Array.from({ length: shardCount }).map((_, idx) => {
              const hit = idx === userShard;
              return (
                <div
                  key={idx}
                  className={`p-4 rounded-lg border text-center font-mono transition-colors ${
                    hit
                      ? 'bg-[#F0FDFA] border-[#0F766E] text-[#0F766E] font-bold'
                      : 'bg-white border-[#E2E6EC] text-[#94A3B8]'
                  }`}
                >
                  <div className="text-sm">order_db_{idx}</div>
                  <div className="text-[11px] font-sans mt-1">{hit ? '✓ 双键同库命中' : '跳过（0 广播）'}</div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Lab 2: Snowflake 64-bit layout */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · 全局唯一 ID（Snowflake 雪花算法）</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            64 位比特分布与 NTP 时钟回拨应对策略
          </h2>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2 text-center font-mono text-xs">
            <div className="md:col-span-1 p-3 rounded bg-[#F1F5F9] border border-[#CBD5E1]">
              <div className="font-bold text-[#0F172A]">1 bit</div>
              <div className="text-[10px] text-[#64748B] font-sans mt-0.5">符号位 0</div>
            </div>
            <div className="md:col-span-6 p-3 rounded bg-[#EFF6FF] border border-[#BFDBFE]">
              <div className="font-bold text-[#1D4ED8]">41 bit（毫秒时间戳差值）</div>
              <div className="text-[10px] text-[#1E40AF] font-sans mt-0.5">可用约 69 年，保证趋势递增（利好 B+ 树插入）</div>
            </div>
            <div className="md:col-span-2 p-3 rounded bg-[#FFFBEB] border border-[#FDE68A]">
              <div className="font-bold text-[#B45309]">10 bit</div>
              <div className="text-[10px] text-[#92400E] font-sans mt-0.5">1024 个节点</div>
            </div>
            <div className="md:col-span-3 p-3 rounded bg-[#F0FDFA] border border-[#99F6E4]">
              <div className="font-bold text-[#0F766E]">12 bit（序列号）</div>
              <div className="text-[10px] text-[#115E59] font-sans mt-0.5">单机 4096 ID / 毫秒</div>
            </div>
          </div>

          <div className="p-4 bg-[#F8FAFC] border border-[#E2E6EC] rounded-md text-xs text-[#475569] leading-relaxed">
            <strong className="text-[#0F172A]">时钟回拨怎么办？</strong>
            ① 轻度回拨（&lt; 5ms）：线程短暂等待追平时间；② 中重度回拨：切换备用 workerId 或维护历史时间槽；③ 极高要求场景直接改用 <strong>美团 Leaf-Segment 数据库号段模式</strong>，彻底摆脱对本机时钟的强依赖。
          </div>
        </div>
      </section>

      {/* Lab 3: Zero-downtime migration */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 03 · 生产不停机双写迁移 6 步法</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            点击任意阶段检查回滚兜底与数据一致性状态
          </h2>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {MIGRATION_STEPS.map((label, idx) => {
            const active = idx === migrationIdx;
            const done = idx < migrationIdx;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setMigrationIdx(idx)}
                className={`text-left p-4 rounded-lg border text-xs cursor-pointer transition-colors ${
                  active
                    ? 'border-[#1D4ED8] bg-[#EFF6FF] font-semibold text-[#0F172A]'
                    : done
                      ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
                      : 'border-[#E2E6EC] bg-white text-[#475569] hover:bg-[#F8FAFC]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
