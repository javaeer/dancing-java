import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Lock,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Unlock,
} from 'lucide-react';

type RaceScenario = 'java7_cycle' | 'java8_lost_update';
type LockModel = 'hashtable' | 'jdk7_segment' | 'jdk8_cas_sync';

const RACE_STEPS: Record<RaceScenario, Array<{ title: string; desc: string }>> = {
  java7_cycle: [
    {
      title: '1. 初始状态：桶 [1] 链为 A → B → null',
      desc: '线程 T1 与 T2 同时触发 resize()，两线程都将使用 JDK 7 头插法把桶 [1] 迁移到新数组。',
    },
    {
      title: '2. T1 抢先挂起：记录 e = A，next = B',
      desc: 'T1 读取到 A 与 A.next（即 B）后恰好时间片耗尽暂停；T2 继续完整执行头插法扩容。',
    },
    {
      title: '3. T2 完成头插扩容：顺序反转为 B → A → null',
      desc: '头插法把 A 移到表头后又把 B 插到 A 前面，于是共享堆节点变成 B.next = A，A.next = null。',
    },
    {
      title: '4. T1 恢复执行：交错改写形成 A ⇄ B 环形链表',
      desc: 'T1 按旧快照依次头插 A、B 后把 A.next 指向 B，与 T2 留下的 B.next = A 闭合！此后 get() 查找不存在的键将陷入死循环，CPU 飙升至 100%。',
    },
  ],
  java8_lost_update: [
    {
      title: '1. 初始状态：桶 [3] 当前为空槽 (null)',
      desc: 'JDK 8 虽用尾插法解决了成环问题，但 putVal() 仍无任何同步锁保护。T1 准备 put("k1", "A")，T2 准备 put("k2", "B")，二者哈希碰撞同落桶 [3]。',
    },
    {
      title: '2. 并发读判空：T1 与 T2 同时看到 table[3] == null',
      desc: 'T1 刚执行完 if ((p = tab[i]) == null) 判断就被挂起；T2 也读到同一个空槽，顺利进入直接赋值分支。',
    },
    {
      title: '3. T2 先写入：table[3] = Node("k2", "B")',
      desc: 'T2 正常返回，size 加 1，以为写入已安全完成。',
    },
    {
      title: '4. T1 恢复后直接覆盖：Node("k1", "A") 吞掉 "k2"',
      desc: 'T1 不会重新检查 table[3]，直接把桶头覆写成 k1！结果 k2 永久丢失，而 size 却错误变成 2。',
    },
  ],
};

const HELP_TRANSFER_STEPS = [
  {
    title: '1. 线程 T1 发起扩容，按步长领取任务区间',
    desc: 'CHM 把长度为 16 的旧数组切成多个 stride 任务段，T1 领取高位段 [12..15] 开始迁移，避免单线程全量拷贝阻塞全局。',
  },
  {
    title: '2. 桶迁移完毕即放入 ForwardingNode (hash = -1)',
    desc: 'T1 每完成一个桶（如 [14]、[15]），就在 oldTab 该槽位放入特殊占位节点 ForwardingNode，内含指向 newTab 的引用。',
  },
  {
    title: '3. 线程 T2 读操作遇 ForwardingNode 自动转发',
    desc: 'T2 执行 get() 读到 hash == -1 时无需等待锁，直接顺着 ForwardingNode.nextTable 跳转 newTab 无锁读取最新数据！',
  },
  {
    title: '4. 线程 T2 写操作遇 ForwardingNode 协同扩容',
    desc: 'T2 执行 put() 发现正在扩容，主动调用 helpTransfer() 领取新区间 [8..11]，双线程并行迁移直到全部完成。',
  },
];

const CHM_SOURCE_TABS = [
  {
    id: 'putVal',
    label: 'putVal() CAS + synchronized',
    signature: 'java.util.concurrent.ConcurrentHashMap#putVal',
    note: '空桶用无锁 CAS 插入，仅发生哈希冲突时对桶头节点加细粒度 synchronized，并联动 helpTransfer 协助扩容。',
    code: `for (Node<K,V>[] tab = table;;) {
    if ((f = tabAt(tab, i = (n - 1) & hash)) == null) {
        // 1. 空桶：无锁 CAS 尝试抢占
        if (casTabAt(tab, i, null, new Node<K,V>(hash, key, value, null)))
            break;
    } else if ((fh = f.hash) == MOVED) {
        // 2. 正在扩容：当前线程主动参与协同迁移
        tab = helpTransfer(tab, f);
    } else {
        // 3. 哈希冲突：仅锁住当前桶头节点 f
        synchronized (f) {
            if (tabAt(tab, i) == f) {
                // 沿链表尾插或插入红黑树
            }
        }
    }
}`,
  },
  {
    id: 'get',
    label: 'get() 完全无锁读取',
    signature: 'java.util.concurrent.ConcurrentHashMap#get',
    note: '依赖 Node.val 和 Node.next 的 volatile 语义保证可见性，读操作全程无需加锁。',
    code: `public V get(Object key) {
    Node<K,V>[] tab; Node<K,V> e, p; int n, eh; K ek;
    int h = spread(key.hashCode()); // (h ^ (h >>> 16)) & 0x7fffffff
    if ((tab = table) != null && (n = tab.length) > 0 &&
        (e = tabAt(tab, (n - 1) & h)) != null) {
        if ((eh = e.hash) == h) {
            if ((ek = e.key) == key || (ek != null && key.equals(ek)))
                return e.val; // volatile 读
        } else if (eh < 0)
            // ForwardingNode(-1) / TreeBin(-2) 各自多态转发
            return (p = e.find(h, key)) != null ? p.val : null;
        while ((e = e.next) != null) {
            if (e.hash == h && ((ek = e.key) == key || (ek != null && key.equals(ek))))
                return e.val;
        }
    }
    return null;
}`,
  },
  {
    id: 'addCount',
    label: 'addCount() 分段计数',
    signature: 'baseCount + CounterCell[]',
    note: '借鉴 LongAdder 思想：低并发直接 CAS 更新 baseCount，高并发时哈希分散到 CounterCell 数组累加，彻底消除单点热点。',
    code: `// size() / mappingCount() 汇总全部计数分片
final long sumCount() {
    CounterCell[] as = counterCells; CounterCell a;
    long sum = baseCount;
    if (as != null) {
        for (int i = 0; i < as.length; ++i) {
            if ((a = as[i]) != null)
                sum += a.value;
        }
    }
    return sum;
}`,
  },
];

export function ConcurrentHashMapLab() {
  // Part A: Why HashMap is unsafe
  const [raceScenario, setRaceScenario] = useState<RaceScenario>('java7_cycle');
  const [raceStep, setRaceStep] = useState(3);
  const [racePlaying, setRacePlaying] = useState(false);

  // Part B: Lock granularity simulator
  const [lockModel, setLockModel] = useState<LockModel>('jdk8_cas_sync');
  const [targetMode, setTargetMode] = useState<'different' | 'same' | 'empty'>('different');

  // Part C: Collaborative transfer stepper
  const [transferStep, setTransferStep] = useState(2);
  const [transferPlaying, setTransferPlaying] = useState(false);

  // Source tab
  const [sourceTab, setSourceTab] = useState(CHM_SOURCE_TABS[0].id);

  useEffect(() => {
    if (!racePlaying) return;
    const t = window.setInterval(() => {
      setRaceStep((p) => {
        if (p >= RACE_STEPS[raceScenario].length - 1) {
          setRacePlaying(false);
          return p;
        }
        return p + 1;
      });
    }, 1700);
    return () => window.clearInterval(t);
  }, [racePlaying, raceScenario]);

  useEffect(() => {
    if (!transferPlaying) return;
    const t = window.setInterval(() => {
      setTransferStep((p) => {
        if (p >= HELP_TRANSFER_STEPS.length - 1) {
          setTransferPlaying(false);
          return p;
        }
        return p + 1;
      });
    }, 1700);
    return () => window.clearInterval(t);
  }, [transferPlaying]);

  const currentRaceSteps = RACE_STEPS[raceScenario];
  const currentRaceInfo = currentRaceSteps[raceStep];

  // Lock status computation for 8 buckets under T1 -> bucket 1, T2 -> bucket 5 (or 1)
  const t1Bucket = 1;
  const t2Bucket = targetMode === 'same' ? 1 : 5;

  const lockSummary = (() => {
    if (lockModel === 'hashtable') {
      return {
        label: '全局互斥锁（整表串行）',
        t2Status: '阻塞等待 T1 释放整表锁',
        concurrency: '1 / 8',
        blocked: true,
        detail:
          'Hashtable 在每个 get/put 方法上直接加 synchronized，无论操作哪个桶都必须排队，高并发读写吞吐急剧下降。',
      };
    }
    if (lockModel === 'jdk7_segment') {
      const sameSeg = Math.floor(t1Bucket / 4) === Math.floor(t2Bucket / 4);
      return {
        label: '分段锁 Segment（默认 16 段）',
        t2Status: sameSeg ? '同段竞争，等待 Segment 锁' : '不同段并行执行',
        concurrency: '2 / 4 段',
        blocked: sameSeg,
        detail:
          'JDK 7 将数组拆成 Segment（继承 ReentrantLock）。不同段可并发，但单段覆盖多个桶，且结构占用内存更重，扩容也受限于固定段数。',
      };
    }
    // JDK 8 CAS + synchronized
    if (targetMode === 'empty') {
      return {
        label: '无锁 CAS 抢占（零阻塞）',
        t2Status: '并行 CAS 写入成功',
        concurrency: '8 / 8（桶级）',
        blocked: false,
        detail:
          '两线程写入不同空桶时直接调用 casTabAt()，全程不触发任何 synchronized 重量级监视器锁，并发度随扩容自动提升！',
      };
    }
    if (targetMode === 'same') {
      return {
        label: '细粒度 synchronized（仅锁桶头 [1]）',
        t2Status: '同桶冲突，排队等待桶 [1] 头锁',
        concurrency: '桶级并发',
        blocked: true,
        detail:
          '仅在发生哈希冲突的同一个桶上短暂互斥，其余 7 个桶的读写线程完全不受影响；JVM 还会对 synchronized 做偏向锁/轻量级锁优化。',
      };
    }
    return {
      label: '细粒度 synchronized（分锁桶 [1] 与 [5]）',
      t2Status: '无冲突，两线程完全并行',
      concurrency: '8 / 8（桶级）',
      blocked: false,
      detail:
        'JDK 8 锁粒度缩小到单个桶头节点，并发能力直接等于数组长度（n）。配合 volatile 读实现 get() 100% 无锁。',
    };
  })();

  const activeSource = CHM_SOURCE_TABS.find((t) => t.id === sourceTab) ?? CHM_SOURCE_TABS[0];

  return (
    <div className="max-w-[1320px] mx-auto px-6">
      {/* Section 01: Why HashMap is Unsafe */}
      <section id="chm-race" className="pt-10 pb-16 border-b border-[#E2E6EC]">
        <div className="max-w-3xl mb-8">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            01. 为什么 HashMap 在并发下会出事？
          </div>
          <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
            ConcurrentHashMap：从并发事故到锁粒度演进
          </h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
            HashMap 为了单线程极致性能移除了所有同步控制。在多线程环境下，不仅 JDK 7 会出现著名的<strong>扩容成环死循环</strong>，
            JDK 8 依然存在<strong>并发写入覆盖丢数据</strong>风险。
          </p>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/70 rounded-md">
              <button
                type="button"
                onClick={() => {
                  setRaceScenario('java7_cycle');
                  setRaceStep(3);
                  setRacePlaying(false);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                  raceScenario === 'java7_cycle'
                    ? 'bg-white text-[#B91C1C] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                JDK 7：头插扩容成环
              </button>
              <button
                type="button"
                onClick={() => {
                  setRaceScenario('java8_lost_update');
                  setRaceStep(3);
                  setRacePlaying(false);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                  raceScenario === 'java8_lost_update'
                    ? 'bg-white text-[#B91C1C] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                JDK 8：并发 put 覆盖丢数据
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setRacePlaying(false);
                  setRaceStep((s) => Math.max(0, s - 1));
                }}
                disabled={raceStep === 0}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                aria-label="上一步"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (raceStep >= currentRaceSteps.length - 1) {
                    setRaceStep(0);
                    setRacePlaying(true);
                  } else {
                    setRacePlaying((v) => !v);
                  }
                }}
                className="px-3 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {racePlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {racePlaying ? '暂停' : raceStep >= currentRaceSteps.length - 1 ? '重播动画' : '播放动画'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRacePlaying(false);
                  setRaceStep((s) => Math.min(currentRaceSteps.length - 1, s + 1));
                }}
                disabled={raceStep >= currentRaceSteps.length - 1}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                aria-label="下一步"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setRacePlaying(false);
                  setRaceStep(0);
                }}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                aria-label="重置"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="px-5 py-3.5 border-b border-[#E2E6EC]">
            <div className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
              {raceStep === 3 && <ShieldAlert className="w-4 h-4 text-[#B91C1C] shrink-0" />}
              {currentRaceInfo.title}
            </div>
            <p className="text-xs leading-relaxed text-[#475569] mt-1">{currentRaceInfo.desc}</p>
          </div>

          <div className="p-6 canvas-grid overflow-x-auto subtle-scroll">
            {raceScenario === 'java7_cycle' ? (
              <div className="min-w-[680px] flex justify-center">
                <svg width="740" height="190" viewBox="0 0 740 190" role="img" aria-label="JDK 7 头插法并发扩容形成环形链表示意图">
                  {/* Thread T1 status box */}
                  <rect x="20" y="20" width="230" height="62" rx="6" fill="#FFFFFF" stroke="#1D4ED8" />
                  <text x="36" y="42" fontSize="11.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#1D4ED8">
                    线程 T1 {raceStep === 1 ? '(挂起暂停)' : raceStep === 3 ? '(恢复覆盖!)' : ''}
                  </text>
                  <text x="36" y="64" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#475569">
                    {raceStep === 0 ? '准备执行 resize()' : '本地快照: e = A, next = B'}
                  </text>

                  {/* Thread T2 status box */}
                  <rect x="20" y="106" width="230" height="62" rx="6" fill="#FFFFFF" stroke="#0F766E" />
                  <text x="36" y="128" fontSize="11.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#0F766E">
                    线程 T2 {raceStep >= 2 ? '(已完成头插)' : '(等待调度)'}
                  </text>
                  <text x="36" y="150" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#475569">
                    {raceStep >= 2 ? '写入: B.next = A, A.next = null' : '准备迁移桶 [1]'}
                  </text>

                  {/* Shared Heap Linked List */}
                  <rect
                    x="306"
                    y="20"
                    width="414"
                    height="148"
                    rx="8"
                    fill={raceStep === 3 ? '#FEF2F2' : '#FFFFFF'}
                    stroke={raceStep === 3 ? '#B91C1C' : '#CBD5E1'}
                    strokeWidth={raceStep === 3 ? 1.5 : 1}
                  />
                  <text x="326" y="44" fontSize="11" fontWeight="600" fill={raceStep === 3 ? '#B91C1C' : '#64748B'}>
                    共享堆内存节点拓扑 · {raceStep === 3 ? '危险：出现 A ⇄ B 环形死循环！' : raceStep >= 2 ? '头插后顺序已反转' : '初始单向链表'}
                  </text>

                  {/* Nodes A & B */}
                  <g transform="translate(390, 96)">
                    <circle r="28" fill="#1D4ED8" />
                    <text textAnchor="middle" y="5" fontSize="14" fontWeight="700" fontFamily="IBM Plex Mono, monospace" fill="#FFFFFF">A</text>
                  </g>
                  <g transform="translate(570, 96)">
                    <circle r="28" fill="#0F766E" />
                    <text textAnchor="middle" y="5" fontSize="14" fontWeight="700" fontFamily="IBM Plex Mono, monospace" fill="#FFFFFF">B</text>
                  </g>

                  {raceStep < 2 && (
                    <>
                      <line x1="420" y1="96" x2="536" y2="96" stroke="#475569" strokeWidth="2.2" />
                      <polygon points="534,90 544,96 534,102" fill="#475569" />
                      <text x="480" y="84" textAnchor="middle" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fill="#475569">next</text>
                      <text x="642" y="100" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#94A3B8">→ null</text>
                    </>
                  )}

                  {raceStep === 2 && (
                    <>
                      <line x1="540" y1="96" x2="424" y2="96" stroke="#0F766E" strokeWidth="2.2" />
                      <polygon points="426,90 416,96 426,102" fill="#0F766E" />
                      <text x="480" y="84" textAnchor="middle" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fill="#0F766E">B.next = A</text>
                      <text x="330" y="100" fontSize="11" fontFamily="IBM Plex Mono, monospace" fill="#94A3B8">null ←</text>
                    </>
                  )}

                  {raceStep === 3 && (
                    <>
                      {/* Upper curve: A -> B (T1) */}
                      <path d="M 412 75 C 455 46, 505 46, 548 75" fill="none" stroke="#B91C1C" strokeWidth="2.4" className="animate-flow-line" />
                      <polygon points="543,78 552,79 549,70" fill="#B91C1C" />
                      <text x="480" y="56" textAnchor="middle" fontSize="10" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#B91C1C">
                        T1: A.next = B
                      </text>
                      {/* Lower curve: B -> A (T2) */}
                      <path d="M 548 117 C 505 148, 455 148, 412 117" fill="none" stroke="#B91C1C" strokeWidth="2.4" className="animate-flow-line" />
                      <polygon points="417,114 408,113 411,122" fill="#B91C1C" />
                      <text x="480" y="152" textAnchor="middle" fontSize="10" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#B91C1C">
                        T2: B.next = A（成环!）
                      </text>
                    </>
                  )}
                </svg>
              </div>
            ) : (
              <div className="min-w-[680px] flex justify-center">
                <svg width="740" height="190" viewBox="0 0 740 190" role="img" aria-label="JDK 8 并发写入同一空桶导致数据覆盖丢失">
                  <rect x="20" y="20" width="235" height="62" rx="6" fill="#FFFFFF" stroke="#1D4ED8" />
                  <text x="36" y="42" fontSize="11.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#1D4ED8">
                    T1: put("k1", "A")
                  </text>
                  <text x="36" y="64" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fill="#475569">
                    {raceStep === 0 ? 'hash("k1") & 7 == 3' : raceStep === 1 ? '读到 tab[3] == null（挂起）' : raceStep === 2 ? '仍停留在赋值前' : '直接覆写 tab[3] = k1!'}
                  </text>

                  <rect x="20" y="106" width="235" height="62" rx="6" fill="#FFFFFF" stroke="#0F766E" />
                  <text x="36" y="128" fontSize="11.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#0F766E">
                    T2: put("k2", "B")
                  </text>
                  <text x="36" y="150" fontSize="10.5" fontFamily="IBM Plex Mono, monospace" fill="#475569">
                    {raceStep === 0 ? 'hash("k2") & 7 == 3' : raceStep === 1 ? '也读到 tab[3] == null' : raceStep === 2 ? '写入 tab[3] = k2 成功' : 'k2 被静默覆盖丢失!'}
                  </text>

                  {/* Table slot [3] */}
                  <rect
                    x="320"
                    y="46"
                    width="390"
                    height="98"
                    rx="8"
                    fill={raceStep === 3 ? '#FEF2F2' : '#FFFFFF'}
                    stroke={raceStep === 3 ? '#B91C1C' : '#CBD5E1'}
                    strokeWidth={raceStep === 3 ? 1.5 : 1}
                  />
                  <text x="342" y="72" fontSize="11.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#475569">
                    table[3] 状态 · size = {raceStep < 2 ? 0 : raceStep === 2 ? 1 : 2}
                  </text>

                  {raceStep < 2 && (
                    <text x="515" y="110" textAnchor="middle" fontSize="15" fontFamily="IBM Plex Mono, monospace" fill="#94A3B8">
                      null（空槽）
                    </text>
                  )}
                  {raceStep === 2 && (
                    <g transform="translate(342, 86)">
                      <rect width="175" height="42" rx="5" fill="#F0FDFA" stroke="#0F766E" />
                      <text x="87" y="25" textAnchor="middle" fontSize="12" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#0F766E">
                        Node("k2" → "B")
                      </text>
                    </g>
                  )}
                  {raceStep === 3 && (
                    <g transform="translate(342, 86)">
                      <rect width="175" height="42" rx="5" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.5" />
                      <text x="87" y="25" textAnchor="middle" fontSize="12" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#1D4ED8">
                        Node("k1" → "A")
                      </text>
                      <rect x="195" width="150" height="42" rx="5" fill="#FEE2E2" stroke="#FCA5A5" strokeDasharray="4 3" />
                      <text x="270" y="19" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#B91C1C">
                        k2 永久丢失！
                      </text>
                      <text x="270" y="34" textAnchor="middle" fontSize="9.5" fontFamily="IBM Plex Mono, monospace" fill="#991B1B">
                        size 却错计为 2
                      </text>
                    </g>
                  )}
                </svg>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Section 02: Lock Granularity Comparison */}
      <section id="chm-locks" className="py-16 border-b border-[#E2E6EC]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div className="max-w-2xl">
            <div className="text-xs font-medium text-[#64748B] mb-2">
              02. 并发锁粒度演进对比
            </div>
            <h2 className="text-[clamp(1.5rem,2.4vw,2.1rem)] font-bold tracking-tight text-[#0F172A] [text-wrap:balance]">
              整表锁 → 分段锁 Segment → 桶头 CAS + synchronized
            </h2>
            <p className="mt-3 text-[15px] leading-[1.7] text-[#475569]">
              切换不同实现方案和双线程目标桶，直观观察「被锁住的范围」与并发吞吐量的差异。
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/70 rounded-md self-start md:self-auto shrink-0 flex-wrap">
            {(
              [
                ['hashtable', 'Hashtable 整表锁'],
                ['jdk7_segment', 'JDK 7 分段锁'],
                ['jdk8_cas_sync', 'JDK 8 CAS + sync'],
              ] as Array<[LockModel, string]>
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setLockModel(m)}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                  lockModel === m
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-5 border-b border-[#E2E6EC]">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-[#64748B]">模拟双线程写入场景：</span>
              <button
                type="button"
                onClick={() => setTargetMode('different')}
                className={`px-3 py-1 rounded border text-xs cursor-pointer transition-colors ${
                  targetMode === 'different'
                    ? 'bg-[#0F172A] border-[#0F172A] text-white'
                    : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155]'
                }`}
              >
                写入不同桶 [1] 与 [5]
              </button>
              <button
                type="button"
                onClick={() => setTargetMode('same')}
                className={`px-3 py-1 rounded border text-xs cursor-pointer transition-colors ${
                  targetMode === 'same'
                    ? 'bg-[#B45309] border-[#B45309] text-white'
                    : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155]'
                }`}
              >
                冲突写入同一桶 [1]
              </button>
              <button
                type="button"
                onClick={() => setTargetMode('empty')}
                className={`px-3 py-1 rounded border text-xs cursor-pointer transition-colors ${
                  targetMode === 'empty'
                    ? 'bg-[#0F766E] border-[#0F766E] text-white'
                    : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155]'
                }`}
              >
                写入不同空桶（CAS 快路径）
              </button>
            </div>

            <div className="text-xs font-mono text-[#475569] tabular-nums">
              理论并发度：<strong className="text-[#0F172A]">{lockSummary.concurrency}</strong>
            </div>
          </div>

          {/* 8-Bucket Lock Visualization Grid */}
          <div className="my-6 grid grid-cols-4 sm:grid-cols-8 gap-2.5">
            {Array.from({ length: 8 }, (_, idx) => {
              const hasT1 = idx === t1Bucket;
              const hasT2 = idx === t2Bucket;
              const isLockedByTable = lockModel === 'hashtable';
              const isLockedBySeg0 = lockModel === 'jdk7_segment' && idx < 4;
              const isLockedBySeg1 = lockModel === 'jdk7_segment' && idx >= 4 && targetMode !== 'same';
              const isHeadLocked =
                lockModel === 'jdk8_cas_sync' &&
                targetMode !== 'empty' &&
                (hasT1 || hasT2);
              const isCasFree =
                lockModel === 'jdk8_cas_sync' && targetMode === 'empty' && (hasT1 || hasT2);
              const locked = isLockedByTable || isLockedBySeg0 || isLockedBySeg1 || isHeadLocked;

              return (
                <div
                  key={idx}
                  className={`rounded-md border p-3 flex flex-col items-center justify-between gap-2 min-h-[104px] transition-all duration-200 ${
                    isCasFree
                      ? 'bg-[#F0FDFA] border-[#0F766E]'
                      : isHeadLocked
                        ? 'bg-[#EFF6FF] border-[#1D4ED8]'
                        : isLockedByTable
                          ? 'bg-[#FEF2F2] border-[#FCA5A5]'
                          : isLockedBySeg0
                            ? 'bg-[#FFFBEB] border-[#FCD34D]'
                            : isLockedBySeg1
                              ? 'bg-[#F0FDFA] border-[#99F6E4]'
                              : 'bg-[#F8FAFC] border-[#E2E6EC]'
                  }`}
                >
                  <div className="font-mono text-xs font-semibold text-[#0F172A]">[{idx}]</div>
                  <div>
                    {locked ? (
                      <Lock
                        className={`w-4 h-4 ${
                          isLockedByTable
                            ? 'text-[#B91C1C]'
                            : isLockedBySeg0
                              ? 'text-[#B45309]'
                              : isLockedBySeg1
                                ? 'text-[#0F766E]'
                                : 'text-[#1D4ED8]'
                        }`}
                      />
                    ) : (
                      <Unlock className={`w-4 h-4 ${isCasFree ? 'text-[#0F766E]' : 'text-[#94A3B8]'}`} />
                    )}
                  </div>
                  <div className="text-[10.5px] font-mono text-center leading-tight">
                    {hasT1 && hasT2 ? (
                      <span className="text-[#B91C1C] font-semibold">T1 / T2</span>
                    ) : hasT1 ? (
                      <span className="text-[#1D4ED8] font-semibold">T1</span>
                    ) : hasT2 ? (
                      <span className="text-[#0F766E] font-semibold">T2</span>
                    ) : isCasFree ? (
                      <span className="text-[#0F766E]">CAS</span>
                    ) : locked ? (
                      <span className="text-[#64748B]">受锁波及</span>
                    ) : (
                      <span className="text-[#94A3B8]">完全空闲</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="p-4 rounded bg-[#F8FAFC] border border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-semibold text-[#0F172A]">
                {lockSummary.label}
                <span className="mx-2 text-[#94A3B8]">·</span>
                <span className={lockSummary.blocked ? 'text-[#B91C1C]' : 'text-[#0F766E]'}>
                  线程 T2 状态：{lockSummary.t2Status}
                </span>
              </div>
              <p className="text-[#475569] leading-relaxed">{lockSummary.detail}</p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 03: Collaborative Transfer (helpTransfer + ForwardingNode) */}
      <section id="chm-transfer" className="py-16 border-b border-[#E2E6EC]">
        <div className="max-w-3xl mb-8">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            03. 多线程协同扩容（helpTransfer）与禁止 null 设计
          </div>
          <h2 className="text-[clamp(1.5rem,2.4vw,2.1rem)] font-bold tracking-tight text-[#0F172A] [text-wrap:balance]">
            扩容不再单打独斗：读无锁转发，写协同迁移
          </h2>
          <p className="mt-3 text-[15px] leading-[1.7] text-[#475569]">
            JDK 8 ConcurrentHashMap 把大数组切成多个步长区间，迁移完的旧槽位挂上{' '}
            <span className="font-mono text-[#0F172A]">ForwardingNode (hash = -1)</span>，让所有读写线程无缝协同完成扩容。
          </p>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[#0F172A]">
                {HELP_TRANSFER_STEPS[transferStep].title}
              </div>
              <p className="text-xs text-[#475569] mt-0.5">
                {HELP_TRANSFER_STEPS[transferStep].desc}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setTransferPlaying(false);
                  setTransferStep((s) => Math.max(0, s - 1));
                }}
                disabled={transferStep === 0}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                aria-label="上一步"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (transferStep >= HELP_TRANSFER_STEPS.length - 1) {
                    setTransferStep(0);
                    setTransferPlaying(true);
                  } else {
                    setTransferPlaying((v) => !v);
                  }
                }}
                className="px-3 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {transferPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {transferPlaying ? '暂停' : transferStep >= HELP_TRANSFER_STEPS.length - 1 ? '重播' : '播放协同'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setTransferPlaying(false);
                  setTransferStep((s) => Math.min(HELP_TRANSFER_STEPS.length - 1, s + 1));
                }}
                disabled={transferStep >= HELP_TRANSFER_STEPS.length - 1}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                aria-label="下一步"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-6 canvas-grid">
            <div className="text-[11px] font-mono text-[#64748B] mb-2">
              oldTab[0..15] · 倒序按步长（stride = 4）分配迁移任务
            </div>
            <div className="grid grid-cols-8 sm:grid-cols-16 gap-1.5">
              {Array.from({ length: 16 }, (_, idx) => {
                const isT1Range = idx >= 12;
                const isT2Range = idx >= 8 && idx < 12;
                const isForwarded =
                  (transferStep >= 1 && idx >= 14) ||
                  (transferStep >= 3 && idx >= 10);
                const isActiveT1 = isT1Range && !isForwarded;
                const isActiveT2 = transferStep >= 3 && isT2Range && !isForwarded;

                return (
                  <div
                    key={idx}
                    className={`h-14 rounded border flex flex-col items-center justify-center font-mono text-[10px] transition-all duration-200 ${
                      isForwarded
                        ? 'bg-[#0F172A] border-[#0F172A] text-white'
                        : isActiveT1
                          ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                          : isActiveT2
                            ? 'bg-[#F0FDFA] border-[#0F766E] text-[#0F766E] font-semibold'
                            : 'bg-white border-[#CBD5E1] text-[#64748B]'
                    }`}
                  >
                    <span>[{idx}]</span>
                    <span className="mt-1 text-[9px]">
                      {isForwarded ? 'FWD' : isActiveT1 ? 'T1' : isActiveT2 ? 'T2' : '待移'}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-3.5 rounded bg-white border border-[#E2E6EC]">
                <div className="font-semibold text-[#0F172A] mb-1">为什么禁止 null 键与 null 值？</div>
                <p className="text-[#475569] leading-relaxed">
                  并发下若 <span className="font-mono">map.get(k)</span> 返回 <span className="font-mono">null</span>，
                  无法区分「key 不存在」还是「value 本身是 null」，因为无法再用 <span className="font-mono">containsKey</span> 原子复核（两次调用间状态可能已被其他线程改写）。
                </p>
              </div>
              <div className="p-3.5 rounded bg-white border border-[#E2E6EC]">
                <div className="font-semibold text-[#0F172A] mb-1">为什么不用全局锁统计 size()？</div>
                <p className="text-[#475569] leading-relaxed">
                  JDK 8 采用 <span className="font-mono">baseCount + CounterCell[]</span> 分段累加，写操作只做轻量 CAS；
                  <span className="font-mono">size()</span> 返回的是弱一致近似值（推荐 <span className="font-mono">mappingCount()</span> 获取 long）。
                </p>
              </div>
              <div className="p-3.5 rounded bg-white border border-[#E2E6EC]">
                <div className="font-semibold text-[#0F172A] mb-1">读操作为什么不需要加锁？</div>
                <p className="text-[#475569] leading-relaxed">
                  <span className="font-mono">Node.val</span> 与 <span className="font-mono">Node.next</span> 均声明为 <span className="font-mono">volatile</span>，
                  写入对读线程立即可见；扩容中遇 <span className="font-mono">ForwardingNode</span> 直接跳转 <span className="font-mono">newTab</span>。
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 04: CHM Source Reference */}
      <section className="py-14">
        <div className="max-w-2xl mb-5">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            附录 · ConcurrentHashMap 核心源码对照（JDK 8）
          </div>
          <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
            对应无锁读取、细粒度加锁与分段计数
          </h2>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="flex items-center gap-1 p-2 border-b border-[#E2E6EC] overflow-x-auto subtle-scroll bg-[#F8FAFC]">
            {CHM_SOURCE_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSourceTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                  sourceTab === tab.id
                    ? 'bg-white text-[#0F172A] shadow-xs border border-[#E2E6EC]'
                    : 'text-[#475569] hover:text-[#0F172A] border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <span className="font-mono text-xs text-[#1D4ED8] font-medium">
                {activeSource.signature}
              </span>
              <span className="text-xs text-[#475569]">{activeSource.note}</span>
            </div>
            <pre className="p-4 rounded-md bg-[#0F172A] text-[#E2E8F0] font-mono text-[12.5px] leading-[1.65] overflow-x-auto subtle-scroll">
              <code>{activeSource.code}</code>
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
