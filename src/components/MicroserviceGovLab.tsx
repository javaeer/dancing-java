import { useState } from 'react';
import { Play, Plus, RotateCcw, ShieldAlert } from 'lucide-react';

type NacosMode = 'ap' | 'cp';

interface Bucket {
  id: number;
  label: string;
  count: number;
}

const INITIAL_BUCKETS: Bucket[] = [
  { id: 1, label: '0–200ms', count: 1 },
  { id: 2, label: '200–400ms', count: 0 },
  { id: 3, label: '400–600ms', count: 2 },
  { id: 4, label: '600–800ms', count: 0 },
  { id: 5, label: '800–1000ms', count: 1 },
];

export function MicroserviceGovLab() {
  const [nacosMode, setNacosMode] = useState<NacosMode>('ap');
  const [buckets, setBuckets] = useState<Bucket[]>(INITIAL_BUCKETS);
  const [threshold, setThreshold] = useState(5);
  const [nextSeq, setNextSeq] = useState(6);
  const [lastResult, setLastResult] = useState<string>('就绪：点击发送请求观察 LeapArray 滑动窗口计数与限流拒绝。');
  const [rejectedCount, setRejectedCount] = useState(0);
  const [passedCount, setPassedCount] = useState(4);

  const windowTotal = buckets.reduce((acc, b) => acc + b.count, 0);

  const sendRequests = (n: number) => {
    let passed = 0;
    let rejected = 0;
    let currentTotal = windowTotal;

    for (let i = 0; i < n; i++) {
      if (currentTotal < threshold) {
        currentTotal += 1;
        passed += 1;
      } else {
        rejected += 1;
      }
    }

    if (passed > 0) {
      setBuckets((prev) =>
        prev.map((b, idx) => (idx === prev.length - 1 ? { ...b, count: b.count + passed } : b))
      );
    }
    setPassedCount((p) => p + passed);
    setRejectedCount((r) => r + rejected);

    if (rejected === 0) {
      setLastResult(`放行 ${passed} 个请求（窗口总量 ${currentTotal} / ${threshold}）。`);
    } else {
      setLastResult(`触发限流！放行 ${passed} 个，BlockException 拒绝 ${rejected} 个（阈值 ${threshold} QPS）。`);
    }
  };

  const advanceWindow = () => {
    const startMs = (nextSeq - 1) * 200;
    const dropped = buckets[0].count;
    setBuckets((prev) => [
      ...prev.slice(1),
      { id: nextSeq, label: `${startMs}–${startMs + 200}ms`, count: 0 },
    ]);
    setNextSeq((s) => s + 1);
    setLastResult(`窗口向右滑动 200ms：丢弃最旧子桶（释放 ${dropped} 个配额），新子桶计数从 0 开始。`);
  };

  const resetWindow = () => {
    setBuckets(INITIAL_BUCKETS);
    setNextSeq(6);
    setPassedCount(4);
    setRejectedCount(0);
    setLastResult('已重置为初始 1 秒滑动窗口（5 × 200ms 子桶）。');
  };

  return (
    <div id="gov-nacos" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      {/* Hero */}
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v2 第二波 · Spring Cloud Alibaba 微服务治理
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          Nacos CP/AP 切换与 Sentinel 滑动窗口限流
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          在微服务架构 JD 中，Nacos 与 Sentinel 是出镜率最高的治理搭档。本页直观演示
          <strong> Nacos 临时/持久实例的一致性差异与长轮询刷新</strong>，以及
          <strong> Sentinel LeapArray 滑动窗口如何在毫秒级阻断突发流量</strong>。
        </p>
      </section>

      {/* Lab 1: Nacos AP/CP & Long Polling */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 注册与配置中心</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              Nacos 临时实例（AP · Distro）vs 持久化实例（CP · Raft）
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            <button
              type="button"
              onClick={() => setNacosMode('ap')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                nacosMode === 'ap' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              临时实例（AP · 默认）
            </button>
            <button
              type="button"
              onClick={() => setNacosMode('cp')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                nacosMode === 'cp' ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              持久化实例（CP · Raft）
            </button>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC] space-y-1">
              <div className="text-[#64748B]">底层一致性协议</div>
              <div className="text-sm font-mono font-bold text-[#0F172A]">
                {nacosMode === 'ap' ? 'Distro（最终一致）' : 'JRaft（强一致）'}
              </div>
            </div>
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC] space-y-1">
              <div className="text-[#64748B]">健康检查方向</div>
              <div className="text-sm font-bold text-[#0F172A]">
                {nacosMode === 'ap' ? '客户端主动心跳（默认 5s）' : '服务端主动探测（TCP/HTTP）'}
              </div>
            </div>
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC] space-y-1">
              <div className="text-[#64748B]">实例超时/宕机处理</div>
              <div className="text-sm font-bold text-[#0F172A]">
                {nacosMode === 'ap' ? '15s 标记不健康 → 30s 摘除实例' : '标记不健康但保留记录（不摘除）'}
              </div>
            </div>
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC] space-y-1">
              <div className="text-[#64748B]">网络分区时取舍</div>
              <div className={`text-sm font-bold ${nacosMode === 'ap' ? 'text-[#0F766E]' : 'text-[#1D4ED8]'}`}>
                {nacosMode === 'ap' ? '优先可用性：各节点仍可读写注册表' : '优先一致性：少数派节点拒绝写入'}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 p-5 border border-[#E2E6EC] rounded-md bg-[#FAFBFD] space-y-2.5 text-xs">
            <div className="font-mono font-semibold text-[#1D4ED8]">配置动态刷新：Long Polling 长轮询机制</div>
            <ol className="space-y-2 text-[#334155] leading-relaxed">
              <li><span className="font-mono font-bold text-[#0F172A]">1.</span> 客户端携带本地配置 MD5 发起请求，服务端默认挂起约 <strong>29.5s</strong>（非死等轮询）。</li>
              <li><span className="font-mono font-bold text-[#0F172A]">2.</span> 若期间有变更，服务端立即对比 MD5 差异并主动唤醒返回最新配置（秒级实时生效）。</li>
              <li><span className="font-mono font-bold text-[#0F172A]">3.</span> 若超时无变更则返回空，客户端再发起下一轮长轮询，大幅降低空转压力。</li>
            </ol>
          </div>
        </div>
      </section>

      {/* Lab 2: Sentinel LeapArray Sliding Window */}
      <section id="gov-sentinel" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · LeapArray 滑动时间窗口</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              1 秒窗口切分为 5 × 200ms 子桶（实时限流沙盘）
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#475569]">
              <span>QPS 阈值</span>
              <select
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
                className="px-2 py-1 rounded border border-[#E2E6EC] bg-white font-mono text-[#0F172A]"
              >
                {[3, 5, 8, 10].map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => sendRequests(1)}
              className="px-3 py-1.5 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              1 请求
            </button>
            <button
              type="button"
              onClick={() => sendRequests(4)}
              className="px-3 py-1.5 rounded-md border border-[#B91C1C] text-[#B91C1C] hover:bg-[#FEF2F2] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              突发 +4
            </button>
            <button
              type="button"
              onClick={advanceWindow}
              className="px-3 py-1.5 rounded-md border border-[#0F766E] text-[#0F766E] hover:bg-[#F0FDFA] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              推进 200ms
            </button>
            <button
              type="button"
              onClick={resetWindow}
              className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
              aria-label="重置窗口"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6 canvas-grid">
          {/* Metrics */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4">
              <div className="text-xs text-[#64748B]">当前 1 秒窗口总量</div>
              <div className={`mt-1 text-2xl font-bold font-mono tabular-nums ${windowTotal >= threshold ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                {windowTotal} / {threshold}
              </div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4">
              <div className="text-xs text-[#64748B]">累计放行请求</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F766E]">{passedCount}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4">
              <div className="text-xs text-[#64748B]">累计限流拒绝（Block）</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#B91C1C]">{rejectedCount}</div>
            </div>
          </div>

          {/* Sliding Window Sub-buckets */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <div className="grid grid-cols-5 gap-3">
              {buckets.map((b, idx) => {
                const isLatest = idx === buckets.length - 1;
                const barHeight = Math.min(100, (b.count / Math.max(threshold, 1)) * 120);
                return (
                  <div
                    key={b.id}
                    className={`rounded-md border p-3 flex flex-col items-center justify-end gap-2 min-h-[160px] ${
                      isLatest ? 'border-[#1D4ED8] bg-[#EFF6FF]/60' : 'border-[#E2E6EC] bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="text-sm font-mono font-bold text-[#0F172A] tabular-nums">{b.count}</div>
                    <div className="w-full max-w-[44px] h-20 flex items-end justify-center bg-white rounded border border-[#E2E6EC] overflow-hidden">
                      <div
                        className={`w-full transition-all duration-300 ${isLatest ? 'bg-[#1D4ED8]' : 'bg-[#64748B]'}`}
                        style={{ height: `${barHeight}%` }}
                      />
                    </div>
                    <div className="text-[10px] font-mono text-[#64748B] text-center">{b.label}</div>
                    {isLatest && <div className="text-[10px] font-semibold text-[#1D4ED8]">当前写入桶</div>}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-4 bg-white border border-[#E2E6EC] rounded-md text-xs text-[#334155]">
            <strong className="text-[#0F172A]">实时诊断：</strong>
            {lastResult}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 bg-white border border-[#E2E6EC] rounded-md space-y-1">
              <div className="font-semibold text-[#0F172A]">慢调用比例熔断</div>
              <p className="text-[#475569]">RT 超过阈值占比达到设定比例即打开熔断器，快速失败保护上游线程池。</p>
            </div>
            <div className="p-4 bg-white border border-[#E2E6EC] rounded-md space-y-1">
              <div className="font-semibold text-[#0F172A]">异常比例 / 异常数</div>
              <p className="text-[#475569]">统计窗口内异常数/比例超标触发熔断，经过熔断时长后进入半开试探恢复。</p>
            </div>
            <div className="p-4 bg-white border border-[#E2E6EC] rounded-md space-y-1">
              <div className="font-semibold text-[#0F172A]">对比固定窗口</div>
              <p className="text-[#475569]">将 1 秒细分多桶并持续滑动，彻底避免固定窗口在 0.9s + 1.1s 边界产生双倍突发流量。</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
