import { useState } from 'react';
import { Activity } from 'lucide-react';

type IncidentId = 'slow_sql' | 'full_gc' | 'lock_contention';

interface TraceSpan {
  id: string;
  service: string;
  op: string;
  startMs: number;
  durMs: number;
  isCulprit?: boolean;
  detail: string;
  action: string;
}

const INCIDENTS: Record<IncidentId, { label: string; traceId: string; totalMs: number; spans: TraceSpan[] }> = {
  slow_sql: {
    label: '告警 1：P99 飙至 1.8s（慢 SQL）',
    traceId: 'trace-9a8f21e0c4b1',
    totalMs: 1840,
    spans: [
      { id: 's1', service: 'api-gateway', op: 'POST /orders', startMs: 0, durMs: 1840, detail: '入口请求总耗时 1840ms，超时阈值 2000ms。', action: '沿最长关键路径向下钻取子 Span。' },
      { id: 's2', service: 'order-svc', op: 'validateUser + Redis', startMs: 12, durMs: 18, detail: '缓存命中，耗时正常（18ms）。', action: '排除 Redis 与用户鉴权问题。' },
      { id: 's3', service: 'mysql-primary', op: 'SELECT * FROM orders WHERE mobile=?', startMs: 38, durMs: 1760, isCulprit: true, detail: 'db.rows_examined=4,200,000（type=ALL 全表扫描，未走二级索引！）。', action: '立刻执行 EXPLAIN 补建 mobile 索引，上线前开启慢 SQL 告警与强限流。' },
      { id: 's4', service: 'mq-producer', op: 'send order.created', startMs: 1805, durMs: 22, detail: 'MQ 投递耗时 22ms，健康。', action: '无需处理。' },
    ],
  },
  full_gc: {
    label: '告警 2：全局毛刺 1.2s（Full GC STW）',
    traceId: 'trace-7c3d90ab5112',
    totalMs: 1220,
    spans: [
      { id: 'g1', service: 'api-gateway', op: 'GET /feed', startMs: 0, durMs: 1220, detail: '同一秒内集群某单一 Pod 所有接口同步卡顿 1.1s。', action: '多接口同时卡顿是 JVM STW 停顿的典型指纹！' },
      { id: 'g2', service: 'feed-svc (Pod-3)', op: 'JVM Safepoint / Old Gen Full GC', startMs: 20, durMs: 1140, isCulprit: true, detail: 'G1 并发标记失败退化为 Serial Full GC，原因：一次查询把 150MB 大对象塞进堆内存。', action: '导出 Heap Dump 分析 MAT 支配树，修补大结果集未分页问题并评估 ZGC。' },
      { id: 'g3', service: 'redis-cluster', op: 'MGET feed:items', startMs: 1165, durMs: 14, detail: 'GC 恢复后 Redis 仅 14ms。', action: '排除存储层故障。' },
    ],
  },
  lock_contention: {
    label: '告警 3：CPU 不高但 RT 950ms（锁竞争）',
    traceId: 'trace-4e11b7f9880a',
    totalMs: 950,
    spans: [
      { id: 'l1', service: 'api-gateway', op: 'POST /coupon/grab', startMs: 0, durMs: 950, detail: 'CPU 利用率仅 22%，但大量请求排队等待超时。', action: 'CPU 低 + RT 高 = 典型 I/O 阻塞或锁争抢信号！' },
      { id: 'l2', service: 'coupon-svc', op: 'synchronized(globalMap) wait', startMs: 15, durMs: 895, isCulprit: true, detail: 'thread.state=BLOCKED，200 个 Tomcat 线程扎堆争抢同一把粗粒度 synchronized 锁。', action: '使用 Arthas thread -b 一键抓阻塞锁；改用分段锁 / ConcurrentHashMap 或 Redis Lua 原子扣减。' },
      { id: 'l3', service: 'mysql-coupon', op: 'INSERT coupon_log', startMs: 915, durMs: 20, detail: '落库仅 20ms。', action: 'DB 无压力。' },
    ],
  },
};

export function ObservabilityLab() {
  const [incidentId, setIncidentId] = useState<IncidentId>('slow_sql');
  const [selectedSpanIdx, setSelectedSpanIdx] = useState<number>(2);

  const inc = INCIDENTS[incidentId];
  const clampedIdx = Math.min(selectedSpanIdx, inc.spans.length - 1);
  const activeSpan = inc.spans[clampedIdx];

  return (
    <div id="obs-trace" className="max-w-[1320px] mx-auto px-6 py-12 space-y-10">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v3 专家第三波 · 全链路可观测性排障台
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          OpenTelemetry Trace 瀑布图与线上 P99 定位演练
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          大厂专家面试最爱问：“<strong>半夜收到 P99 延迟抖动告警，你如何 5 分钟内定位根因？</strong>”
          切换三种典型线上故障，点击瀑布图 Span 逐层排查。
        </p>
      </section>

      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(Object.keys(INCIDENTS) as IncidentId[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setIncidentId(k);
                  const culpritIdx = INCIDENTS[k].spans.findIndex((s) => s.isCulprit);
                  setSelectedSpanIdx(culpritIdx >= 0 ? culpritIdx : 0);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  incidentId === k ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {INCIDENTS[k].label}
              </button>
            ))}
          </div>

          <div className="text-xs font-mono text-[#64748B] inline-flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[#1D4ED8]" />
            {inc.traceId} · {inc.totalMs}ms
          </div>
        </div>

        <div className="p-6 space-y-6 canvas-grid">
          {/* Waterfall */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-3">
            {inc.spans.map((sp, idx) => {
              const leftPct = (sp.startMs / inc.totalMs) * 100;
              const widthPct = Math.max(3, (sp.durMs / inc.totalMs) * 100);
              const selected = idx === clampedIdx;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setSelectedSpanIdx(idx)}
                  className={`w-full text-left grid grid-cols-1 md:grid-cols-12 gap-3 items-center p-2.5 rounded border cursor-pointer transition-colors ${
                    selected ? 'border-[#1D4ED8] bg-[#EFF6FF]/60' : 'border-transparent hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="md:col-span-4">
                    <div className="text-xs font-mono font-bold text-[#0F172A]">{sp.service}</div>
                    <div className="text-[11px] font-mono text-[#64748B] truncate">{sp.op}</div>
                  </div>
                  <div className="md:col-span-7 relative h-5 bg-[#F1F5F9] rounded overflow-hidden">
                    <div
                      className={`absolute top-0 bottom-0 rounded ${sp.isCulprit ? 'bg-[#B91C1C]' : 'bg-[#1D4ED8]'}`}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    />
                  </div>
                  <div className={`md:col-span-1 text-right text-xs font-mono font-bold tabular-nums ${sp.isCulprit ? 'text-[#B91C1C]' : 'text-[#475569]'}`}>
                    {sp.durMs}ms
                  </div>
                </button>
              );
            })}
          </div>

          {/* Span Inspector */}
          <div
            className={`rounded-lg border p-5 space-y-2 text-xs ${
              activeSpan.isCulprit ? 'bg-[#FEF2F2] border-[#FECACA]' : 'bg-white border-[#E2E6EC]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-mono font-bold text-sm text-[#0F172A]">
                {activeSpan.service} :: {activeSpan.op}
              </div>
              <span className={`font-semibold ${activeSpan.isCulprit ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                {activeSpan.isCulprit ? '根因瓶颈 Span' : '正常链路 Span'}
              </span>
            </div>
            <p className="text-[#334155] leading-relaxed">
              <strong>Span 诊断特征：</strong>
              {activeSpan.detail}
            </p>
            <p className="text-[#0F172A] leading-relaxed">
              <strong>专家排障动作：</strong>
              {activeSpan.action}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
