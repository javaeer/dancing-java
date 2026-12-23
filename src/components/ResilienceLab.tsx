import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

type CbState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export function ResilienceLab() {
  const [isolated, setIsolated] = useState(true);
  const [slowCoupons, setSlowCoupons] = useState(true);
  const [cbState, setCbState] = useState<CbState>('CLOSED');
  const [loadPct, setLoadPct] = useState(85);

  // Shared pool vs Bulkhead math
  const totalThreads = 100;
  const orderOk = isolated ? 100 : slowCoupons ? 8 : 100;
  const couponOk = slowCoupons ? 18 : 100;

  // BBR admission logic
  const bbrDrop = loadPct > 92 ? Math.round((loadPct - 85) * 1.4) : 0;
  const effectiveCpu = Math.min(100, bbrDrop > 0 ? 86 : loadPct);

  // Build SVG knee curve points for uncontrolled vs BBR
  const ptsUncontrolled = Array.from({ length: 12 }, (_, i) => {
    const x = 35 + i * 32;
    const rho = 0.25 + i * 0.068; // approaches 0.998
    const lat = rho >= 0.96 ? 190 : Math.min(185, 16 / (1 - rho) * 0.22);
    return `${x},${200 - lat}`;
  }).join(' ');

  const ptsBbr = Array.from({ length: 12 }, (_, i) => {
    const x = 35 + i * 32;
    const rho = 0.25 + i * 0.068;
    const capped = Math.min(0.82, rho);
    const lat = (16 / (1 - capped)) * 0.22;
    return `${x},${200 - lat}`;
  }).join(' ');

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="ha-bulkhead"
        eyebrow="v3 专家架构 · 弹性与稳定性（Resilience）"
        title="舱壁隔离、熔断器三态机与 BBR 自适应过载保护"
        description={
          <>
            微服务的头号杀手不是某个非核心接口慢了，而是它<strong className="text-[#B91C1C]">抽干共享线程池</strong>拖垮核心下单链路。
            通过三大机制——舱壁隔离、熔断快速失败与 BBR 动态准入——稳住核心 P99 拐点。
          </>
        }
      />

      {/* Lab 1: Bulkhead Isolation */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 线程池舱壁隔离仿真</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              模拟边缘服务「优惠券 RPC」突然变慢 5s，观察核心「下单接口」是否存活
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => setSlowCoupons((v) => !v)}
              className={`px-3 py-1.5 rounded border font-semibold cursor-pointer ${
                slowCoupons ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]' : 'border-[#E2E6EC] bg-white text-[#475569]'
              }`}
            >
              {slowCoupons ? '优惠券故障中 (RT 5s)' : '优惠券恢复正常'}
            </button>
            <button
              type="button"
              onClick={() => setIsolated((v) => !v)}
              className={`px-3 py-1.5 rounded border font-semibold cursor-pointer ${
                isolated ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]' : 'border-[#E2E6EC] bg-white text-[#475569]'
              }`}
            >
              {isolated ? '已开启舱壁隔离' : '未隔离（共享池）'}
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#0F172A]">核心链路 · 交易下单（Order）</span>
                <span className={`font-mono font-bold ${orderOk > 80 ? 'text-[#0F766E]' : 'text-[#B91C1C]'}`}>
                  成功率 {orderOk}%
                </span>
              </div>
              <div className="h-3 bg-[#F1F5F9] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${orderOk > 80 ? 'bg-[#0F766E]' : 'bg-[#B91C1C]'}`}
                  style={{ width: `${orderOk}%` }}
                />
              </div>
              <div className="text-[11px] text-[#64748B]">
                {isolated
                  ? `独占舱壁池 70 / ${totalThreads} 线程，彻底不受优惠券抖动波及。`
                  : slowCoupons
                    ? '共享池被优惠券慢请求塞满 92 个线程，下单请求大面积排队超时！'
                    : '共享池运行正常，但存在级联雪崩隐患。'}
              </div>
            </div>

            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#0F172A]">非核心 · 领券推荐（Coupon）</span>
                <span className={`font-mono font-bold ${couponOk > 80 ? 'text-[#0F766E]' : 'text-[#B45309]'}`}>
                  成功率 {couponOk}%
                </span>
              </div>
              <div className="h-3 bg-[#F1F5F9] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${couponOk > 80 ? 'bg-[#0F766E]' : 'bg-[#B45309]'}`}
                  style={{ width: `${couponOk}%` }}
                />
              </div>
              <div className="text-[11px] text-[#64748B]">
                {isolated
                  ? `限定最多占用 30 / ${totalThreads} 线程，打满即刻快速降级返回空券列表。`
                  : '无上限侵占共享 Tomcat 工作线程，引发全站级联雪崩。'}
              </div>
            </div>
          </div>

          {/* Circuit Breaker 3-state */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 sm:p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0F172A]">联动熔断器三态机（Circuit Breaker）</span>
              <div className="flex gap-1.5 text-[11px]">
                {(['CLOSED', 'OPEN', 'HALF_OPEN'] as CbState[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setCbState(s)}
                    className={`px-2.5 py-1 rounded font-mono font-semibold border cursor-pointer ${
                      cbState === s
                        ? s === 'OPEN'
                          ? 'bg-[#FEF2F2] border-[#B91C1C] text-[#B91C1C]'
                          : s === 'HALF_OPEN'
                            ? 'bg-[#FFFBEB] border-[#B45309] text-[#B45309]'
                            : 'bg-[#F0FDFA] border-[#0F766E] text-[#0F766E]'
                        : 'bg-white border-[#E2E6EC] text-[#64748B]'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">
              {cbState === 'CLOSED' && '闭合态（正常放行）：滑动窗口统计失败率与慢调用比例；一旦超过阈值（如 50%），立刻跳闸进入 OPEN。'}
              {cbState === 'OPEN' && '断开态（快速失败）：所有请求直接走本地降级 fallback（耗时 < 1ms），绝不把下游刚要崩溃的节点打死；冷却 30s 后转 HALF_OPEN。'}
              {cbState === 'HALF_OPEN' && '半开态（放少量探针）：仅放行 5 个试探请求；若全部成功则恢复 CLOSED，任一失败立刻退回 OPEN 重新冷却。'}
            </p>
          </div>
        </div>
      </section>

      {/* Lab 2: BBR Adaptive Overload Curve */}
      <section id="ha-bbr" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · BBR 自适应过载保护与延迟拐点曲线</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              为什么静态 QPS 阈值常常失效，而 BBR 靠「CPU + inflight + maxPass × minRt」保命？
            </h2>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <span className="text-[#64748B]">瞬时负载</span>
            <input
              type="range"
              min={50}
              max={130}
              value={loadPct}
              onChange={(e) => setLoadPct(Number(e.target.value))}
              className="accent-[#1D4ED8]"
            />
            <span className="font-mono font-bold text-[#0F172A] w-10 text-right">{loadPct}%</span>
          </label>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-7 overflow-x-auto subtle-scroll">
            <svg viewBox="0 0 430 230" className="w-full min-w-[340px] h-auto block" role="img" aria-label="有无BBR过载保护时的延迟拐点曲线对比">
              <line x1="35" y1="20" x2="35" y2="200" stroke="#94A3B8" strokeWidth="1.2" />
              <line x1="35" y1="200" x2="405" y2="200" stroke="#94A3B8" strokeWidth="1.2" />
              <text x="12" y="110" transform="rotate(-90 12 110)" textAnchor="middle" className="fill-[#64748B] text-[10px]">P99 延迟</text>
              <text x="220" y="220" textAnchor="middle" className="fill-[#64748B] text-[10px]">系统并发负载 →</text>
              <polyline fill="none" stroke="#B91C1C" strokeWidth="2.5" points={ptsUncontrolled} />
              <polyline fill="none" stroke="#0F766E" strokeWidth="2.5" strokeDasharray="6 3" points={ptsBbr} />
              <text x="305" y="42" className="fill-[#B91C1C] text-[10px] font-semibold">无保护（延迟雪崩）</text>
              <text x="278" y="160" className="fill-[#0F766E] text-[10px] font-semibold">开启 BBR（丢弃超额，保住 P99）</text>
            </svg>
          </div>

          <div className="lg:col-span-5 space-y-3 text-xs">
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
              <div className="text-[#64748B]">BBR 主动拒绝超额流量</div>
              <div className={`mt-1 text-xl font-bold font-mono ${bbrDrop > 0 ? 'text-[#B45309]' : 'text-[#0F766E]'}`}>
                {bbrDrop > 0 ? `丢弃 ~${Math.min(45, bbrDrop)}%` : '0%（全量放行）'}
              </div>
            </div>
            <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
              <div className="text-[#64748B]">服务实承稳态 CPU</div>
              <div className="mt-1 text-xl font-bold font-mono text-[#0F172A]">{effectiveCpu}%</div>
            </div>
            <div className="text-[11px] font-mono text-[#475569] leading-relaxed">
              核心公式（参考 Kratos / Bilibili BBR）：当 CPU &gt; 80% 且{' '}
              <span className="text-[#0F172A] font-semibold">inflight &gt; maxPass × minRt</span> 时触发自适应限流，无需手工猜死板 QPS。
            </div>
          </div>
        </div>
      </section>

      <CodeSnippet
        title="Resilience4j 隔离 + 熔断组合配置示意"
        lang="YAML"
        code={`resilience4j:
  bulkhead:
    instances:
      couponService:
        maxConcurrentCalls: 25       # 舱壁信号量上限
        maxWaitDuration: 10ms        # 快速失败，避免排队堆积
  circuitbreaker:
    instances:
      couponService:
        slidingWindowSize: 50
        failureRateThreshold: 50
        waitDurationInOpenState: 30s
        permittedNumberOfCallsInHalfOpenState: 5`}
        note="信号量舱壁（Semaphore）开销低，适合短耗时 RPC；线程池舱壁隔离更彻底（支持超时中断线程），适合慢下游。"
      />

      <FollowUpPanel
        items={[
          {
            q: '信号量隔离（Semaphore）和线程池隔离（ThreadPool）怎么选？',
            intent: '考察生产稳定性权衡',
            answer:
              '信号量就在调用方线程内执行（零线程切换开销），但无法强行中断已经卡死在 socket read 上的下游调用；线程池隔离成本略高（多了队列和上下文切换），但隔离最彻底且能真正保护 Tomcat 主线程池。核心依赖下游不稳定时优先选独立线程池。',
          },
          {
            q: '为什么不能无脑对所有 RPC 失败开启自动重试？',
            intent: '考察重试风暴防范',
            answer:
              '下游刚因过载变慢时，上游 3 次重试会把瞬间流量放大 3 倍直接压垮集群（重试风暴）。正确做法：① 只对幂等只读/支持幂等键的写操作重试；② 限制全局重试预算（retry budget ≤ 正常流量 10%）；③ 必须加指数退避与随机抖动（jitter）。',
          },
        ]}
      />
    </div>
  );
}
