import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import {
  createResizeShowcaseMap,
  resizeMapState,
  toBinaryN,
  type HashMapState,
} from '../lib/hashmapSim';

interface ResizeAnimatorProps {
  sourceMap?: HashMapState | null;
  onUseShowcase?: () => void;
}

const PHASES = [
  {
    title: '1. 扩容判定与双倍申请',
    desc: '当 size > capacity × loadFactor 时，申请长度为 oldCap << 1 的新数组 newTab，新阈值同步翻倍为 oldThr << 1。',
  },
  {
    title: '2. 仅检测 1 个新增高位 (e.hash & oldCap)',
    desc: '无需重算 hashCode()！因为容量翻倍只多出 1 个二进制有效位，按位与 oldCap 结果非 0 即 1。',
  },
  {
    title: '3. 高低位双链表分流迁移',
    desc: '结果 == 0 的节点归入低位链表 loHead，落在新数组原下标 [j]；结果 != 0 的节点归入高位链表 hiHead，落在 [j + oldCap]。',
  },
  {
    title: '4. 迁移完成，保持相对顺序',
    desc: 'Java 8 尾插法按原链表顺序挂载至 newTab，彻底杜绝了 Java 7 头插法在多线程扩容时产生的环形链表死循环。',
  },
];

export function ResizeAnimator({ sourceMap, onUseShowcase }: ResizeAnimatorProps) {
  const [useCustomSource, setUseCustomSource] = useState(false);
  const [phase, setPhase] = useState(2);
  const [isPlaying, setIsPlaying] = useState(false);
  const [orderCompare, setOrderCompare] = useState<'java8' | 'java7'>('java8');
  const [selectedOldBucket, setSelectedOldBucket] = useState<number | null>(null);

  const showcaseMap = useMemo(() => createResizeShowcaseMap(), []);
  const activeOldMap = useMemo(() => {
    if (useCustomSource && sourceMap && sourceMap.capacity <= 16 && sourceMap.size > 0) {
      return sourceMap;
    }
    return showcaseMap;
  }, [useCustomSource, sourceMap, showcaseMap]);

  const { nextState: newMap, migrations } = useMemo(
    () => resizeMapState(activeOldMap),
    [activeOldMap]
  );

  const oldCap = activeOldMap.capacity;
  const newCap = newMap.capacity;
  const oldBits = Math.round(Math.log2(oldCap));
  const newBits = Math.round(Math.log2(newCap));

  useEffect(() => {
    if (sourceMap && sourceMap.size > 0 && sourceMap.capacity <= 16) {
      setUseCustomSource(true);
      setPhase(1);
    }
  }, [sourceMap]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setPhase((prev) => {
        if (prev >= PHASES.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1700);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const handleTogglePlay = () => {
    if (phase >= PHASES.length - 1) {
      setPhase(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  // Layout geometry for synchronized SVG flight curves
  const rowH = oldCap <= 8 ? 44 : 36;
  const gapY = 6;
  const pitchNew = rowH * 0.56 + 4;
  const oldTotalH = oldCap * (rowH + gapY);
  const newTotalH = newCap * pitchNew;
  const svgH = Math.max(oldTotalH, newTotalH) + 28;
  const oldOffsetY = (svgH - oldTotalH) / 2;
  const newOffsetY = (svgH - newTotalH) / 2;

  const oldRightX = 276;
  const newLeftX = 434;

  const getOldCenterY = (bucketIdx: number) =>
    oldOffsetY + bucketIdx * (rowH + gapY) + rowH / 2;
  const getNewCenterY = (bucketIdx: number) =>
    newOffsetY + bucketIdx * pitchNew + (pitchNew - 4) / 2;

  // Pick a chain with >=2 nodes for Java 7 vs Java 8 order comparison
  const comparisonBucket = useMemo(() => {
    const withMultiple = activeOldMap.buckets.find((b) => b.nodes.length >= 2);
    return withMultiple ?? activeOldMap.buckets[0];
  }, [activeOldMap]);

  const loCount = migrations.filter((m) => m.branch === 'lo').length;
  const hiCount = migrations.filter((m) => m.branch === 'hi').length;

  return (
    <section
      id="resize"
      className="max-w-[1320px] mx-auto px-6 py-16 border-b border-[#E2E6EC]"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
        <div className="max-w-2xl">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            03. 扩容机制与高低位拆分动画
          </div>
          <h2 className="text-[clamp(1.5rem,2.4vw,2.1rem)] font-bold tracking-tight text-[#0F172A] [text-wrap:balance]">
            扩容不是重新算哈希：每个元素只会「留在原位」或「平移 +oldCap」
          </h2>
          <p className="mt-3 text-[15px] leading-[1.7] text-[#475569]">
            由于容量从 <span className="font-mono text-[#0F172A]">{oldCap}</span> 翻倍为{' '}
            <span className="font-mono text-[#0F172A]">{newCap}</span>，掩码仅多出最高位{' '}
            <span className="font-mono text-[#0F172A]">0b1{ '0'.repeat(oldBits) }</span>（即十进制 {oldCap}）。
            迁移时只需执行一次按位与 <span className="font-mono text-[#0F172A]">e.hash &amp; {oldCap}</span>。
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/70 rounded-md self-start md:self-auto shrink-0">
          <button
            type="button"
            onClick={() => {
              setUseCustomSource(false);
              setSelectedOldBucket(null);
              onUseShowcase?.();
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
              !useCustomSource ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            拆分演示数据 (8→16)
          </button>
          <button
            type="button"
            onClick={() => {
              setUseCustomSource(true);
              setSelectedOldBucket(null);
            }}
            disabled={!sourceMap || sourceMap.capacity > 16 || sourceMap.size === 0}
            className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
              useCustomSource ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            使用第 1 章当前数据
          </button>
        </div>
      </div>

      {/* Interactive Resize Stage Card */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        {/* Phase Playback Bar */}
        <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-sm font-semibold text-[#0F172A]">
              {PHASES[phase].title}
            </div>
            <p className="text-xs leading-relaxed text-[#475569] mt-1">
              {PHASES[phase].desc}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setPhase((p) => Math.max(0, p - 1));
              }}
              disabled={phase === 0}
              className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="上一步"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              className="px-3 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? '暂停' : phase >= PHASES.length - 1 ? '重播动画' : '播放迁移'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setPhase((p) => Math.min(PHASES.length - 1, p + 1));
              }}
              disabled={phase >= PHASES.length - 1}
              className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="下一步"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setPhase(0);
                setSelectedOldBucket(null);
              }}
              className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
              title="回到扩容前"
              aria-label="回到扩容前"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Phase step tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-[#E2E6EC] text-xs">
          {PHASES.map((p, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setPhase(idx);
              }}
              className={`px-4 py-2.5 text-left border-r last:border-r-0 border-[#E2E6EC] cursor-pointer transition-colors ${
                phase === idx
                  ? 'bg-[#EFF6FF] text-[#1D4ED8] font-semibold'
                  : idx < phase
                    ? 'bg-white text-[#334155] hover:bg-[#F8FAFC]'
                    : 'bg-white text-[#94A3B8] hover:bg-[#F8FAFC]'
              }`}
            >
              <span className="truncate block">{p.title}</span>
            </button>
          ))}
        </div>

        {/* Visual SVG Diagram */}
        <div className="p-5 canvas-grid overflow-x-auto subtle-scroll">
          <div className="min-w-[820px] flex justify-center">
            <svg
              width="860"
              height={svgH}
              viewBox={`0 0 860 ${svgH}`}
              role="img"
              aria-label={`HashMap 从容量 ${oldCap} 扩容到 ${newCap} 的高低位拆分迁移图`}
            >
              {/* Column Headers */}
              <text
                x="140"
                y="14"
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#475569"
                fontFamily="IBM Plex Mono, monospace"
              >
                oldTab (cap = {oldCap}, 掩码 0b{toBinaryN(oldCap - 1, oldBits)})
              </text>
              <text
                x="355"
                y="14"
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#64748B"
                fontFamily="IBM Plex Mono, monospace"
              >
                hash &amp; {oldCap}
              </text>
              <text
                x="635"
                y="14"
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#0F172A"
                fontFamily="IBM Plex Mono, monospace"
              >
                newTab (cap = {newCap}, 掩码 0b{toBinaryN(newCap - 1, newBits)})
              </text>

              {/* Flight curves (visible phase >= 2) */}
              {phase >= 2 &&
                migrations.map((m, idx) => {
                  const y1 = getOldCenterY(m.oldBucket);
                  const y2 = getNewCenterY(m.newBucket);
                  const isFocused =
                    selectedOldBucket === null || selectedOldBucket === m.oldBucket;
                  const strokeColor = m.branch === 'lo' ? '#1D4ED8' : '#0F766E';
                  const curveOffset = (idx % 3 - 1) * 4;
                  const cp1x = oldRightX + 64 + curveOffset;
                  const cp2x = newLeftX - 64 - curveOffset;

                  return (
                    <g
                      key={m.node.id}
                      style={{
                        opacity: isFocused ? (phase === 2 ? 0.92 : 0.45) : 0.08,
                        transition: 'opacity 220ms ease',
                      }}
                    >
                      <path
                        d={`M ${oldRightX} ${y1} C ${cp1x} ${y1}, ${cp2x} ${y2}, ${newLeftX - 4} ${y2}`}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={isFocused && selectedOldBucket === m.oldBucket ? 2.4 : 1.7}
                        className={phase === 2 ? 'animate-flow-line' : ''}
                      />
                      <circle cx={newLeftX - 3} cy={y2} r="2.8" fill={strokeColor} />
                    </g>
                  );
                })}

              {/* Old buckets column */}
              {activeOldMap.buckets.map((b) => {
                const y = oldOffsetY + b.index * (rowH + gapY);
                const isSelected = selectedOldBucket === b.index;
                const hasNodes = b.nodes.length > 0;
                return (
                  <g
                    key={`old-${b.index}`}
                    className={hasNodes ? 'cursor-pointer' : ''}
                    onClick={() =>
                      hasNodes &&
                      setSelectedOldBucket((prev) => (prev === b.index ? null : b.index))
                    }
                  >
                    <rect
                      x="16"
                      y={y}
                      width="60"
                      height={rowH}
                      rx="5"
                      fill={isSelected ? '#1D4ED8' : hasNodes ? '#FFFFFF' : '#F8FAFC'}
                      stroke={isSelected ? '#1D4ED8' : hasNodes ? '#94A3B8' : '#CBD5E1'}
                      strokeDasharray={hasNodes ? undefined : '3 3'}
                    />
                    <text
                      x="46"
                      y={y + rowH / 2 - 2}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="IBM Plex Mono, monospace"
                      fill={isSelected ? '#FFFFFF' : hasNodes ? '#0F172A' : '#94A3B8'}
                    >
                      [{b.index}]
                    </text>
                    <text
                      x="46"
                      y={y + rowH / 2 + 11}
                      textAnchor="middle"
                      fontSize="9"
                      fontFamily="IBM Plex Mono, monospace"
                      fill={isSelected ? '#DBEAFE' : '#64748B'}
                    >
                      {toBinaryN(b.index, oldBits)}
                    </text>

                    {/* Nodes inside old bucket */}
                    <rect
                      x="82"
                      y={y}
                      width={oldRightX - 82}
                      height={rowH}
                      rx="5"
                      fill={isSelected ? '#EFF6FF' : '#FFFFFF'}
                      stroke={isSelected ? '#3B82F6' : '#E2E6EC'}
                    />
                    {!hasNodes ? (
                      <text
                        x="100"
                        y={y + rowH / 2 + 4}
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#94A3B8"
                      >
                        null
                      </text>
                    ) : (
                      b.nodes.map((node, ni) => {
                        const bit = (node.perturbedHash & oldCap) === 0 ? 0 : 1;
                        const pillW = Math.min(44, (oldRightX - 96) / b.nodes.length - 3);
                        const nx = 88 + ni * (pillW + 4);
                        const badgeFill =
                          phase >= 1
                            ? bit === 0
                              ? '#EFF6FF'
                              : '#F0FDFA'
                            : '#F8FAFC';
                        const badgeStroke =
                          phase >= 1
                            ? bit === 0
                              ? '#3B82F6'
                              : '#0F766E'
                            : '#CBD5E1';
                        const textFill =
                          phase >= 1
                            ? bit === 0
                              ? '#1E3A8A'
                              : '#115E59'
                            : '#0F172A';
                        return (
                          <g key={node.id}>
                            <rect
                              x={nx}
                              y={y + 6}
                              width={pillW}
                              height={rowH - 12}
                              rx="4"
                              fill={badgeFill}
                              stroke={badgeStroke}
                            />
                            <text
                              x={nx + pillW / 2}
                              y={y + rowH / 2 - (phase >= 1 ? 1 : -3)}
                              textAnchor="middle"
                              fontSize="8.5"
                              fontWeight="600"
                              fontFamily="IBM Plex Mono, monospace"
                              fill={textFill}
                            >
                              {node.key.slice(0, 6)}
                            </text>
                            {phase >= 1 && (
                              <text
                                x={nx + pillW / 2}
                                y={y + rowH / 2 + 10}
                                textAnchor="middle"
                                fontSize="8"
                                fontFamily="IBM Plex Mono, monospace"
                                fill={bit === 0 ? '#1D4ED8' : '#0F766E'}
                              >
                                {bit === 0 ? 'b=0' : 'b=1'}
                              </text>
                            )}
                          </g>
                        );
                      })
                    )}
                  </g>
                );
              })}

              {/* New buckets column */}
              {newMap.buckets.map((b) => {
                const y = newOffsetY + b.index * pitchNew;
                const h = pitchNew - 4;
                const isHighHalf = b.index >= oldCap;
                const hasMigrated = phase >= 3 && b.nodes.length > 0;
                const isTargetOfSelected =
                  selectedOldBucket !== null &&
                  (b.index === selectedOldBucket || b.index === selectedOldBucket + oldCap);

                return (
                  <g key={`new-${b.index}`}>
                    <rect
                      x={newLeftX}
                      y={y}
                      width="72"
                      height={h}
                      rx="4"
                      fill={
                        isTargetOfSelected
                          ? isHighHalf
                            ? '#0F766E'
                            : '#1D4ED8'
                          : hasMigrated
                            ? isHighHalf
                              ? '#F0FDFA'
                              : '#EFF6FF'
                            : '#F8FAFC'
                      }
                      stroke={
                        isTargetOfSelected
                          ? isHighHalf
                            ? '#0F766E'
                            : '#1D4ED8'
                          : hasMigrated
                            ? isHighHalf
                              ? '#5EEAD4'
                              : '#93C5FD'
                            : '#CBD5E1'
                      }
                      strokeDasharray={hasMigrated || isTargetOfSelected ? undefined : '2 2'}
                    />
                    <text
                      x={newLeftX + 10}
                      y={y + h / 2 + 3.5}
                      fontSize="9.5"
                      fontWeight="600"
                      fontFamily="IBM Plex Mono, monospace"
                      fill={
                        isTargetOfSelected
                          ? '#FFFFFF'
                          : hasMigrated
                            ? isHighHalf
                              ? '#115E59'
                              : '#1E3A8A'
                            : '#64748B'
                      }
                    >
                      [{String(b.index).padStart(2, ' ')}]
                    </text>
                    <text
                      x={newLeftX + 64}
                      y={y + h / 2 + 3.5}
                      textAnchor="end"
                      fontSize="9"
                      fontFamily="IBM Plex Mono, monospace"
                      fill={
                        isTargetOfSelected
                          ? '#E2E8F0'
                          : '#94A3B8'
                      }
                    >
                      {toBinaryN(b.index, newBits)}
                    </text>

                    {/* Migrated nodes bar */}
                    <rect
                      x={newLeftX + 78}
                      y={y}
                      width="326"
                      height={h}
                      rx="4"
                      fill={hasMigrated ? '#FFFFFF' : 'transparent'}
                      stroke={hasMigrated ? '#E2E6EC' : 'transparent'}
                    />
                    {hasMigrated ? (
                      <text
                        x={newLeftX + 88}
                        y={y + h / 2 + 3.5}
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fill={isHighHalf ? '#0F766E' : '#1D4ED8'}
                        fontWeight="500"
                      >
                        {b.nodes.map((n) => `${n.key}(${n.value})`).join('  →  ')}
                      </text>
                    ) : (
                      phase >= 2 &&
                      b.nodes.length > 0 && (
                        <text
                          x={newLeftX + 88}
                          y={y + h / 2 + 3.5}
                          fontSize="9.5"
                          fontFamily="IBM Plex Mono, monospace"
                          fill="#94A3B8"
                        >
                          ← 待写入 {b.nodes.length} 个节点（{isHighHalf ? 'hi 高位' : 'lo 低位'}）
                        </text>
                      )
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Bottom insight strip */}
        <div className="px-5 py-3.5 border-t border-[#E2E6EC] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-[#475569] font-mono tabular-nums">
            <span>
              <strong className="text-[#1D4ED8]">lo 低位 (bit=0)</strong>: {loCount} 个节点留在 [j]
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="text-[#0F766E]">hi 高位 (bit=1)</strong>: {hiCount} 个节点移至 [j + {oldCap}]
            </span>
          </div>
          <span className="text-[#64748B]">
            {selectedOldBucket !== null
              ? `已高亮桶 [${selectedOldBucket}] 的拆分去向，再次点击取消`
              : '提示：点击左侧任意非空桶，可单独追踪它的高低位分流路径'}
          </span>
        </div>
      </div>

      {/* Java 8 vs Java 7 Order Preservation Comparison */}
      <div className="mt-6 bg-white border border-[#E2E6EC] rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              关键进化：Java 8 尾插法 vs Java 7 头插法（并发成环隐患）
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              以旧桶 [{comparisonBucket.index}] 的链表为例，对比扩容后新桶节点顺序
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
            <button
              type="button"
              onClick={() => setOrderCompare('java8')}
              className={`px-3 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                orderCompare === 'java8' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'
              }`}
            >
              Java 8 尾插法（保序）
            </button>
            <button
              type="button"
              onClick={() => setOrderCompare('java7')}
              className={`px-3 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                orderCompare === 'java7' ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              Java 7 头插法（逆序风险）
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
          <div className="p-3.5 rounded bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="font-sans text-[#64748B] mb-2">扩容前原桶 [{comparisonBucket.index}] 顺序</div>
            <div className="flex items-center flex-wrap gap-2 text-[#0F172A]">
              {comparisonBucket.nodes.map((n, i) => (
                <span key={n.id} className="flex items-center gap-2">
                  <span className="px-2 py-1 rounded bg-white border border-[#CBD5E1] font-semibold">
                    {i + 1}. {n.key}
                  </span>
                  {i < comparisonBucket.nodes.length - 1 && (
                    <span className="text-[#94A3B8]">→</span>
                  )}
                </span>
              ))}
            </div>
          </div>

          <div
            className={`p-3.5 rounded border ${
              orderCompare === 'java8'
                ? 'bg-[#F0FDFA]/70 border-[#99F6E4]'
                : 'bg-[#FEF2F2]/70 border-[#FECACA]'
            }`}
          >
            <div className="font-sans font-medium mb-2 text-[#0F172A]">
              {orderCompare === 'java8'
                ? 'Java 8 尾插法迁移后（保持相对顺序）'
                : 'Java 7 头插法迁移后（顺序反转，并发可成环）'}
            </div>
            <div className="flex items-center flex-wrap gap-2 text-[#0F172A]">
              {(orderCompare === 'java8'
                ? comparisonBucket.nodes
                : [...comparisonBucket.nodes].reverse()
              ).map((n, i, arr) => (
                <span key={n.id} className="flex items-center gap-2">
                  <span
                    className={`px-2 py-1 rounded bg-white border font-semibold ${
                      orderCompare === 'java8' ? 'border-[#5EEAD4]' : 'border-[#FCA5A5]'
                    }`}
                  >
                    {orderCompare === 'java8' ? i + 1 : arr.length - i}. {n.key}
                  </span>
                  {i < arr.length - 1 && <span className="text-[#94A3B8]">→</span>}
                </span>
              ))}
            </div>
            <p className="font-sans text-[11.5px] text-[#475569] mt-2 leading-relaxed">
              {orderCompare === 'java8'
                ? '维护 loHead/loTail 与 hiHead/hiTail 双指针追加到链表尾部，避免成环；但 HashMap 本身仍非线程安全（并发场景应使用 ConcurrentHashMap）。'
                : '多线程同时 resize() 时，头插法会反转 A→B 为 B→A，两个线程交错改写 next 指针即可形成 A⇄B 死循环，导致 get() CPU 100%。'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
