import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { FollowUpPanel } from './lab/LabKit';

type GcMode = 'normal' | 'bug' | 'satb' | 'incremental';

const GC_MODES: Array<{ id: GcMode; label: string; desc: string }> = [
  {
    id: 'bug',
    label: '并发修改漏标事故',
    desc: '无写屏障保护：黑色 A 新连白色 C，同时灰色 B 断开 C → C 保持白色被误删！',
  },
  {
    id: 'satb',
    label: 'G1：SATB 原始快照',
    desc: '破除条件 2（删除 B→C 时记录 C 到 SATB 队列，确保本轮不漏标 C）。',
  },
  {
    id: 'incremental',
    label: 'CMS：增量更新',
    desc: '破除条件 1（插入 A→C 时将黑色 A 重新退回灰色，Remark 阶段重新扫描）。',
  },
  {
    id: 'normal',
    label: '无并发正常流程',
    desc: '标准三色标记：GC Roots → 灰色推进 → 全部存活对象染黑 → 安全清除白色。',
  },
];

export function JvmGcTriColorLab() {
  const [mode, setMode] = useState<GcMode>('bug');
  const [step, setStep] = useState(3);
  const [heapGb, setHeapGb] = useState(32);

  const nodeColor = (node: 'A' | 'B' | 'C'): 'white' | 'gray' | 'black' => {
    if (step === 0) return 'white';
    if (step === 1) {
      if (node === 'A') return 'black';
      if (node === 'B') return 'gray';
      return 'white';
    }
    if (mode === 'normal') {
      if (node === 'A') return 'black';
      if (node === 'B') return step >= 2 ? 'black' : 'gray';
      return step >= 3 ? 'black' : 'gray';
    }
    if (mode === 'bug') {
      if (node === 'A' || node === 'B') return step >= 3 ? 'black' : 'gray';
      return 'white'; // C stays white -> mistakenly swept!
    }
    if (mode === 'satb') {
      if (node === 'A') return 'black';
      if (node === 'B') return step >= 3 ? 'black' : 'gray';
      return step >= 2 ? 'gray' : 'white'; // Write barrier saves C as gray -> black
    }
    // incremental update
    if (node === 'A') return step === 2 ? 'gray' : 'black'; // A demoted back to gray then rescanned!
    if (node === 'B') return 'black';
    return step >= 3 ? 'black' : 'white';
  };

  const colorStyle = (c: 'white' | 'gray' | 'black') => {
    if (c === 'black') return { fill: '#0F172A', stroke: '#0F172A', text: '#FFFFFF', label: '黑 (已扫完)' };
    if (c === 'gray') return { fill: '#E2E8F0', stroke: '#475569', text: '#0F172A', label: '灰 (待扫子引用)' };
    return { fill: '#FFFFFF', stroke: '#B91C1C', text: '#991B1B', label: '白 (待回收!)' };
  };

  const hasAC = mode !== 'normal' && step >= 2;
  const hasBC = mode === 'normal' || step < 2;
  const missedC = mode === 'bug' && step === 3;
  const savedC = (mode === 'satb' || mode === 'incremental') && step === 3;

  const stepDesc = (() => {
    if (step === 0) return '1. 初始状态：除 GC Roots 外所有堆对象 A、B、C 均标记为白色（未访问）。';
    if (step === 1) return '2. 并发标记推进中：A 及其直属引用已扫描完变为黑色，B 处于灰色（尚待扫描它的子引用 C）。';
    if (step === 2) {
      if (mode === 'normal') return '3. 正常扫描：灰色 B 访问到 C，将 C 推进灰色队列，自身变为黑色。';
      if (mode === 'bug') return '3. 并发修改发生！业务线程同时执行 A.c = C（黑连白）与 B.c = null（灰断白）。';
      if (mode === 'satb') return '3. G1 写屏障生效：拦截到 B.c = null 删除动作，立即把旧引用 C 压入 SATB 栈（标记为灰色）！';
      return '3. CMS 写屏障生效：拦截到 A.c = C 新增动作，将已变黑的 A 退回灰色，等待 Remark 重新扫描！';
    }
    if (mode === 'bug') return '4. 致命漏标！B 已无可扫子引用变黑，而黑色 A 不会被重新扫描。最终存活对象 C 仍是白色，被 GC 错误回收导致空指针/崩溃！';
    if (mode === 'normal') return '4. 标记结束：全部可达对象 A、B、C 均为黑色，安全回收其余不可达白色垃圾。';
    return '4. Remark 修正完成！存活对象 C 被成功保住（绝无漏标），业务线程安全继续运行。';
  })();

  const cStyle = colorStyle(nodeColor('C'));
  const aStyle = colorStyle(nodeColor('A'));
  const bStyle = colorStyle(nodeColor('B'));

  return (
    <div className="max-w-[1320px] mx-auto px-6">
      <section id="gc-tricolor" className="pt-10 pb-16 border-b border-[#E2E6EC]">
        <div className="max-w-3xl mb-8">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            01. 并发标记核心难点：三色标记漏标与写屏障
          </div>
          <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
            JVM G1 / ZGC 三色标记算法与漏标修复
          </h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
            现代收集器（CMS / G1 / ZGC）为了大幅缩短 STW 停顿，允许标记阶段与业务线程并发执行。
            一旦出现<strong>「黑色插入白色」且「灰色断开白色」</strong>两个条件同时成立，就会把存活对象当成垃圾误删。
          </p>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/70 rounded-md flex-wrap">
              {GC_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMode(m.id);
                    setStep(m.id === 'bug' ? 3 : 2);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                    mode === m.id
                      ? m.id === 'bug'
                        ? 'bg-white text-[#B91C1C] shadow-xs'
                        : 'bg-white text-[#0F172A] shadow-xs'
                      : 'text-[#475569]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                disabled={step === 0}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white disabled:opacity-40 cursor-pointer"
                aria-label="上一步"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(3, s + 1))}
                disabled={step >= 3}
                className="px-3 py-1.5 rounded bg-[#1D4ED8] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                下一步
              </button>
              <button
                type="button"
                onClick={() => setStep(0)}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white cursor-pointer"
                aria-label="重置"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="px-5 py-3.5 border-b border-[#E2E6EC] text-xs text-[#334155] flex items-center gap-2">
            {missedC && <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0" />}
            {savedC && <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />}
            <span>{stepDesc}</span>
          </div>

          <div className="p-6 canvas-grid overflow-x-auto subtle-scroll">
            <div className="min-w-[680px] flex justify-center">
              <svg width="760" height="220" viewBox="0 0 760 220" role="img" aria-label="JVM 三色标记对象引用图">
                {/* GC Roots */}
                <rect x="24" y="84" width="108" height="52" rx="6" fill="#1D4ED8" />
                <text x="78" y="114" textAnchor="middle" fontSize="12" fontWeight="600" fill="#FFFFFF" fontFamily="IBM Plex Mono, monospace">
                  GC Roots
                </text>

                {/* Edges */}
                <line x1="132" y1="110" x2="222" y2="110" stroke="#1D4ED8" strokeWidth="2" />
                <polygon points="220,105 228,110 220,115" fill="#1D4ED8" />

                <line x1="308" y1="110" x2="402" y2="110" stroke="#475569" strokeWidth="2" />
                <polygon points="400,105 408,110 400,115" fill="#475569" />

                {/* B -> C edge */}
                {hasBC ? (
                  <>
                    <line x1="488" y1="110" x2="584" y2="110" stroke="#475569" strokeWidth="2" />
                    <polygon points="582,105 590,110 582,115" fill="#475569" />
                  </>
                ) : (
                  <g>
                    <line x1="488" y1="110" x2="584" y2="110" stroke="#B91C1C" strokeWidth="1.6" strokeDasharray="5 4" />
                    <text x="536" y="100" textAnchor="middle" fontSize="10" fontWeight="600" fill="#B91C1C">
                      已断开 (B.c=null)
                    </text>
                  </g>
                )}

                {/* A -> C newly inserted curve */}
                {hasAC && (
                  <g>
                    <path
                      d="M 278 72 C 360 18, 520 18, 616 72"
                      fill="none"
                      stroke={mode === 'incremental' ? '#0F766E' : '#B91C1C'}
                      strokeWidth="2.2"
                      className="animate-flow-line"
                    />
                    <polygon
                      points="612,75 621,76 617,67"
                      fill={mode === 'incremental' ? '#0F766E' : '#B91C1C'}
                    />
                    <text
                      x="448"
                      y="32"
                      textAnchor="middle"
                      fontSize="10.5"
                      fontWeight="600"
                      fill={mode === 'incremental' ? '#0F766E' : '#B91C1C'}
                    >
                      新增引用 A.c = C（黑连白）
                    </text>
                  </g>
                )}

                {/* Node A */}
                <g transform="translate(268, 110)">
                  <circle r="38" fill={aStyle.fill} stroke={aStyle.stroke} strokeWidth="2" />
                  <text textAnchor="middle" y="-2" fontSize="16" fontWeight="700" fontFamily="IBM Plex Mono, monospace" fill={aStyle.text}>A</text>
                  <text textAnchor="middle" y="16" fontSize="9.5" fill={aStyle.text}>{aStyle.label}</text>
                </g>

                {/* Node B */}
                <g transform="translate(448, 110)">
                  <circle r="38" fill={bStyle.fill} stroke={bStyle.stroke} strokeWidth="2" />
                  <text textAnchor="middle" y="-2" fontSize="16" fontWeight="700" fontFamily="IBM Plex Mono, monospace" fill={bStyle.text}>B</text>
                  <text textAnchor="middle" y="16" fontSize="9.5" fill={bStyle.text}>{bStyle.label}</text>
                </g>

                {/* Node C */}
                <g transform="translate(630, 110)">
                  <circle
                    r="38"
                    fill={cStyle.fill}
                    stroke={missedC ? '#B91C1C' : cStyle.stroke}
                    strokeWidth={missedC ? 3 : 2}
                    strokeDasharray={missedC ? '6 3' : undefined}
                  />
                  <text textAnchor="middle" y="-2" fontSize="16" fontWeight="700" fontFamily="IBM Plex Mono, monospace" fill={cStyle.text}>C</text>
                  <text textAnchor="middle" y="16" fontSize="9.5" fill={cStyle.text}>
                    {missedC ? '误删风险!' : savedC ? '已保住 ✓' : cStyle.label}
                  </text>
                </g>

                {mode === 'satb' && step >= 2 && (
                  <rect x="460" y="166" width="220" height="32" rx="5" fill="#F0FDFA" stroke="#5EEAD4" />
                )}
                {mode === 'satb' && step >= 2 && (
                  <text x="570" y="186" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#0F766E" fontFamily="IBM Plex Mono, monospace">
                    SATB 栈记录旧引用: [ C ]
                  </text>
                )}
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison Matrix: CMS vs G1 vs ZGC */}
      <section className="py-14">
        <div className="max-w-2xl mb-6">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            02. 主流并发收集器横向对比
          </div>
          <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
            CMS vs G1 vs ZGC 核心防漏标机制与停顿目标
          </h2>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-[#64748B]">
                  <th className="py-3 px-4 font-medium">收集器</th>
                  <th className="py-3 px-4 font-medium">核心算法</th>
                  <th className="py-3 px-4 font-medium">防漏标策略</th>
                  <th className="py-3 px-4 font-medium">STW 停顿目标</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC] text-[#334155]">
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#0F172A]">CMS（JDK 14 移除）</td>
                  <td className="py-3 px-4">标记-清除（有内存碎片）</td>
                  <td className="py-3 px-4">增量更新（写屏障记录新增引用）</td>
                  <td className="py-3 px-4">数十 ~ 数百 ms</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#1D4ED8]">G1（JDK 9+ 默认）</td>
                  <td className="py-3 px-4">Region 分区 + 标记-整理</td>
                  <td className="py-3 px-4">SATB 原始快照（写屏障记录删除引用）</td>
                  <td className="py-3 px-4">可控目标（默认 200ms）</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#0F766E]">ZGC（JDK 15+ 生产可用）</td>
                  <td className="py-3 px-4">染色指针 + 并发整理</td>
                  <td className="py-3 px-4">读屏障（Load Barrier）动态自愈</td>
                  <td className="py-3 px-4 font-mono font-semibold">&lt; 1ms（与堆大小无关）</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Interactive Heap Size vs STW Pause Estimator */}
        <div className="mt-8 bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 03 · 堆大小扩展下的停顿曲线估算（示意对比）</div>
              <h3 className="text-base font-bold text-[#0F172A] mt-0.5">为什么大内存（≥32GB）微服务越来越多转向 Generational ZGC？</h3>
            </div>
            <label className="flex items-center gap-3 bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg px-3 py-2 text-xs">
              <span className="font-semibold text-[#0F172A]">JVM 堆内存</span>
              <input type="range" min={4} max={256} step={4} value={heapGb} onChange={(e) => setHeapGb(Number(e.target.value))} className="w-28 accent-[#1D4ED8]" />
              <span className="font-mono font-bold text-[#1D4ED8] w-14 text-right">{heapGb} GB</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            {[
              { name: 'Parallel GC', ms: Math.round(18 + heapGb * 4.5), color: '#B91C1C', note: '吞吐最高但 STW 随堆线性暴涨' },
              { name: 'G1 GC', ms: Math.round(12 + Math.sqrt(heapGb) * 14), color: '#1D4ED8', note: 'Region 局部回收，大堆 Mixed GC 仍抖动' },
              { name: 'ZGC (分代)', ms: +(0.35 + Math.log2(heapGb) * 0.04).toFixed(2), color: '#0F766E', note: '染色指针 + 读屏障自愈，亚毫秒级停顿' },
            ].map((gc) => (
              <div key={gc.name} className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="font-bold text-[#0F172A]">{gc.name}</span>
                  <span className="font-mono text-lg font-bold" style={{ color: gc.color }}>~{gc.ms} ms</span>
                </div>
                <div className="h-2 rounded-full bg-[#E2E6EC] overflow-hidden">
                  <div className="h-full rounded-full transition-all duration-300" style={{ width: `${Math.min(100, Math.max(2, (gc.ms / 1200) * 100))}%`, backgroundColor: gc.color }} />
                </div>
                <div className="text-[11px] text-[#64748B]">{gc.note}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8">
          <FollowUpPanel
            items={[
              {
                q: 'ZGC 为什么能做到 STW < 1ms 且与堆大小几乎无关？',
                intent: '考察现代 JVM 收集器机制',
                answer:
                  '依靠两大黑科技：① 染色指针（Colored Pointers），把标记/重定位元数据直接放进 64 位指针高位，无需扫描整个对象头；② 读屏障（Load Barrier），并发移动对象期间业务线程读取旧引用时自动查转发表修正指针（自愈），因此不需要长时间 STW 等待全部移动完毕。',
              },
              {
                q: 'G1 的 Remembered Set（RSet）有什么作用？代价是什么？',
                intent: '考察跨 Region 引用排查',
                answer:
                  '避免年轻代 GC 时扫描整个老年代。每个 Region 维护一个 RSet 记录“哪些老年代 Region 引用了我”，代价是额外占用约 5%–15% 堆外/堆内存与写屏障维护 CPU 开销。',
              },
            ]}
          />
        </div>
      </section>
    </div>
  );
}
