import { useState } from 'react';
import { Calculator } from 'lucide-react';

export function CapacityPlannerLab() {
  const [targetQps, setTargetQps] = useState(5000);
  const [avgRtMs, setAvgRtMs] = useState(80);
  const [singlePodQps, setSinglePodQps] = useState(600);
  const [safetyFactor, setSafetyFactor] = useState(1.5);
  const [dbWriteRatio, setDbWriteRatio] = useState(0.25);

  // Little's Law: L = lambda * W
  const inFlightConcurrency = Math.round(targetQps * (avgRtMs / 1000));
  const rawPods = Math.ceil((targetQps * safetyFactor) / singlePodQps);
  const podReplicas = Math.max(2, rawPods); // HA baseline >= 2
  const threadsPerPod = Math.max(16, Math.ceil((inFlightConcurrency * safetyFactor) / podReplicas));
  const estimatedDbTps = Math.round(targetQps * dbWriteRatio);
  const mysqlShards = Math.max(1, Math.ceil(estimatedDbTps / 1500));
  const kafkaPartitions = Math.max(3, Math.ceil((targetQps * safetyFactor) / 800));

  return (
    <div id="capacity-calc" className="max-w-[1320px] mx-auto px-6 py-12 space-y-10">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v3 专家第三波 · 容量评估方法论（Little's Law）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          从业务峰值 QPS 反推线程池、Pod 副本与分库数
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          拒绝拍脑袋定机器！基于排队论黄金公式 <strong className="font-mono text-[#0F172A]">L = λ × W</strong>（并发在途数 = 吞吐率 × 平均响应时间），
          实时估算高可用冗余下的全栈容量规格。
        </p>
      </section>

      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex items-center gap-2 text-sm font-bold text-[#0F172A]">
          <Calculator className="w-4 h-4 text-[#1D4ED8]" />
          输入目标流量参数（拖动实时计算）
        </div>

        <div className="p-6 space-y-8 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 bg-white border border-[#E2E6EC] rounded-lg p-5 text-xs">
            <label className="space-y-2">
              <div className="flex justify-between">
                <span className="text-[#475569]">目标峰值 QPS（λ）</span>
                <span className="font-mono font-bold text-[#1D4ED8]">{targetQps.toLocaleString()} / s</span>
              </div>
              <input
                type="range"
                min={500}
                max={30000}
                step={500}
                value={targetQps}
                onChange={(e) => setTargetQps(Number(e.target.value))}
                className="w-full accent-[#1D4ED8]"
              />
            </label>

            <label className="space-y-2">
              <div className="flex justify-between">
                <span className="text-[#475569]">平均响应时间 RT（W）</span>
                <span className="font-mono font-bold text-[#1D4ED8]">{avgRtMs} ms</span>
              </div>
              <input
                type="range"
                min={10}
                max={500}
                step={10}
                value={avgRtMs}
                onChange={(e) => setAvgRtMs(Number(e.target.value))}
                className="w-full accent-[#1D4ED8]"
              />
            </label>

            <label className="space-y-2">
              <div className="flex justify-between">
                <span className="text-[#475569]">压测单 Pod 舒适 QPS</span>
                <span className="font-mono font-bold text-[#0F172A]">{singlePodQps} / s</span>
              </div>
              <input
                type="range"
                min={200}
                max={2000}
                step={100}
                value={singlePodQps}
                onChange={(e) => setSinglePodQps(Number(e.target.value))}
                className="w-full accent-[#0F766E]"
              />
            </label>

            <label className="space-y-2">
              <div className="flex justify-between">
                <span className="text-[#475569]">DB 写请求占比</span>
                <span className="font-mono font-bold text-[#B45309]">{Math.round(dbWriteRatio * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.05}
                max={0.8}
                step={0.05}
                value={dbWriteRatio}
                onChange={(e) => setDbWriteRatio(Number(e.target.value))}
                className="w-full accent-[#B45309]"
              />
            </label>

            <div className="space-y-2">
              <div className="text-[#475569]">高可用冗余系数（防单机故障）</div>
              <div className="flex items-center gap-2">
                {[1.2, 1.5, 2.0].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setSafetyFactor(f)}
                    className={`px-3 py-1 rounded border font-mono cursor-pointer ${
                      safetyFactor === f ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-bold' : 'border-[#E2E6EC] text-[#475569]'
                    }`}
                  >
                    {f.toFixed(1)}×
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-xs">
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
              <div className="text-[#64748B]">集群在途并发 L = λ×W</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1D4ED8]">
                {inFlightConcurrency.toLocaleString()}
              </div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
              <div className="text-[#64748B]">建议 Pod 副本数</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F766E]">
                {podReplicas} 台
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">含最低双活底线</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
              <div className="text-[#64748B]">单 Pod 业务线程估算</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
                ~{threadsPerPod}
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">需以压测 CPU/RT 校准</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
              <div className="text-[#64748B]">MySQL 写主库分片估算</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#B45309]">
                {mysqlShards} 库
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">写 TPS ≈ {estimatedDbTps}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
              <div className="text-[#64748B]">建议 Kafka 分区下限</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1D4ED8]">
                {kafkaPartitions} 个
              </div>
              <div className="text-[11px] text-[#64748B] mt-0.5">保障消费者并行度</div>
            </div>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-md p-4 text-xs text-[#475569] leading-relaxed">
            <strong className="text-[#0F172A]">工程纪律提醒：</strong>
            公式估算仅用于架构设计与首轮资源申领，真实上线前必须以 <strong>全链路压测（如 1.5× 峰值流量）</strong> 的 P99 RT、GC 停顿与 DB CPU 水位为准进行最终定容。
          </div>
        </div>
      </section>
    </div>
  );
}
