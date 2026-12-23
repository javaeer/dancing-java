import { useState } from 'react';
import { Lock, Play, Plus, RotateCcw, Unlock } from 'lucide-react';

type LockFairness = 'nonfair' | 'fair';

interface WaitNode {
  thread: string;
  status: 'SIGNAL(-1)' | 'WAITING(0)';
}

const AQS_SOURCE_TABS = [
  {
    id: 'nonfair',
    label: '非公平锁抢占 (默认)',
    signature: 'ReentrantLock.NonfairSync#lock()',
    note: '不看 CLH 队列是否有人等待，上来直接 CAS 尝试抢锁插队，减少线程唤醒开销、提升总吞吐。',
    code: `final void lock() {
    // 1. 直接插队 CAS 抢锁！
    if (compareAndSetState(0, 1))
        setExclusiveOwnerThread(Thread.currentThread());
    else
        acquire(1); // 失败后再走 tryAcquire -> 入队挂起
}`,
  },
  {
    id: 'fair',
    label: '公平锁排队检查',
    signature: 'ReentrantLock.FairSync#tryAcquire(int)',
    note: '仅在 !hasQueuedPredecessors()（队列前方无人排队）时才允许 CAS 抢锁，严格遵守 FIFO。',
    code: `if (c == 0) {
    // 关键差异：必须先检查同步队列是否有前驱节点
    if (!hasQueuedPredecessors() &&
        compareAndSetState(0, acquires)) {
        setExclusiveOwnerThread(current);
        return true;
    }
} else if (current == getExclusiveOwnerThread()) {
    // 可重入：state 直接累加
    int nextc = c + acquires;
    setState(nextc);
    return true;
}`,
  },
];

export function AqsLockLab() {
  const [fairness, setFairness] = useState<LockFairness>('nonfair');
  const [lockState, setLockState] = useState<number>(1);
  const [owner, setOwner] = useState<string | null>('T1');
  const [queue, setQueue] = useState<WaitNode[]>([
    { thread: 'T2', status: 'SIGNAL(-1)' },
    { thread: 'T3', status: 'WAITING(0)' },
  ]);
  const [nextThreadNum, setNextThreadNum] = useState(4);
  const [lastLog, setLastLog] = useState(
    '初始状态：T1 持有锁（state = 1），T2、T3 在 CLH 双向同步队列中 park 挂起等待。尝试点击「T1 重入」或「释放锁 + 新线程到达插队」！'
  );
  const [sourceTab, setSourceTab] = useState(AQS_SOURCE_TABS[0].id);

  const handleReentrantLock = () => {
    if (!owner) {
      setOwner('T1');
      setLockState(1);
      setLastLog('锁当前空闲，T1 执行 CAS(0 → 1) 获取独占锁。');
      return;
    }
    setLockState((s) => s + 1);
    setLastLog(
      `${owner} 再次调用 lock()：发现 exclusiveOwnerThread == ${owner}，可重入计数 state 累加至 ${lockState + 1}！注意释放时必须解锁同等次数。`
    );
  };

  const handleNewThreadArrive = () => {
    const tName = `T${nextThreadNum}`;
    setNextThreadNum((n) => n + 1);

    if (!owner && lockState === 0) {
      if (fairness === 'fair' && queue.length > 0) {
        setQueue((q) => [...q, { thread: tName, status: 'WAITING(0)' }]);
        setLastLog(
          `公平锁：虽然 state == 0，但 ${tName} 调用 hasQueuedPredecessors() 发现队头 ${queue[0].thread} 正在排队，乖乖追加到队尾！`
        );
      } else {
        setOwner(tName);
        setLockState(1);
        setLastLog(
          fairness === 'nonfair' && queue.length > 0
            ? `非公平插队！${tName} 不顾队头 ${queue[0].thread} 直接 CAS(0 → 1) 抢锁成功！`
            : `锁空闲，${tName} 执行 CAS(0 → 1) 直接获取锁。`
        );
      }
      return;
    }

    // Lock is held -> enqueue
    setQueue((q) => {
      const updated = q.map((node, i) =>
        i === q.length - 1 ? { ...node, status: 'SIGNAL(-1)' as const } : node
      );
      return [...updated, { thread: tName, status: 'WAITING(0)' }];
    });
    setLastLog(
      `${tName} 尝试 CAS 抢锁失败（当前持有者 ${owner}），封装为 Node 尾插至 CLH 同步队列并执行 LockSupport.park() 挂起。`
    );
  };

  const handleUnlock = () => {
    if (!owner || lockState === 0) {
      setLastLog('当前锁未被任何线程持有。');
      return;
    }
    if (lockState > 1) {
      setLockState((s) => s - 1);
      setLastLog(
        `${owner} 调用 unlock()：state 由 ${lockState} 减为 ${lockState - 1}。因 state > 0，${owner} 仍持有锁，暂不唤醒队列线程。`
      );
      return;
    }

    // state becomes 0 -> wake head or leave free for barging demo
    if (queue.length === 0) {
      const prev = owner;
      setOwner(null);
      setLockState(0);
      setLastLog(`${prev} 完全释放锁（state = 0），同步队列为空，锁回到空闲状态。`);
      return;
    }

    const prevOwner = owner;
    const [head, ...rest] = queue;
    setOwner(head.thread);
    setLockState(1);
    setQueue(rest);
    setLastLog(
      `${prevOwner} 释放锁（state = 0），unpark() 唤醒 CLH 队头 ${head.thread}；${head.thread} 抢锁成功成为新持有者并推进 head 哨兵节点。`
    );
  };

  const handleSimulateBargeRace = () => {
    const tNew = `T${nextThreadNum}`;
    setNextThreadNum((n) => n + 1);

    if (queue.length === 0) {
      setQueue([{ thread: 'T2', status: 'SIGNAL(-1)' }]);
    }

    if (fairness === 'nonfair') {
      const waitingHead = queue.length > 0 ? queue[0].thread : 'T2';
      setOwner(tNew);
      setLockState(1);
      setLastLog(
        `⚡ 插队竞态发生！T1 刚将 state 归零并唤醒 ${waitingHead}，新到达的 ${tNew} 直接 CAS(0 → 1) 插队成功！${waitingHead} 醒来后发现锁已被抢走，被迫再次 park 挂起。`
      );
    } else {
      const waitingHead = queue.length > 0 ? queue[0].thread : 'T2';
      const rest = queue.length > 0 ? queue.slice(1) : [];
      setOwner(waitingHead);
      setLockState(1);
      setQueue([...rest, { thread: tNew, status: 'WAITING(0)' }]);
      setLastLog(
        `公平锁保护：新到达的 ${tNew} 检测到队头 ${waitingHead} 存在前驱等待，主动入队尾；锁严格按 FIFO 移交给 ${waitingHead}！`
      );
    }
  };

  const handleReset = () => {
    setOwner('T1');
    setLockState(1);
    setQueue([
      { thread: 'T2', status: 'SIGNAL(-1)' },
      { thread: 'T3', status: 'WAITING(0)' },
    ]);
    setNextThreadNum(4);
    setLastLog('已重置：T1 持锁（state = 1），CLH 队列中有 T2、T3 等待。');
  };

  const activeSource = AQS_SOURCE_TABS.find((t) => t.id === sourceTab) ?? AQS_SOURCE_TABS[0];

  return (
    <div className="max-w-[1320px] mx-auto px-6">
      {/* Section 01: AQS Interactive Stage */}
      <section id="aqs-queue" className="pt-10 pb-16 border-b border-[#E2E6EC]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div className="max-w-3xl">
            <div className="text-xs font-medium text-[#64748B] mb-2">
              01. JUC 并发基石：volatile state + CLH 双向同步队列
            </div>
            <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
              AQS 与 ReentrantLock：公平插队与可重入原理
            </h1>
            <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
              <span className="font-mono text-[#0F172A]">ReentrantLock</span>、<span className="font-mono text-[#0F172A]">Semaphore</span>、
              <span className="font-mono text-[#0F172A]">CountDownLatch</span> 的核心骨架都是 AQS：用单个{' '}
              <span className="font-mono text-[#0F172A]">volatile int state</span> 表达同步状态，配合 CLH 变体双向队列承接抢锁失败的线程。
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/70 rounded-md self-start md:self-auto shrink-0">
            <button
              type="button"
              onClick={() => setFairness('nonfair')}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                fairness === 'nonfair' ? 'bg-white text-[#B45309] shadow-xs' : 'text-[#475569]'
              }`}
            >
              非公平锁（默认）
            </button>
            <button
              type="button"
              onClick={() => setFairness('fair')}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                fairness === 'fair' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'
              }`}
            >
              公平锁（FIFO）
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Interactive AQS Diagram */}
          <div className="lg:col-span-8 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#0F172A]">
                AQS 实时内存拓扑（{fairness === 'nonfair' ? 'NonfairSync 允许插队' : 'FairSync 严格排队'}）
              </span>
              <span className="font-mono text-[#64748B] tabular-nums">
                队列等待数：{queue.length}
              </span>
            </div>

            <div className="p-6 canvas-grid space-y-6">
              {/* Top: volatile state & exclusiveOwnerThread */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-md bg-white border border-[#1D4ED8] flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] text-[#64748B]">volatile int state</div>
                    <div className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#1D4ED8]">
                      {lockState}
                    </div>
                  </div>
                  <div className="text-right text-xs text-[#475569]">
                    {lockState === 0 ? '锁空闲' : lockState === 1 ? '独占持有' : `已重入 ${lockState} 次`}
                  </div>
                </div>

                <div className="p-4 rounded-md bg-white border border-[#CBD5E1] flex items-center justify-between">
                  <div>
                    <div className="font-mono text-[11px] text-[#64748B]">exclusiveOwnerThread</div>
                    <div className="mt-1 text-2xl font-bold font-mono text-[#0F172A]">
                      {owner ?? 'null'}
                    </div>
                  </div>
                  {owner ? (
                    <Lock className="w-6 h-6 text-[#1D4ED8]" />
                  ) : (
                    <Unlock className="w-6 h-6 text-[#0F766E]" />
                  )}
                </div>
              </div>

              {/* Bottom: CLH Doubly-Linked Queue */}
              <div className="p-4 rounded-md bg-white border border-[#E2E6EC] overflow-x-auto subtle-scroll">
                <div className="text-[11px] font-mono text-[#64748B] mb-3">
                  CLH 同步队列（双向链表 prev ⇄ next · 虚拟哨兵头节点 head 不存线程）
                </div>
                <div className="flex items-center gap-2 min-w-[460px]">
                  <div className="px-3 py-2.5 rounded border border-[#94A3B8] bg-[#F1F5F9] font-mono text-xs shrink-0">
                    <div className="font-semibold text-[#0F172A]">head (哨兵)</div>
                    <div className="text-[10px] text-[#64748B]">waitStatus: -1</div>
                  </div>

                  {queue.length === 0 ? (
                    <div className="text-xs font-mono text-[#94A3B8] pl-2">⇄ tail（队列为空）</div>
                  ) : (
                    queue.map((node, i) => (
                      <div key={node.thread} className="flex items-center gap-2 animate-node-enter">
                        <span className="font-mono text-xs text-[#94A3B8]">⇄</span>
                        <div
                          className={`px-3.5 py-2.5 rounded border font-mono text-xs shrink-0 ${
                            i === 0
                              ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#92400E]'
                              : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155]'
                          }`}
                        >
                          <div className="font-semibold">
                            {node.thread}
                            {i === 0 ? ' (队头待唤醒)' : ''}
                          </div>
                          <div className="text-[10px] opacity-80">{node.status}</div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Live trace message */}
              <div className="p-3.5 rounded bg-[#EFF6FF]/70 border border-[#93C5FD] text-xs leading-relaxed text-[#1E3A8A]">
                {lastLog}
              </div>
            </div>
          </div>

          {/* Control Deck */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-3">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-sm font-semibold text-[#0F172A]">并发锁操作面板</h2>
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs text-[#64748B] hover:text-[#0F172A] flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  重置
                </button>
              </div>

              <button
                type="button"
                onClick={handleNewThreadArrive}
                className="w-full h-9 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                新线程竞争 lock()
              </button>

              <button
                type="button"
                onClick={handleReentrantLock}
                className="w-full h-9 rounded border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-medium text-[#0F172A] cursor-pointer"
              >
                当前线程重入 lock()（state + 1）
              </button>

              <button
                type="button"
                onClick={handleUnlock}
                className="w-full h-9 rounded border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-medium text-[#0F766E] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                执行一次 unlock()
              </button>

              <button
                type="button"
                onClick={handleSimulateBargeRace}
                className="w-full h-9 rounded border border-[#FCD34D] bg-[#FFFBEB] hover:bg-[#FEF3C7] text-xs font-semibold text-[#B45309] cursor-pointer"
              >
                模拟释放瞬间新线程插队竞态
              </button>
            </div>

            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 text-xs leading-relaxed text-[#475569] space-y-2">
              <div className="font-semibold text-[#0F172A]">面试高频追问：为什么默认非公平锁？</div>
              <p>
                唤醒挂起线程涉及操作系统内核态切换（耗时数微秒）。允许刚到达、仍在 CPU 上运行的新线程直接插队抢锁，可大幅减少上下文切换，提升整体吞吐量。
              </p>
              <p className="text-[#64748B]">
                <strong className="text-[#0F172A]">代价：</strong>队列头部线程可能经历短暂饥饿；若业务严苛要求先到先得，请使用 <span className="font-mono">new ReentrantLock(true)</span>。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Source reference */}
      <section className="py-14">
        <div className="max-w-2xl mb-5">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            附录 · ReentrantLock 公平 vs 非公平源码对照
          </div>
          <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
            本质区别只有一行：!hasQueuedPredecessors()
          </h2>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="flex items-center gap-1 p-2 border-b border-[#E2E6EC] bg-[#F8FAFC]">
            {AQS_SOURCE_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSourceTab(t.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap ${
                  sourceTab === t.id
                    ? 'bg-white text-[#0F172A] shadow-xs border border-[#E2E6EC]'
                    : 'text-[#475569] border border-transparent'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
              <span className="font-mono text-xs text-[#1D4ED8] font-medium">{activeSource.signature}</span>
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
