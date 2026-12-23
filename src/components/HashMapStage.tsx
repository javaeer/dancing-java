import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Pause,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import {
  MIN_TREEIFY_CAPACITY,
  TREEIFY_THRESHOLD,
  buildRBTreeLayout,
  createTreeifiedBucketNodes,
  formatBinary32,
  toBinaryN,
  toHex32,
  type HashMapState,
  type HashNode,
  type PutStep,
  type RBLayoutNode,
} from '../lib/hashmapSim';

interface HashMapStageProps {
  mapState: HashMapState;
  activeTrace: PutStep[] | null;
  traceIndex: number;
  isPlaying: boolean;
  onPut: (key: string, value: string) => void;
  onTriggerCollision: () => void;
  onTriggerResize: () => void;
  onReset: (capacity?: number, loadFactor?: number) => void;
  onChangeLoadFactor: (lf: number) => void;
  onStepPrev: () => void;
  onStepNext: () => void;
  onTogglePlay: () => void;
  onSkipToEnd: () => void;
  onSendToResize: () => void;
  onSelectInspectKey?: (key: string) => void;
}

function collectRBEdges(
  node: RBLayoutNode | null | undefined,
  edges: Array<{ x1: number; y1: number; x2: number; y2: number }> = []
) {
  if (!node) return edges;
  if (node.left) {
    edges.push({ x1: node.x, y1: node.y, x2: node.left.x, y2: node.left.y });
    collectRBEdges(node.left, edges);
  }
  if (node.right) {
    edges.push({ x1: node.x, y1: node.y, x2: node.right.x, y2: node.right.y });
    collectRBEdges(node.right, edges);
  }
  return edges;
}

function collectRBNodes(
  node: RBLayoutNode | null | undefined,
  list: RBLayoutNode[] = []
) {
  if (!node) return list;
  list.push(node);
  collectRBNodes(node.left, list);
  collectRBNodes(node.right, list);
  return list;
}

export function HashMapStage({
  mapState,
  activeTrace,
  traceIndex,
  isPlaying,
  onPut,
  onTriggerCollision,
  onTriggerResize,
  onReset,
  onChangeLoadFactor,
  onStepPrev,
  onStepNext,
  onTogglePlay,
  onSkipToEnd,
  onSendToResize,
  onSelectInspectKey,
}: HashMapStageProps) {
  const [inputKey, setInputKey] = useState('java');
  const [inputVal, setInputVal] = useState('21');
  const [selectedNode, setSelectedNode] = useState<HashNode | null>(null);
  const [showTreeShowcase, setShowTreeShowcase] = useState(false);

  const currentStep = activeTrace ? activeTrace[traceIndex] : null;
  const displayState = currentStep ? currentStep.snapshot : mapState;
  const bitWidth = Math.max(3, Math.round(Math.log2(displayState.capacity)));
  const maskValue = displayState.capacity - 1;
  const loadRatio = displayState.capacity > 0 ? displayState.size / displayState.capacity : 0;

  const treeShowcaseNodes = useMemo(() => createTreeifiedBucketNodes(1, 8), []);
  const treeShowcaseRoot = useMemo(() => buildRBTreeLayout(treeShowcaseNodes), [treeShowcaseNodes]);
  const treeShowcaseEdges = useMemo(() => collectRBEdges(treeShowcaseRoot), [treeShowcaseRoot]);
  const treeShowcaseList = useMemo(() => collectRBNodes(treeShowcaseRoot), [treeShowcaseRoot]);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const k = inputKey.trim();
    const v = inputVal.trim() || 'v';
    if (!k) return;
    setShowTreeShowcase(false);
    onPut(k, v);
  };

  const handleNodeClick = (node: HashNode) => {
    setSelectedNode(node);
    onSelectInspectKey?.(node.key);
  };

  return (
    <section
      id="structure"
      className="max-w-[1320px] mx-auto px-6 pt-12 pb-16 border-b border-[#E2E6EC]"
    >
      {/* Clean editorial section intro */}
      <div className="max-w-3xl mb-10">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          01. 底层结构与写入流程
        </div>
        <h1 className="text-[clamp(2rem,3.6vw,3.1rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          HashMap 的底层结构、扩容机制与 2 的幂次原理
        </h1>
        <p className="mt-4 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
          Java 8 起，HashMap 采用「数组 + 单向链表 + 红黑树」的混合结构。通过下方交互沙盒，
          你可以逐步观察每次 <span className="font-mono text-[13.5px] text-[#0F172A]">put(key, value)</span>{' '}
          如何完成哈希扰动、按位寻址、冲突拉链、阈值扩容与红黑树转换。
        </p>
      </div>

      {/* Live key metrics strip (clean unboxed typography, tabular-nums) */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-6 py-4 px-5 mb-6 bg-white border border-[#E2E6EC] rounded-lg">
        <div>
          <div className="text-xs text-[#64748B]">元素总数 size</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F172A]">
            {displayState.size}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#64748B]">桶数组容量 capacity</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#1D4ED8]">
            {displayState.capacity}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#64748B]">扩容阈值 threshold</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F172A]">
            {displayState.threshold}
          </div>
        </div>
        <div>
          <div className="text-xs text-[#64748B]">当前装载率</div>
          <div
            className={`mt-1 text-xl font-semibold font-mono tabular-nums ${
              displayState.size > displayState.threshold
                ? 'text-[#B91C1C]'
                : displayState.size === displayState.threshold
                  ? 'text-[#B45309]'
                  : 'text-[#0F766E]'
            }`}
          >
            {(loadRatio * 100).toFixed(0)}%
          </div>
        </div>
        <div>
          <div className="text-xs text-[#64748B]">已扩容次数</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F172A]">
            {displayState.resizeCount}
          </div>
        </div>
      </div>

      {/* Two-Zone Sandbox Layout: Left ~68% interactive stage, Right ~32% control deck */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Interactive Canvas Stage */}
        <div className="lg:col-span-8 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          {/* Canvas toolbar */}
          <div className="px-5 py-3.5 border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#F1F5F9] rounded-md">
              <button
                type="button"
                onClick={() => setShowTreeShowcase(false)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                  !showTreeShowcase
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                桶数组实时视图
              </button>
              <button
                type="button"
                onClick={() => setShowTreeShowcase(true)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  showTreeShowcase
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <GitBranch className="w-3.5 h-3.5" />
                红黑树转换示例
              </button>
            </div>

            <div className="text-xs text-[#64748B] font-mono tabular-nums flex items-center gap-2">
              <span>掩码 mask = {maskValue}</span>
              <span aria-hidden="true">·</span>
              <span>0b{toBinaryN(maskValue, bitWidth)}</span>
            </div>
          </div>

          {/* Step-by-step animation bar when trace is active */}
          {!showTreeShowcase && currentStep && activeTrace && (
            <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-[#1D4ED8]">
                    {currentStep.title}
                  </span>
                  <span className="text-xs text-[#64748B] font-mono tabular-nums">
                    ({traceIndex + 1} / {activeTrace.length})
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onStepPrev}
                    disabled={traceIndex === 0}
                    className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    title="上一步"
                    aria-label="上一步"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onTogglePlay}
                    className="px-2.5 py-1.5 rounded bg-[#1D4ED8] text-white hover:bg-[#1E40AF] text-xs font-medium flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {isPlaying ? '暂停' : '播放'}
                  </button>
                  <button
                    type="button"
                    onClick={onStepNext}
                    disabled={traceIndex >= activeTrace.length - 1}
                    className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    title="下一步"
                    aria-label="下一步"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onSkipToEnd}
                    disabled={traceIndex >= activeTrace.length - 1}
                    className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                    title="跳至结果"
                    aria-label="跳至结果"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-[13px] leading-relaxed text-[#334155]">{currentStep.detail}</p>

              {/* Inline formula readout matching current step */}
              {(currentStep.phase === 'hashCode' ||
                currentStep.phase === 'perturb' ||
                currentStep.phase === 'index') && (
                <div className="mt-3 pt-3 border-t border-[#E2E6EC] grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono text-[11.5px] tabular-nums">
                  <div
                    className={`p-2 rounded border ${
                      currentStep.phase === 'hashCode'
                        ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E3A8A]'
                        : 'bg-white border-[#E2E6EC] text-[#475569]'
                    }`}
                  >
                    <div className="text-[10.5px] font-sans text-[#64748B] mb-0.5">
                      原 hashCode (h)
                    </div>
                    <div className="font-semibold truncate">{currentStep.rawHash}</div>
                    <div className="text-[10.5px] opacity-80">{toHex32(currentStep.rawHash)}</div>
                  </div>
                  <div
                    className={`p-2 rounded border ${
                      currentStep.phase === 'perturb'
                        ? 'bg-[#F0FDFA] border-[#5EEAD4] text-[#115E59]'
                        : 'bg-white border-[#E2E6EC] text-[#475569]'
                    }`}
                  >
                    <div className="text-[10.5px] font-sans text-[#64748B] mb-0.5">
                      扰动后 h ^ (h &gt;&gt;&gt; 16)
                    </div>
                    <div className="font-semibold truncate">{currentStep.perturbedHash}</div>
                    <div className="text-[10.5px] opacity-80">
                      {toHex32(currentStep.perturbedHash)}
                    </div>
                  </div>
                  <div
                    className={`p-2 rounded border ${
                      currentStep.phase === 'index'
                        ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
                        : 'bg-white border-[#E2E6EC] text-[#475569]'
                    }`}
                  >
                    <div className="text-[10.5px] font-sans text-[#64748B] mb-0.5">
                      桶下标 (n - 1) &amp; hash
                    </div>
                    <div className="font-semibold">
                      table[{currentStep.bucketIndex}]
                    </div>
                    <div className="text-[10.5px] opacity-80">
                      0b{toBinaryN(currentStep.bucketIndex, bitWidth)} (十进制 {currentStep.bucketIndex})
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Main Visual Stage */}
          {!showTreeShowcase ? (
            <div className="p-5 canvas-grid overflow-x-auto subtle-scroll min-h-[420px]">
              <div className="space-y-2.5 min-w-[540px]">
                {displayState.buckets.map((bucket) => {
                  const isTarget =
                    currentStep &&
                    currentStep.bucketIndex === bucket.index &&
                    currentStep.phase !== 'resize_check' &&
                    currentStep.phase !== 'treeify_deferred';

                  return (
                    <div
                      key={bucket.index}
                      className={`flex items-center gap-3 rounded-md px-2 py-1.5 transition-colors duration-200 ${
                        isTarget ? 'bg-[#EFF6FF]/90 ring-1 ring-[#3B82F6]' : 'bg-transparent'
                      }`}
                    >
                      {/* Bucket array slot */}
                      <div
                        className={`w-[86px] shrink-0 h-11 rounded border flex flex-col items-center justify-center font-mono tabular-nums transition-all duration-200 ${
                          isTarget
                            ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                            : bucket.nodes.length > 0
                              ? 'bg-white border-[#94A3B8] text-[#0F172A]'
                              : 'bg-[#F8FAFC] border-dashed border-[#CBD5E1] text-[#94A3B8]'
                        }`}
                      >
                        <span className="text-xs font-semibold leading-none">
                          [{bucket.index}]
                        </span>
                        <span
                          className={`text-[10px] mt-1 leading-none ${
                            isTarget ? 'text-[#DBEAFE]' : 'text-[#64748B]'
                          }`}
                        >
                          {toBinaryN(bucket.index, bitWidth)}
                        </span>
                      </div>

                      {/* Arrow + Linked List Nodes OR Tree indicator */}
                      {bucket.nodes.length === 0 ? (
                        <div className="text-xs font-mono text-[#94A3B8] flex items-center gap-2">
                          <span className="inline-block w-5 h-px bg-[#CBD5E1]" />
                          <span>null</span>
                        </div>
                      ) : (
                        <div className="flex items-center flex-wrap gap-y-2">
                          {bucket.nodes.map((node, nodeIdx) => {
                            const isNewNode =
                              currentStep &&
                              currentStep.phase === 'insert' &&
                              currentStep.key === node.key;
                            const isUpdatedNode =
                              currentStep &&
                              currentStep.phase === 'update' &&
                              currentStep.key === node.key;
                            const isSelected = selectedNode?.id === node.id;

                            return (
                              <div
                                key={node.id}
                                className="flex items-center animate-node-enter"
                              >
                                {/* Connector arrow */}
                                <svg
                                  width="28"
                                  height="16"
                                  viewBox="0 0 28 16"
                                  className="shrink-0 text-[#64748B]"
                                  aria-hidden="true"
                                >
                                  <line
                                    x1="0"
                                    y1="8"
                                    x2="21"
                                    y2="8"
                                    stroke={isTarget ? '#2563EB' : '#94A3B8'}
                                    strokeWidth="1.5"
                                  />
                                  <polyline
                                    points="17,4 22,8 17,12"
                                    fill="none"
                                    stroke={isTarget ? '#2563EB' : '#94A3B8'}
                                    strokeWidth="1.5"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>

                                <button
                                  type="button"
                                  onClick={() => handleNodeClick(node)}
                                  className={`group text-left h-11 px-3 rounded border transition-all duration-150 cursor-pointer flex items-center gap-2.5 ${
                                    isNewNode
                                      ? 'bg-[#ECFDF5] border-[#059669] ring-1 ring-[#059669]'
                                      : isUpdatedNode
                                        ? 'bg-[#FFFBEB] border-[#D97706] ring-1 ring-[#D97706]'
                                        : isSelected
                                          ? 'bg-[#EFF6FF] border-[#1D4ED8] ring-1 ring-[#1D4ED8]'
                                          : 'bg-white border-[#CBD5E1] hover:border-[#64748B]'
                                  }`}
                                >
                                  <div className="flex flex-col leading-tight">
                                    <span className="font-mono text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                                      {node.key}
                                      <span className="text-[#94A3B8] font-normal mx-1">→</span>
                                      <span className="text-[#1D4ED8]">{node.value}</span>
                                    </span>
                                    <span className="font-mono text-[10px] text-[#64748B] tabular-nums">
                                      #{node.perturbedHash & 0xffff} ·{' '}
                                      {nodeIdx === bucket.nodes.length - 1 ? 'next:null' : 'next'}
                                    </span>
                                  </div>
                                </button>
                              </div>
                            );
                          })}
                          {bucket.nodes.length >= 2 && (
                            <span className="ml-3 text-[11px] font-mono text-[#B45309] whitespace-nowrap">
                              冲突链表 {bucket.nodes.length}/{TREEIFY_THRESHOLD}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Legend row */}
              <div className="mt-6 pt-3 border-t border-[#E2E6EC] flex flex-wrap items-center gap-5 text-xs text-[#64748B]">
                <span>图例：</span>
                <span>左侧方格为数组槽 table[i]</span>
                <span aria-hidden="true">·</span>
                <span>→ 表示 Node.next 单向指针</span>
                <span aria-hidden="true">·</span>
                <span>点击任意节点查看 32 位完整哈希</span>
              </div>
            </div>
          ) : (
            /* Authentic SVG Red-Black Tree Showcase (cap=64, 8 nodes in bucket 1) */
            <div className="p-6 canvas-grid min-h-[420px]">
              <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A]">
                    红黑树形态示意：桶 table[1]（容量 cap = 64，节点数 = 8）
                  </h3>
                  <p className="text-xs text-[#475569] mt-1">
                    仅当<strong>链表长度 ≥ {TREEIFY_THRESHOLD}</strong> 且{' '}
                    <strong>数组容量 ≥ {MIN_TREEIFY_CAPACITY}</strong> 时，才执行{' '}
                    <span className="font-mono">treeifyBin()</span> 转为红黑树；删除节点退化至 ≤ 6 时转回链表。
                  </p>
                </div>
                <div className="flex items-center gap-4 text-xs text-[#475569] font-mono">
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block w-3 h-3 rounded-full bg-[#1E293B]" />
                    B 黑节点
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="inline-block w-3 h-3 rounded-full bg-[#B91C1C]" />
                    R 红节点
                  </span>
                </div>
              </div>

              <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 overflow-x-auto">
                <div className="flex items-center justify-center min-w-[420px]">
                  <div className="flex items-center gap-4">
                    <div className="w-[74px] h-11 rounded bg-[#1D4ED8] text-white font-mono text-xs flex flex-col items-center justify-center shrink-0">
                      <span className="font-semibold">[1]</span>
                      <span className="text-[10px] text-[#DBEAFE]">TreeNode</span>
                    </div>
                    <svg width="28" height="16" viewBox="0 0 28 16" aria-hidden="true">
                      <line x1="0" y1="8" x2="22" y2="8" stroke="#1D4ED8" strokeWidth="1.5" />
                      <polyline
                        points="17,4 22,8 17,12"
                        fill="none"
                        stroke="#1D4ED8"
                        strokeWidth="1.5"
                      />
                    </svg>
                    <svg
                      width="360"
                      height="250"
                      viewBox="0 0 360 250"
                      className="overflow-visible"
                      role="img"
                      aria-label="桶 1 红黑树结构示意图，共 8 个节点"
                    >
                      {treeShowcaseEdges.map((edge, idx) => (
                        <line
                          key={idx}
                          x1={edge.x1}
                          y1={edge.y1}
                          x2={edge.x2}
                          y2={edge.y2}
                          stroke="#94A3B8"
                          strokeWidth="1.5"
                        />
                      ))}
                      {treeShowcaseList.map((rb) => (
                        <g
                          key={rb.node.id}
                          transform={`translate(${rb.x}, ${rb.y})`}
                          className="cursor-pointer"
                          onClick={() => handleNodeClick(rb.node)}
                        >
                          <circle
                            r="20"
                            fill={rb.color === 'black' ? '#1E293B' : '#B91C1C'}
                            stroke={selectedNode?.id === rb.node.id ? '#2563EB' : '#FFFFFF'}
                            strokeWidth={selectedNode?.id === rb.node.id ? 3 : 2}
                          />
                          <text
                            textAnchor="middle"
                            y="-2"
                            fill="#FFFFFF"
                            fontSize="10"
                            fontFamily="IBM Plex Mono, monospace"
                            fontWeight="600"
                          >
                            {rb.node.key}
                          </text>
                          <text
                            textAnchor="middle"
                            y="10"
                            fill="#E2E8F0"
                            fontSize="9"
                            fontFamily="IBM Plex Mono, monospace"
                          >
                            {rb.color === 'black' ? 'B' : 'R'}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </div>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#334155]">
                <div className="p-3 bg-white border border-[#E2E6EC] rounded">
                  <div className="font-semibold text-[#0F172A] mb-1">泊松分布概率</div>
                  理想随机哈希下，单桶节点数达到 8 的概率仅约 <span className="font-mono">0.00000006</span>（六千万分之一），红黑树是防哈希碰撞攻击的兜底方案。
                </div>
                <div className="p-3 bg-white border border-[#E2E6EC] rounded">
                  <div className="font-semibold text-[#0F172A] mb-1">为什么先扩容不直接树化</div>
                  数组容量 {'<'} 64 时桶数量偏少，冲突往往只是拥挤所致；直接扩容能用更低开销把长链表打散。
                </div>
                <div className="p-3 bg-white border border-[#E2E6EC] rounded">
                  <div className="font-semibold text-[#0F172A] mb-1">为什么 8 转树、6 退化</div>
                  留出 7 这个缓冲区间，防止节点在阈值附近频繁插入/删除时引发链表与红黑树反复转换（抖动）。
                </div>
              </div>
            </div>
          )}

          {/* Selected Node Inspector Strip */}
          {selectedNode && (
            <div className="px-5 py-3.5 border-t border-[#E2E6EC] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-4 text-xs">
              <div className="space-y-1 font-mono tabular-nums">
                <div className="text-[#0F172A] font-semibold">
                  节点详情：{selectedNode.key} → {selectedNode.value}
                  <span className="font-normal text-[#64748B] ml-2">
                    (桶下标 {selectedNode.bucketIndex})
                  </span>
                </div>
                <div className="text-[#475569]">
                  原 hashCode: {formatBinary32(selectedNode.rawHash)} ({selectedNode.rawHash})
                </div>
                <div className="text-[#0F766E]">
                  扰动后 hash: {formatBinary32(selectedNode.perturbedHash)} (
                  {selectedNode.perturbedHash})
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNode(null)}
                className="text-xs text-[#64748B] hover:text-[#0F172A] cursor-pointer whitespace-nowrap"
              >
                收起
              </button>
            </div>
          )}
        </div>

        {/* Control & Concept Deck */}
        <div className="lg:col-span-4 space-y-5">
          {/* Put operation form */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <h2 className="text-sm font-semibold text-[#0F172A] mb-3">
              写入键值对 put(key, value)
            </h2>
            <form onSubmit={handleFormSubmit} className="space-y-3">
              <div className="grid grid-cols-5 gap-2.5">
                <div className="col-span-3">
                  <label htmlFor="put-key" className="block text-[11px] text-[#64748B] mb-1">
                    键 Key（字符串）
                  </label>
                  <input
                    id="put-key"
                    type="text"
                    value={inputKey}
                    onChange={(e) => setInputKey(e.target.value)}
                    placeholder="如 java"
                    className="w-full h-9 px-3 rounded border border-[#CBD5E1] text-sm font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8]"
                  />
                </div>
                <div className="col-span-2">
                  <label htmlFor="put-val" className="block text-[11px] text-[#64748B] mb-1">
                    值 Value
                  </label>
                  <input
                    id="put-val"
                    type="text"
                    value={inputVal}
                    onChange={(e) => setInputVal(e.target.value)}
                    placeholder="如 21"
                    className="w-full h-9 px-3 rounded border border-[#CBD5E1] text-sm font-mono text-[#0F172A] focus:outline-none focus:border-[#1D4ED8] focus:ring-1 focus:ring-[#1D4ED8]"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full h-9 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                执行并播放写入动画
              </button>
            </form>

            {/* Quick scenarios */}
            <div className="mt-4 pt-4 border-t border-[#E2E6EC]">
              <div className="text-[11px] text-[#64748B] mb-2">一键场景演示</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowTreeShowcase(false);
                    onTriggerCollision();
                  }}
                  className="px-2.5 py-2 rounded border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-medium text-[#0F172A] cursor-pointer text-left transition-colors"
                >
                  触发哈希冲突
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowTreeShowcase(false);
                    onTriggerResize();
                  }}
                  className="px-2.5 py-2 rounded border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-medium text-[#0F172A] cursor-pointer text-left transition-colors"
                >
                  触发自动扩容
                </button>
                <button
                  type="button"
                  onClick={() => setShowTreeShowcase(true)}
                  className="px-2.5 py-2 rounded border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-medium text-[#0F172A] cursor-pointer text-left transition-colors"
                >
                  查看红黑树形态
                </button>
                <button
                  type="button"
                  onClick={onSendToResize}
                  className="px-2.5 py-2 rounded border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-medium text-[#0F766E] cursor-pointer text-left transition-colors flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  导入扩容动画
                </button>
              </div>
            </div>
          </div>

          {/* Parameters card */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#0F172A]">核心参数调节</h2>
              <button
                type="button"
                onClick={() => {
                  setShowTreeShowcase(false);
                  onReset(8, 0.75);
                }}
                className="text-xs text-[#64748B] hover:text-[#0F172A] flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                重置默认
              </button>
            </div>

            <div>
              <div className="text-[11px] text-[#64748B] mb-2">初始容量 initialCapacity（2 的幂）</div>
              <div className="grid grid-cols-3 gap-2">
                {[4, 8, 16].map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => {
                      setShowTreeShowcase(false);
                      onReset(cap, mapState.loadFactor);
                    }}
                    className={`py-1.5 rounded border text-xs font-mono font-semibold cursor-pointer transition-colors ${
                      mapState.capacity === cap
                        ? 'bg-[#0F172A] border-[#0F172A] text-white'
                        : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {cap}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="load-factor-slider" className="text-[#475569]">
                  负载因子 loadFactor
                </label>
                <span className="font-mono font-semibold tabular-nums text-[#0F172A]">
                  {mapState.loadFactor.toFixed(2)}（默认 0.75）
                </span>
              </div>
              <input
                id="load-factor-slider"
                type="range"
                min={0.5}
                max={1}
                step={0.05}
                value={mapState.loadFactor}
                onChange={(e) => onChangeLoadFactor(parseFloat(e.target.value))}
                className="w-full accent-[#1D4ED8] cursor-pointer"
              />
              <div className="flex justify-between text-[10.5px] text-[#64748B] font-mono mt-1">
                <span>0.50（省时间）</span>
                <span>0.75（平衡）</span>
                <span>1.00（省空间）</span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2E6EC] text-xs leading-relaxed text-[#475569]">
              <strong className="text-[#0F172A]">为什么默认负载因子是 0.75？</strong>
              这是时间与空间的折中值：过高（如 1.0）会导致桶满才扩容、冲突飙升；过低（如 0.5）会浪费近一半数组内存。
              配合 0.75，单桶链表长度分布紧密贴合泊松分布（λ ≈ 0.5）。
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
