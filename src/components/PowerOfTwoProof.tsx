import { useMemo, useState } from 'react';
import {
  analyzeDistribution,
  toBinaryN,
  traceTableSizeFor,
} from '../lib/hashmapSim';

export function PowerOfTwoProof() {
  // Experiment 1: AND vs MOD checker
  const [testHash, setTestHash] = useState(193);
  const [testCap, setTestCap] = useState(16);

  // Experiment 2: Non-power-of-two blind spot distribution
  const [distCap, setDistCap] = useState(15);
  const report = useMemo(() => analyzeDistribution(distCap, 256), [distCap]);

  // Experiment 3: tableSizeFor(cap) interactive bit smearing
  const [rawInputCap, setRawInputCap] = useState(19);
  const sizeTrace = useMemo(() => traceTableSizeFor(rawInputCap), [rawInputCap]);

  const isTestPow2 = (testCap & (testCap - 1)) === 0;
  const modRes = ((testHash % testCap) + testCap) % testCap;
  const andRes = testHash & (testCap - 1);
  const match = modRes === andRes;

  return (
    <section
      id="power-of-two"
      className="max-w-[1320px] mx-auto px-6 py-16 border-b border-[#E2E6EC]"
    >
      <div className="max-w-3xl mb-10">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          04. 核心追问：为什么容量一定是 2 的幂？
        </div>
        <h2 className="text-[clamp(1.6rem,2.5vw,2.2rem)] font-bold tracking-tight text-[#0F172A] [text-wrap:balance]">
          四个可交互的数学验证，彻底看懂 2 的幂次约束
        </h2>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569]">
          HashMap 的容量（<span className="font-mono text-[#0F172A]">16, 32, 64, ...</span>）并非偶然约定，
          它同时支撑了<strong>极速位运算寻址</strong>、<strong>零浪费均匀散列</strong>与<strong>单比特扩容拆分</strong>三大底层设计。
        </p>
      </div>

      {/* Proof Grid: 2 balanced columns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Proof 1: (n - 1) & hash === hash % n */}
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 flex flex-col">
          <div className="text-xs font-medium text-[#1D4ED8] mb-1">论证 1 · 位运算替代取模</div>
          <h3 className="text-base font-semibold text-[#0F172A]">
            仅当 n = 2ᵏ 时，hash &amp; (n - 1) 才恒等于 hash % n
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-[#475569]">
            CPU 执行按位与（AND）只需 1 个时钟周期，而整数除法取模（%）慢数倍至数十倍。
            当 n 是 2 的幂时，<span className="font-mono">n - 1</span> 的二进制恰为全 1（如 <span className="font-mono">15 = 0b1111</span>），天然等价于对低 k 位取模。
          </p>

          <div className="mt-5 pt-4 border-t border-[#E2E6EC] space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <label htmlFor="proof-hash" className="text-[#475569]">
                    测试哈希值 h
                  </label>
                  <span className="font-mono font-semibold tabular-nums">{testHash}</span>
                </div>
                <input
                  id="proof-hash"
                  type="range"
                  min={0}
                  max={511}
                  value={testHash}
                  onChange={(e) => setTestHash(Number(e.target.value))}
                  className="w-full accent-[#1D4ED8] cursor-pointer"
                />
              </div>
              <div>
                <div className="text-xs text-[#475569] mb-1">切换容量 n</div>
                <div className="flex gap-1.5 flex-wrap">
                  {[8, 10, 15, 16, 20, 32].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setTestCap(c)}
                      className={`px-2 py-1 rounded border text-xs font-mono cursor-pointer transition-colors ${
                        testCap === c
                          ? 'bg-[#0F172A] border-[#0F172A] text-white'
                          : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155] hover:bg-white'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="p-4 rounded bg-[#F8FAFC] border border-[#E2E6EC] font-mono text-xs tabular-nums space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#64748B]">hash = {testHash}</span>
                <span>0b{toBinaryN(testHash, 9)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">n - 1 = {testCap - 1}</span>
                <span className={isTestPow2 ? 'text-[#0F766E] font-semibold' : 'text-[#B91C1C] font-semibold'}>
                  0b{toBinaryN(testCap - 1, 9)} {isTestPow2 ? '(全 1 连续)' : '(存在 0 缺口)'}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E2E6EC] flex items-center justify-between">
                <span>
                  h % {testCap} = <strong className="text-[#0F172A]">{modRes}</strong>
                </span>
                <span>
                  h &amp; {testCap - 1} = <strong className="text-[#1D4ED8]">{andRes}</strong>
                </span>
                <span
                  className={`font-sans font-semibold ${
                    match ? 'text-[#0F766E]' : 'text-[#B91C1C]'
                  }`}
                >
                  {match ? (isTestPow2 ? '恒相等' : '碰巧相等') : '结果不一致'}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Proof 2: Dead Buckets / Bitmask Blind Spots */}
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 flex flex-col">
          <div className="text-xs font-medium text-[#B91C1C] mb-1">论证 2 · 避免致命的桶浪费</div>
          <h3 className="text-base font-semibold text-[#0F172A]">
            非 2 的幂会导致部分桶永远不可达（命中率为 0）
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-[#475569]">
            若强行设容量为 <span className="font-mono">15</span>，掩码 <span className="font-mono">14 = 0b1110</span> 末位恒为 0——按位与后<strong>所有奇数下标桶永远无法写入</strong>，直接浪费近一半内存并使冲突翻倍。
          </p>

          <div className="mt-5 pt-4 border-t border-[#E2E6EC] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs text-[#64748B]">试选容量 n：</span>
                {[10, 12, 14, 15, 16].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setDistCap(c)}
                    className={`px-2.5 py-1 rounded border text-xs font-mono font-semibold cursor-pointer transition-colors ${
                      distCap === c
                        ? c === 16
                          ? 'bg-[#0F766E] border-[#0F766E] text-white'
                          : 'bg-[#B91C1C] border-[#B91C1C] text-white'
                        : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155] hover:bg-white'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className="text-xs font-mono text-[#475569] tabular-nums">
                掩码 0b{report.maskBinary}
              </div>
            </div>

            {/* Live bar histogram over 256 real keys */}
            <div className="pt-2">
              <div
                className="grid gap-1.5 items-end h-[128px] px-2 pb-1 border-b border-[#CBD5E1]"
                style={{ gridTemplateColumns: `repeat(${distCap}, minmax(0, 1fr))` }}
              >
                {report.counts.map((cnt, idx) => {
                  const pct = report.maxHit > 0 ? Math.round((cnt / report.maxHit) * 100) : 0;
                  const isDead = cnt === 0;
                  return (
                    <div key={idx} className="flex flex-col items-center justify-end h-full">
                      {!isDead && (
                        <span className="text-[9px] font-mono text-[#64748B] tabular-nums mb-0.5">
                          {cnt}
                        </span>
                      )}
                      <div
                        className={`w-full rounded-t-[2px] transition-all duration-300 ${
                          isDead
                            ? 'h-1.5 bg-[#FCA5A5]'
                            : report.isPowerOfTwo
                              ? 'bg-[#0F766E]'
                              : 'bg-[#1D4ED8]'
                        }`}
                        style={isDead ? undefined : { height: `${Math.max(8, pct)}%` }}
                        title={`桶 [${idx}]: 命中 ${cnt} 次`}
                      />
                    </div>
                  );
                })}
              </div>
              <div
                className="grid gap-1.5 px-2 pt-1 text-center font-mono text-[9.5px] tabular-nums"
                style={{ gridTemplateColumns: `repeat(${distCap}, minmax(0, 1fr))` }}
              >
                {report.counts.map((cnt, idx) => (
                  <span
                    key={idx}
                    className={cnt === 0 ? 'text-[#B91C1C] font-bold' : 'text-[#64748B]'}
                  >
                    {idx}
                  </span>
                ))}
              </div>
            </div>

            <div className="text-xs leading-relaxed text-[#334155] bg-[#F8FAFC] border border-[#E2E6EC] rounded p-3">
              256 个测试键实测结果：可用桶{' '}
              <strong className="font-mono tabular-nums">
                {report.usedBuckets} / {report.capacity}
              </strong>
              {report.deadBuckets.length > 0 ? (
                <span className="text-[#B91C1C]">
                  ，共 <strong>{report.deadBuckets.length} 个桶完全废置（命中 0 次）</strong>：
                  下标 <span className="font-mono">[{report.deadBuckets.join(', ')}]</span>。
                </span>
              ) : (
                <span className="text-[#0F766E]">
                  ，全部桶均均匀参与散列，<strong>零死桶浪费</strong>。
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Proof 3: Single-bit扩容掩码演变 */}
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6">
          <div className="text-xs font-medium text-[#0F766E] mb-1">论证 3 · 极速扩容迁移</div>
          <h3 className="text-base font-semibold text-[#0F172A]">
            翻倍扩容时，新旧掩码只差 1 个最高位比特
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-[#475569]">
            正因为每次按 2 倍扩张，新掩码比旧掩码恰好向左多出一位 <span className="font-mono">1</span>。
            旧桶里的元素只需测试这一位是 <span className="font-mono">0</span> 还是 <span className="font-mono">1</span>，即可立刻确定新位置。
          </p>

          <div className="mt-5 p-4 rounded bg-[#F8FAFC] border border-[#E2E6EC] font-mono text-xs tabular-nums space-y-3 overflow-x-auto">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#64748B] shrink-0">旧容量 n = 16</span>
              <div className="flex items-center gap-1">
                {['0', '0', '0', '1', '0', '0', '0', '0'].map((b, i) => (
                  <span
                    key={i}
                    className={`w-6 h-6 rounded-[3px] flex items-center justify-center border ${
                      b === '1'
                        ? 'bg-[#0F172A] border-[#0F172A] text-white font-bold'
                        : 'bg-white border-[#CBD5E1] text-[#64748B]'
                    }`}
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-[#1D4ED8] shrink-0 font-semibold">旧掩码 n - 1 = 15</span>
              <div className="flex items-center gap-1">
                {['0', '0', '0', '0', '1', '1', '1', '1'].map((b, i) => (
                  <span
                    key={i}
                    className={`w-6 h-6 rounded-[3px] flex items-center justify-center border ${
                      b === '1'
                        ? 'bg-[#EFF6FF] border-[#3B82F6] text-[#1D4ED8] font-bold'
                        : 'bg-white border-[#E2E6EC] text-[#94A3B8]'
                    }`}
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between gap-4 pt-2 border-t border-dashed border-[#CBD5E1]">
              <span className="text-[#0F766E] shrink-0 font-semibold">新掩码 2n - 1 = 31</span>
              <div className="flex items-center gap-1">
                {['0', '0', '0', '1', '1', '1', '1', '1'].map((b, i) => (
                  <span
                    key={i}
                    className={`w-6 h-6 rounded-[3px] flex items-center justify-center border ${
                      i === 3
                        ? 'bg-[#0F766E] border-[#0F766E] text-white font-bold'
                        : b === '1'
                          ? 'bg-[#EFF6FF] border-[#3B82F6] text-[#1D4ED8] font-bold'
                          : 'bg-white border-[#E2E6EC] text-[#94A3B8]'
                    }`}
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>
            <div className="font-sans text-[11.5px] text-[#475569] leading-relaxed pt-1">
              新增的比特位恰好等于 <span className="font-mono font-semibold text-[#0F766E]">oldCap (16 = 0b10000)</span>：
              <br />• 若 <span className="font-mono">(hash &amp; 16) == 0</span> → 新下标保持为 <span className="font-mono">j</span>
              <br />• 若 <span className="font-mono">(hash &amp; 16) != 0</span> → 新下标精确等于 <span className="font-mono">j + 16</span>
            </div>
          </div>
        </div>

        {/* Proof 4: tableSizeFor(cap) interactive bit smearing */}
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6">
          <div className="text-xs font-medium text-[#B45309] mb-1">论证 4 · 源码级兜底保障</div>
          <h3 className="text-base font-semibold text-[#0F172A]">
            tableSizeFor(cap)：如何将任意正整数向上取整为 2 的幂？
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-[#475569]">
            即使你在构造函数里传入 <span className="font-mono">new HashMap&lt;&gt;(19)</span>，HashMap 也会通过 5 次右移按位或把最高位右侧的所有位全部填成 <span className="font-mono">1</span>，最后加 1 得到 <span className="font-mono">32</span>。
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label htmlFor="cap-input" className="text-xs text-[#475569]">
              输入期望容量 cap：
            </label>
            <input
              id="cap-input"
              type="number"
              min={1}
              max={65536}
              value={rawInputCap}
              onChange={(e) => {
                const v = Math.max(1, Math.min(65536, parseInt(e.target.value || '1', 10)));
                setRawInputCap(v);
              }}
              className="w-24 h-8 px-2.5 rounded border border-[#CBD5E1] font-mono text-sm text-[#0F172A] tabular-nums focus:outline-none focus:border-[#1D4ED8]"
            />
            <span className="text-xs font-mono text-[#0F766E] font-semibold tabular-nums">
              → 实际容量 {sizeTrace.result}
            </span>
          </div>

          <div className="mt-4 space-y-1.5 font-mono text-[11.5px] tabular-nums">
            {sizeTrace.steps.map((s, idx) => {
              const displayWidth = Math.max(8, Math.ceil(Math.log2(Math.max(sizeTrace.result, 2))) + 2);
              const bin = toBinaryN(s.after, Math.min(16, displayWidth));
              const isFinal = idx === sizeTrace.steps.length - 1;
              return (
                <div
                  key={idx}
                  className={`flex items-center justify-between gap-2 px-3 py-1.5 rounded border ${
                    isFinal
                      ? 'bg-[#F0FDFA] border-[#5EEAD4] text-[#115E59] font-semibold'
                      : 'bg-[#F8FAFC] border-[#E2E6EC] text-[#334155]'
                  }`}
                >
                  <span className="truncate">{s.expression}</span>
                  <span className="shrink-0">
                    <span className="text-[#94A3B8] mr-2">0b{bin}</span>
                    <span>{s.after}</span>
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-2.5 text-[11.5px] text-[#64748B]">
            为什么要先减 1？防止当传入值恰好已是 2 的幂（如 16）时，被错误翻倍返回 32。
          </p>
        </div>
      </div>
    </section>
  );
}
