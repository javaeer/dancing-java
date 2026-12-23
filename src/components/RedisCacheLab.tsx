import { useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, RotateCcw, ShieldCheck } from 'lucide-react';

type DisasterMode = 'penetration' | 'breakdown' | 'avalanche';
type ConsistencyStrategy = 'delete_first' | 'update_first' | 'delayed_double';

interface DisasterSpec {
  id: DisasterMode;
  label: string;
  trigger: string;
  symptom: string;
  rawRedisHit: number;
  rawDbQps: number;
  rawOutcome: string;
  shieldName: string;
  shieldSteps: string[];
  shieldRedisHit: number;
  shieldDbQps: number;
  shieldOutcome: string;
}

const DISASTERS: DisasterSpec[] = [
  {
    id: 'penetration',
    label: '缓存穿透',
    trigger: '恶意/异常请求高频查询 DB 和 Redis 都不存在的 id=-1',
    symptom: '每次都穿透 Redis 直击 MySQL，缓存完全失效。',
    rawRedisHit: 0,
    rawDbQps: 12000,
    rawOutcome: 'DB CPU 飙升至 100%，连接池打满',
    shieldName: '布隆过滤器（BloomFilter） + 空值短 TTL 缓存',
    shieldSteps: [
      '前置布隆过滤器拦截绝对不存在的 Key（零误放过）',
      '对偶发穿透的空结果写入 null 值并设置 60s 短过期时间',
      '接口层叠加参数校验与 IP 限流防刷',
    ],
    shieldRedisHit: 99,
    shieldDbQps: 15,
    shieldOutcome: '99%+ 非法流量在入口/缓存层被挡回',
  },
  {
    id: 'breakdown',
    label: '缓存击穿',
    trigger: '单一超级热点 Key（如秒杀商品）刚好过期瞬间',
    symptom: '数万并发同时判定 Cache Miss，一拥而上回源重建。',
    rawRedisHit: 4,
    rawDbQps: 9800,
    rawOutcome: '单个热 SQL 瞬时压垮主库',
    shieldName: '分布式互斥锁回源 / 热点 Key 逻辑过期',
    shieldSteps: [
      '未命中时先用 SET NX 获取互斥锁，仅放行 1 个线程查 DB 重建',
      '其余请求短暂等待后直接读回新缓存',
      '极热点场景采用“物理永不过期 + 后台异步刷新逻辑过期时间”',
    ],
    shieldRedisHit: 96,
    shieldDbQps: 1,
    shieldOutcome: '回源 QPS 从 9800 骤降至 1',
  },
  {
    id: 'avalanche',
    label: '缓存雪崩',
    trigger: '大量 Key 设了相同 TTL 同时过期，或 Redis 节点宕机',
    symptom: '全站缓存命中率断崖下跌，所有流量海啸式压向 DB。',
    rawRedisHit: 8,
    rawDbQps: 24000,
    rawOutcome: '级联超时 → 线程池打满 → 服务雪崩',
    shieldName: 'TTL 随机抖动 + 多级缓存 + Sentinel 熔断降级',
    shieldSteps: [
      '写入过期时间叠加 random(1~5min) 抖动，打散失效波峰',
      'Redis 主从/哨兵/Cluster 高可用 + 本地 Caffeine 多级缓存兜底',
      'DB 前置 Sentinel 限流与熔断，保住核心下单链路',
    ],
    shieldRedisHit: 92,
    shieldDbQps: 420,
    shieldOutcome: 'DB 负载平滑可控，核心业务稳定可用',
  },
];

interface RaceStep {
  label: string;
  threadA: string;
  threadB: string;
  dbVal: string;
  cacheVal: string;
  note: string;
  isDirty?: boolean;
}

const CONSISTENCY_TRACES: Record<ConsistencyStrategy, { title: string; verdict: string; steps: RaceStep[] }> = {
  delete_first: {
    title: '先删缓存，再更新 DB（高概率脏数据）',
    verdict: '不推荐：并发读极易把旧值重新写回缓存，脏数据长期驻留。',
    steps: [
      { label: '1. 初始状态', threadA: '准备修改 price: 100 → 200', threadB: '空闲', dbVal: '100', cacheVal: '100', note: 'DB 与缓存一致。' },
      { label: '2. A 删缓存', threadA: 'DEL product:1', threadB: '空闲', dbVal: '100', cacheVal: 'MISS', note: '缓存被删除，DB 还是旧值 100。' },
      { label: '3. B 读旧值', threadA: '慢 SQL/GC 暂停中…', threadB: 'GET → MISS，查 DB 得 100', dbVal: '100', cacheVal: 'MISS', note: '线程 B 趁 A 未提交前读到了旧值 100。' },
      { label: '4. A 更新 DB', threadA: 'UPDATE price=200; COMMIT;', threadB: '准备回写缓存…', dbVal: '200', cacheVal: 'MISS', note: 'DB 已更新为新值 200。' },
      { label: '5. B 回写脏数据', threadA: '结束', threadB: 'SET product:1 = 100', dbVal: '200', cacheVal: '100', note: '事故：缓存永久残留旧值 100，直到过期或下次修改！', isDirty: true },
    ],
  },
  update_first: {
    title: '先更新 DB，再删缓存（Cache Aside 业界主流）',
    verdict: '推荐基础方案：读操作通常比写快 10x~100x，并发回写旧值窗口极小。',
    steps: [
      { label: '1. 初始状态', threadA: '准备修改 price: 100 → 200', threadB: '空闲', dbVal: '100', cacheVal: '100', note: 'DB 与缓存一致。' },
      { label: '2. A 更新 DB', threadA: 'UPDATE price=200; COMMIT;', threadB: '空闲', dbVal: '200', cacheVal: '100', note: 'DB 已是新值 200，缓存仍为旧值（毫秒级窗口）。' },
      { label: '3. A 删缓存', threadA: 'DEL product:1', threadB: '并发读请求到达', dbVal: '200', cacheVal: 'MISS', note: '缓存失效，避免直接 UPDATE 缓存造成并发乱序。' },
      { label: '4. B 重建缓存', threadA: '结束', threadB: 'GET → MISS，查 DB 得 200 并回写', dbVal: '200', cacheVal: '200', note: 'DB 与缓存恢复最终一致。仅极端情况（B 在写前读旧值且比写慢）才可能脏写。' },
    ],
  },
  delayed_double: {
    title: '先更新 DB + 删缓存 + Binlog 异步重试',
    verdict: '生产高可用方案：兼顾低脏写概率与删缓存失败兜底。',
    steps: [
      { label: '1. 更新 DB', threadA: 'UPDATE price=200; COMMIT;', threadB: '—', dbVal: '200', cacheVal: '100', note: '业务事务仅关注主库成功，降低写延迟。' },
      { label: '2. 同步/延迟删除', threadA: 'DEL product:1（若失败则告警）', threadB: '—', dbVal: '200', cacheVal: 'MISS', note: '如极端并发担心旧值回写，可再延迟 500ms 二次删除。' },
      { label: '3. Canal 订阅 Binlog', threadA: '异步投递 MQ 删除消息', threadB: '重试删除直到成功 ACK', dbVal: '200', cacheVal: 'MISS', note: '即使业务节点在步骤 2 宕机，Binlog 仍能驱动缓存最终清理。' },
      { label: '4. 一致性收敛', threadA: '完成', threadB: '新读请求加载 200', dbVal: '200', cacheVal: '200', note: '达到高可靠最终一致性（强一致场景应直接读主库或加分布式锁）。' },
    ],
  },
};

export function RedisCacheLab() {
  const [disaster, setDisaster] = useState<DisasterMode>('penetration');
  const [shieldOn, setShieldOn] = useState(true);
  const [strategy, setStrategy] = useState<ConsistencyStrategy>('delete_first');
  const [raceStepIdx, setRaceStepIdx] = useState(4);
  const [hotBuckets, setHotBuckets] = useState(10);

  const spec = DISASTERS.find((d) => d.id === disaster) ?? DISASTERS[0];
  const hitRate = shieldOn ? spec.shieldRedisHit : spec.rawRedisHit;
  const dbQps = shieldOn ? spec.shieldDbQps : spec.rawDbQps;
  const outcome = shieldOn ? spec.shieldOutcome : spec.rawOutcome;

  const trace = CONSISTENCY_TRACES[strategy];
  const clampedStepIdx = Math.min(raceStepIdx, trace.steps.length - 1);
  const currentRace = trace.steps[clampedStepIdx];

  return (
    <div id="redis-cache" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      {/* Hero */}
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v2 第一波 · Redis 生产级缓存架构（补齐 85%+ JD 高频考点）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          缓存三大灾难治理与 DB 双写一致性
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          面试官问 Redis 时，跳表与 rehash 只是底层加分项；真正决定能否拿到 Offer 的，
          是你能否把 <strong>穿透/击穿/雪崩的防护边界</strong> 和 <strong>先删缓存还是先更新 DB 的时序竞态</strong> 讲透。
        </p>
      </section>

      {/* Lab 1: Three Disasters Simulator */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 高并发流量仿真</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              缓存穿透 / 击穿 / 雪崩：开启防护前后的流量分流
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
              {DISASTERS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDisaster(d.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                    disaster === d.id
                      ? 'bg-white text-[#1D4ED8] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShieldOn((s) => !s)}
              className={`px-3.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                shieldOn
                  ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                  : 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
              }`}
            >
              {shieldOn ? '当前：已开启生产防护' : '当前：裸奔无防护'}
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6 canvas-grid">
          {/* Architecture SVG Flow */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 overflow-x-auto">
            <svg viewBox="0 0 820 170" className="w-full min-w-[660px] h-auto" role="img" aria-label="缓存灾难流量分流示意图">
              {/* Client */}
              <rect x="20" y="50" width="130" height="70" rx="8" fill="#F8FAFC" stroke="#0F172A" strokeWidth="1.5" />
              <text x="85" y="79" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0F172A">并发请求波峰</text>
              <text x="85" y="100" textAnchor="middle" fontSize="11" fill="#64748B" fontFamily="IBM Plex Mono, monospace">24,000 QPS</text>

              {/* Shield Gate */}
              <line x1="150" y1="85" x2="210" y2="85" stroke="#64748B" strokeWidth="2" />
              <rect
                x="210"
                y="42"
                width="165"
                height="86"
                rx="8"
                fill={shieldOn ? '#F0FDFA' : '#FEF2F2'}
                stroke={shieldOn ? '#0F766E' : '#B91C1C'}
                strokeWidth="2"
                strokeDasharray={shieldOn ? undefined : '5 4'}
              />
              <text x="292" y="70" textAnchor="middle" fontSize="12" fontWeight="700" fill={shieldOn ? '#0F766E' : '#B91C1C'}>
                {shieldOn ? '防护屏障生效' : '无入口防护'}
              </text>
              <text x="292" y="92" textAnchor="middle" fontSize="10" fill="#334155">
                {disaster === 'penetration'
                  ? shieldOn ? '布隆过滤器 + 空值缓存' : '非法 Key 直接放行'
                  : disaster === 'breakdown'
                    ? shieldOn ? '互斥锁 / 逻辑过期' : '万级并发同时回源'
                    : shieldOn ? '随机TTL + 本地缓存 + 熔断' : '批量过期无兜底'}
              </text>

              {/* Redis */}
              <line x1="375" y1="85" x2="435" y2="85" stroke={shieldOn ? '#0F766E' : '#B91C1C'} strokeWidth="2" />
              <rect x="435" y="45" width="150" height="80" rx="8" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="2" />
              <text x="510" y="76" textAnchor="middle" fontSize="13" fontWeight="700" fill="#1D4ED8">Redis 缓存层</text>
              <text x="510" y="98" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F172A" fontFamily="IBM Plex Mono, monospace">
                拦截率 {hitRate}%
              </text>

              {/* DB */}
              <line
                x1="585"
                y1="85"
                x2="645"
                y2="85"
                stroke={shieldOn ? '#0F766E' : '#B91C1C'}
                strokeWidth={shieldOn ? 2 : 6}
              />
              <rect
                x="645"
                y="45"
                width="155"
                height="80"
                rx="8"
                fill={shieldOn ? '#FFFFFF' : '#FEF2F2'}
                stroke={shieldOn ? '#0F766E' : '#B91C1C'}
                strokeWidth="2"
              />
              <text x="722" y="76" textAnchor="middle" fontSize="13" fontWeight="700" fill={shieldOn ? '#0F172A' : '#B91C1C'}>
                MySQL 主库
              </text>
              <text x="722" y="98" textAnchor="middle" fontSize="12" fontWeight="700" fill={shieldOn ? '#0F766E' : '#B91C1C'} fontFamily="IBM Plex Mono, monospace">
                回源 {dbQps} QPS
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-2">
              <div className="text-xs font-mono text-[#64748B]">触发条件与故障表现</div>
              <div className="text-sm font-bold text-[#0F172A]">{spec.trigger}</div>
              <p className="text-xs text-[#475569] leading-relaxed">{spec.symptom}</p>
              <div
                className={`mt-3 pt-3 border-t border-[#E2E6EC] text-xs font-semibold flex items-center gap-1.5 ${
                  shieldOn ? 'text-[#0F766E]' : 'text-[#B91C1C]'
                }`}
              >
                {shieldOn ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                结果：{outcome}
              </div>
            </div>

            <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-3">
              <div className="text-xs font-mono text-[#0F766E] font-medium">生产级治理方案：{spec.shieldName}</div>
              <ul className="space-y-2 text-xs text-[#334155]">
                {spec.shieldSteps.map((s, idx) => (
                  <li key={s} className="flex items-start gap-2.5">
                    <span className="font-mono font-bold text-[#1D4ED8]">{idx + 1}.</span>
                    <span className="leading-relaxed">{s}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: Double-Write Consistency Race Stepper */}
      <section id="redis-consistency" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · Cache Aside 时序竞态</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              先删缓存 vs 先更新 DB vs Binlog 异步重试
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(
              [
                { id: 'delete_first', label: '先删缓存再更 DB' },
                { id: 'update_first', label: '先更 DB 再删缓存' },
                { id: 'delayed_double', label: '更 DB + Binlog 兜底' },
              ] as Array<{ id: ConsistencyStrategy; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setStrategy(opt.id);
                  setRaceStepIdx(CONSISTENCY_TRACES[opt.id].steps.length - 1);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  strategy === opt.id
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-sm font-bold text-[#0F172A]">{trace.title}</div>
              <div className={`text-xs mt-0.5 ${strategy === 'delete_first' ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                {trace.verdict}
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setRaceStepIdx((i) => Math.max(0, i - 1))}
                disabled={clampedStepIdx === 0}
                className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                aria-label="上一步"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums text-[#475569] px-1">
                {clampedStepIdx + 1} / {trace.steps.length}
              </span>
              <button
                type="button"
                onClick={() => setRaceStepIdx((i) => Math.min(trace.steps.length - 1, i + 1))}
                disabled={clampedStepIdx === trace.steps.length - 1}
                className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                aria-label="下一步"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setRaceStepIdx(0)}
                className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                aria-label="重置"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E2E6EC] rounded-lg">
            <table className="w-full text-xs text-left border-collapse min-w-[680px]">
              <thead className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E6EC]">
                <tr>
                  <th className="py-2.5 px-4 font-medium">时序</th>
                  <th className="py-2.5 px-4 font-medium">线程 A（写）</th>
                  <th className="py-2.5 px-4 font-medium">线程 B（读/异步）</th>
                  <th className="py-2.5 px-4 font-medium font-mono">MySQL 值</th>
                  <th className="py-2.5 px-4 font-medium font-mono">Redis 值</th>
                  <th className="py-2.5 px-4 font-medium">状态分析</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {trace.steps.map((st, idx) => {
                  const isActive = idx === clampedStepIdx;
                  const isFuture = idx > clampedStepIdx;
                  return (
                    <tr
                      key={st.label}
                      onClick={() => setRaceStepIdx(idx)}
                      className={`cursor-pointer transition-colors ${
                        st.isDirty && !isFuture
                          ? 'bg-[#FEF2F2]'
                          : isActive
                            ? 'bg-[#EFF6FF]'
                            : isFuture
                              ? 'opacity-40 bg-white'
                              : 'bg-white hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <td className="py-3 px-4 font-mono font-semibold text-[#0F172A] whitespace-nowrap">{st.label}</td>
                      <td className="py-3 px-4 text-[#334155]">{st.threadA}</td>
                      <td className="py-3 px-4 text-[#334155]">{st.threadB}</td>
                      <td className="py-3 px-4 font-mono font-bold text-[#0F172A]">{st.dbVal}</td>
                      <td className={`py-3 px-4 font-mono font-bold ${st.isDirty && !isFuture ? 'text-[#B91C1C]' : 'text-[#1D4ED8]'}`}>
                        {st.cacheVal}
                      </td>
                      <td className="py-3 px-4 text-[#475569]">{st.note}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="p-4 bg-[#F8FAFC] border border-[#E2E6EC] rounded-md text-xs leading-relaxed text-[#475569]">
            <span className="font-semibold text-[#0F172A]">当前步讲解：</span>
            {currentRace.note}
          </div>
        </div>
      </section>

      {/* Lab 3: Hot Key Bucket Sharding */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 03 · 热点 Key 分桶打散</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              单分片打满时用 <span className="font-mono">baseKey_{'{0..N-1}'}</span> 权衡写分散与读放大
            </h2>
          </div>
          <span className="text-xs font-mono text-[#0F766E] font-semibold">
            当前分桶数：N = {hotBuckets}
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <label className="flex-1 space-y-1.5 text-xs">
              <div className="flex justify-between font-semibold text-[#0F172A]">
                <span>调整热 Key 分桶数量（模拟 50,000 写 QPS 计数热点）</span>
                <span className="font-mono text-[#1D4ED8]">baseKey_0 ~ baseKey_{hotBuckets - 1}</span>
              </div>
              <input
                type="range"
                min={1}
                max={16}
                value={hotBuckets}
                onChange={(e) => setHotBuckets(Number(e.target.value))}
                className="w-full accent-[#1D4ED8]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-4 rounded-md border border-[#E2E6EC] bg-[#F8FAFC]">
              <div className="text-[#64748B]">单分片平均写压力</div>
              <div className="mt-1 font-mono text-lg font-bold text-[#0F172A]">
                {Math.round(50000 / hotBuckets).toLocaleString()} QPS
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                {hotBuckets === 1 ? '全量打在单一 Slot，极易触发热分片网卡/CPU 瓶颈' : `理想哈希分布下分散至最多 ${hotBuckets} 个桶`}
              </div>
            </div>
            <div className="p-4 rounded-md border border-[#E2E6EC] bg-[#F8FAFC]">
              <div className="text-[#64748B]">精准读取总和放大倍数</div>
              <div className="mt-1 font-mono text-lg font-bold text-[#B45309]">{hotBuckets}× 键读取</div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                需 Pipeline / 批量并发拉取全部 {hotBuckets} 个桶并在应用层求和
              </div>
            </div>
            <div className="p-4 rounded-md border border-[#E2E6EC] bg-[#F8FAFC]">
              <div className="text-[#64748B]">推荐适用策略</div>
              <div className="mt-1 text-xs font-bold text-[#0F766E]">
                {hotBuckets === 1 ? '常规低频 Key' : '点赞/曝光/分段库存计数'}
              </div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                读取端可用本地短 TTL 缓存聚合值，进一步消除读放大
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] text-xs text-[#1E3A8A] leading-relaxed">
            <strong>Cluster 模式提示：</strong>如果使用 <code className="font-mono">MGET</code> 一次读取所有分桶，给键加花括号 <code className="font-mono">{'{baseKey}'}_0</code> 会把所有桶强制哈希到同一 Slot，<strong>反而失去分散写热点的效果</strong>！正确做法是让桶不带相同 Hash Tag，分散到不同分片后通过异步并发或 Pipeline 聚合。
          </div>
        </div>
      </section>
    </div>
  );
}
