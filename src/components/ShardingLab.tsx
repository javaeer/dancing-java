import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero, StepController, useAutoStep } from './lab/LabKit';

const MIGRATION_STEPS = [
  {
    title: '阶段 1：存量运行（旧 4 库）',
    reads: 'old_db (4 分片)',
    writes: 'old_db (4 分片)',
    sync: '无',
    detail: '业务正常读写 4 分片旧库，提前部署 Canal/DTS 监听 Binlog 做好扩容准备。',
  },
  {
    title: '阶段 2：开启双写 + 历史全量迁移',
    reads: 'old_db (4 分片)',
    writes: 'old_db 主写 + 异步/同步双写 new_db (8 分片)',
    sync: 'DTS 存量回填（忽略旧时间戳覆盖）',
    detail: '新流量同时写入 4 库与 8 库；后台任务低峰期按主键分页搬运历史冷数据到新 8 库，并带上 update_time 版本防回退覆盖。',
  },
  {
    title: '阶段 3：增量数据持续校验与修复',
    reads: 'old_db（可开启影子读对比）',
    writes: '双写持续保持一致',
    sync: '离线抽样 + 全量 MD5/行数比对',
    detail: '对比 old_db 与 new_db 关键字段，发现差异立即按主库数据修复，连续 N 天差异率为 0 才准进入切读。',
  },
  {
    title: '阶段 4：灰度切读 → 切主写 → 下线旧库',
    reads: '1% → 10% → 50% → 100% new_db',
    writes: 'new_db 主写（保留反向同步 1 周供回滚）',
    sync: '保留可随时回滚的逆向 Binlog 通道',
    detail: '先切读后切写，保留一周快速回滚能力；观察无异常后再停双写、归档下线旧 4 分片。',
  },
];

export function ShardingLab() {
  const [userId, setUserId] = useState(10421);
  const [orderSeq, setOrderSeq] = useState(88712);
  const [shardBits, setShardBits] = useState(3); // 2^3 = 8 shards
  const [rollbackMs, setRollbackMs] = useState(0);

  const pager = useAutoStep(MIGRATION_STEPS.length, 2200);
  const st = MIGRATION_STEPS[pager.step];

  const shardCount = 1 << shardBits;
  const geneMask = shardCount - 1;
  const gene = userId & geneMask;
  const geneOrderId = (orderSeq << shardBits) | gene;
  const userShard = userId % shardCount;
  const orderShard = geneOrderId & geneMask;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="sharding-gene"
        eyebrow="v3 专家架构 · 数据分片与扩容"
        title="ShardingSphere 基因法、Snowflake 64 位与平滑迁移"
        description={
          <>
            订单表按 <span className="font-mono text-[#0F172A]">user_id</span> 分片后，用{' '}
            <span className="font-mono text-[#0F172A]">order_id</span> 查询为什么会触发全库扫描？
            亲手体验「二进制基因嵌入」、拆解 64 位雪花 ID 比特位与 4 阶段零停机扩容迁移。
          </>
        }
      />

      {/* Lab 1: Gene Method Bit Alignment */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 基因法位对齐路由</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              把 user_id 低位基因嵌进 order_id 末尾，两维查询零广播
            </h2>
          </div>
          <div className="flex items-center gap-1.5 text-xs">
            {[2, 3, 4].map((bits) => (
              <button
                key={bits}
                type="button"
                onClick={() => setShardBits(bits)}
                className={`px-2.5 py-1 rounded border font-mono cursor-pointer ${
                  shardBits === bits
                    ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-bold'
                    : 'border-[#E2E6EC] bg-white text-[#475569]'
                }`}
              >
                {1 << bits} 分片 ({bits}bit)
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-2 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">user_id</span>
                <span className="font-mono text-[#1D4ED8]">{userId}</span>
              </div>
              <input
                type="range"
                min={10000}
                max={10500}
                value={userId}
                onChange={(e) => setUserId(Number(e.target.value))}
                className="w-full accent-[#1D4ED8]"
              />
            </label>
            <label className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-2 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">订单基础序列号</span>
                <span className="font-mono text-[#0F766E]">{orderSeq}</span>
              </div>
              <input
                type="range"
                min={88000}
                max={89000}
                value={orderSeq}
                onChange={(e) => setOrderSeq(Number(e.target.value))}
                className="w-full accent-[#0F766E]"
              />
            </label>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 sm:p-5 space-y-4 overflow-x-auto subtle-scroll">
            <div className="min-w-[520px] space-y-3 text-xs font-mono">
              <div className="flex items-center justify-between gap-4">
                <span className="w-28 text-[#64748B]">user_id (bin)</span>
                <div className="flex-1 flex items-center justify-end gap-0.5 tracking-wider">
                  <span className="text-[#94A3B8]">{(userId >> shardBits).toString(2).padStart(12, '0')}</span>
                  <span className="px-1.5 py-0.5 rounded bg-[#DBEAFE] text-[#1D4ED8] font-bold">
                    {gene.toString(2).padStart(shardBits, '0')}
                  </span>
                </div>
                <span className="w-24 text-right text-[#1D4ED8] font-bold">→ 分片 #{userShard}</span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="w-28 text-[#64748B]">order_id (bin)</span>
                <div className="flex-1 flex items-center justify-end gap-0.5 tracking-wider">
                  <span className="text-[#0F766E]">{(geneOrderId >> shardBits).toString(2).padStart(16, '0')}</span>
                  <span className="px-1.5 py-0.5 rounded bg-[#DBEAFE] text-[#1D4ED8] font-bold">
                    {(geneOrderId & geneMask).toString(2).padStart(shardBits, '0')}
                  </span>
                </div>
                <span className="w-24 text-right text-[#0F766E] font-bold">→ 分片 #{orderShard}</span>
              </div>
            </div>
            <div className="text-xs text-[#475569]">
              生成订单号：<strong className="font-mono text-[#0F172A]">{geneOrderId}</strong>
              ；无论是 <span className="font-mono">WHERE user_id = {userId}</span> 还是{' '}
              <span className="font-mono">WHERE order_id = {geneOrderId}</span>，都精准直达{' '}
              <strong className="font-mono text-[#0F766E]">db_shard_{userShard}</strong>，彻底避免全库扇出查询。
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: Snowflake 64-bit & Clock Rollback */}
      <section id="sharding-snowflake" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · Snowflake 64 位结构与时钟回拨策略</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            1 bit 符号 + 41 bit 时间戳 + 10 bit 机器号 + 12 bit 序列号
          </h2>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          <div className="grid grid-cols-12 gap-1.5 text-center font-mono text-[11px]">
            <div className="col-span-12 sm:col-span-1 p-2.5 rounded bg-[#F1F5F9] border border-[#CBD5E1]">
              <div className="font-bold text-[#0F172A]">1b</div>
              <div className="text-[10px] text-[#64748B]">0 正数</div>
            </div>
            <div className="col-span-12 sm:col-span-5 p-2.5 rounded bg-[#EFF6FF] border border-[#BFDBFE]">
              <div className="font-bold text-[#1D4ED8]">41 bit 毫秒时间戳</div>
              <div className="text-[10px] text-[#1E40AF]">约可用 69 年（2^41 ms）</div>
            </div>
            <div className="col-span-6 sm:col-span-3 p-2.5 rounded bg-[#F0FDFA] border border-[#99F6E4]">
              <div className="font-bold text-[#0F766E]">10 bit 机器位</div>
              <div className="text-[10px] text-[#115E59]">最多 1,024 节点</div>
            </div>
            <div className="col-span-6 sm:col-span-3 p-2.5 rounded bg-[#FFFBEB] border border-[#FDE68A]">
              <div className="font-bold text-[#B45309]">12 bit 序列号</div>
              <div className="text-[10px] text-[#92400E]">单机 4,096 / ms</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[#0F172A]">模拟 NTP 时钟回拨：</span>
            {[0, 4, 250, 5000].map((ms) => (
              <button
                key={ms}
                type="button"
                onClick={() => setRollbackMs(ms)}
                className={`px-3 py-1 rounded border font-mono cursor-pointer ${
                  rollbackMs === ms
                    ? ms > 5
                      ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C] font-bold'
                      : 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-bold'
                    : 'border-[#E2E6EC] bg-white text-[#475569]'
                }`}
              >
                {ms === 0 ? '正常 (0ms)' : `回拨 -${ms}ms`}
              </button>
            ))}
          </div>

          <div
            className={`p-4 rounded-lg border text-xs leading-relaxed ${
              rollbackMs === 0
                ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
                : rollbackMs <= 5
                  ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            {rollbackMs === 0 && '时钟单调递增：正常运行，按毫秒与序列号生成全局趋势递增主键。'}
            {rollbackMs > 0 && rollbackMs <= 5 && '轻度回拨（≤ 5ms）：自旋等待 offset × 2 毫秒追平本地时钟后继续发号，对业务无感知。'}
            {rollbackMs > 5 && rollbackMs <= 500 && '中度回拨（5–500ms）：可切换到备用 workerId 或消费预留的历史毫秒区间（如美团 Leaf / 百度 UidGenerator 借用未来时间），同时触发告警。'}
            {rollbackMs > 500 && '严重回拨（> 500ms）：必须立刻抛异常拒发并从集群摘除该节点，防止产出重复 ID 破坏主键唯一性！'}
          </div>
        </div>
      </section>

      {/* Lab 3: Smooth Dual-Write Migration */}
      <section id="sharding-migrate" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 03 · 零停机平滑扩容（4 库 → 8 库）</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{st.title}</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-3.5 rounded-lg border border-[#E2E6EC] bg-[#F8FAFC]">
              <div className="text-[#64748B]">读流量指向</div>
              <div className="mt-1 font-mono font-bold text-[#0F172A]">{st.reads}</div>
            </div>
            <div className="p-3.5 rounded-lg border border-[#E2E6EC] bg-[#F8FAFC]">
              <div className="text-[#64748B]">写流量指向</div>
              <div className="mt-1 font-mono font-bold text-[#1D4ED8]">{st.writes}</div>
            </div>
            <div className="p-3.5 rounded-lg border border-[#E2E6EC] bg-[#F8FAFC]">
              <div className="text-[#64748B]">同步/校验手段</div>
              <div className="mt-1 font-mono font-bold text-[#0F766E]">{st.sync}</div>
            </div>
          </div>
          <p className="text-xs sm:text-[13px] text-[#334155] leading-relaxed">{st.detail}</p>
        </div>

        <StepController
          step={pager.step}
          total={MIGRATION_STEPS.length}
          label={st.title}
          isPlaying={pager.isPlaying}
          onPrev={pager.prev}
          onNext={pager.next}
          onTogglePlay={pager.togglePlay}
          onReset={pager.reset}
        />
      </section>

      <CodeSnippet
        title="防止基因法未来扩容失效的小技巧"
        lang="Java"
        code={`// 预留 4 位基因（最多支持直接扩容至 16 库 / 16 表，且 2 倍成倍扩时旧数据自然归位）
long GENE_BITS = 4;
long gene = userId & ((1L << GENE_BITS) - 1);
long orderId = (snowflakePrefix << GENE_BITS) | gene;`}
        note="如果未来计划从 8 库扩到 16 库，建议在系统 Day 1 就预留足够基因位（例如 4 或 6 bit），否则旧订单号末尾基因位数不足会导致路由公式不兼容。"
      />

      {/* Lightweight Evolution Endpoint */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#0F766E] font-medium">理性架构选型 · 不要过度分片</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            数据库演进的“轻量终态”：读写分离 vs 应用层分片 vs 代理层分片
          </h2>
        </div>
        <div className="p-4 sm:p-6 space-y-4">
          <div className="overflow-x-auto subtle-scroll border border-[#E2E6EC] rounded-md">
            <table className="w-full text-left text-xs min-w-[680px]">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E6EC] text-[#475569]">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">方案</th>
                  <th className="py-2.5 px-4 font-semibold">典型定位与转发开销</th>
                  <th className="py-2.5 px-4 font-semibold">适用边界</th>
                  <th className="py-2.5 px-4 font-semibold">关键注意事项</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC] text-[#334155]">
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#0F172A] whitespace-nowrap">Dynamic-Datasource</td>
                  <td className="py-3 px-4">注解驱动多数据源切换（如 <code className="font-mono">@DS("slave")</code>），零额外代理跳数</td>
                  <td className="py-3 px-4">读写比高、单库容量未触顶，仅需读写分离或按业务库拆分的中小规模系统</td>
                  <td className="py-3 px-4">慎防在 <code className="font-mono">@Transactional</code> 方法内切换数据源失效；写后强一致读需显式走主库。</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#0F172A] whitespace-nowrap">ShardingSphere-JDBC</td>
                  <td className="py-3 px-4">客户端 JAR 直连，零额外网络跳数、延迟最低</td>
                  <td className="py-3 px-4">以 Java 为主、追求高吞吐与低延迟的分库分表场景</td>
                  <td className="py-3 px-4">多实例分片规则变更建议接入 Nacos/ZooKeeper 动态刷新，避免灰度期间各节点路由口径不一致。</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#0F172A] whitespace-nowrap">ShardingSphere-Proxy</td>
                  <td className="py-3 px-4">独立数据库协议代理，多一跳网络转发</td>
                  <td className="py-3 px-4">异构多语言团队（Go/Python/Java 混用）或 DBA 统一运维入口</td>
                  <td className="py-3 px-4">Proxy 自身必须多副本无状态部署并做好连接池与监控告警，防止成为新单点瓶颈。</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="p-3.5 rounded-md border border-[#FDE68A] bg-[#FFFBEB] text-xs text-[#92400E] leading-relaxed">
            <strong>常见陷阱：</strong>开启读写分离后，如果在同一个本地事务中先执行 <code className="font-mono">INSERT/UPDATE</code> 再执行 <code className="font-mono">SELECT</code>，一旦查询被错误路由至从库，主从同步延迟会导致“刚写完却查不到”的幽灵问题。ShardingSphere 默认在事务内将后续读绑定到主库，自定义多数据源拦截器时也必须遵循这一约束。
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '按 user_id 分片后，后台运营想按 create_time 范围导出报表怎么做？',
            intent: '考察 OLTP 与 OLAP/索引分离意识',
            answer:
              '绝对不要在 ShardingSphere 业务主库直接执行跨全部分片的 GROUP BY / ORDER BY！正确方案是监听 Binlog（CDC）异步同步到 Elasticsearch（检索）或 ClickHouse/Doris（统计报表）。',
          },
          {
            q: '为什么翻倍扩容（4→8 库）比 4→6 库容易得多？',
            intent: '考察取模重映射规律',
            answer:
              '成倍扩容时（如 n=2^k → 2n），原本在 shard j 的数据只会留在 j 或迁往 j + n，每台旧库只需按新增的 1 个比特拆出一半数据，且逻辑清晰、回滚成本极低。',
          },
          {
            q: '双写阶段如果“历史全量回填”把刚刚新写入的最新状态覆盖成旧值怎么办？',
            intent: '考察并发迁移经典陷阱',
            answer:
              '全量回填写入新库时必须使用条件 SQL：INSERT INTO new_table ... ON DUPLICATE KEY UPDATE ... WHERE VALUES(update_time) > update_time（或严格依赖 INSERT IGNORE），绝不允许无条件 REPLACE INTO。',
          },
        ]}
      />
    </div>
  );
}
