import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';

const VISIBILITY_STEPS = [
  {
    title: '1. 初始状态：T1 与 T2 都读取 flag = false 至工作内存',
    descNormal: 'T2 执行 while (!flag) 循环，持续命中自己 CPU 缓存里的副本 false。',
    descVolatile: 'T2 执行 while (!flag) 循环，工作内存同样暂存副本 false。',
  },
  {
    title: '2. T1 执行 flag = true',
    descNormal:
      '普通写操作仅更新了 T1 自己的写缓冲区/缓存行，未强制刷回主内存，也未通知 T2。',
    descVolatile:
      'volatile 写触发 CPU lock 前缀指令：立即强制刷回主内存，并通过 MESI 缓存一致性协议广播，令 T2 缓存行直接失效 (Invalid)！',
  },
  {
    title: '3. T2 再次检查 while (!flag)',
    descNormal:
      'T2 仍读取本地旧缓存 false，完全感知不到 T1 的修改，陷入永久死循环！',
    descVolatile:
      'T2 发现本地缓存行已失效，被迫回主内存重新读取最新值 true，立即安全退出循环！',
  },
];

const ATOMIC_STEPS = [
  { title: '1. 初始状态', t1: '准备执行 count++', t2: '准备执行 count++', mem: 0, note: 'count = 0（已声明 volatile）' },
  { title: '2. T1 READ', t1: '读到 count = 0', t2: '等待调度', mem: 0, note: 'count++ 不是原子操作，拆分为 READ → ADD → WRITE' },
  { title: '3. T2 READ', t1: '持有旧值 0', t2: '也读到 count = 0', mem: 0, note: '此时两者都还没写回，MESI 尚未触发失效' },
  { title: '4. T1 ADD & WRITE', t1: '算出 1，刷回主内存', t2: '工作内存已算好 1', mem: 1, note: '主内存更新为 1；T2 的寄存器仍保留中间结果 1！' },
  { title: '5. T2 WRITE 覆盖！', t1: '已完成', t2: '写回 1，覆盖主内存', mem: 1, note: '致命结果：自增两次期望 2，实际只有 1（丢了 1 次更新）！' },
];

export function VolatileJmmLab() {
  // Experiment A: Visibility
  const [useVolatile, setUseVolatile] = useState(false);
  const [visStep, setVisStep] = useState(2);
  const [visPlaying, setVisPlaying] = useState(false);

  // Experiment B: Non-atomicity of count++
  const [atomStep, setAtomStep] = useState(4);
  const [atomPlaying, setAtomPlaying] = useState(false);

  useEffect(() => {
    if (!visPlaying) return;
    const t = window.setInterval(() => {
      setVisStep((p) => {
        if (p >= VISIBILITY_STEPS.length - 1) {
          setVisPlaying(false);
          return p;
        }
        return p + 1;
      });
    }, 1700);
    return () => window.clearInterval(t);
  }, [visPlaying]);

  useEffect(() => {
    if (!atomPlaying) return;
    const t = window.setInterval(() => {
      setAtomStep((p) => {
        if (p >= ATOMIC_STEPS.length - 1) {
          setAtomPlaying(false);
          return p;
        }
        return p + 1;
      });
    }, 1450);
    return () => window.clearInterval(t);
  }, [atomPlaying]);

  const vInfo = VISIBILITY_STEPS[visStep];
  const aInfo = ATOMIC_STEPS[atomStep];

  return (
    <div className="max-w-[1320px] mx-auto px-6">
      {/* Section 01: Visibility */}
      <section id="volatile-vis" className="pt-10 pb-16 border-b border-[#E2E6EC]">
        <div className="max-w-3xl mb-8">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            01. JMM 可见性与 MESI 缓存失效协议
          </div>
          <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
            volatile：保证可见性与有序性，为什么不保证原子性？
          </h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
            Java 内存模型（JMM）区分「主内存」与每个线程私有的「工作内存（CPU 寄存器/高速缓存）」。
            <span className="font-mono text-[#0F172A]">volatile</span> 通过内存屏障与硬件缓存一致性协议，解决可见性与重排序，却拦不住 <span className="font-mono text-[#0F172A]">count++</span> 这类复合操作交错。
          </p>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/70 rounded-md">
              <button
                type="button"
                onClick={() => {
                  setUseVolatile(false);
                  setVisStep(2);
                  setVisPlaying(false);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                  !useVolatile ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-[#475569]'
                }`}
              >
                普通变量 boolean flag
              </button>
              <button
                type="button"
                onClick={() => {
                  setUseVolatile(true);
                  setVisStep(2);
                  setVisPlaying(false);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                  useVolatile ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'
                }`}
              >
                volatile boolean flag
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setVisPlaying(false);
                  setVisStep((s) => Math.max(0, s - 1));
                }}
                disabled={visStep === 0}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] disabled:opacity-40 cursor-pointer"
                aria-label="上一步"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (visStep >= VISIBILITY_STEPS.length - 1) {
                    setVisStep(0);
                    setVisPlaying(true);
                  } else {
                    setVisPlaying((v) => !v);
                  }
                }}
                className="px-3 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {visPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {visPlaying ? '暂停' : visStep >= VISIBILITY_STEPS.length - 1 ? '重播' : '播放动画'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setVisPlaying(false);
                  setVisStep((s) => Math.min(VISIBILITY_STEPS.length - 1, s + 1));
                }}
                disabled={visStep >= VISIBILITY_STEPS.length - 1}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] disabled:opacity-40 cursor-pointer"
                aria-label="下一步"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="px-5 py-3.5 border-b border-[#E2E6EC]">
            <div className="text-sm font-semibold text-[#0F172A]">{vInfo.title}</div>
            <p className="text-xs text-[#475569] mt-1">
              {useVolatile ? vInfo.descVolatile : vInfo.descNormal}
            </p>
          </div>

          <div className="p-6 canvas-grid">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
              {/* Thread T1 Working Memory */}
              <div className="p-5 rounded-md bg-white border border-[#1D4ED8]">
                <div className="text-xs font-semibold text-[#1D4ED8]">线程 T1 工作内存 (CPU Core 1)</div>
                <div className="mt-3 p-3 rounded bg-[#EFF6FF] font-mono text-sm font-bold text-[#0F172A]">
                  flag = {visStep >= 1 ? 'true' : 'false'}
                </div>
                <div className="mt-2 text-[11px] text-[#64748B]">
                  {visStep >= 1
                    ? useVolatile
                      ? '触发 lock 指令，立即刷回主内存'
                      : '停留在本地缓存，未刷主内存'
                    : '读取主内存副本'}
                </div>
              </div>

              {/* Main Memory */}
              <div
                className={`p-5 rounded-md border-2 text-center ${
                  visStep >= 1 && useVolatile
                    ? 'bg-[#F0FDFA] border-[#0F766E]'
                    : 'bg-white border-[#94A3B8]'
                }`}
              >
                <div className="text-xs font-semibold text-[#0F172A]">主内存 (Main Memory)</div>
                <div className="mt-3 text-2xl font-bold font-mono text-[#0F172A]">
                  flag = {visStep >= 1 && useVolatile ? 'true' : 'false'}
                </div>
                <div className="mt-2 text-[11px] text-[#64748B]">
                  {visStep >= 1 && useVolatile
                    ? '已接收 T1 最新值并广播失效'
                    : '所有线程共享的真实变量位置'}
                </div>
              </div>

              {/* Thread T2 Working Memory */}
              <div
                className={`p-5 rounded-md border ${
                  visStep === 2 && !useVolatile
                    ? 'bg-[#FEF2F2] border-[#B91C1C]'
                    : visStep === 2 && useVolatile
                      ? 'bg-[#F0FDFA] border-[#0F766E]'
                      : 'bg-white border-[#CBD5E1]'
                }`}
              >
                <div className="text-xs font-semibold text-[#0F172A]">线程 T2 工作内存 (CPU Core 2)</div>
                <div className="mt-3 p-3 rounded bg-[#F8FAFC] border border-[#E2E6EC] font-mono text-sm font-bold text-[#0F172A]">
                  {visStep === 1 && useVolatile
                    ? '缓存已失效 (Invalid)'
                    : visStep === 2 && useVolatile
                      ? 'flag = true（已重读）'
                      : 'flag = false（旧副本）'}
                </div>
                <div className="mt-2 text-[11px] font-medium flex items-center gap-1">
                  {visStep === 2 && !useVolatile ? (
                    <span className="text-[#B91C1C] flex items-center gap-1">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      死循环卡死！
                    </span>
                  ) : visStep === 2 && useVolatile ? (
                    <span className="text-[#0F766E] flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      顺利退出 while 循环！
                    </span>
                  ) : (
                    <span className="text-[#64748B]">运行 while (!flag) 循环中</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 02: Non-Atomicity of count++ */}
      <section id="volatile-atomic" className="py-16 border-b border-[#E2E6EC]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div className="max-w-2xl">
            <div className="text-xs font-medium text-[#64748B] mb-2">
              02. 为什么 volatile int count = 0 仍会少算？
            </div>
            <h2 className="text-[clamp(1.5rem,2.4vw,2.1rem)] font-bold tracking-tight text-[#0F172A]">
              count++ 是 3 条非原子指令交错执行
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setAtomPlaying(false);
                setAtomStep((s) => Math.max(0, s - 1));
              }}
              disabled={atomStep === 0}
              className="p-1.5 rounded border border-[#CBD5E1] bg-white disabled:opacity-40 cursor-pointer"
              aria-label="上一步"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (atomStep >= ATOMIC_STEPS.length - 1) {
                  setAtomStep(0);
                  setAtomPlaying(true);
                } else {
                  setAtomPlaying((v) => !v);
                }
              }}
              className="px-3 py-1.5 rounded bg-[#1D4ED8] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {atomPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {atomPlaying ? '暂停' : atomStep >= ATOMIC_STEPS.length - 1 ? '重播' : '播放交错'}
            </button>
            <button
              type="button"
              onClick={() => {
                setAtomPlaying(false);
                setAtomStep((s) => Math.min(ATOMIC_STEPS.length - 1, s + 1));
              }}
              disabled={atomStep >= ATOMIC_STEPS.length - 1}
              className="p-1.5 rounded border border-[#CBD5E1] bg-white disabled:opacity-40 cursor-pointer"
              aria-label="下一步"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setAtomPlaying(false);
                setAtomStep(0);
              }}
              className="p-1.5 rounded border border-[#CBD5E1] bg-white cursor-pointer"
              aria-label="重置"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="p-4 rounded bg-[#EFF6FF] border border-[#93C5FD]">
              <div className="font-mono text-[#1D4ED8] font-semibold">线程 T1</div>
              <div className="mt-1.5 text-sm font-semibold text-[#0F172A]">{aInfo.t1}</div>
            </div>
            <div
              className={`p-4 rounded border text-center ${
                atomStep === 4 ? 'bg-[#FEF2F2] border-[#B91C1C]' : 'bg-[#F8FAFC] border-[#CBD5E1]'
              }`}
            >
              <div className="font-mono text-[#64748B]">主内存 count</div>
              <div
                className={`mt-1 text-2xl font-bold font-mono tabular-nums ${
                  atomStep === 4 ? 'text-[#B91C1C]' : 'text-[#0F172A]'
                }`}
              >
                {aInfo.mem} {atomStep === 4 ? '（期望 2!）' : ''}
              </div>
            </div>
            <div className="p-4 rounded bg-[#F0FDFA] border border-[#5EEAD4]">
              <div className="font-mono text-[#0F766E] font-semibold">线程 T2</div>
              <div className="mt-1.5 text-sm font-semibold text-[#0F172A]">{aInfo.t2}</div>
            </div>
          </div>

          <div className="p-3.5 rounded bg-[#F8FAFC] border border-[#E2E6EC] text-xs text-[#334155]">
            <strong>{aInfo.title}：</strong>
            {aInfo.note}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-3.5 rounded border border-[#E2E6EC]">
              <div className="font-semibold text-[#0F766E] mb-1">正确解法 1：AtomicInteger（无锁 CAS）</div>
              <span className="font-mono text-[#0F172A]">atomicCount.incrementAndGet()</span> — 底层用 CPU <span className="font-mono">cmpxchg</span> 原子指令 + 自旋重试。
            </div>
            <div className="p-3.5 rounded border border-[#E2E6EC]">
              <div className="font-semibold text-[#1D4ED8] mb-1">正确解法 2：synchronized / ReentrantLock</div>
              将读取、加 1、写回包裹在同一互斥临界区，同时保障原子性、可见性与有序性。
            </div>
          </div>
        </div>
      </section>

      {/* Section 03: DCL Singleton & Instruction Reordering */}
      <section className="py-14">
        <div className="max-w-3xl mb-6">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            03. 有序性：DCL 双重检查锁单例为何必须加 volatile？
          </div>
          <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
            防止 new Singleton() 发生 1 → 3 → 2 指令重排序
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
            <div className="text-xs text-[#475569]">
              <span className="font-mono text-[#0F172A] font-semibold">instance = new Singleton();</span> 在字节码层面被拆分为 3 步：
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
              <div className="p-3 rounded bg-[#F8FAFC] border border-[#CBD5E1]">
                <div className="text-[#64748B]">步骤 ①</div>
                <div className="mt-1 font-semibold text-[#0F172A]">分配内存空间</div>
              </div>
              <div className="p-3 rounded bg-[#FFFBEB] border border-[#FCD34D]">
                <div className="text-[#B45309]">步骤 ②</div>
                <div className="mt-1 font-semibold text-[#92400E]">初始化对象字段</div>
              </div>
              <div className="p-3 rounded bg-[#FEF2F2] border border-[#FCA5A5]">
                <div className="text-[#B91C1C]">步骤 ③</div>
                <div className="mt-1 font-semibold text-[#991B1B]">引用指向内存地址</div>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[#334155]">
              若不加 <span className="font-mono font-semibold">volatile</span>，编译器/CPU 可能将其重排为 <strong className="font-mono">① → ③ → ②</strong>。
              当线程 A 刚执行完 ③（此时 <span className="font-mono">instance != null</span> 但尚未完成 ② 初始化），
              线程 B 在外层判空直接返回了一个<strong>半成品对象</strong>，后续调用字段可能引发空指针或脏数据！
            </p>
            <div className="pt-3 border-t border-[#E2E6EC] grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono text-center text-[#475569]">
              <div className="p-2 rounded bg-[#F8FAFC] border border-[#E2E6EC]">StoreStore 写写</div>
              <div className="p-2 rounded bg-[#F8FAFC] border border-[#E2E6EC]">StoreLoad 写读</div>
              <div className="p-2 rounded bg-[#F8FAFC] border border-[#E2E6EC]">LoadLoad 读读</div>
              <div className="p-2 rounded bg-[#F8FAFC] border border-[#E2E6EC]">LoadStore 读写</div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] text-xs font-semibold text-[#0F172A]">
              标准 DCL 双重检查锁单例写法
            </div>
            <pre className="p-4 bg-[#0F172A] text-[#E2E8F0] font-mono text-[11.5px] leading-[1.6] overflow-x-auto subtle-scroll">
              <code>{`public class Singleton {
    // 必须加 volatile 禁止 1-3-2 重排序
    private static volatile Singleton instance;

    public static Singleton getInstance() {
        if (instance == null) {
            synchronized (Singleton.class) {
                if (instance == null) {
                    instance = new Singleton();
                }
            }
        }
        return instance;
    }
}`}</code>
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
