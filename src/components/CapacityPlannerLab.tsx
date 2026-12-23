import { useState } from 'react';
import { FollowUpPanel, LabHero } from './lab/LabKit';

export function CapacityPlannerLab() {
  const [dau, setDau] = useState(500); // 万 DAU
  const [peakFactor, setPeakFactor] = useState(12); // 二八法则放大系数
  const [avgRtMs, setAvgRtMs] = useState(45); // ms
  const [podCore, setPodCore] = useState(4);
  const [redundancy, setRedundancy] = useState(1.5);

  const avgQps = Math.round((dau * 10000 * 20) / 86400); // 假定人均 20 请求/天
  const peakQps = Math.round(avgQps * peakFactor);
  const targetQps = Math.round(peakQps * redundancy);

  // Little's Law: L = λ * W
  const globalInflight = Math.ceil((targetQps * avgRtMs) / 1000);
  const qpsPerPod = Math.round(podCore * 180); // 保守参考值：4c8g 业务接口约 720 QPS（受 IO 比例影响）
  const pods = Math.max(2, Math.ceil(targetQps / qpsPerPod));
  const threadsPerPod = Math.max(16, Math.ceil((globalInflight / pods) * 1.4));
  const dbShards = Math.max(1, Math.ceil((targetQps * 0.25) / 1500)); // 假定 25% 落库写读，单库舒适 1500 TPS
  const kafkaPartitions = Math.max(3, Math.ceil((targetQps * 0.3) / 5000));

  // Knee curve points for utilization vs RT
  const kneePts = Array.from({ length: 13 }, (_, i) => {
    const u = 0.2 + i * 0.064;
    const x = 40 + i * 28;
    const y = Math.max(24, 196 - Math.min(172, (avgRtMs * (1 / (1 - Math.min(0.95, u))) * 0.35)));
    return `${x},${y.toFixed(1)}`;
  }).join(' ');

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="capacity-calc"
        eyebrow="v3 专家架构 · 容量规划与利特尔法则"
        title="从 DAU 到 Pod 数、线程池、分库分表与压测拐点"
        description={
          <>
            架构评审最怕拍脑袋说“先上 20 台机器”。用 <strong className="font-mono text-[#0F172A]">Little&apos;s Law（L = λ × W）</strong>{' '}
            实时推导峰值并发、单机线程水位与基础设施配额（注意：任何公式都只是估算起点，最终必须以全链路压测拐点为准）。
          </>
        }
      />

      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <h2 className="text-base font-bold text-[#0F172A]">互动容量评估器（拖动参数实时重算）</h2>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-4 text-xs">
            {[
              { label: '日活用户 DAU（万）', val: dau, min: 50, max: 5000, step: 50, set: setDau, fmt: `${dau}w` },
              { label: '二八法则峰值系数', val: peakFactor, min: 4, max: 30, step: 1, set: setPeakFactor, fmt: `${peakFactor}x` },
              { label: '目标平均 RT（ms）', val: avgRtMs, min: 10, max: 200, step: 5, set: setAvgRtMs, fmt: `${avgRtMs}ms` },
              { label: '单 Pod 规格（核数）', val: podCore, min: 2, max: 16, step: 2, set: setPodCore, fmt: `${podCore}C` },
            ].map((item) => (
              <label key={item.label} className="block bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-3.5 space-y-2">
                <div className="flex justify-between">
                  <span className="font-semibold text-[#0F172A]">{item.label}</span>
                  <span className="font-mono font-bold text-[#1D4ED8]">{item.fmt}</span>
                </div>
                <input
                  type="range"
                  min={item.min}
                  max={item.max}
                  step={item.step}
                  value={item.val}
                  onChange={(e) => item.set(Number(e.target.value))}
                  className="w-full accent-[#1D4ED8]"
                />
              </label>
            ))}

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[#64748B]">冗余系数（抗单 AZ 故障/大促突刺）：</span>
              {[1.2, 1.5, 2].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRedundancy(r)}
                  className={`px-3 py-1 rounded border font-mono cursor-pointer ${
                    redundancy === r ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-bold' : 'border-[#E2E6EC] bg-white text-[#475569]'
                  }`}
                >
                  {r}x
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-3 content-start">
            <div className="p-4 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE]">
              <div className="text-[11px] text-[#1E40AF]">目标峰值 QPS (含冗余)</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1D4ED8]">
                {targetQps.toLocaleString()}
              </div>
              <div className="text-[10px] text-[#64748B] mt-0.5">日均 ~{avgQps.toLocaleString()} QPS</div>
            </div>
            <div className="p-4 rounded-lg bg-[#F0FDFA] border border-[#99F6E4]">
              <div className="text-[11px] text-[#115E59]">全局瞬时并发 L = λ×W</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F766E]">
                {globalInflight.toLocaleString()}
              </div>
              <div className="text-[10px] text-[#64748B] mt-0.5">在途请求总数</div>
            </div>
            <div className="p-4 rounded-lg bg-white border border-[#E2E6EC]">
              <div className="text-[11px] text-[#64748B]">建议应用 Pod 数</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0F172A]">{pods} 台</div>
              <div className="text-[10px] text-[#64748B] mt-0.5">单机估算 {qpsPerPod} QPS</div>
            </div>
            <div className="p-4 rounded-lg bg-white border border-[#E2E6EC]">
              <div className="text-[11px] text-[#64748B]">每 Pod 建议工作线程</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0F172A]">{threadsPerPod}</div>
              <div className="text-[10px] text-[#64748B] mt-0.5">预留 1.4x 波动余量</div>
            </div>
            <div className="p-4 rounded-lg bg-white border border-[#E2E6EC]">
              <div className="text-[11px] text-[#64748B]">MySQL 主库分片下限</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0F172A]">{dbShards} 库</div>
              <div className="text-[10px] text-[#64748B] mt-0.5">按 25% 穿透 DB 计算</div>
            </div>
            <div className="p-4 rounded-lg bg-white border border-[#E2E6EC]">
              <div className="text-[11px] text-[#64748B]">Kafka 分区建议</div>
              <div className="mt-1 text-xl font-bold font-mono tabular-nums text-[#0F172A]">{kafkaPartitions} 个</div>
              <div className="text-[10px] text-[#64748B] mt-0.5">需 ≥ 最大消费者并发</div>
            </div>
          </div>
        </div>
      </section>

      {/* Queueing Knee Curve */}
      <section id="capacity-curve" className="bg-white border border-[#E2E6EC] rounded-xl p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <div className="lg:col-span-7 overflow-x-auto subtle-scroll">
          <svg viewBox="0 0 420 220" className="w-full min-w-[330px] h-auto block" role="img" aria-label="排队论利用率和响应时间拐点曲线">
            <line x1="40" y1="16" x2="40" y2="196" stroke="#94A3B8" strokeWidth="1.2" />
            <line x1="40" y1="196" x2="400" y2="196" stroke="#94A3B8" strokeWidth="1.2" />
            <line x1="305" y1="16" x2="305" y2="196" stroke="#B45309" strokeWidth="1.2" strokeDasharray="4 4" />
            <text x="309" y="34" className="fill-[#B45309] text-[10px] font-mono">~75% 告警拐点</text>
            <polyline fill="none" stroke="#1D4ED8" strokeWidth="2.5" points={kneePts} />
            <text x="220" y="214" textAnchor="middle" className="fill-[#64748B] text-[10px]">资源利用率 (CPU / 连接池 / 磁盘 IO) →</text>
          </svg>
        </div>
        <div className="lg:col-span-5 text-xs text-[#475569] leading-relaxed space-y-2">
          <div className="text-sm font-bold text-[#0F172A]">为什么线上 CPU 不该长期跑在 85% 以上？</div>
          <p>
            根据排队论（M/M/1 模型），当系统利用率 ρ 逼近 100% 时，平均排队耗时按 <span className="font-mono text-[#0F172A]">1 / (1 − ρ)</span> 指数飙升！
            一旦出现 10% 的流量抖动或一次 GC 停顿，请求就会在队列里雪崩积压。
          </p>
          <p className="text-[#B45309]">
            真实工程惯例：常态水位控制在 40%–55%，大促压测安全水位 ≤ 75%，并留足自动扩容预热时间（HPA + 镜像预热）。
          </p>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '大促容量估算里，除了 CPU 还要防哪些隐藏瓶颈？',
            intent: '考察全链路木桶短板思维',
            answer:
              '常见五大隐形瓶颈：① 数据库连接池上限（往往比 CPU 先被打满）；② Redis 单分片大 Key 网卡打满；③ 出口 NAT 网关/短连接 TIME_WAIT 耗尽；④ 日志异步队列丢消息或磁盘写爆；⑤ 下游第三方支付/短信接口 QPS 配额限制。',
          },
          {
            q: '为什么说“用单机压测结果直接 × Pod 数”算集群总容量经常偏乐观？',
            intent: '考察非线性扩展认知',
            answer:
              '因为共享依赖（DB 主库行锁、Redis 热点分片、MQ 分区数、分布式锁）不会随着无状态 App Pod 数量线性扩容，反而可能因为更多并发连接而加速争抢劣化。',
          },
        ]}
      />
    </div>
  );
}
