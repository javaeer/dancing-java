import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Zap,
} from 'lucide-react';

type RejectPolicy =
  | 'AbortPolicy'
  | 'CallerRunsPolicy'
  | 'DiscardPolicy'
  | 'DiscardOldestPolicy';

type PoolStateName = 'RUNNING' | 'SHUTDOWN' | 'STOP' | 'TIDYING' | 'TERMINATED';

interface TaskItem {
  id: number;
  label: string;
}

const POOL_STATES: Array<{
  name: PoolStateName;
  bits: string;
  desc: string;
  acceptsNew: string;
  handlesQueue: string;
}> = [
  {
    name: 'RUNNING',
    bits: '111',
    desc: '正常运行：接收新任务并处理阻塞队列中的任务。',
    acceptsNew: '接收',
    handlesQueue: '处理',
  },
  {
    name: 'SHUTDOWN',
    bits: '000',
    desc: '调用 shutdown()：不再接收新任务，但会继续把队列中已有任务执行完。',
    acceptsNew: '拒绝',
    handlesQueue: '处理',
  },
  {
    name: 'STOP',
    bits: '001',
    desc: '调用 shutdownNow()：拒绝新任务、抛弃队列任务并中断正在执行的线程。',
    acceptsNew: '拒绝',
    handlesQueue: '清空中断',
  },
  {
    name: 'TIDYING',
    bits: '010',
    desc: '所有任务已终止且 workerCount = 0，即将执行 terminated() 钩子方法。',
    acceptsNew: '拒绝',
    handlesQueue: '已空',
  },
  {
    name: 'TERMINATED',
    bits: '011',
    desc: 'terminated() 执行完毕，线程池彻底销毁。',
    acceptsNew: '拒绝',
    handlesQueue: '已空',
  },
];

const REJECT_INFO: Record<RejectPolicy, string> = {
  AbortPolicy: '默认策略：直接抛出 RejectedExecutionException，防止异常被静默吞掉。',
  CallerRunsPolicy: '由提交任务的调用者线程亲自执行，天然起到“背压限流”效果，避免任务丢失。',
  DiscardPolicy: '静默丢弃当前提交的任务，不抛异常（仅适用于非关键埋点/日志）。',
  DiscardOldestPolicy: '丢弃阻塞队列队头最老的任务，然后重新尝试提交当前任务。',
};

const SOURCE_TABS = [
  {
    id: 'execute',
    label: 'execute() 核心调度顺序',
    signature: 'java.util.concurrent.ThreadPoolExecutor#execute(Runnable)',
    note: '核心口诀：先核心线程 → 再进阻塞队列 → 队列满才开非核心线程 → 都满触发拒绝策略。',
    code: `int c = ctl.get();
// 1. 当前工作线程数 < corePoolSize：直接创建核心线程
if (workerCountOf(c) < corePoolSize) {
    if (addWorker(command, true)) return;
    c = ctl.get();
}
// 2. 尝试入阻塞队列（注意：不是先扩到 maximumPoolSize！）
if (isRunning(c) && workQueue.offer(command)) {
    int recheck = ctl.get();
    if (!isRunning(recheck) && remove(command))
        reject(command);
    else if (workerCountOf(recheck) == 0)
        addWorker(null, false);
}
// 3. 队列已满：尝试创建非核心线程（上限 maximumPoolSize）
else if (!addWorker(command, false))
    // 4. 线程池已满且队列已满：执行拒绝策略
    reject(command);`,
  },
  {
    id: 'ctl',
    label: 'ctl 32 位打包状态字',
    signature: 'AtomicInteger ctl = new AtomicInteger(ctlOf(RUNNING, 0))',
    note: '用单个 AtomicInteger 的高 3 位存生命周期状态、低 29 位存工作线程数，一次 CAS 同时保证两者原子一致。',
    code: `private static final int COUNT_BITS = Integer.SIZE - 3; // 29
private static final int CAPACITY   = (1 << COUNT_BITS) - 1;

// 高 3 位表示运行状态（数值从小到大有序递进）
private static final int RUNNING    = -1 << COUNT_BITS; // 111
private static final int SHUTDOWN   =  0 << COUNT_BITS; // 000
private static final int STOP       =  1 << COUNT_BITS; // 001
private static final int TIDYING    =  2 << COUNT_BITS; // 010
private static final int TERMINATED =  3 << COUNT_BITS; // 011

private static int runStateOf(int c)     { return c & ~CAPACITY; }
private static int workerCountOf(int c)  { return c & CAPACITY; }`,
  },
];

export function ThreadPoolLab() {
  const [coreSize, setCoreSize] = useState(2);
  const [maxSize, setMaxSize] = useState(4);
  const [queueCap, setQueueCap] = useState(3);
  const [policy, setPolicy] = useState<RejectPolicy>('AbortPolicy');

  const [coreWorkers, setCoreWorkers] = useState<TaskItem[]>([]);
  const [queue, setQueue] = useState<TaskItem[]>([]);
  const [extraWorkers, setExtraWorkers] = useState<TaskItem[]>([]);
  const [completed, setCompleted] = useState(0);
  const [rejected, setRejected] = useState(0);
  const [nextTaskId, setNextTaskId] = useState(1);
  const [lastLog, setLastLog] = useState(
    '就绪：点击「提交 1 个任务」或「突发 8 个任务」，观察核心线程 → 阻塞队列 → 非核心线程 → 拒绝策略的精确流转。'
  );
  const [lastPath, setLastPath] = useState<'core' | 'queue' | 'extra' | 'reject' | 'idle'>('idle');
  const [selectedState, setSelectedState] = useState<PoolStateName>('RUNNING');
  const [sourceTab, setSourceTab] = useState(SOURCE_TABS[0].id);

  const submitOne = (
    cList: TaskItem[],
    qList: TaskItem[],
    eList: TaskItem[],
    id: number
  ): {
    cList: TaskItem[];
    qList: TaskItem[];
    eList: TaskItem[];
    doneDelta: number;
    rejDelta: number;
    path: 'core' | 'queue' | 'extra' | 'reject';
    msg: string;
  } => {
    const task: TaskItem = { id, label: `T${id}` };
    if (cList.length < coreSize) {
      return {
        cList: [...cList, task],
        qList,
        eList,
        doneDelta: 0,
        rejDelta: 0,
        path: 'core',
        msg: `${task.label} → ① 命中核心线程（${cList.length + 1}/${coreSize}），立即启动执行。`,
      };
    }
    if (qList.length < queueCap) {
      return {
        cList,
        qList: [...qList, task],
        eList,
        doneDelta: 0,
        rejDelta: 0,
        path: 'queue',
        msg: `${task.label} → ② 核心线程已满，进入阻塞队列排队（${qList.length + 1}/${queueCap}）。注意此时尚未创建非核心线程！`,
      };
    }
    const maxExtra = Math.max(0, maxSize - coreSize);
    if (eList.length < maxExtra) {
      return {
        cList,
        qList,
        eList: [...eList, task],
        doneDelta: 0,
        rejDelta: 0,
        path: 'extra',
        msg: `${task.label} → ③ 阻塞队列已满！扩容创建非核心应急线程（总线程 ${coreSize + eList.length + 1}/${maxSize}）。`,
      };
    }

    // ④ All full -> RejectedExecutionHandler
    if (policy === 'AbortPolicy') {
      return {
        cList,
        qList,
        eList,
        doneDelta: 0,
        rejDelta: 1,
        path: 'reject',
        msg: `${task.label} → ④ 触发 AbortPolicy：抛出 RejectedExecutionException 拒绝任务。`,
      };
    }
    if (policy === 'CallerRunsPolicy') {
      return {
        cList,
        qList,
        eList,
        doneDelta: 1,
        rejDelta: 1,
        path: 'reject',
        msg: `${task.label} → ④ 触发 CallerRunsPolicy：交由调用者线程同步执行完毕（天然背压降速）。`,
      };
    }
    if (policy === 'DiscardPolicy') {
      return {
        cList,
        qList,
        eList,
        doneDelta: 0,
        rejDelta: 1,
        path: 'reject',
        msg: `${task.label} → ④ 触发 DiscardPolicy：静默丢弃 ${task.label}，不抛出异常。`,
      };
    }
    // DiscardOldestPolicy
    if (qList.length > 0) {
      const dropped = qList[0];
      return {
        cList,
        qList: [...qList.slice(1), task],
        eList,
        doneDelta: 0,
        rejDelta: 1,
        path: 'reject',
        msg: `${task.label} → ④ 触发 DiscardOldestPolicy：抛弃队头最老任务 ${dropped.label}，将 ${task.label} 入队。`,
      };
    }
    return {
      cList,
      qList,
      eList,
      doneDelta: 0,
      rejDelta: 1,
      path: 'reject',
      msg: `${task.label} → ④ 队列为空且线程已满，无法再入队。`,
    };
  };

  const handleSubmitOne = () => {
    const res = submitOne(coreWorkers, queue, extraWorkers, nextTaskId);
    setCoreWorkers(res.cList);
    setQueue(res.qList);
    setExtraWorkers(res.eList);
    setCompleted((v) => v + res.doneDelta);
    setRejected((v) => v + res.rejDelta);
    setNextTaskId((v) => v + 1);
    setLastPath(res.path);
    setLastLog(res.msg);
  };

  const handleBurst = (count: number) => {
    let c = coreWorkers;
    let q = queue;
    let e = extraWorkers;
    let done = 0;
    let rej = 0;
    let id = nextTaskId;
    let lastMsg = '';
    let lastP: 'core' | 'queue' | 'extra' | 'reject' = 'core';

    for (let i = 0; i < count; i++) {
      const r = submitOne(c, q, e, id);
      c = r.cList;
      q = r.qList;
      e = r.eList;
      done += r.doneDelta;
      rej += r.rejDelta;
      lastMsg = r.msg;
      lastP = r.path;
      id += 1;
    }

    setCoreWorkers(c);
    setQueue(q);
    setExtraWorkers(e);
    setCompleted((v) => v + done);
    setRejected((v) => v + rej);
    setNextTaskId(id);
    setLastPath(lastP);
    setLastLog(`批量突增 ${count} 个任务完成。末条轨迹：${lastMsg}`);
  };

  const handleFinishOne = () => {
    if (extraWorkers.length > 0) {
      const doneTask = extraWorkers[0];
      const nextExtra = extraWorkers.slice(1);
      if (queue.length > 0) {
        const pulled = queue[0];
        setExtraWorkers([...nextExtra, pulled]);
        setQueue(queue.slice(1));
        setLastLog(
          `非核心线程完成 ${doneTask.label}，立即从队头拉取 ${pulled.label} 继续执行（队列空出 1 位）。`
        );
      } else {
        setExtraWorkers(nextExtra);
        setLastLog(
          `非核心线程完成 ${doneTask.label}，队列已空；超过 keepAliveTime 后将被回收释放。`
        );
      }
      setCompleted((v) => v + 1);
      setLastPath('idle');
      return;
    }

    if (coreWorkers.length > 0) {
      const doneTask = coreWorkers[0];
      const nextCore = coreWorkers.slice(1);
      if (queue.length > 0) {
        const pulled = queue[0];
        setCoreWorkers([...nextCore, pulled]);
        setQueue(queue.slice(1));
        setLastLog(
          `核心线程完成 ${doneTask.label}，从阻塞队列队头拉取 ${pulled.label} 执行。`
        );
      } else {
        setCoreWorkers(nextCore);
        setLastLog(
          `核心线程完成 ${doneTask.label}，队列已空；核心线程默认常驻存活等待新任务。`
        );
      }
      setCompleted((v) => v + 1);
      setLastPath('idle');
      return;
    }

    setLastLog('当前没有正在执行的任务。');
  };

  const handleReset = (nextCore = coreSize, nextMax = maxSize, nextQ = queueCap) => {
    const safeMax = Math.max(nextCore, nextMax);
    setCoreSize(nextCore);
    setMaxSize(safeMax);
    setQueueCap(nextQ);
    setCoreWorkers([]);
    setQueue([]);
    setExtraWorkers([]);
    setCompleted(0);
    setRejected(0);
    setNextTaskId(1);
    setLastPath('idle');
    setLastLog('已清空线程池，可以开始新一轮调度演练。');
  };

  const totalWorkers = coreWorkers.length + extraWorkers.length;
  const maxExtraSlots = Math.max(0, maxSize - coreSize);
  const activeStateInfo = POOL_STATES.find((s) => s.name === selectedState) ?? POOL_STATES[0];
  const activeSource = SOURCE_TABS.find((t) => t.id === sourceTab) ?? SOURCE_TABS[0];

  return (
    <div className="max-w-[1320px] mx-auto px-6">
      {/* Section 01: Interactive Task Execution Flow */}
      <section id="tp-flow" className="pt-10 pb-16 border-b border-[#E2E6EC]">
        <div className="max-w-3xl mb-8">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            01. 高频面试第一问：线程池如何调度新提交的任务？
          </div>
          <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
            ThreadPoolExecutor 执行流程与状态机
          </h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
            常见误区是认为「核心满了直接扩到最大线程」。真实顺序恰恰相反：
            <strong>核心线程 → 有界阻塞队列 → 非核心应急线程 → 拒绝策略</strong>。点击提交任务亲自验证。
          </p>
        </div>

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-6 py-4 px-5 mb-6 bg-white border border-[#E2E6EC] rounded-lg">
          <div>
            <div className="text-xs text-[#64748B]">运行中总线程</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F172A]">
              {totalWorkers} / {maxSize}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">核心线程占用</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#1D4ED8]">
              {coreWorkers.length} / {coreSize}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">阻塞队列排队</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#B45309]">
              {queue.length} / {queueCap}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">已完成任务</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F766E]">
              {completed}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">触发拒绝次数</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#B91C1C]">
              {rejected}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Pipeline Stage */}
          <div className="lg:col-span-8 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#0F172A]">
                任务调度四步流水线（先入队，队满才扩应急线程）
              </span>
              <span className="text-xs font-mono text-[#64748B]">
                策略：{policy}
              </span>
            </div>

            <div className="p-6 canvas-grid space-y-5">
              {/* 4 Pipeline Lanes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* ① Core workers */}
                <div
                  className={`p-4 rounded-md border bg-white transition-all ${
                    lastPath === 'core' ? 'border-[#1D4ED8] ring-1 ring-[#3B82F6]' : 'border-[#E2E6EC]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-[#1D4ED8]">
                      ① 核心线程池 corePoolSize
                    </span>
                    <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                      {coreWorkers.length} / {coreSize}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 min-h-[42px]">
                    {Array.from({ length: coreSize }, (_, i) => {
                      const task = coreWorkers[i];
                      return (
                        <div
                          key={i}
                          className={`h-10 px-3 rounded border font-mono text-xs flex items-center justify-center min-w-[68px] ${
                            task
                              ? 'bg-[#EFF6FF] border-[#3B82F6] text-[#1E3A8A] font-semibold animate-node-enter'
                              : 'bg-[#F8FAFC] border-dashed border-[#CBD5E1] text-[#94A3B8]'
                          }`}
                        >
                          {task ? task.label : '空闲'}
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 text-[11px] text-[#64748B]">
                    默认常驻不销毁（除非开启 allowCoreThreadTimeOut）
                  </div>
                </div>

                {/* ② Work Queue */}
                <div
                  className={`p-4 rounded-md border bg-white transition-all ${
                    lastPath === 'queue' ? 'border-[#B45309] ring-1 ring-[#F59E0B]' : 'border-[#E2E6EC]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-[#B45309]">
                      ② 有界阻塞队列 workQueue
                    </span>
                    <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                      {queue.length} / {queueCap}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 min-h-[42px]">
                    {Array.from({ length: queueCap }, (_, i) => {
                      const task = queue[i];
                      return (
                        <div
                          key={i}
                          className={`h-10 px-3 rounded border font-mono text-xs flex items-center justify-center min-w-[60px] ${
                            task
                              ? 'bg-[#FFFBEB] border-[#F59E0B] text-[#92400E] font-semibold animate-node-enter'
                              : 'bg-[#F8FAFC] border-dashed border-[#CBD5E1] text-[#94A3B8]'
                          }`}
                        >
                          {task ? task.label : '空位'}
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 text-[11px] text-[#64748B]">
                    先进先出（FIFO）；队列未满前绝不创建非核心线程
                  </div>
                </div>

                {/* ③ Extra non-core workers */}
                <div
                  className={`p-4 rounded-md border bg-white transition-all ${
                    lastPath === 'extra' ? 'border-[#0F766E] ring-1 ring-[#14B8A6]' : 'border-[#E2E6EC]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-[#0F766E]">
                      ③ 非核心应急线程 (max - core)
                    </span>
                    <span className="text-[11px] font-mono text-[#64748B] tabular-nums">
                      {extraWorkers.length} / {maxExtraSlots}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 min-h-[42px]">
                    {maxExtraSlots === 0 ? (
                      <span className="text-xs text-[#94A3B8] font-mono">max == core（无弹性槽位）</span>
                    ) : (
                      Array.from({ length: maxExtraSlots }, (_, i) => {
                        const task = extraWorkers[i];
                        return (
                          <div
                            key={i}
                            className={`h-10 px-3 rounded border font-mono text-xs flex items-center justify-center min-w-[68px] ${
                              task
                                ? 'bg-[#F0FDFA] border-[#0F766E] text-[#115E59] font-semibold animate-node-enter'
                                : 'bg-[#F8FAFC] border-dashed border-[#CBD5E1] text-[#94A3B8]'
                            }`}
                          >
                            {task ? task.label : '待扩'}
                          </div>
                        );
                      })
                    )}
                  </div>
                  <div className="mt-2.5 text-[11px] text-[#64748B]">
                    空闲超过 keepAliveTime 后自动回收释放内存
                  </div>
                </div>

                {/* ④ Rejection handler */}
                <div
                  className={`p-4 rounded-md border bg-white transition-all ${
                    lastPath === 'reject' ? 'border-[#B91C1C] ring-1 ring-[#EF4444]' : 'border-[#E2E6EC]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-[#B91C1C]">
                      ④ 拒绝策略 {policy}
                    </span>
                    <span className="text-[11px] font-mono text-[#B91C1C] tabular-nums">
                      累计 {rejected} 次
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#475569] min-h-[42px]">
                    {REJECT_INFO[policy]}
                  </p>
                </div>
              </div>

              {/* Execution Log Strip */}
              <div
                className={`p-3.5 rounded border text-xs flex items-center gap-2 ${
                  lastPath === 'reject'
                    ? 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]'
                    : lastPath === 'idle'
                      ? 'bg-white border-[#E2E6EC] text-[#334155]'
                      : 'bg-[#EFF6FF]/70 border-[#93C5FD] text-[#1E3A8A]'
                }`}
              >
                {lastPath === 'reject' ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 text-[#B91C1C]" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-[#0F766E]" />
                )}
                <span>{lastLog}</span>
              </div>
            </div>
          </div>

          {/* Control Deck */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#0F172A]">任务控制台</h2>
                <button
                  type="button"
                  onClick={() => handleReset()}
                  className="text-xs text-[#64748B] hover:text-[#0F172A] flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  清空
                </button>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handleSubmitOne}
                  className="w-full h-9 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  提交 1 个任务 execute()
                </button>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleBurst(8)}
                    className="h-9 rounded border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-medium text-[#B45309] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    突发 8 个任务
                  </button>
                  <button
                    type="button"
                    onClick={handleFinishOne}
                    className="h-9 rounded border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-medium text-[#0F766E] flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    完成 1 个任务
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E6EC] space-y-3 text-xs">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-[#475569]">corePoolSize 核心线程</span>
                    <span className="font-mono font-semibold tabular-nums">{coreSize}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[1, 2, 3].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => handleReset(v, Math.max(v, maxSize), queueCap)}
                        className={`py-1 rounded border font-mono cursor-pointer ${
                          coreSize === v ? 'bg-[#0F172A] border-[#0F172A] text-white' : 'bg-white border-[#CBD5E1]'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-[#475569]">maximumPoolSize 最大线程</span>
                    <span className="font-mono font-semibold tabular-nums">{maxSize}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[3, 4, 5].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => handleReset(Math.min(coreSize, v), v, queueCap)}
                        className={`py-1 rounded border font-mono cursor-pointer ${
                          maxSize === v ? 'bg-[#0F172A] border-[#0F172A] text-white' : 'bg-white border-[#CBD5E1]'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-[#475569]">workQueue 队列容量</span>
                    <span className="font-mono font-semibold tabular-nums">{queueCap}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {[2, 3, 5].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => handleReset(coreSize, maxSize, v)}
                        className={`py-1 rounded border font-mono cursor-pointer ${
                          queueCap === v ? 'bg-[#0F172A] border-[#0F172A] text-white' : 'bg-white border-[#CBD5E1]'
                        }`}
                      >
                        {v}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-[#475569] mb-1.5">拒绝策略 RejectedExecutionHandler</div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {(
                      [
                        'AbortPolicy',
                        'CallerRunsPolicy',
                        'DiscardPolicy',
                        'DiscardOldestPolicy',
                      ] as RejectPolicy[]
                    ).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPolicy(p)}
                        className={`px-2.5 py-1.5 rounded border text-left font-mono text-[11px] cursor-pointer transition-colors ${
                          policy === p
                            ? 'bg-[#FEF2F2] border-[#B91C1C] text-[#B91C1C] font-semibold'
                            : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 text-xs leading-relaxed text-[#475569] space-y-2">
              <div className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                <Trash2 className="w-3.5 h-3.5 text-[#B91C1C]" />
                为何阿里手册禁用 Executors 快捷创建？
              </div>
              <p>
                • <span className="font-mono text-[#0F172A]">Fixed / SingleThreadPool</span>：使用无界 <span className="font-mono">LinkedBlockingQueue</span>（上限 <span className="font-mono">Integer.MAX_VALUE</span>），突发堆积直接导致 OOM。
              </p>
              <p>
                • <span className="font-mono text-[#0F172A]">Cached / ScheduledThreadPool</span>：允许最大线程数为 <span className="font-mono">Integer.MAX_VALUE</span>，无限创建线程打爆内存与 CPU。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 02: 32-bit ctl Lifecycle State Machine */}
      <section id="tp-states" className="py-16 border-b border-[#E2E6EC]">
        <div className="max-w-3xl mb-6">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            02. 高频进阶：5 种生命周期状态与 32 位 ctl 打包
          </div>
          <h2 className="text-[clamp(1.5rem,2.4vw,2.1rem)] font-bold tracking-tight text-[#0F172A]">
            高 3 位存状态，低 29 位存线程数
          </h2>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {POOL_STATES.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => setSelectedState(s.name)}
                className={`p-3 rounded-md border text-left cursor-pointer transition-all ${
                  selectedState === s.name
                    ? 'bg-[#0F172A] border-[#0F172A] text-white'
                    : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#0F172A] hover:border-[#64748B]'
                }`}
              >
                <div className="font-mono text-xs font-semibold">{s.name}</div>
                <div
                  className={`font-mono text-[10.5px] mt-1 ${
                    selectedState === s.name ? 'text-[#93C5FD]' : 'text-[#64748B]'
                  }`}
                >
                  高 3 位: {s.bits}
                </div>
              </button>
            ))}
          </div>

          <div className="p-4 rounded bg-[#F8FAFC] border border-[#E2E6EC] grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="md:col-span-2">
              <div className="font-mono font-semibold text-[#1D4ED8] mb-1">
                {activeStateInfo.name}（bits 31~29 = {activeStateInfo.bits}）
              </div>
              <p className="text-[#334155] leading-relaxed">{activeStateInfo.desc}</p>
            </div>
            <div className="font-mono tabular-nums flex flex-col justify-center gap-1 text-[#475569]">
              <div>新任务：{activeStateInfo.acceptsNew}</div>
              <div>队列任务：{activeStateInfo.handlesQueue}</div>
              <div>当前低 29 位 workerCount = {totalWorkers}</div>
            </div>
          </div>

          {/* Core sizing rule of thumb */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
            <div className="p-3.5 rounded border border-[#E2E6EC] bg-white">
              <div className="font-semibold text-[#0F172A] mb-1">CPU 密集型任务（计算/加密/压缩）</div>
              <p className="text-[#475569]">
                推荐线程数：<span className="font-mono font-semibold text-[#1D4ED8]">N<sub>cpu</sub> + 1</span>，避免过多上下文切换损耗 CPU 缓存。
              </p>
            </div>
            <div className="p-3.5 rounded border border-[#E2E6EC] bg-white">
              <div className="font-semibold text-[#0F172A] mb-1">IO 密集型任务（RPC/DB/磁盘）</div>
              <p className="text-[#475569]">
                推荐线程数：<span className="font-mono font-semibold text-[#0F766E]">2 × N<sub>cpu</sub></span> 或 <span className="font-mono">N × (1 + 等待/计算)</span>，压测调优为准。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Source Reference */}
      <section className="py-14">
        <div className="max-w-2xl mb-5">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            附录 · ThreadPoolExecutor 核心源码对照
          </div>
          <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
            对应调度顺序与原子状态打包
          </h2>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="flex items-center gap-1 p-2 border-b border-[#E2E6EC] bg-[#F8FAFC] overflow-x-auto subtle-scroll">
            {SOURCE_TABS.map((t) => (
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
