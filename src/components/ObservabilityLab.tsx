import { useState } from 'react';
import { Activity, ShieldCheck, Terminal } from 'lucide-react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

type IncidentId = 'slow_sql' | 'full_gc' | 'lock_contention' | 'cpu_loop';

interface TraceSpan {
  id: string;
  service: string;
  op: string;
  startMs: number;
  durMs: number;
  isCulprit?: boolean;
  tags: string;
  detail: string;
  action: string;
}

const INCIDENTS: Record<
  IncidentId,
  {
    label: string;
    alertMetric: string;
    cpu: string;
    gc: string;
    traceId: string;
    totalMs: number;
    arthasCmd: string;
    arthasOutput: string;
    spans: TraceSpan[];
  }
> = {
  slow_sql: {
    label: '慢 SQL 飙高',
    alertMetric: 'P99 延迟 1,840ms（阈值 300ms）',
    cpu: '34%',
    gc: '正常（Young 18ms）',
    traceId: 'trace-9a8f21e0c4b1',
    totalMs: 1840,
    arthasCmd: 'trace com.mall.OrderService queryByMobile -n 3',
    arthasOutput: `+---[1760.4ms] OrderMapper.selectByMobile()  # rows_examined=4,200,000
+---[18.1ms]   RedisTemplate.get("user:...")`,
    spans: [
      { id: 's1', service: 'api-gateway', op: 'POST /orders/query', startMs: 0, durMs: 1840, tags: 'http.status=200', detail: '入口请求总耗时 1840ms，逼近网关超时 2000ms。', action: '沿最长关键路径向下钻取子 Span。' },
      { id: 's2', service: 'order-svc', op: 'validateToken + Redis', startMs: 12, durMs: 18, tags: 'cache.hit=true', detail: '缓存命中正常（18ms）。', action: '排除 Redis 与鉴权层瓶颈。' },
      { id: 's3', service: 'mysql-primary', op: 'SELECT * FROM orders WHERE mobile=?', startMs: 38, durMs: 1760, isCulprit: true, tags: 'db.type=ALL rows=4.2M', detail: '未走二级索引或出现隐式类型转换（varchar 传数字），导致 420 万行全表扫描！', action: '执行 EXPLAIN 补建 mobile 索引；排查是否有函数包裹索引列或字符集不一致。' },
      { id: 's4', service: 'mq-producer', op: 'audit.log send', startMs: 1805, durMs: 22, tags: 'topic=audit', detail: 'MQ 投递健康（22ms）。', action: '无需处理。' },
    ],
  },
  full_gc: {
    label: 'Full GC STW 毛刺',
    alertMetric: 'Pod-3 所有接口每分钟冻结 1.1s',
    cpu: '89% (GC 线程)',
    gc: 'Full GC 1,140ms / 次',
    traceId: 'trace-7c3d90ab5112',
    totalMs: 1220,
    arthasCmd: 'dashboard -n 1 && jvm | grep -E "GC|Memory"',
    arthasOutput: `G1 Old Gen: 97.4% (3992MB / 4096MB)
Concurrent Mark Aborted -> To-Space Exhausted -> Full GC (1140ms)`,
    spans: [
      { id: 'g1', service: 'api-gateway', op: 'GET /feed', startMs: 0, durMs: 1220, tags: 'pod=feed-svc-3', detail: '同一秒内 Pod-3 上的所有不相关接口全部同步停顿。', action: '多接口同步尖刺 = 典型 JVM Safepoint / STW 停顿信号。' },
      { id: 'g2', service: 'feed-svc (Pod-3)', op: 'Safepoint / G1 Full GC', startMs: 20, durMs: 1140, isCulprit: true, tags: 'gc.cause=Allocation Failure', detail: '导出报表接口一次把 150MB 结果集全量拉进堆内存，晋升失败引发退化版串行 Full GC。', action: '用 jmap/MAT 支配树定位大对象引用链；改用游标流式导出并评估切换 ZGC。' },
      { id: 'g3', service: 'redis-cluster', op: 'MGET feed:items', startMs: 1165, durMs: 14, tags: 'cmd=MGET', detail: 'STW 结束后 Redis 仅耗时 14ms。', action: '存储层无故障。' },
    ],
  },
  lock_contention: {
    label: '低 CPU 高 RT 锁竞争',
    alertMetric: 'CPU 仅 22%，但 RT 飙至 950ms',
    cpu: '22%',
    gc: '正常',
    traceId: 'trace-4e11b7f9880a',
    totalMs: 950,
    arthasCmd: 'thread -b  # 一键找出当前阻塞其他线程的锁持有者',
    arthasOutput: `"http-nio-8080-exec-41" Id=92 RUNNABLE (holding <0x7f3a12> globalCouponLock)
  <- 187 threads BLOCKED waiting for <0x7f3a12>`,
    spans: [
      { id: 'l1', service: 'api-gateway', op: 'POST /coupon/grab', startMs: 0, durMs: 950, tags: 'active_threads=200/200', detail: 'CPU 不高但 Tomcat 工作线程打满，新请求在队列超时。', action: 'CPU 低 + RT 高 = 典型锁争抢或下游同步 I/O 阻塞。' },
      { id: 'l2', service: 'coupon-svc', op: 'synchronized(globalMap)', startMs: 15, durMs: 895, isCulprit: true, tags: 'thread.state=BLOCKED', detail: '187 个线程排队争抢同一把粗粒度 synchronized 锁，且锁内还夹杂远程 RPC 调用！', action: '把远程 IO 移出临界区，改用分段锁 / ConcurrentHashMap 或 Redis Lua 原子扣减。' },
      { id: 'l3', service: 'mysql-coupon', op: 'INSERT coupon_log', startMs: 915, durMs: 20, tags: 'db.rows=1', detail: '落库仅 20ms。', action: 'DB 正常。' },
    ],
  },
  cpu_loop: {
    label: 'CPU 100% 热点死循环',
    alertMetric: 'Pod-1 CPU 持续 99.8%，Load 飙升',
    cpu: '99.8%',
    gc: 'Young GC 频繁',
    traceId: 'trace-22af9b01dd3e',
    totalMs: 680,
    arthasCmd: 'thread -n 3 && profiler start --event cpu --duration 10',
    arthasOutput: `"biz-worker-7" cpuUsage=96.4%
  at java.util.regex.Pattern$Curly.match0(Pattern.java:4270)  # ReDoS 正则回溯爆炸!`,
    spans: [
      { id: 'c1', service: 'api-gateway', op: 'POST /content/check', startMs: 0, durMs: 680, tags: 'pod=content-svc-1', detail: '特定异常文本请求触发单核 CPU 打满。', action: 'CPU 飙高优先抓线程栈（thread -n 3）或生成 CPU 火焰图找最宽平顶帧。' },
      { id: 'c2', service: 'content-svc', op: 'Pattern.matches(evilRegex, input)', startMs: 10, durMs: 645, isCulprit: true, tags: 'flame.width=94.8%', detail: '贪婪量词嵌套 (a+)+$ 遇到畸形字符串引发指数级回溯（ReDoS），彻底烧光 CPU。', action: '替换为线性时间正则（RE2/J）或非回溯字符串匹配，并限制输入最大长度。' },
      { id: 'c3', service: 'redis-cache', op: 'SETEX check:res', startMs: 660, durMs: 8, tags: 'ttl=60', detail: '缓存写入仅 8ms。', action: '缓存层正常。' },
    ],
  },
};

export function ObservabilityLab() {
  const [incidentId, setIncidentId] = useState<IncidentId>('slow_sql');
  const [selectedIdx, setSelectedIdx] = useState(2);
  const [otelCheck, setOtelCheck] = useState<'healthy' | 'connector' | 'queue' | 'auth'>('healthy');

  const inc = INCIDENTS[incidentId];
  const activeSpan = inc.spans[Math.min(selectedIdx, inc.spans.length - 1)];

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="obs-trace"
        eyebrow="v3 专家架构 · 全链路可观测性排障沙盘"
        title="从告警指标 → Trace 瀑布图 → Arthas 抓根因"
        description={
          <>
            把「Metrics（发现了什么异常）→ Traces（慢在哪一跳）→ Profiles/Arthas（精确到哪一行代码）」三件套串联起来，
            亲手演练生产中最高频的四类 P99 事故。
          </>
        }
      />

      {/* Workbench */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(Object.keys(INCIDENTS) as IncidentId[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setIncidentId(k);
                  const culprit = INCIDENTS[k].spans.findIndex((s) => s.isCulprit);
                  setSelectedIdx(culprit >= 0 ? culprit : 0);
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

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          {/* Metrics Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-white border border-[#FECACA] rounded-lg p-3.5">
              <div className="text-[#64748B]">Prometheus 告警</div>
              <div className="mt-1 font-semibold text-[#B91C1C]">{inc.alertMetric}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-3.5">
              <div className="text-[#64748B]">容器 CPU</div>
              <div className="mt-1 font-mono font-bold text-[#0F172A]">{inc.cpu}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-3.5">
              <div className="text-[#64748B]">JVM GC 状态</div>
              <div className="mt-1 font-mono font-bold text-[#0F172A]">{inc.gc}</div>
            </div>
          </div>

          {/* Waterfall */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-3 sm:p-5 space-y-2.5">
            <div className="text-[11px] font-mono text-[#64748B] pb-1 border-b border-[#F1F5F9]">
              点击任意 Span 查看 OpenTelemetry 属性与排障建议
            </div>
            {inc.spans.map((sp, idx) => {
              const leftPct = (sp.startMs / inc.totalMs) * 100;
              const widthPct = Math.max(3, (sp.durMs / inc.totalMs) * 100);
              const selected = idx === selectedIdx;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`w-full text-left grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-3 items-center p-2.5 rounded border cursor-pointer transition-colors ${
                    selected ? 'border-[#1D4ED8] bg-[#EFF6FF]/60' : 'border-transparent hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="md:col-span-4 min-w-0">
                    <div className="text-xs font-mono font-bold text-[#0F172A]">{sp.service}</div>
                    <div className="text-[11px] font-mono text-[#64748B] truncate">{sp.op}</div>
                  </div>
                  <div className="md:col-span-6 relative h-5 bg-[#F1F5F9] rounded overflow-hidden">
                    <div
                      className={`absolute top-0 bottom-0 rounded ${sp.isCulprit ? 'bg-[#B91C1C]' : 'bg-[#1D4ED8]'}`}
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                    />
                  </div>
                  <div className={`md:col-span-2 text-right text-xs font-mono font-bold tabular-nums ${sp.isCulprit ? 'text-[#B91C1C]' : 'text-[#475569]'}`}>
                    {sp.durMs}ms
                  </div>
                </button>
              );
            })}
          </div>

          {/* Span Inspector */}
          <div
            className={`rounded-lg border p-4 sm:p-5 space-y-2 text-xs leading-relaxed ${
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
            <div className="font-mono text-[11px] text-[#64748B]">attributes: {activeSpan.tags}</div>
            <p className="text-[#334155]">
              <strong>诊断特征：</strong>{activeSpan.detail}
            </p>
            <p className="text-[#0F172A]">
              <strong>止血与根治动作：</strong>{activeSpan.action}
            </p>
          </div>
        </div>
      </section>

      {/* Arthas Diagnostic Terminal */}
      <section id="obs-arthas" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex items-center gap-2">
          <Terminal className="w-4 h-4 text-[#1D4ED8]" />
          <h2 className="text-base font-bold text-[#0F172A]">
            对应故障的 Arthas 黄金排查命令（可直接在容器内执行）
          </h2>
        </div>
        <div className="p-4 sm:p-6">
          <CodeSnippet
            title={`$ ${inc.arthasCmd}`}
            lang="Arthas 输出"
            code={inc.arthasOutput}
            note="提示：纯前端沙盘用于演示诊断思路；真实排障切记在 Arthas watch/trace 时加 -n 次数限制和条件过滤，防止高并发接口放大 CPU 负担。"
          />
        </div>
      </section>

      {/* OTel Gateway Ingestion & Security Baseline */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
            <h2 className="text-base font-bold text-[#0F172A]">
              OTel Collector Gateway 生产接入与安全基线自检
            </h2>
          </div>
          <span className="text-[11px] font-mono text-[#64748B]">mTLS · 非 root 容器 · 最小权限 API Key</span>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'healthy', label: '健康生产基线' },
                { id: 'connector', label: '误配：elasticapm 写进 processors' },
                { id: 'queue', label: '误配：缺少 file_storage 持久队列' },
                { id: 'auth', label: '误配：共用超级账号与 root 容器' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOtelCheck(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border cursor-pointer transition-colors ${
                  otelCheck === opt.id
                    ? opt.id === 'healthy'
                      ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                      : 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
                    : 'border-[#E2E6EC] bg-white text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div
            className={`p-4 rounded-lg border text-xs leading-relaxed space-y-1.5 ${
              otelCheck === 'healthy'
                ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#115E59]'
                : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            {otelCheck === 'healthy' && (
              <>
                <div className="font-bold">推荐链路：App OTel Agent → (mTLS + 入站专用 API Key) → Gateway Collector (file_storage 队列) → (出站写入专用 API Key) → ES / Kibana</div>
                <p>Elasticsearch 数据流索引生命周期（ILM）通过 <code className="font-mono">@custom</code> 组件模板覆盖热/温/删阶段，避免直接改写官方受管模板被升级覆盖；Collector 进程严格以非 root 用户（如 UID 10001）运行并限制队列目录权限。</p>
              </>
            )}
            {otelCheck === 'connector' && (
              <>
                <div className="font-bold">典型故障：APM 服务拓扑图与依赖延迟面板空白</div>
                <p>在 OpenTelemetry Collector 与 Elastic 集成配置中，<code className="font-mono">elasticapm</code> 属于 <strong>connector</strong>（同时充当 traces pipeline 的 exporter 与 metrics pipeline 的 receiver），不能误配进 <code className="font-mono">processors</code>，否则服务映射指标完全不会生成。</p>
              </>
            )}
            {otelCheck === 'queue' && (
              <>
                <div className="font-bold">典型故障：ES 维护或 Gateway 重启期间丢失大量 Trace / Log</div>
                <p>仅依赖内存 <code className="font-mono">sending_queue</code> 无法抗住下游数分钟不可用或容器重启。生产 Gateway 必须启用 <code className="font-mono">file_storage</code> 扩展挂载持久卷持久化队列，并在启动前校验磁盘水位与 <code className="font-mono">memory_limiter</code> 阈值。</p>
              </>
            )}
            {otelCheck === 'auth' && (
              <>
                <div className="font-bold">典型风险：凭证泄漏导致整套可观测集群被删库或提权</div>
                <p>禁止让业务端与 Collector 共用超级管理员账号，应拆分为仅允许写入特定数据流的「入站 API Key」与「出站 API Key」，配合双向 mTLS 与定期轮换；同时严禁在生产编排文件里使用 <code className="font-mono">root</code> 身份运行 Collector，应改为预创建挂载目录并授予非特权 UID 属主。</p>
              </>
            )}
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'OpenTelemetry 采样率怎么配？全量上报会把存储成本打爆怎么办？',
            intent: '考察可观测性成本控制能力',
            answer:
              '常用「头部采样 1%–5%」+「Tail-based 尾部采样」（对 error=true、HTTP 5xx 或耗时超过 P99 阈值的 Trace 100% 留存）。这样既省 90%+ 存储成本，又确保故障请求一定能查到完整链路。',
          },
          {
            q: '线上服务突然响应变慢，如何 30 秒区分是「CPU 算满」还是「IO/锁卡住」？',
            intent: '考察实战排障直觉',
            answer:
              '看三维信号组合：① CPU 高 + User% 高 → 热点代码/死循环/正则回溯（抓火焰图）；② CPU 高 + Sys% 高/GC 高 → 上下文切换过多或频繁 GC STW；③ CPU 低 + RT 高/活跃线程满 → 锁争抢（thread -b）或慢 SQL/下游 RPC 阻塞。',
          },
          {
            q: '用日志追踪跨异步线程池、MQ 的 TraceId 时为什么经常断链？',
            intent: '考察上下文透传细节',
            answer:
              'MDC 底层基于 ThreadLocal，跨线程提交 Runnable/CompletableFuture 会丢失 TraceId；需要用 TransmittableThreadLocal（TTL）或 OpenTelemetry Context.wrap() 装饰线程池，MQ 侧则需把 traceparent 写入 Message Header 并在消费者端恢复。',
          },
        ]}
      />
    </div>
  );
}
