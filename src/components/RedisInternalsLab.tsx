import { useMemo, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Play, RotateCcw } from 'lucide-react';

const SKIPLIST_SCORES = [3, 7, 12, 19, 25, 31, 42, 56];
// Deterministic skiplist towers (0-indexed level presence)
const NODE_LEVELS: Record<number, number> = {
  3: 3,
  7: 1,
  12: 2,
  19: 1,
  25: 3,
  31: 1,
  42: 2,
  56: 1,
};

interface SearchTraceStep {
  level: number;
  score: number;
  action: 'right' | 'down' | 'found' | 'miss';
  note: string;
}

function buildSkiplistTrace(target: number): SearchTraceStep[] {
  const steps: SearchTraceStep[] = [];
  let level = 3;
  let currentScore = 3; // start at lowest sentinel-like node

  steps.push({
    level,
    score: currentScore,
    action: 'right',
    note: `从最高层 L${level} 起始节点 ${currentScore} 出发，寻找目标 score = ${target}。`,
  });

  while (level >= 1) {
    const levelNodes = SKIPLIST_SCORES.filter((s) => NODE_LEVELS[s] >= level);
    const curIdx = levelNodes.indexOf(currentScore);
    const nextScore = curIdx >= 0 && curIdx + 1 < levelNodes.length ? levelNodes[curIdx + 1] : null;

    if (currentScore === target) {
      steps.push({
        level,
        score: currentScore,
        action: 'found',
        note: `在 L${level} 精准命中目标 ${target}！搜索立即结束。`,
      });
      return steps;
    }

    if (nextScore !== null && nextScore <= target) {
      steps.push({
        level,
        score: nextScore,
        action: 'right',
        note: `L${level} 下一节点 ${nextScore} ≤ ${target}，向右快进跳过中间节点。`,
      });
      currentScore = nextScore;
      if (currentScore === target) {
        steps.push({
          level,
          score: currentScore,
          action: 'found',
          note: `在 L${level} 精准命中目标 ${target}！搜索立即结束。`,
        });
        return steps;
      }
    } else {
      if (level > 1) {
        steps.push({
          level: level - 1,
          score: currentScore,
          action: 'down',
          note: `${nextScore === null ? '右侧已到末尾' : `L${level} 下一节点 ${nextScore} > ${target}`}，从节点 ${currentScore} 下降至 L${level - 1}。`,
        });
      } else {
        steps.push({
          level: 1,
          score: currentScore,
          action: 'miss',
          note: `已抵达底层 L1，节点 ${currentScore} 与 ${nextScore ?? '末尾'} 之间不存在 ${target}，返回 nil。`,
        });
      }
      level -= 1;
    }
  }
  return steps;
}

const INITIAL_HT0: Array<string[]> = [
  ['k_a', 'k_e'],
  ['k_b'],
  ['k_c', 'k_f'],
  ['k_d'],
];

export function RedisInternalsLab() {
  // Part A: Skiplist search
  const [target, setTarget] = useState(31);
  const trace = useMemo(() => buildSkiplistTrace(target), [target]);
  const [stepIdx, setStepIdx] = useState(trace.length - 1);

  // Part B: Progressive rehash
  const [rehashIdx, setRehashIdx] = useState(1);
  const [ht1Inserted, setHt1Inserted] = useState<string[]>(['new_1']);
  const [rehashLog, setRehashLog] = useState(
    '当前处于渐进式 rehash 进行中（rehashidx = 1）：桶 [0] 已迁入 ht[1]，后续每次读写都会顺带迁移 1 个桶。'
  );

  const safeStepIdx = Math.min(stepIdx, trace.length - 1);
  const activeTrace = trace[safeStepIdx];
  const visitedPairs = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i <= safeStepIdx; i++) {
      set.add(`${trace[i].level}:${trace[i].score}`);
    }
    return set;
  }, [trace, safeStepIdx]);

  const handleMigrateOne = (reason: string) => {
    if (rehashIdx >= INITIAL_HT0.length) {
      setRehashLog('rehash 已全部完成！ht[0] 已释放，指针切换至 ht[1]，rehashidx 归位为 -1。');
      return;
    }
    const bucketKeys = INITIAL_HT0[rehashIdx];
    const nextIdx = rehashIdx + 1;
    setRehashIdx(nextIdx);
    setRehashLog(
      `${reason}：顺带迁移 ht[0][${rehashIdx}]（${bucketKeys.join(', ')}）→ ht[1]，rehashidx 推进至 ${nextIdx >= INITIAL_HT0.length ? '-1（完成）' : nextIdx}。`
    );
  };

  const handleSetNewKey = () => {
    const newKey = `new_${ht1Inserted.length + 1}`;
    setHt1Inserted((list) => [...list, newKey]);
    if (rehashIdx < INITIAL_HT0.length) {
      handleMigrateOne(`SET ${newKey}（只写入 ht[1]）`);
    } else {
      setRehashLog(`SET ${newKey} 已直接写入新表 ht[1]。`);
    }
  };

  const handleResetRehash = () => {
    setRehashIdx(0);
    setHt1Inserted([]);
    setRehashLog('已触发扩容（rehashidx = 0），准备将 ht[0] 渐进迁移至 2 倍容量的新表 ht[1]。');
  };

  const linearIndex = SKIPLIST_SCORES.indexOf(target);
  const linearSteps = linearIndex >= 0 ? linearIndex + 1 : SKIPLIST_SCORES.length;

  return (
    <div className="max-w-[1320px] mx-auto px-6">
      {/* Section 01: Skiplist */}
      <section id="redis-skiplist" className="pt-10 pb-16 border-b border-[#E2E6EC]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div className="max-w-3xl">
            <div className="text-xs font-medium text-[#64748B] mb-2">
              01. ZSet 核心结构：多层级有序链表（Skiplist）
            </div>
            <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
              Redis 跳表搜索与渐进式 rehash
            </h1>
            <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
              跳表通过随机晋升多层索引指针实现平均 <span className="font-mono text-[#0F172A]">O(log n)</span> 查找，
              无需红黑树复杂的左旋/右旋修复，同时天然支持高效区间扫描（<span className="font-mono text-[#0F172A]">ZRANGEBYSCORE</span>）。
            </p>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap shrink-0">
            <span className="text-xs text-[#64748B]">目标 score：</span>
            {[12, 31, 42, 40].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => {
                  setTarget(v);
                  setStepIdx(0);
                }}
                className={`px-3 py-1.5 rounded border text-xs font-mono font-semibold cursor-pointer transition-colors ${
                  target === v
                    ? 'bg-[#0F172A] border-[#0F172A] text-white'
                    : 'bg-white border-[#CBD5E1] text-[#334155]'
                }`}
              >
                {v === 40 ? '40 (不存在)' : v}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[#334155]">
              <strong className="text-[#1D4ED8]">
                步骤 {safeStepIdx + 1}/{trace.length}：
              </strong>
              {activeTrace.note}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                disabled={safeStepIdx === 0}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white disabled:opacity-40 cursor-pointer"
                aria-label="上一步"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(trace.length - 1, i + 1))}
                disabled={safeStepIdx >= trace.length - 1}
                className="px-3 py-1.5 rounded bg-[#1D4ED8] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <ChevronRight className="w-3.5 h-3.5" />
                下一步
              </button>
              <button
                type="button"
                onClick={() => setStepIdx(trace.length - 1)}
                className="px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white text-xs text-[#334155] cursor-pointer"
              >
                直达结果
              </button>
            </div>
          </div>

          <div className="p-6 canvas-grid overflow-x-auto subtle-scroll">
            <div className="min-w-[680px] space-y-3">
              {[3, 2, 1].map((level) => (
                <div key={level} className="flex items-center gap-3">
                  <div className="w-16 shrink-0 font-mono text-xs font-semibold text-[#64748B]">
                    L{level} 层
                  </div>
                  <div
                    className="grid gap-3 flex-1"
                    style={{ gridTemplateColumns: `repeat(${SKIPLIST_SCORES.length}, minmax(0, 1fr))` }}
                  >
                    {SKIPLIST_SCORES.map((s) => {
                      const exists = NODE_LEVELS[s] >= level;
                      const isCurrent = activeTrace.level === level && activeTrace.score === s;
                      const isVisited = visitedPairs.has(`${level}:${s}`);
                      const isFound = isCurrent && activeTrace.action === 'found';

                      return (
                        <div key={s} className="flex items-center justify-center">
                          {exists ? (
                            <div
                              className={`w-full h-10 rounded border font-mono text-xs font-semibold flex items-center justify-center transition-all duration-150 ${
                                isFound
                                  ? 'bg-[#0F766E] border-[#0F766E] text-white ring-2 ring-[#5EEAD4]'
                                  : isCurrent
                                    ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                                    : isVisited
                                      ? 'bg-[#EFF6FF] border-[#3B82F6] text-[#1E3A8A]'
                                      : 'bg-white border-[#CBD5E1] text-[#334155]'
                              }`}
                            >
                              {s}
                            </div>
                          ) : (
                            <div className="w-full h-px bg-[#CBD5E1]" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 pt-3 border-t border-[#E2E6EC] flex flex-wrap items-center justify-between gap-4 text-xs text-[#475569]">
              <div className="font-mono tabular-nums">
                跳表步数：<strong className="text-[#0F766E]">{trace.length} 步</strong>
                <span className="mx-2 text-[#94A3B8]">vs</span>
                普通单链表遍历：<strong className="text-[#B45309]">{linearSteps} 步</strong>
              </div>
              <span>
                为什么不用红黑树？跳表在<strong>范围查询、实现简洁度、低内存指针开销</strong>上均更贴合 Redis 场景。
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Section 02: Progressive Rehash */}
      <section id="redis-rehash" className="py-14">
        <div className="max-w-3xl mb-6">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            02. 单线程保命设计：dict 渐进式 rehash
          </div>
          <h2 className="text-[clamp(1.5rem,2.4vw,2.1rem)] font-bold tracking-tight text-[#0F172A]">
            不一次性搬完：把扩容成本均摊到每次读写
          </h2>
          <p className="mt-2 text-[14.5px] leading-[1.7] text-[#475569]">
            Redis 主命令循环是单线程的，若像 HashMap 那样在百万级 key 下一次性扩容迁移，会直接卡死服务数秒。
            Redis 维护 <span className="font-mono text-[#0F172A]">ht[0]</span> 与 <span className="font-mono text-[#0F172A]">ht[1]</span> 两张表，用 <span className="font-mono text-[#0F172A]">rehashidx</span> 记录进度逐步搬迁。
          </p>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-mono font-semibold text-[#0F172A] tabular-nums">
              rehashidx = {rehashIdx >= INITIAL_HT0.length ? '-1 (已完成)' : rehashIdx}
            </span>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => handleMigrateOne('后台 cron / GET 查询')}
                disabled={rehashIdx >= INITIAL_HT0.length}
                className="px-3 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
              >
                <Play className="w-3.5 h-3.5" />
                迁移 1 桶
              </button>
              <button
                type="button"
                onClick={handleSetNewKey}
                className="px-3 py-1.5 rounded border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-medium text-[#0F766E] cursor-pointer"
              >
                执行 SET 新键（只入 ht[1]）
              </button>
              <button
                type="button"
                onClick={handleResetRehash}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white cursor-pointer"
                aria-label="重置"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-6 canvas-grid">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* ht[0] */}
              <div className="p-4 rounded-md bg-white border border-[#CBD5E1] space-y-2">
                <div className="text-xs font-mono font-semibold text-[#475569] mb-2">
                  旧表 ht[0]（只读/删除，只减不增）
                </div>
                {INITIAL_HT0.map((keys, idx) => {
                  const migrated = idx < rehashIdx;
                  const isCurrent = idx === rehashIdx;
                  return (
                    <div
                      key={idx}
                      className={`px-3 py-2 rounded border font-mono text-xs flex items-center justify-between ${
                        migrated
                          ? 'bg-[#F8FAFC] border-dashed border-[#CBD5E1] text-[#94A3B8] line-through'
                          : isCurrent
                            ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#92400E] font-semibold'
                            : 'bg-white border-[#CBD5E1] text-[#0F172A]'
                      }`}
                    >
                      <span>[{idx}] {migrated ? '已迁空' : keys.join(' → ')}</span>
                      {isCurrent && <span className="text-[10.5px]">← rehashidx</span>}
                    </div>
                  );
                })}
              </div>

              {/* ht[1] */}
              <div className="p-4 rounded-md bg-white border border-[#0F766E] space-y-2">
                <div className="text-xs font-mono font-semibold text-[#0F766E] mb-2">
                  新表 ht[1]（2 倍容量 · 接收迁移 + 新写入）
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  {Array.from({ length: 8 }, (_, idx) => {
                    const fromHt0 = idx < rehashIdx ? INITIAL_HT0[idx] : [];
                    const extra = idx === 4 ? ht1Inserted : [];
                    const merged = [...fromHt0, ...extra];
                    return (
                      <div
                        key={idx}
                        className={`px-2.5 py-2 rounded border ${
                          merged.length > 0
                            ? 'bg-[#F0FDFA] border-[#5EEAD4] text-[#115E59] font-medium'
                            : 'bg-[#F8FAFC] border-dashed border-[#CBD5E1] text-[#94A3B8]'
                        }`}
                      >
                        [{idx}] {merged.length > 0 ? merged.join(', ') : 'null'}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-4 p-3.5 rounded bg-white border border-[#E2E6EC] text-xs text-[#334155] flex items-center gap-2">
              <ArrowRight className="w-4 h-4 text-[#1D4ED8] shrink-0" />
              <span>{rehashLog}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
