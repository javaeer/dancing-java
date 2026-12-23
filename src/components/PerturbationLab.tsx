import { useEffect, useState } from 'react';
import {
  bucketIndex,
  javaHashCode,
  perturbHash,
  toBinary32,
  toHex32,
} from '../lib/hashmapSim';

interface PerturbationLabProps {
  externalKey?: string;
}

const DEMO_HIGH_BIT_HASH_A = 0xd24a0005 | 0;
const DEMO_HIGH_BIT_HASH_B = 0x2db50005 | 0;

export function PerturbationLab({ externalKey }: PerturbationLabProps) {
  const [mode, setMode] = useState<'string' | 'collision'>('string');
  const [keyText, setKeyText] = useState(externalKey || 'hashmap');
  const [cap, setCap] = useState(16);

  useEffect(() => {
    if (externalKey) {
      setMode('string');
      setKeyText(externalKey);
    }
  }, [externalKey]);

  const rawHash = mode === 'string' ? javaHashCode(keyText) : DEMO_HIGH_BIT_HASH_A;
  const shifted = rawHash >>> 16;
  const perturbed = perturbHash(rawHash);
  const rawIdx = bucketIndex(rawHash, cap);
  const pertIdx = bucketIndex(perturbed, cap);

  const bitsRaw = toBinary32(rawHash).split('');
  const bitsShifted = toBinary32(shifted).split('');
  const bitsPert = toBinary32(perturbed).split('');
  const maskBitsCount = Math.round(Math.log2(cap));

  // For collision comparison panel
  const pertB = perturbHash(DEMO_HIGH_BIT_HASH_B);
  const rawIdxA = bucketIndex(DEMO_HIGH_BIT_HASH_A, cap);
  const rawIdxB = bucketIndex(DEMO_HIGH_BIT_HASH_B, cap);
  const pertIdxA = bucketIndex(DEMO_HIGH_BIT_HASH_A ^ (DEMO_HIGH_BIT_HASH_A >>> 16), cap);
  const pertIdxB = bucketIndex(pertB, cap);

  const renderBitRow = (
    label: string,
    sub: string,
    bits: string[],
    highlightMode: 'raw' | 'shifted' | 'result'
  ) => (
    <div className="flex flex-col lg:flex-row lg:items-center gap-2 lg:gap-4">
      <div className="lg:w-44 shrink-0">
        <div className="font-mono text-xs font-semibold text-[#0F172A]">{label}</div>
        <div className="text-[11px] text-[#64748B] font-mono tabular-nums">{sub}</div>
      </div>

      <div className="flex items-center gap-[3px] overflow-x-auto subtle-scroll py-1">
        {bits.map((bit, idx) => {
          const isHighHalf = idx < 16;
          const isMaskBit = idx >= 32 - maskBitsCount;
          const isFlipped = highlightMode === 'result' && bitsRaw[idx] !== bitsPert[idx];

          let cellClass = 'bg-[#F8FAFC] border-[#E2E6EC] text-[#475569]';
          if (highlightMode === 'raw') {
            if (isHighHalf) {
              cellClass = 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E] font-semibold';
            } else if (isMaskBit) {
              cellClass = 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8] font-semibold';
            }
          } else if (highlightMode === 'shifted') {
            if (isHighHalf) {
              cellClass = 'bg-[#F8FAFC] border-[#E2E6EC] text-[#CBD5E1]';
            } else if (isMaskBit) {
              cellClass = 'bg-[#F0FDFA] border-[#5EEAD4] text-[#0F766E] font-semibold';
            } else {
              cellClass = 'bg-[#F0FDFA]/60 border-[#CCFBF1] text-[#0F766E]';
            }
          } else {
            if (isFlipped && isMaskBit) {
              cellClass = 'bg-[#FFFBEB] border-[#D97706] text-[#92400E] font-bold ring-1 ring-[#F59E0B]';
            } else if (isMaskBit) {
              cellClass = 'bg-[#EFF6FF] border-[#3B82F6] text-[#1E3A8A] font-bold';
            } else if (isFlipped) {
              cellClass = 'bg-[#FFFBEB]/80 border-[#FCD34D] text-[#B45309] font-semibold';
            }
          }

          return (
            <span
              key={idx}
              className={`inline-flex items-center justify-center w-[21px] h-[26px] shrink-0 text-[11px] font-mono tabular-nums rounded-[3px] border ${cellClass} ${
                idx === 15 ? 'mr-2.5' : idx % 4 === 3 && idx !== 31 ? 'mr-1' : ''
              }`}
              title={`Bit ${31 - idx}`}
            >
              {bit}
            </span>
          );
        })}
      </div>
    </div>
  );

  return (
    <section
      id="perturbation"
      className="max-w-[1320px] mx-auto px-6 py-16 border-b border-[#E2E6EC]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div className="max-w-2xl">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            02. 扰动函数与寻址流水线
          </div>
          <h2 className="text-[clamp(1.5rem,2.4vw,2.1rem)] font-bold tracking-tight text-[#0F172A] [text-wrap:balance]">
            为什么要把高 16 位右移异或到低 16 位？
          </h2>
          <p className="mt-3 text-[15px] leading-[1.7] text-[#475569]">
            当桶数组容量较小（如 16）时，<span className="font-mono text-[13.5px] text-[#0F172A]">(n - 1) &amp; hash</span>{' '}
            只保留最低 {maskBitsCount} 位，高 {32 - maskBitsCount} 位完全不参与运算。通过一次{' '}
            <span className="font-mono text-[13.5px] text-[#0F172A]">h ^ (h &gt;&gt;&gt; 16)</span>{' '}
            异或混合，高 16 位的变化得以注入低位，显著降低冲突率。
          </p>
        </div>

        {/* Mode toggle */}
        <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/70 rounded-md self-start md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => setMode('string')}
            className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
              mode === 'string' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            输入任意字符串
          </button>
          <button
            type="button"
            onClick={() => setMode('collision')}
            className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
              mode === 'collision' ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            高位不同 · 低位撞车对照
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-6">
        {/* Controls Row */}
        <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-[#E2E6EC]">
          {mode === 'string' ? (
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label
                  htmlFor="perturb-key"
                  className="block text-xs text-[#64748B] mb-1.5"
                >
                  测试键 Key
                </label>
                <input
                  id="perturb-key"
                  type="text"
                  value={keyText}
                  onChange={(e) => setKeyText(e.target.value)}
                  className="h-9 w-52 px-3 rounded border border-[#CBD5E1] font-mono text-sm text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8]"
                />
              </div>
              <div className="flex items-center gap-1.5">
                {['java', 'order_1001', 'order_1002', 'HashMap'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setKeyText(preset)}
                    className={`h-9 px-2.5 rounded border text-xs font-mono cursor-pointer transition-colors ${
                      keyText === preset
                        ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8]'
                        : 'bg-[#F8FAFC] border-[#E2E6EC] text-[#475569] hover:border-[#94A3B8]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="text-sm text-[#334155]">
              展示哈希值 A（<span className="font-mono font-semibold">{toHex32(DEMO_HIGH_BIT_HASH_A)}</span>）的高低位扰动过程
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className="text-xs text-[#64748B]">对比容量 n：</span>
            {[8, 16, 32, 64].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCap(c)}
                className={`h-8 px-2.5 rounded border text-xs font-mono font-medium cursor-pointer transition-colors ${
                  cap === c
                    ? 'bg-[#0F172A] border-[#0F172A] text-white'
                    : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {/* 32-bit aligned matrix */}
        <div className="space-y-3.5">
          <div className="hidden lg:flex items-center gap-4 text-[11px] font-mono text-[#64748B]">
            <div className="w-44 shrink-0">32 位二进制分段</div>
            <div className="flex items-center">
              <span className="w-[392px] text-center border-b border-[#99F6E4] pb-1 text-[#0F766E]">
                高 16 位（bits 31 ~ 16）
              </span>
              <span className="w-3" />
              <span className="w-[392px] text-center border-b border-[#93C5FD] pb-1 text-[#1D4ED8]">
                低 16 位（bits 15 ~ 0）· 末尾 {maskBitsCount} 位参与寻址
              </span>
            </div>
          </div>

          {renderBitRow('h = key.hashCode()', toHex32(rawHash), bitsRaw, 'raw')}
          {renderBitRow('h >>> 16', toHex32(shifted), bitsShifted, 'shifted')}
          <div className="pt-2 border-t border-dashed border-[#CBD5E1]">
            {renderBitRow('hash = h ^ (h >>> 16)', toHex32(perturbed), bitsPert, 'result')}
          </div>
        </div>

        {/* Bottom legend & outcome comparison */}
        <div className="pt-4 border-t border-[#E2E6EC] flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-[#475569]">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#F0FDFA] border border-[#5EEAD4]" />
              高 16 位特征右移
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#EFF6FF] border border-[#3B82F6]" />
              有效寻址位（末 {maskBitsCount} 位）
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[2px] bg-[#FFFBEB] border border-[#D97706]" />
              异或后发生翻转的位
            </span>
          </div>

          <div className="font-mono tabular-nums text-[#0F172A]">
            未扰动下标：<span className="font-semibold text-[#64748B]">[{rawIdx}]</span>
            <span className="mx-2 text-[#94A3B8]">→</span>
            扰动后下标：<span className="font-semibold text-[#1D4ED8]">[{pertIdx}]</span>
          </div>
        </div>

        {/* Side-by-side high-bit collision proof card */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-xs font-semibold text-[#B91C1C] mb-1.5">
              未经扰动：直接用 rawHash &amp; {cap - 1}
            </div>
            <div className="font-mono text-xs text-[#334155] space-y-1 tabular-nums">
              <div>
                A: {toHex32(DEMO_HIGH_BIT_HASH_A)} → 桶 <strong className="text-[#B91C1C]">[{rawIdxA}]</strong>
              </div>
              <div>
                B: {toHex32(DEMO_HIGH_BIT_HASH_B)} → 桶 <strong className="text-[#B91C1C]">[{rawIdxB}]</strong>
              </div>
            </div>
            <p className="mt-2 text-xs text-[#64748B]">
              两者高 16 位截然不同，但低 16 位都是 <span className="font-mono">0x0005</span>，直接掩码 100% 撞进同一桶。
            </p>
          </div>
          <div className="p-4 rounded-md bg-[#F0FDFA]/60 border border-[#99F6E4]">
            <div className="text-xs font-semibold text-[#0F766E] mb-1.5">
              启用扰动：h ^ (h &gt;&gt;&gt; 16) 再 &amp; {cap - 1}
            </div>
            <div className="font-mono text-xs text-[#334155] space-y-1 tabular-nums">
              <div>
                A: {toHex32(DEMO_HIGH_BIT_HASH_A ^ (DEMO_HIGH_BIT_HASH_A >>> 16))} → 桶{' '}
                <strong className="text-[#0F766E]">[{pertIdxA}]</strong>
              </div>
              <div>
                B: {toHex32(pertB)} → 桶 <strong className="text-[#1D4ED8]">[{pertIdxB}]</strong>
              </div>
            </div>
            <p className="mt-2 text-xs text-[#475569]">
              异或运算同时保留了高 16 位与低 16 位的熵，原本必然碰撞的两个键被自然分散到桶 [{pertIdxA}] 与 [{pertIdxB}]。
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
