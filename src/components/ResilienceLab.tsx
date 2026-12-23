import { useState } from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';

export function ResilienceLab() {
  const [bulkheadOn, setBulkheadOn] = useState(true);
  const [recSlow, setRecSlow] = useState(true);
  const [currentRtMs, setCurrentRtMs] = useState(120);
  const [cpuPct, setCpuPct] = useState(72);

  // BBR intuition: dynamic capacity = maxPass * (minRT / currentRT)
  const minRtMs = 20;
  const maxPassQps = 1000;
  const bbrLimit = Math.max(120, Math.round(maxPassQps * Math.min(1, (minRtMs * 2) / currentRtMs)));
  const staticLimit = 600;
  const bbrRejecting = cpuPct >= 80 && currentRtMs > 80;

  return (
    <div id="ha-bulkhead" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v3 专家第二波 · 过载保护与故障隔离
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          舱壁隔离（Bulkhead）与 BBR 自适应过载保护
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          大厂线上最常见的惨剧不是主链路自己挂了，而是<strong>边缘弱依赖（如推荐、埋点）变慢拖垮了全局线程池</strong>；
          同时固定 QPS 阈值往往「快时浪费容量、慢时照样被打死」，这正是自适应限流（BBR）的价值。
        </p>
      </section>

      {/* Lab 1: Bulkhead */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 舱壁模式防级联雪崩</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              推荐服务抖动（RT 飙升至 3000ms）对核心下单的影响
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setBulkheadOn((v) => !v)}
              className={`px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer ${
                bulkheadOn ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]' : 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
              }`}
            >
              {bulkheadOn ? '已启用独立线程池舱壁隔离' : '未隔离（共享全局线程池）'}
            </button>
            <button
              type="button"
              onClick={() => setRecSlow((v) => !v)}
              className="px-3 py-1.5 rounded-md border border-[#E2E6EC] bg-white text-xs font-semibold text-[#334155] cursor-pointer"
            >
              {recSlow ? '故障中：推荐服务 3s 超时' : '恢复：推荐服务正常 20ms'}
            </button>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4 canvas-grid">
          <div
            className={`rounded-lg border-2 p-5 space-y-2 ${
              !bulkheadOn && recSlow ? 'bg-[#FEF2F2] border-[#B91C1C]' : 'bg-[#F0FDFA] border-[#0F766E]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-[#0F172A]">核心链路：创建订单（Order）</span>
              {!bulkheadOn && recSlow ? (
                <AlertTriangle className="w-4 h-4 text-[#B91C1C]" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
              )}
            </div>
            <div className="text-xs font-mono font-bold text-[#0F172A]">
              {!bulkheadOn && recSlow
                ? '可用线程：0 / 100（全被推荐请求占满 → 全站雪崩！）'
                : bulkheadOn
                  ? '独立池：78 / 80 可用（下单成功率 99.99%）'
                  : '共享池：85 / 100 可用（正常）'}
            </div>
          </div>

          <div
            className={`rounded-lg border-2 p-5 space-y-2 ${
              recSlow ? 'bg-[#FFFBEB] border-[#FDE68A]' : 'bg-white border-[#E2E6EC]'
            }`}
          >
            <div className="text-sm font-bold text-[#0F172A]">边缘弱依赖：猜你喜欢（Recommend）</div>
            <div className="text-xs font-mono font-bold text-[#B45309]">
              {recSlow
                ? bulkheadOn
                  ? '独立小池：20 / 20 占满（自动快速失败兜底热榜，不外溢！）'
                  : '无隔离：正在疯抢全局池直至耗尽所有 100 个线程！'
                : '正常运行（RT 20ms）'}
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: BBR Adaptive Overload Protection */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · 静态 QPS 限流 vs BBR 自适应过载保护</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            拖动下游 RT 与 CPU 水位，对比动态准入阈值（Little's Law）
          </h2>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
            <label className="space-y-2">
              <div className="flex justify-between">
                <span className="text-[#475569]">当前平均响应时间 RT</span>
                <span className="font-mono font-bold text-[#0F172A]">{currentRtMs} ms</span>
              </div>
              <input
                type="range"
                min={20}
                max={300}
                step={10}
                value={currentRtMs}
                onChange={(e) => setCurrentRtMs(Number(e.target.value))}
                className="w-full accent-[#1D4ED8]"
              />
            </label>

            <label className="space-y-2">
              <div className="flex justify-between">
                <span className="text-[#475569]">当前容器 CPU 利用率</span>
                <span className="font-mono font-bold text-[#0F172A]">{cpuPct}%</span>
              </div>
              <input
                type="range"
                min={20}
                max={98}
                step={2}
                value={cpuPct}
                onChange={(e) => setCpuPct(Number(e.target.value))}
                className="w-full accent-[#B45309]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC]">
              <div className="text-[#64748B]">静态 QPS 阈值（死值）</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#64748B]">{staticLimit} QPS</div>
              <div className="mt-1 text-[11px] text-[#64748B]">
                {currentRtMs <= 40 ? 'RT 很快时白白拒流浪费 40% 算力' : currentRtMs >= 150 ? 'RT 变慢后 600 QPS 仍会压垮机器！' : '凑巧接近合理值'}
              </div>
            </div>
            <div className="p-4 border border-[#1D4ED8]/40 rounded-md bg-[#EFF6FF]/60">
              <div className="text-[#1D4ED8] font-medium">BBR 自适应动态并发上限</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1D4ED8]">{bbrLimit} QPS</div>
              <div className="mt-1 text-[11px] text-[#334155]">公式近似：maxPass × minRT / currentRT</div>
            </div>
            <div
              className={`p-4 border rounded-md ${
                bbrRejecting ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]' : 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
              }`}
            >
              <div className="font-medium">系统自适应保护状态</div>
              <div className="mt-1 text-sm font-bold">
                {bbrRejecting ? '触发自适应 shed 丢载保护（稳住 CPU）' : '算力健康，全量动态放行'}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
