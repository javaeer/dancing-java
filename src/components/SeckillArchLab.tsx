import { useState } from 'react';
import { AlertTriangle, Play, RotateCcw, ShieldCheck } from 'lucide-react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

type BugMode = 'safe_lua' | 'oversell_race' | 'undersell_bucket';

export function SeckillArchLab() {
  const [incomingQps, setIncomingQps] = useState(1000000);
  const [enableCdn, setEnableCdn] = useState(true);
  const [enableGateway, setEnableGateway] = useState(true);
  const [enableLocalCache, setEnableLocalCache] = useState(true);
  const [enableRedisLua, setEnableRedisLua] = useState(true);
  const [enableMq, setEnableMq] = useState(true);

  const [bugMode, setBugMode] = useState<BugMode>('safe_lua');
  const [buckets, setBuckets] = useState<number[]>([20, 20, 20, 20, 20]);
  const [soldCount, setSoldCount] = useState(0);
  const [rejectedCount, setRejectedCount] = useState(0);
  const [oversoldCount, setOversoldCount] = useState(0);

  const afterCdn = enableCdn ? Math.round(incomingQps * 0.15) : incomingQps;
  const afterGateway = enableGateway ? Math.round(afterCdn * 0.3) : afterCdn;
  const afterLocal = enableLocalCache ? Math.round(afterGateway * 0.35) : afterGateway;
  const afterRedis = enableRedisLua ? Math.min(afterLocal, 1200) : afterLocal;
  const dbTps = enableMq ? Math.min(afterRedis, 500) : afterRedis;
  const dbSafe = dbTps <= 800;

  const layers = [
    { id: '0', name: '0. 原始并发洪峰', qps: incomingQps, on: true, note: '开抢 00:00:00 瞬间涌入' },
    { id: '1', name: '1. CDN 静态化 + 防连点', qps: afterCdn, on: enableCdn, note: '截留 ~85% 页面与重复点击' },
    { id: '2', name: '2. 网关令牌桶 + 风控黑名单', qps: afterGateway, on: enableGateway, note: '过滤黄牛脚本与恶意 IP' },
    { id: '3', name: '3. Caffeine 本地售罄标记', qps: afterLocal, on: enableLocalCache, note: '售罄后内存直返，零网络 IO' },
    { id: '4', name: '4. Redis Lua 原子预扣减', qps: afterRedis, on: enableRedisLua, note: '仅放行真实有库存的少量订单' },
    { id: '5', name: '5. MQ 削峰 → MySQL 落库', qps: dbTps, on: enableMq, note: '按主库舒适水位匀速消费' },
  ];

  const resetStock = () => {
    setBuckets([20, 20, 20, 20, 20]);
    setSoldCount(0);
    setRejectedCount(0);
    setOversoldCount(0);
  };

  const simulateBurst = () => {
    const next = [...buckets];
    let sold = soldCount;
    let rejected = rejectedCount;
    let over = oversoldCount;
    const batch = 35;

    for (let i = 0; i < batch; i++) {
      const idx = i % next.length;
      if (bugMode === 'oversell_race') {
        // Simulates non-atomic GET -> check -> SET race when stock is low
        if (next[idx] > 0) {
          next[idx] = Math.max(0, next[idx] - 1);
          sold += 1;
        } else if (sold < 122) {
          // Concurrent thread read stale value > 0 and sold past zero
          sold += 1;
          over += 1;
        } else {
          rejected += 1;
        }
      } else if (bugMode === 'undersell_bucket') {
        // Hits hash bucket only without fallback probing
        if (next[idx] > 0) {
          next[idx] -= 1;
          sold += 1;
        } else {
          rejected += 1;
        }
      } else {
        // Safe Lua + fallback probing when mapped bucket is empty
        if (next[idx] > 0) {
          next[idx] -= 1;
          sold += 1;
        } else {
          const alt = next.findIndex((v) => v > 0);
          if (alt >= 0) {
            next[alt] -= 1;
            sold += 1;
          } else {
            rejected += 1;
          }
        }
      }
    }
    setBuckets(next);
    setSoldCount(sold);
    setRejectedCount(rejected);
    setOversoldCount(over);
  };

  const remainTotal = buckets.reduce((a, b) => a + b, 0);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="seckill-funnel"
        eyebrow="v3 专家架构 · 高并发全链路"
        title="百万级电商秒杀：6 层防洪漏斗与超卖/少卖反例"
        description={
          <>
            真正的高并发不是让 MySQL 硬扛 100 万 QPS，而是通过漏斗逐层削峰；
            除了画漏斗，还要亲手复现 <strong className="text-[#B91C1C]">非原子扣减导致超卖</strong> 和{' '}
            <strong className="text-[#B45309]">分段库存不回探导致少卖</strong> 两个真实线上事故。
          </>
        }
      />

      {/* Funnel */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[#0F172A]">峰值 QPS：</span>
            {[100000, 500000, 1000000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setIncomingQps(v)}
                className={`px-3 py-1 rounded border font-mono cursor-pointer ${
                  incomingQps === v
                    ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-bold'
                    : 'border-[#E2E6EC] bg-white text-[#475569]'
                }`}
              >
                {v / 10000}w
              </button>
            ))}
          </div>

          <div
            className={`px-3 py-1.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 self-start lg:self-auto ${
              dbSafe
                ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
            }`}
          >
            {dbSafe ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            MySQL 实承：{dbTps.toLocaleString()} TPS（{dbSafe ? '安全水位' : '已打垮主库！'}）
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="flex flex-wrap gap-2 text-xs bg-white border border-[#E2E6EC] rounded-lg p-3">
            {[
              { label: 'CDN 静态化', checked: enableCdn, toggle: () => setEnableCdn((v) => !v) },
              { label: '网关风控限流', checked: enableGateway, toggle: () => setEnableGateway((v) => !v) },
              { label: 'Caffeine 售罄标记', checked: enableLocalCache, toggle: () => setEnableLocalCache((v) => !v) },
              { label: 'Redis Lua 原子扣减', checked: enableRedisLua, toggle: () => setEnableRedisLua((v) => !v) },
              { label: 'MQ 异步削峰', checked: enableMq, toggle: () => setEnableMq((v) => !v) },
            ].map((item) => (
              <label
                key={item.label}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-[#E2E6EC] cursor-pointer select-none hover:bg-[#F8FAFC]"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={item.toggle}
                  className="accent-[#1D4ED8]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 sm:p-5 space-y-3">
            {layers.map((layer) => {
              const widthPct = Math.max(4, Math.min(100, (Math.log10(layer.qps + 1) / Math.log10(incomingQps + 1)) * 100));
              const danger = layer.id === '5' && !dbSafe;
              return (
                <div key={layer.id} className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className={`font-semibold ${layer.on ? 'text-[#0F172A]' : 'text-[#94A3B8] line-through'}`}>
                        {layer.name}
                      </span>
                      <span className="text-[11px] text-[#64748B]">{layer.note}</span>
                    </div>
                    <span className={`font-mono font-bold tabular-nums ${danger ? 'text-[#B91C1C]' : 'text-[#1D4ED8]'}`}>
                      {layer.qps.toLocaleString()} / s
                    </span>
                  </div>
                  <div className="h-3 bg-[#F1F5F9] rounded overflow-hidden">
                    <div
                      className={`h-full rounded transition-all duration-300 ${
                        danger ? 'bg-[#B91C1C]' : layer.on ? 'bg-[#1D4ED8]' : 'bg-[#CBD5E1]'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
            <p className="text-[11px] text-[#64748B] pt-1">
              注：柱宽采用对数刻度（log10）展示，确保百万级与百级流量在同一张图上仍可清晰对比数量级差异。
            </p>
          </div>
        </div>
      </section>

      {/* Segmented Stock & Counter-Examples */}
      <section id="seckill-stock" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · 分段库存与事故复现</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              总库存 100 件拆成 5 个分段桶：对比「安全 Lua + 回探」「超卖」「少卖」
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(
              [
                { id: 'safe_lua', label: '安全 Lua + 回探' },
                { id: 'oversell_race', label: '反例：超卖' },
                { id: 'undersell_bucket', label: '反例：少卖' },
              ] as Array<{ id: BugMode; label: string }>
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setBugMode(m.id);
                  resetStock();
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  bugMode === m.id ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {buckets.map((qty, idx) => (
              <div
                key={idx}
                className={`p-3.5 rounded-lg border text-center font-mono ${
                  qty === 0
                    ? 'border-[#E2E6EC] bg-[#F8FAFC] text-[#94A3B8]'
                    : 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
                }`}
              >
                <div className="text-xs font-bold">stock_{idx}</div>
                <div className="mt-1 text-xl font-bold tabular-nums">{qty}</div>
                <div className="text-[10px] mt-0.5">剩余件数</div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={simulateBurst}
                className="px-4 py-2 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                模拟 35 人并发开抢
              </button>
              <button
                type="button"
                onClick={resetStock}
                className="px-3 py-2 rounded-md border border-[#E2E6EC] bg-white text-xs font-medium text-[#475569] hover:text-[#0F172A] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                重置 100 件
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums">
              <span>剩余：<strong className="text-[#0F172A]">{remainTotal}</strong></span>
              <span>已成交：<strong className="text-[#0F766E]">{soldCount}</strong></span>
              <span>拦截：<strong className="text-[#64748B]">{rejectedCount}</strong></span>
              <span className={oversoldCount > 0 ? 'text-[#B91C1C] font-bold' : 'text-[#64748B]'}>
                超卖：{oversoldCount}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] text-xs text-[#334155] leading-relaxed">
            {bugMode === 'safe_lua' &&
              '当前策略：先对 hash(userId) % 5 命中桶执行 Lua 原子扣减；若该桶恰好售罄，则顺序探测其他有余量的子桶，兼顾打散热点锁与零少卖。'}
            {bugMode === 'oversell_race' &&
              '事故原因：应用层先 GET 判断库存 > 0 再发 DECR/UPDATE，多个线程同时看到剩余 > 0 造成超卖（真实生产必须用单条 Lua 脚本或 UPDATE ... WHERE stock > 0）。'}
            {bugMode === 'undersell_bucket' &&
              '事故原因：某些桶流量偏斜提前抢空，若不回探其他剩余子桶，会出现“还有货但提示已售罄”的少卖现象。多点几下并发抢购观察差异！'}
          </div>
        </div>
      </section>

      <CodeSnippet
        title="Redis 原子预扣减 + 防止一人多单 Lua 脚本"
        lang="Lua"
        code={`-- KEYS[1]=stock:skuId:bucket, KEYS[2]=bought:users:skuId, ARGV[1]=userId
if redis.call('SISMEMBER', KEYS[2], ARGV[1]) == 1 then
  return -1 -- 重复下单拦截
end
local stock = tonumber(redis.call('GET', KEYS[1]) or '0')
if stock <= 0 then
  return 0  -- 当前子桶已售罄
end
redis.call('DECR', KEYS[1])
redis.call('SADD', KEYS[2], ARGV[1])
return 1`}
        note="Redis 单线程顺序执行整段 Lua，天然消除 GET → CHECK → DECR 之间的竞态窗口；若 Redis 宕机还需配合数据库兜底校验（唯一索引 + stock >= qty）。"
      />

      <FollowUpPanel
        items={[
          {
            q: 'Redis 扣减成功了，但发送 MQ 之前服务宕机了，库存永远少 1 怎么处理？',
            intent: '考察异常路径与对账补偿思维',
            answer:
              '核心组合拳：① 预扣减的同时写本地/Redis 待支付超时流水（带 TTL）；② MQ 异步消息 + 定时对账任务扫描「Redis 已扣但 DB 15 分钟未建单」的记录自动回滚归还库存；③ 对更高资金安全要求可改为 RocketMQ 事务半消息。',
          },
          {
            q: '下单成功但用户 15 分钟未支付，如何高效触发关单并归还库存？',
            intent: '考察延迟任务选型',
            answer:
              '不要全表轮询扫描！常用方案有 RocketMQ 延迟消息 / Kafka + 时间轮（HashedWheelTimer）/ Redis 过期回调（不推荐作为唯一可靠源，可能丢事件）。关单时先 CAS 改订单状态为 CLOSED 再返还库存，保证幂等。',
          },
          {
            q: '为什么说 Caffeine 本地售罄标记的更新要小心“多 Pod 不一致”？',
            intent: '考察分布式缓存一致性边界',
            answer:
              '某 Pod 发现 Redis 售罄设本地标记为 true 后，可发 MQ 广播通知其他 Pod 同步置位；如果随后有订单取消回补了库存，同样需要广播清除本地售罄标记，并设置短 TTL（如 3–5 秒）作为兜底。',
          },
        ]}
      />
    </div>
  );
}
