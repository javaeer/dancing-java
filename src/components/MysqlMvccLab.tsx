import { useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, RotateCcw, ShieldCheck, Unlock } from 'lucide-react';

type IsolationLevel = 'RC' | 'RR';
type LockQueryMode = 'unique_hit' | 'range_scan' | 'gap_miss';

interface VersionNode {
  trxId: number;
  balance: number;
  committed: boolean;
  label: string;
}

interface MvccStep {
  title: string;
  actor: string;
  description: string;
  activeReadStep: boolean;
  readView: {
    mIds: number[];
    minTrxId: number;
    maxTrxId: number;
    creatorTrxId: number;
  };
  chain: VersionNode[];
}

const MVCC_TIMELINE: MvccStep[] = [
  {
    title: '步骤 1：初始快照与 T100 第一次查询',
    actor: 'T100 开启事务并执行 SELECT balance',
    description: '此时只有历史已提交版本 trx_id=90（balance=1000）。T100 生成首个 ReadView：活跃事务列表 m_ids=[100, 101, 102]，min=100，max=103。',
    activeReadStep: true,
    readView: { mIds: [100, 101, 102], minTrxId: 100, maxTrxId: 103, creatorTrxId: 100 },
    chain: [
      { trxId: 90, balance: 1000, committed: true, label: '历史已提交' },
    ],
  },
  {
    title: '步骤 2：T101 修改余额并提交',
    actor: 'T101: UPDATE balance=800; COMMIT;',
    description: 'T101 写入新版本并保留 roll_pointer 指向旧版本 90，随后 COMMIT。注意：Undo Log 版本链头部变为 trx_id=101。',
    activeReadStep: false,
    readView: { mIds: [100, 101, 102], minTrxId: 100, maxTrxId: 103, creatorTrxId: 100 },
    chain: [
      { trxId: 101, balance: 800, committed: true, label: 'T101 已提交' },
      { trxId: 90, balance: 1000, committed: true, label: '历史已提交' },
    ],
  },
  {
    title: '步骤 3：T102 再次修改但未提交',
    actor: 'T102: UPDATE balance=500;（未提交）',
    description: 'T102 在版本链最前端追加 trx_id=102（未提交），此时版本链包含 102 → 101 → 90 三个节点。',
    activeReadStep: false,
    readView: { mIds: [100, 102], minTrxId: 100, maxTrxId: 103, creatorTrxId: 100 },
    chain: [
      { trxId: 102, balance: 500, committed: false, label: 'T102 未提交' },
      { trxId: 101, balance: 800, committed: true, label: 'T101 已提交' },
      { trxId: 90, balance: 1000, committed: true, label: '历史已提交' },
    ],
  },
  {
    title: '步骤 4：T100 第二次查询（RC vs RR 分水岭）',
    actor: 'T100 再次执行 SELECT balance',
    description: 'RC 每次 SELECT 都重建 ReadView（m_ids=[100,102]，101 已不在活跃列表），读到 800（不可重复读）；RR 复用步骤 1 的旧 ReadView（101 仍在旧 m_ids 中），继续读到 1000。',
    activeReadStep: true,
    readView: { mIds: [100, 102], minTrxId: 100, maxTrxId: 103, creatorTrxId: 100 },
    chain: [
      { trxId: 102, balance: 500, committed: false, label: 'T102 未提交' },
      { trxId: 101, balance: 800, committed: true, label: 'T101 已提交' },
      { trxId: 90, balance: 1000, committed: true, label: '历史已提交' },
    ],
  },
];

function evaluateVisibility(
  trxId: number,
  rv: MvccStep['readView']
): { visible: boolean; reason: string } {
  if (trxId === rv.creatorTrxId) {
    return { visible: true, reason: `trx_id(${trxId}) == creator_trx_id → 本事务修改，可见` };
  }
  if (trxId < rv.minTrxId) {
    return { visible: true, reason: `trx_id(${trxId}) < min_trx_id(${rv.minTrxId}) → 生成快照前已提交，可见` };
  }
  if (trxId >= rv.maxTrxId) {
    return { visible: false, reason: `trx_id(${trxId}) >= max_trx_id(${rv.maxTrxId}) → 快照后开启的事务，不可见` };
  }
  if (rv.mIds.includes(trxId)) {
    return { visible: false, reason: `trx_id(${trxId}) ∈ m_ids[${rv.mIds.join(',')}] → 快照时仍未提交，不可见` };
  }
  return { visible: true, reason: `trx_id(${trxId}) ∉ m_ids[${rv.mIds.join(',')}] → 快照前已提交，可见` };
}

const INDEX_KEYS = [10, 20, 30, 40];

interface LockScenario {
  id: LockQueryMode;
  label: string;
  sql: string;
  lockType: string;
  summary: string;
  blockedPredicate: (insertId: number) => boolean;
  lockedRanges: Array<{ from: number; to: number; type: 'record' | 'gap' | 'next-key'; label: string }>;
}

const LOCK_SCENARIOS: LockScenario[] = [
  {
    id: 'unique_hit',
    label: '唯一索引等值命中',
    sql: 'SELECT * FROM t WHERE id = 20 FOR UPDATE;',
    lockType: '退化为 Record Lock（记录锁）',
    summary: '命中唯一索引且存在记录 id=20，Next-Key Lock 退化为单行记录锁，仅阻塞对 id=20 的写操作，间隙插入不受影响。',
    blockedPredicate: (id) => id === 20,
    lockedRanges: [{ from: 20, to: 20, type: 'record', label: 'Record [20]' }],
  },
  {
    id: 'range_scan',
    label: '范围当前读（防幻读）',
    sql: 'SELECT * FROM t WHERE id > 10 AND id <= 30 FOR UPDATE;',
    lockType: 'Next-Key Lock（临键锁：间隙 + 记录）',
    summary: '锁定左开右闭区间 (10, 20] 与 (20, 30]，不仅锁住已有记录 20 和 30，还锁住中间间隙，防止其他事务插入新行制造幻读。',
    blockedPredicate: (id) => id > 10 && id <= 30,
    lockedRanges: [
      { from: 10, to: 20, type: 'next-key', label: 'Next-Key (10, 20]' },
      { from: 20, to: 30, type: 'next-key', label: 'Next-Key (20, 30]' },
    ],
  },
  {
    id: 'gap_miss',
    label: '等值未命中（空隙）',
    sql: 'SELECT * FROM t WHERE id = 25 FOR UPDATE;',
    lockType: '退化为 Gap Lock（间隙锁）',
    summary: '未找到 id=25，InnoDB 退化为纯间隙锁 (20, 30)，阻塞其他事务在此区间插入任何新记录（如 21~29），但允许修改 20 和 30 本身。',
    blockedPredicate: (id) => id > 20 && id < 30,
    lockedRanges: [{ from: 20, to: 30, type: 'gap', label: 'Gap (20, 30)' }],
  },
];

export function MysqlMvccLab() {
  const [isolation, setIsolation] = useState<IsolationLevel>('RR');
  const [stepIdx, setStepIdx] = useState(3);
  const [lockMode, setLockMode] = useState<LockQueryMode>('range_scan');
  const [testInsertId, setTestInsertId] = useState(25);

  const step = MVCC_TIMELINE[stepIdx];
  const effectiveReadView =
    isolation === 'RR' ? MVCC_TIMELINE[0].readView : step.readView;

  const evaluations = step.chain.map((node) => ({
    node,
    ...evaluateVisibility(node.trxId, effectiveReadView),
  }));
  const matchedNode = evaluations.find((e) => e.visible);

  const lockScenario = LOCK_SCENARIOS.find((s) => s.id === lockMode) ?? LOCK_SCENARIOS[0];
  const isBlocked = lockScenario.blockedPredicate(testInsertId);

  const mapX = (val: number) => 60 + ((val - 0) / 50) * 680;

  return (
    <div id="mvcc-readview" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      {/* Hero */}
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v2 第一波 · MySQL InnoDB 并发控制（补齐 90%+ JD 核心缺口）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          MVCC 版本链、ReadView 可见性与间隙锁防幻读
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          真实 JD 不再只问 B+ 树高度，而是追问：<strong>为什么 RR 能做到可重复读？</strong>
          <strong>RC 和 RR 的 ReadView 到底差在哪一步？</strong>
          <strong>当前读又是怎么靠 Next-Key Lock 堵住幻读的？</strong>
        </p>
      </section>

      {/* Lab 1: MVCC ReadView Simulator */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 快照读核心算法</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              Undo Log 版本链与 ReadView 四元组判等演练
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
              {(['RC', 'RR'] as IsolationLevel[]).map((level) => (
                <button
                  key={level}
                  type="button"
                  onClick={() => setIsolation(level)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                    isolation === level
                      ? 'bg-white text-[#1D4ED8] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {level === 'RC' ? 'RC（读已提交）' : 'RR（可重复读）'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                disabled={stepIdx === 0}
                className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                aria-label="上一步"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums text-[#475569] px-1">
                {stepIdx + 1} / {MVCC_TIMELINE.length}
              </span>
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(MVCC_TIMELINE.length - 1, i + 1))}
                disabled={stepIdx === MVCC_TIMELINE.length - 1}
                className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                aria-label="下一步"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setStepIdx(0)}
                className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                aria-label="重置"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Timeline Step Strip */}
        <div className="px-6 py-3 border-b border-[#E2E6EC] grid grid-cols-2 lg:grid-cols-4 gap-2 bg-white">
          {MVCC_TIMELINE.map((s, idx) => (
            <button
              key={s.title}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`text-left px-3 py-2 rounded-md border text-xs cursor-pointer transition-colors ${
                stepIdx === idx
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#0F172A]'
                  : 'border-[#E2E6EC] text-[#475569] hover:bg-[#F8FAFC]'
              }`}
            >
              <div className="font-mono text-[11px] font-semibold text-[#1D4ED8]">T{idx + 1}</div>
              <div className="font-medium truncate mt-0.5">{s.actor}</div>
            </button>
          ))}
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 canvas-grid">
          {/* Active ReadView Box */}
          <div className="lg:col-span-4 bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
            <div>
              <div className="text-xs font-mono text-[#64748B]">当前生效 ReadView（{isolation}）</div>
              <div className="text-sm font-bold text-[#0F172A] mt-0.5">
                {isolation === 'RR' ? '复用首个快照（不刷新）' : '每次 SELECT 重新生成快照'}
              </div>
            </div>

            <div className="space-y-2.5 text-xs font-mono">
              <div className="flex justify-between py-1.5 border-b border-[#F1F5F9]">
                <span className="text-[#64748B]">m_ids (活跃未提交)</span>
                <span className="font-semibold text-[#1D4ED8]">[{effectiveReadView.mIds.join(', ')}]</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#F1F5F9]">
                <span className="text-[#64748B]">min_trx_id</span>
                <span className="font-semibold text-[#0F172A]">{effectiveReadView.minTrxId}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#F1F5F9]">
                <span className="text-[#64748B]">max_trx_id (预分配)</span>
                <span className="font-semibold text-[#0F172A]">{effectiveReadView.maxTrxId}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-[#64748B]">creator_trx_id</span>
                <span className="font-semibold text-[#0F766E]">{effectiveReadView.creatorTrxId}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E2E6EC]">
              <div className="text-[11px] text-[#64748B]">本步 T100 读取结果</div>
              <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F766E]">
                balance = {matchedNode ? matchedNode.node.balance : 'NULL'}
              </div>
              <div className="mt-1 text-[11px] text-[#475569]">
                {stepIdx === 3 && isolation === 'RC'
                  ? '较步骤 1（1000）发生变化 → 出现不可重复读！'
                  : stepIdx === 3 && isolation === 'RR'
                    ? '与步骤 1（1000）保持一致 → 实现可重复读！'
                    : step.description}
              </div>
            </div>
          </div>

          {/* Undo Log Chain Visualization */}
          <div className="lg:col-span-8 bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-mono text-[#64748B]">Undo Log 版本链（顺着 roll_pointer 向旧回溯）</div>
                <div className="text-sm font-bold text-[#0F172A] mt-0.5">{step.title}</div>
              </div>
              <span className="text-xs font-mono text-[#475569]">从新 → 旧逐一判定</span>
            </div>

            <div className="space-y-3">
              {evaluations.map(({ node, visible, reason }, idx) => {
                const isWinner = matchedNode?.node.trxId === node.trxId;
                return (
                  <div key={node.trxId} className="space-y-2">
                    <div
                      className={`p-4 rounded-lg border transition-colors ${
                        isWinner
                          ? 'border-[#0F766E] bg-[#F0FDFA]'
                          : 'border-[#E2E6EC] bg-[#F8FAFC]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-xs font-mono font-bold text-[#0F172A]">
                            trx_id = {node.trxId}
                          </span>
                          <span className="text-xs font-mono text-[#475569]">
                            balance = <strong className="text-[#0F172A]">{node.balance}</strong>
                          </span>
                          <span className="text-[11px] text-[#64748B]">({node.label})</span>
                        </div>

                        <span
                          className={`text-xs font-semibold ${
                            isWinner
                              ? 'text-[#0F766E]'
                              : visible
                                ? 'text-[#64748B]'
                                : 'text-[#B91C1C]'
                          }`}
                        >
                          {isWinner ? '✓ 命中返回此版本' : visible ? '已被更新版本覆盖' : '✗ 不可见，继续回溯'}
                        </span>
                      </div>
                      <div className="mt-2 text-xs font-mono text-[#475569]">{reason}</div>
                    </div>
                    {idx < evaluations.length - 1 && (
                      <div className="text-center text-[11px] font-mono text-[#94A3B8]">
                        ↓ roll_pointer 指向旧版本
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#E2E6EC] text-xs leading-relaxed text-[#475569]">
              {step.description}
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: Next-Key Lock / Gap Lock SVG Sandbox */}
      <section id="mysql-gaplock" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · 当前读防幻读（RR 隔离级别）</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              Record Lock / Gap Lock / Next-Key Lock 加锁区间沙盘
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {LOCK_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => setLockMode(sc.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  lockMode === sc.id
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {sc.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-7 p-4 bg-[#0F172A] rounded-md text-xs font-mono text-[#E2E8F0]">
              <div className="text-[#94A3B8] mb-1">-- 事务 A 执行当前读：</div>
              <div className="text-[#38BDF8] font-semibold">{lockScenario.sql}</div>
            </div>
            <div className="lg:col-span-5 p-4 bg-[#F8FAFC] border border-[#E2E6EC] rounded-md space-y-1">
              <div className="text-xs font-semibold text-[#1D4ED8]">{lockScenario.lockType}</div>
              <p className="text-xs text-[#475569] leading-relaxed">{lockScenario.summary}</p>
            </div>
          </div>

          {/* Interactive Number Line SVG */}
          <div className="border border-[#E2E6EC] rounded-lg bg-[#FAFBFD] p-4 overflow-x-auto">
            <svg viewBox="0 0 800 185" className="w-full min-w-[640px] h-auto" role="img" aria-label="InnoDB 索引间隙锁区间示意图">
              {/* Base Axis */}
              <line x1="40" y1="100" x2="760" y2="100" stroke="#CBD5E1" strokeWidth="2" />
              <text x="40" y="130" fontSize="11" fill="#94A3B8" fontFamily="IBM Plex Mono, monospace">0</text>
              <text x="742" y="130" fontSize="11" fill="#94A3B8" fontFamily="IBM Plex Mono, monospace">+∞</text>

              {/* Locked Zones */}
              {lockScenario.lockedRanges.map((rng) => {
                const x1 = mapX(rng.from);
                const x2 = mapX(rng.to);
                if (rng.type === 'record') {
                  return (
                    <g key={rng.label}>
                      <rect
                        x={x1 - 22}
                        y={72}
                        width={44}
                        height={56}
                        rx="8"
                        fill="#FEE2E2"
                        stroke="#B91C1C"
                        strokeWidth="2"
                      />
                      <text x={x1} y="56" textAnchor="middle" fontSize="11" fontWeight="600" fill="#B91C1C" fontFamily="IBM Plex Mono, monospace">
                        {rng.label}
                      </text>
                    </g>
                  );
                }
                const fill = rng.type === 'gap' ? '#FEF3C7' : '#FEE2E2';
                const stroke = rng.type === 'gap' ? '#B45309' : '#B91C1C';
                return (
                  <g key={rng.label}>
                    <rect
                      x={x1}
                      y={78}
                      width={x2 - x1}
                      height={44}
                      rx="6"
                      fill={fill}
                      stroke={stroke}
                      strokeWidth="2"
                      strokeDasharray={rng.type === 'gap' ? '6 4' : undefined}
                    />
                    <text x={(x1 + x2) / 2} y="60" textAnchor="middle" fontSize="11" fontWeight="600" fill={stroke} fontFamily="IBM Plex Mono, monospace">
                      {rng.label}
                    </text>
                  </g>
                );
              })}

              {/* Existing Index Keys */}
              {INDEX_KEYS.map((k) => {
                const x = mapX(k);
                return (
                  <g key={k}>
                    <circle cx={x} cy="100" r="16" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2" />
                    <text x={x} y="104" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F172A" fontFamily="IBM Plex Mono, monospace">
                      {k}
                    </text>
                    <text x={x} y="138" textAnchor="middle" fontSize="10" fill="#64748B" fontFamily="IBM Plex Mono, monospace">
                      id={k}
                    </text>
                  </g>
                );
              })}

              {/* Candidate Insert Marker */}
              <g>
                <line
                  x1={mapX(testInsertId)}
                  y1={18}
                  x2={mapX(testInsertId)}
                  y2={155}
                  stroke={isBlocked ? '#B91C1C' : '#0F766E'}
                  strokeWidth="2"
                  strokeDasharray="4 3"
                />
                <circle
                  cx={mapX(testInsertId)}
                  cy={158}
                  r="6"
                  fill={isBlocked ? '#B91C1C' : '#0F766E'}
                />
                <text
                  x={mapX(testInsertId)}
                  y={178}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="700"
                  fill={isBlocked ? '#B91C1C' : '#0F766E'}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  事务 B 测试 id={testInsertId}
                </text>
              </g>
            </svg>
          </div>

          {/* Interactive Probe Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 border border-[#E2E6EC] rounded-md bg-white">
            <div className="space-y-2 flex-1">
              <div className="text-xs font-semibold text-[#0F172A]">
                模拟事务 B 并发操作：<span className="font-mono text-[#1D4ED8]">INSERT / UPDATE id = {testInsertId}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {[5, 15, 20, 25, 30, 35, 45].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setTestInsertId(val)}
                    className={`px-3 py-1 text-xs font-mono rounded border cursor-pointer transition-colors ${
                      testInsertId === val
                        ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-bold'
                        : 'border-[#E2E6EC] text-[#475569] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    id={val}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`shrink-0 px-4 py-3 rounded-md border flex items-center gap-2.5 text-xs font-semibold ${
                isBlocked
                  ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                  : 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]'
              }`}
            >
              {isBlocked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
              <div>
                <div>{isBlocked ? '阻塞等待（LOCK WAIT）' : '立即放行（ALLOWED）'}</div>
                <div className="text-[11px] font-normal mt-0.5">
                  {isBlocked ? '落入锁保护区间，成功阻止幻读/冲突写入' : '未命中锁保护区间，并发事务可正常推进'}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-xs text-[#475569] pt-2 border-t border-[#E2E6EC]">
            <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
            <span>
              面试高频追问总结：InnoDB 的 <strong>RR 隔离级别 = 快照读（MVCC ReadView 复用） + 当前读（Next-Key Lock 临键锁）</strong>，
              二者联手解决不可重复读与绝大部分幻读场景。
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
