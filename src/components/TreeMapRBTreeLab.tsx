import { useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { FollowUpPanel } from './lab/LabKit';

type RbCase = 'recolor' | 'll_right' | 'lr_double';

interface TreeNodePos {
  val: number;
  color: 'red' | 'black';
  x: number;
  y: number;
  label?: string;
}

interface TreeEdge {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

function getTreeSnapshot(rbCase: RbCase, step: number): {
  title: string;
  desc: string;
  nodes: TreeNodePos[];
  edges: TreeEdge[];
} {
  if (rbCase === 'recolor') {
    if (step === 0) {
      return {
        title: '1. 插入新节点 10（红）触发「红红冲突」',
        desc: '父节点 15（红）与新节点 10（红）违反红黑树规则「不能有两个连续红节点」；此时叔节点 35 为红色。',
        nodes: [
          { val: 25, color: 'black', x: 300, y: 40, label: '祖父(G)' },
          { val: 15, color: 'red', x: 185, y: 112, label: '父(P)' },
          { val: 35, color: 'red', x: 415, y: 112, label: '叔(U)' },
          { val: 10, color: 'red', x: 105, y: 184, label: '新(N)' },
        ],
        edges: [
          { x1: 300, y1: 40, x2: 185, y2: 112 },
          { x1: 300, y1: 40, x2: 415, y2: 112 },
          { x1: 185, y1: 112, x2: 105, y2: 184 },
        ],
      };
    }
    if (step === 1) {
      return {
        title: '2. 变色：父 P 与叔 U 染黑，祖父 G 染红',
        desc: '保持左右子树黑高完全一致（无需旋转！），并将祖父 25 暂时染红继续向上检查。',
        nodes: [
          { val: 25, color: 'red', x: 300, y: 40, label: '祖父(G)' },
          { val: 15, color: 'black', x: 185, y: 112, label: '父(P)' },
          { val: 35, color: 'black', x: 415, y: 112, label: '叔(U)' },
          { val: 10, color: 'red', x: 105, y: 184, label: '新(N)' },
        ],
        edges: [
          { x1: 300, y1: 40, x2: 185, y2: 112 },
          { x1: 300, y1: 40, x2: 415, y2: 112 },
          { x1: 185, y1: 112, x2: 105, y2: 184 },
        ],
      };
    }
    return {
      title: '3. 根节点强制染黑，平衡修复完成！',
      desc: '由于 25 是整棵树的根，依据性质 2「根节点必须是黑色」染回黑色，全部 5 条红黑性质恢复成立。',
      nodes: [
        { val: 25, color: 'black', x: 300, y: 40, label: '根(B)' },
        { val: 15, color: 'black', x: 185, y: 112, label: '父(B)' },
        { val: 35, color: 'black', x: 415, y: 112, label: '叔(B)' },
        { val: 10, color: 'red', x: 105, y: 184, label: '新(R)' },
      ],
      edges: [
        { x1: 300, y1: 40, x2: 185, y2: 112 },
        { x1: 300, y1: 40, x2: 415, y2: 112 },
        { x1: 185, y1: 112, x2: 105, y2: 184 },
      ],
    };
  }

  if (rbCase === 'll_right') {
    if (step === 0) {
      return {
        title: '1. LL 型失衡：10(R) 插入 15(R) 的左子树，叔节点为空(黑)',
        desc: '此时无法仅靠变色修复（左边黑高会多 1），必须围绕祖父 25 执行一次右旋 + 变色。',
        nodes: [
          { val: 25, color: 'black', x: 340, y: 40, label: '祖父(G)' },
          { val: 15, color: 'red', x: 230, y: 112, label: '父(P)' },
          { val: 10, color: 'red', x: 130, y: 184, label: '新(N)' },
        ],
        edges: [
          { x1: 340, y1: 40, x2: 230, y2: 112 },
          { x1: 230, y1: 112, x2: 130, y2: 184 },
        ],
      };
    }
    if (step === 1) {
      return {
        title: '2. 围绕祖父 25 执行右旋（Rotate Right）',
        desc: '父节点 15 上升为新子根，原祖父 25 顺时针降为其右孩子。',
        nodes: [
          { val: 15, color: 'red', x: 300, y: 40, label: '新根(P)' },
          { val: 10, color: 'red', x: 185, y: 118, label: '左(N)' },
          { val: 25, color: 'black', x: 415, y: 118, label: '右(G)' },
        ],
        edges: [
          { x1: 300, y1: 40, x2: 185, y2: 118 },
          { x1: 300, y1: 40, x2: 415, y2: 118 },
        ],
      };
    }
    return {
      title: '3. 变色：新根 15 染黑，原祖父 25 染红',
      desc: '树高从 3 层压缩为 2 层，任意路径黑高严格等于 1，O(log n) 平衡恢复！',
      nodes: [
        { val: 15, color: 'black', x: 300, y: 40, label: '新根(B)' },
        { val: 10, color: 'red', x: 185, y: 118, label: '左(R)' },
        { val: 25, color: 'red', x: 415, y: 118, label: '右(R)' },
      ],
      edges: [
        { x1: 300, y1: 40, x2: 185, y2: 118 },
        { x1: 300, y1: 40, x2: 415, y2: 118 },
      ],
    };
  }

  // LR double rotation
  if (step === 0) {
    return {
      title: '1. LR 折线型失衡：20(R) 插入 15(R) 的右子树',
      desc: '25 → 15 → 20 形成折线（Left-Right），直接右旋无法拉平，必须先左旋转为 LL 型！',
      nodes: [
        { val: 25, color: 'black', x: 350, y: 40, label: '祖父(G)' },
        { val: 15, color: 'red', x: 205, y: 112, label: '父(P)' },
        { val: 20, color: 'red', x: 295, y: 184, label: '新(N)' },
      ],
      edges: [
        { x1: 350, y1: 40, x2: 205, y2: 112 },
        { x1: 205, y1: 112, x2: 295, y2: 184 },
      ],
    };
  }
  if (step === 1) {
    return {
      title: '2. 第一旋：围绕父节点 15 左旋 → 变为 LL 型',
      desc: '20 上升替代 15，15 成为 20 的左孩子，成功拉直为 25 → 20 → 15 直线。',
      nodes: [
        { val: 25, color: 'black', x: 350, y: 40, label: '祖父(G)' },
        { val: 20, color: 'red', x: 240, y: 112, label: '中(N)' },
        { val: 15, color: 'red', x: 140, y: 184, label: '左(P)' },
      ],
      edges: [
        { x1: 350, y1: 40, x2: 240, y2: 112 },
        { x1: 240, y1: 112, x2: 140, y2: 184 },
      ],
    };
  }
  return {
    title: '3. 第二旋：围绕祖父 25 右旋 + 变色',
    desc: '20 染黑登顶，15 与 25 染红分居左右，双旋平衡完成！',
    nodes: [
      { val: 20, color: 'black', x: 300, y: 40, label: '新根(B)' },
      { val: 15, color: 'red', x: 185, y: 118, label: '左(R)' },
      { val: 25, color: 'red', x: 415, y: 118, label: '右(R)' },
    ],
    edges: [
      { x1: 300, y1: 40, x2: 185, y2: 118 },
      { x1: 300, y1: 40, x2: 415, y2: 118 },
    ],
  };
}

export function TreeMapRBTreeLab() {
  const [rbCase, setRbCase] = useState<RbCase>('lr_double');
  const [step, setStep] = useState(2);
  const [nodeCount, setNodeCount] = useState(100000);

  const snapshot = getTreeSnapshot(rbCase, step);
  const avlMaxH = Math.ceil(1.44 * Math.log2(nodeCount + 2));
  const rbMaxH = Math.ceil(2 * Math.log2(nodeCount + 1));

  return (
    <div className="max-w-[1320px] mx-auto px-6">
      <section id="treemap-rbtree" className="pt-10 pb-16 border-b border-[#E2E6EC]">
        <div className="max-w-3xl mb-8">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            01. 红黑树三大自平衡修复场景动画
          </div>
          <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
            TreeMap 红黑树：左旋、右旋与变色
          </h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
            <span className="font-mono text-[#0F172A]">TreeMap</span> 与 <span className="font-mono text-[#0F172A]">HashMap</span> 树化桶底层均依赖红黑树。
            通过放宽 AVL 树的严格高度平衡，红黑树保证<strong>任意路径最长不超过最短的 2 倍</strong>，插入最多旋转 <strong>2 次</strong>即可维持 <span className="font-mono text-[#0F172A]">O(log n)</span>。
          </p>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/70 rounded-md flex-wrap">
              {(
                [
                  ['recolor', '场景 1：红叔变色'],
                  ['ll_right', '场景 2：LL 单次右旋'],
                  ['lr_double', '场景 3：LR 双旋'],
                ] as Array<[RbCase, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setRbCase(id);
                    setStep(0);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                    rbCase === id ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                  }`}
                >
                  {label}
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
                onClick={() => setStep((s) => Math.min(2, s + 1))}
                disabled={step >= 2}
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

          <div className="px-5 py-3.5 border-b border-[#E2E6EC]">
            <div className="text-sm font-semibold text-[#0F172A]">{snapshot.title}</div>
            <p className="text-xs text-[#475569] mt-1">{snapshot.desc}</p>
          </div>

          <div className="p-6 canvas-grid flex justify-center overflow-x-auto subtle-scroll">
            <svg width="600" height="232" viewBox="0 0 600 232" role="img" aria-label="红黑树旋转与变色结构图">
              {snapshot.edges.map((e, i) => (
                <line key={i} x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke="#94A3B8" strokeWidth="2.2" />
              ))}
              {snapshot.nodes.map((n) => (
                <g key={n.val} transform={`translate(${n.x}, ${n.y})`}>
                  <circle
                    r="28"
                    fill={n.color === 'black' ? '#0F172A' : '#B91C1C'}
                    stroke="#FFFFFF"
                    strokeWidth="2.5"
                  />
                  <text textAnchor="middle" y="-2" fontSize="13.5" fontWeight="700" fontFamily="IBM Plex Mono, monospace" fill="#FFFFFF">
                    {n.val}
                  </text>
                  <text textAnchor="middle" y="13" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fill="#E2E8F0">
                    {n.color === 'black' ? 'B' : 'R'}
                  </text>
                  {n.label && (
                    <text textAnchor="middle" y="42" fontSize="10.5" fill="#475569" fontWeight="500">
                      {n.label}
                    </text>
                  )}
                </g>
              ))}
            </svg>
          </div>
        </div>
      </section>

      {/* 5 Invariants Summary */}
      <section className="py-14">
        <div className="max-w-2xl mb-5">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            02. 红黑树 5 条黄金不变量
          </div>
          <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
            为什么插入新节点默认染「红色」？
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {[
            ['1. 非红即黑', '每个节点颜色要么是红色，要么是黑色。'],
            ['2. 根必为黑', '整棵树的根节点必须始终保持黑色。'],
            ['3. 叶 NIL 黑', '所有空叶子节点（NIL）均视为黑色。'],
            ['4. 无连续红', '红色节点的两个子节点都必须是黑色。'],
            ['5. 黑高一致', '任一节点到其各叶子的路径黑色节点数相等。'],
          ].map(([title, desc]) => (
            <div key={title} className="p-4 rounded-lg bg-white border border-[#E2E6EC]">
              <div className="font-semibold text-[#0F172A] mb-1.5">{title}</div>
              <p className="text-[#475569] leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>

        <p className="mt-4 text-xs text-[#475569] leading-relaxed">
          <strong className="text-[#0F172A]">答案：</strong>
          新节点染红色只会可能违背规则 4（红红冲突），局部旋转/变色即可修复；若染黑色则必定破坏规则 5（黑高失衡），影响整棵树全局结构！
        </p>

        <div className="mt-8 bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-mono text-[#1D4ED8] font-medium">03. 旗舰深挖：红黑树 vs AVL 树（读多写少 vs 写频繁）</div>
              <h3 className="text-base font-bold text-[#0F172A] mt-0.5">
                节点规模缩放下的最坏树高与删除旋转成本对比
              </h3>
            </div>
            <label className="flex items-center gap-3 text-xs text-[#475569]">
              <span>元素数量 N</span>
              <input
                type="range"
                min={1000}
                max={10000000}
                step={1000}
                value={nodeCount}
                onChange={(e) => setNodeCount(Number(e.target.value))}
                className="w-40 accent-[#1D4ED8]"
              />
              <span className="font-mono font-bold text-[#0F172A] tabular-nums">{nodeCount.toLocaleString()}</span>
            </label>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC] space-y-1">
              <div className="font-semibold text-[#1D4ED8]">AVL 树（严格平衡：|hL - hR| ≤ 1）</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#0F172A]">最坏高度 ≤ {avlMaxH}</div>
              <p className="text-[#475569]">查询略快，但删除节点可能引发 <strong>O(log n) 次</strong> 连环向上旋转，写性能波动大。</p>
            </div>
            <div className="p-4 rounded-md bg-[#F0FDFA] border border-[#99F6E4] space-y-1">
              <div className="font-semibold text-[#0F766E]">红黑树（TreeMap / epoll / CFS 调度器）</div>
              <div className="text-2xl font-bold font-mono tabular-nums text-[#115E59]">最坏高度 ≤ {rbMaxH}</div>
              <p className="text-[#334155]">插入最多 <strong>2 次旋转</strong>、删除最多 <strong>3 次旋转</strong>，综合读写最稳定。</p>
            </div>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '除了 Java TreeMap / HashMap，Linux 内核还有哪些地方重度依赖红黑树？',
            intent: '考察跨层数据结构视野',
            answer:
              '非常多！最经典的有三个：① epoll 的红黑树（高效管理数十万监听 socket fd 的增删查）；② Linux CFS 进程调度器（按 vruntime 排序挑出最饥饿进程）；③ 虚拟内存管理 VMA（快速定位地址区间）。',
          },
          {
            q: 'TreeMap 的 key 如果没实现 Comparable 且没传 Comparator 会发生什么？',
            intent: '考察 JDK 集合源码细节',
            answer:
              '构造 TreeMap 时不会报错，但在第一次 put(key, val) 时会抛出 ClassCastException（注意：JDK 8+ 即使只插入第一个元素也会做 compare(key, key) 类型校验！），且 TreeMap 默认不允许 null key。',
          },
        ]}
      />
    </div>
  );
}
