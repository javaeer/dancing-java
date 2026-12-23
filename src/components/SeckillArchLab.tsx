import { useState } from 'react';
import { ShieldCheck, AlertTriangle } from 'lucide-react';

export function SeckillArchLab() {
  const [incomingQps, setIncomingQps] = useState(1000000);
  const [enableCdn, setEnableCdn] = useState(true);
  const [enableGateway, setEnableGateway] = useState(true);
  const [enableLocalCache, setEnableLocalCache] = useState(true);
  const [enableRedisLua, setEnableRedisLua] = useState(true);
  const [enableMq, setEnableMq] = useState(true);
  const [stockBuckets, setStockBuckets] = useState(10);

  const afterCdn = enableCdn ? Math.round(incomingQps * 0.15) : incomingQps;
  const afterGateway = enableGateway ? Math.round(afterCdn * 0.3) : afterCdn;
  const afterLocal = enableLocalCache ? Math.round(afterGateway * 0.35) : afterGateway;
  const afterRedis = enableRedisLua ? Math.min(afterLocal, 1200) : afterLocal;
  const dbTps = enableMq ? Math.min(afterRedis, 500) : afterRedis;

  const dbSafe = dbTps <= 800;

  const funnel = [
    { name: '0. 原始并发请求波峰', qps: incomingQps, enabled: true, note: '大促开抢瞬间 1 秒涌入' },
    { name: '1. CDN 静态化 + 前端防连点/验证码', qps: afterCdn, enabled: enableCdn, note: '挡掉 ~85% 静态页与无效脚本重复点击' },
    { name: '2. API 网关限流 + 风控黑名单', qps: afterGateway, enabled: enableGateway, note: '挡掉黄牛与恶意刷单 IP（保留有效请求）' },
    { name: '3. Caffeine 本地缓存 + 售罄标记', qps: afterLocal, enabled: enableLocalCache, note: '一旦库存归零，本地内存直接返回“已售罄”' },
    { name: '4. Redis Lua 原子预扣减', qps: afterRedis, enabled: enableRedisLua, note: '单分片仅放行真实有库存的少量订单' },
    { name: '5. MQ 异步削峰 → MySQL 落库', qps: dbTps, enabled: enableMq, note: '下游按 DB 舒适水位匀速消费落库' },
  ];

  const estimatedRowTps = 500 * Math.min(stockBuckets, 12);

  return (
    <div id="seckill-funnel" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v3 专家第二波 · 高并发全链路作战沙盘
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          百万级电商秒杀流量漏斗与分段库存扣减
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          专家级架构题的核心不是背单个中间件，而是把所有组件串成一道<strong>逐层裁剪的防洪漏斗</strong>，
          实时算清每一层挡掉多少流量，确保落到 MySQL 的写 TPS 永远处在安全水位。
        </p>
      </section>

      {/* Lab 1: Traffic Funnel */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="font-semibold text-[#0F172A]">开抢峰值 QPS：</span>
            {[100000, 500000, 1000000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setIncomingQps(v)}
                className={`px-3 py-1 rounded border font-mono cursor-pointer ${
                  incomingQps === v ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-bold' : 'border-[#E2E6EC] bg-white text-[#475569]'
                }`}
              >
                {(v / 10000).toFixed(0)}w
              </button>
            ))}
          </div>

          <div
            className={`px-3 py-1.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 ${
              dbSafe ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]' : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
            }`}
          >
            {dbSafe ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            MySQL 实承压力：{dbTps.toLocaleString()} TPS（{dbSafe ? '安全可控' : '已打垮主库！'}）
          </div>
        </div>

        <div className="p-6 space-y-6 canvas-grid">
          <div className="flex flex-wrap gap-2 text-xs bg-white border border-[#E2E6EC] rounded-md p-3">
            {[
              { label: 'CDN 静态化', checked: enableCdn, toggle: () => setEnableCdn((v) => !v) },
              { label: '网关限流风控', checked: enableGateway, toggle: () => setEnableGateway((v) => !v) },
              { label: 'Caffeine 售罄标记', checked: enableLocalCache, toggle: () => setEnableLocalCache((v) => !v) },
              { label: 'Redis Lua 预扣减', checked: enableRedisLua, toggle: () => setEnableRedisLua((v) => !v) },
              { label: 'MQ 异步削峰', checked: enableMq, toggle: () => setEnableMq((v) => !v) },
            ].map((item) => (
              <label key={item.label} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#E2E6EC] cursor-pointer select-none">
                <input type="checkbox" checked={item.checked} onChange={item.toggle} className="accent-[#1D4ED8]" />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <div className="space-y-3 bg-white border border-[#E2E6EC] rounded-lg p-5">
            {funnel.map((layer) => {
              const pct = Math.max(2, Math.min(100, (layer.qps / incomingQps) * 100));
              const isFinalDanger = layer.name.startsWith('5.') && !dbSafe;
              return (
                <div key={layer.name} className="space-y-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <div className="flex items-baseline gap-2">
                      <span className={`font-semibold ${layer.enabled ? 'text-[#0F172A]' : 'text-[#94A3B8] line-through'}`}>
                        {layer.name}
                      </span>
                      <span className="text-[11px] text-[#64748B]">{layer.note}</span>
                    </div>
                    <span className={`font-mono font-bold tabular-nums ${isFinalDanger ? 'text-[#B91C1C]' : 'text-[#1D4ED8]'}`}>
                      {layer.qps.toLocaleString()} / s
                    </span>
                  </div>
                  <div className="h-2.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isFinalDanger ? 'bg-[#B91C1C]' : layer.enabled ? 'bg-[#1D4ED8]' : 'bg-[#CBD5E1]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Lab 2: Segmented Stock */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · 热点行锁打散（分段库存模式）</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              将单行库存 100 件拆成 N 个子桶，行锁竞争降为 1/N
            </h2>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="text-[#64748B]">分段桶数：</span>
            {[1, 5, 10].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setStockBuckets(n)}
                className={`px-3 py-1 rounded border font-mono cursor-pointer ${
                  stockBuckets === n ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-bold' : 'border-[#E2E6EC] bg-white text-[#475569]'
                }`}
              >
                {n === 1 ? '1（单行热点）' : `${n} 分段`}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2">
            {Array.from({ length: stockBuckets }).map((_, idx) => (
              <div key={idx} className="p-3 rounded-md border border-[#99F6E4] bg-[#F0FDFA] text-center font-mono text-xs">
                <div className="text-[#0F766E] font-bold">stock_{idx}</div>
                <div className="text-[11px] text-[#115E59] mt-0.5">{Math.floor(100 / stockBuckets)} 件</div>
              </div>
            ))}
          </div>
          <div className="text-xs text-[#475569]">
            估算 MySQL 理论扣减吞吐：<strong className="font-mono text-[#0F766E]">~{estimatedRowTps.toLocaleString()} TPS</strong>
            （{stockBuckets === 1 ? '所有请求争抢同一把 InnoDB 行锁，性能上限极低。' : `请求按 hash(userId) % ${stockBuckets} 分散至不同行；某桶扣空时可自动降级探测其他有余量桶，避免「少卖」。`}）
          </div>
        </div>
      </section>
    </div>
  );
}
