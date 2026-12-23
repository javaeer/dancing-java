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

const STEPS = [
  {
    title: '1. 业务执行 tl.set(bigValue)',
    descForgot:
      '栈上同时存在 Thread 强引用与 tl 强引用；ThreadLocalMap 的 Entry 以弱引用指向 ThreadLocal 实例，以强引用指向 2MB Value 对象。',
    descRemove:
      '与左侧相同：建立 Entry(WeakRef(tl), StrongRef(bigValue))，业务代码安全使用 ThreadLocal 隔离线程上下文。',
  },
  {
    title: '2. 方法返回，局部引用 tl 断开（tl = null）',
    descForgot:
      '栈帧弹出后，tl 不再强引用堆中的 ThreadLocal 实例；此时仅剩 Entry.key 的一条弱引用指向它。',
    descRemove:
      '在进入 finally 块前，调用 tl.remove() 准备显式断开 Entry，随后栈帧释放 tl。',
  },
  {
    title: '3. 触发一次 GC 垃圾回收',
    descForgot:
      '弱引用挡不住 GC！ThreadLocal 实例被顺利回收，Entry 的 key 变为 null。但请注意：Thread → ThreadLocalMap → Entry → Value 这条强引用链依然完好！',
    descRemove:
      '因已调用 tl.remove()，Entry 槽位被清理且 value 引用置空；GC 执行后，ThreadLocal 与 2MB Value 一同被彻底回收！',
  },
  {
    title: '4. 线程池复用工作线程（长期不销毁）',
    descForgot:
      '致命泄漏！该线程退回线程池常驻不销毁，Entry(null, 2MB) 永久滞留无法被 GC，同时外部已丢失 key 再也无法访问它。持续堆积最终引发 OOM！',
    descRemove:
      '零泄漏！线程干净回到线程池继续服务下一个请求，不会污染上下文数据，也不会占用堆内存。',
  },
];

export function ThreadLocalLab() {
  const [safeMode, setSafeMode] = useState(false);
  const [step, setStep] = useState(3);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!isPlaying) return;
    const t = window.setInterval(() => {
      setStep((p) => {
        if (p >= STEPS.length - 1) {
          setIsPlaying(false);
          return p;
        }
        return p + 1;
      });
    }, 1750);
    return () => window.clearInterval(t);
  }, [isPlaying]);

  const info = STEPS[step];
  const tlRefAlive = step === 0;
  const tlObjCollected = step >= 2;
  const entryCleared = safeMode && step >= 2;
  const valueLeaked = !safeMode && step >= 2;

  return (
    <div className="max-w-[1320px] mx-auto px-6">
      <section id="tl-leak" className="pt-10 pb-16 border-b border-[#E2E6EC]">
        <div className="max-w-3xl mb-8">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            01. 引用链可视化：强引用 vs 弱引用
          </div>
          <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
            ThreadLocal 内存泄漏原理与正确回收姿势
          </h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
            数据实际保存在当前线程的 <span className="font-mono text-[#0F172A]">Thread.threadLocals (ThreadLocalMap)</span> 中。
            理解内存泄漏的关键在于：<strong><span className="font-mono">key</span> 是弱引用，但 <span className="font-mono">value</span> 依然挂在一条永不断开的强引用链上</strong>。
          </p>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/70 rounded-md">
              <button
                type="button"
                onClick={() => {
                  setSafeMode(false);
                  setStep(3);
                  setIsPlaying(false);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                  !safeMode ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-[#475569]'
                }`}
              >
                忘记调用 remove()（泄漏）
              </button>
              <button
                type="button"
                onClick={() => {
                  setSafeMode(true);
                  setStep(3);
                  setIsPlaying(false);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                  safeMode ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'
                }`}
              >
                try-finally 调用 remove()
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStep((s) => Math.max(0, s - 1));
                }}
                disabled={step === 0}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white disabled:opacity-40 cursor-pointer"
                aria-label="上一步"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (step >= STEPS.length - 1) {
                    setStep(0);
                    setIsPlaying(true);
                  } else {
                    setIsPlaying((p) => !p);
                  }
                }}
                className="px-3 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                {isPlaying ? '暂停' : step >= STEPS.length - 1 ? '重播动画' : '播放动画'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStep((s) => Math.min(STEPS.length - 1, s + 1));
                }}
                disabled={step >= STEPS.length - 1}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white disabled:opacity-40 cursor-pointer"
                aria-label="下一步"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStep(0);
                }}
                className="p-1.5 rounded border border-[#CBD5E1] bg-white cursor-pointer"
                aria-label="重置"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="px-5 py-3.5 border-b border-[#E2E6EC]">
            <div className="text-sm font-semibold text-[#0F172A] flex items-center gap-2">
              {valueLeaked && step === 3 && (
                <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0" />
              )}
              {safeMode && step === 3 && (
                <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
              )}
              {info.title}
            </div>
            <p className="text-xs text-[#475569] mt-1">
              {safeMode ? info.descRemove : info.descForgot}
            </p>
          </div>

          {/* Reference Graph SVG */}
          <div className="p-6 canvas-grid overflow-x-auto subtle-scroll">
            <div className="min-w-[740px] flex justify-center">
              <svg width="800" height="250" viewBox="0 0 800 250" role="img" aria-label="ThreadLocal 栈与堆强弱引用链示意图">
                {/* Zone labels */}
                <text x="95" y="20" textAnchor="middle" fontSize="11" fontWeight="600" fill="#64748B">
                  JVM 栈帧 (Stack)
                </text>
                <text x="480" y="20" textAnchor="middle" fontSize="11" fontWeight="600" fill="#64748B">
                  JVM 堆内存 (Heap)
                </text>

                {/* Stack: ThreadLocal Ref */}
                <rect
                  x="20"
                  y="38"
                  width="150"
                  height="54"
                  rx="6"
                  fill={tlRefAlive ? '#EFF6FF' : '#F8FAFC'}
                  stroke={tlRefAlive ? '#1D4ED8' : '#CBD5E1'}
                  strokeDasharray={tlRefAlive ? undefined : '4 3'}
                />
                <text x="95" y="61" textAnchor="middle" fontSize="11.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill={tlRefAlive ? '#1D4ED8' : '#94A3B8'}>
                  tl 引用
                </text>
                <text x="95" y="79" textAnchor="middle" fontSize="10" fill={tlRefAlive ? '#475569' : '#94A3B8'}>
                  {tlRefAlive ? '强引用有效' : '已出栈 (null)'}
                </text>

                {/* Stack: Thread Ref */}
                <rect x="20" y="148" width="150" height="58" rx="6" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.5" />
                <text x="95" y="172" textAnchor="middle" fontSize="11.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#0F172A">
                  Thread 工作线程
                </text>
                <text x="95" y="191" textAnchor="middle" fontSize="10" fill="#475569">
                  线程池常驻不销毁
                </text>

                {/* Heap: ThreadLocal instance */}
                <rect
                  x="290"
                  y="38"
                  width="175"
                  height="54"
                  rx="6"
                  fill={tlObjCollected ? '#F8FAFC' : '#FFFFFF'}
                  stroke={tlObjCollected ? '#CBD5E1' : '#1D4ED8'}
                  strokeDasharray={tlObjCollected ? '4 3' : undefined}
                />
                <text x="377" y="61" textAnchor="middle" fontSize="11.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill={tlObjCollected ? '#94A3B8' : '#0F172A'}>
                  ThreadLocal 对象
                </text>
                <text x="377" y="79" textAnchor="middle" fontSize="10" fill={tlObjCollected ? '#0F766E' : '#475569'}>
                  {tlObjCollected ? '已被 GC 回收 ✓' : '存活'}
                </text>

                {/* Heap: ThreadLocalMap */}
                <rect x="225" y="148" width="145" height="58" rx="6" fill="#FFFFFF" stroke="#475569" />
                <text x="297" y="172" textAnchor="middle" fontSize="11" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#0F172A">
                  ThreadLocalMap
                </text>
                <text x="297" y="191" textAnchor="middle" fontSize="10" fill="#64748B">
                  Entry[] table
                </text>

                {/* Heap: Entry */}
                <rect
                  x="415"
                  y="148"
                  width="165"
                  height="58"
                  rx="6"
                  fill={entryCleared ? '#F0FDFA' : valueLeaked ? '#FEF2F2' : '#FFFFFF'}
                  stroke={entryCleared ? '#0F766E' : valueLeaked ? '#B91C1C' : '#475569'}
                  strokeWidth={valueLeaked ? 1.5 : 1}
                />
                <text x="497" y="170" textAnchor="middle" fontSize="11" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#0F172A">
                  Entry {entryCleared ? '(已清理)' : ''}
                </text>
                <text x="497" y="189" textAnchor="middle" fontSize="10" fontFamily="IBM Plex Mono, monospace" fill={valueLeaked ? '#B91C1C' : '#475569'}>
                  {entryCleared ? 'key=null, val=null' : tlObjCollected ? 'key=null, val=2MB!' : 'key=Weak, val=Strong'}
                </text>

                {/* Heap: Big Value */}
                <rect
                  x="625"
                  y="148"
                  width="155"
                  height="58"
                  rx="6"
                  fill={entryCleared ? '#F8FAFC' : valueLeaked ? '#FEF2F2' : '#EFF6FF'}
                  stroke={entryCleared ? '#CBD5E1' : valueLeaked ? '#B91C1C' : '#1D4ED8'}
                  strokeDasharray={entryCleared ? '4 3' : undefined}
                />
                <text x="702" y="172" textAnchor="middle" fontSize="11.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill={entryCleared ? '#94A3B8' : valueLeaked ? '#B91C1C' : '#1E3A8A'}>
                  Value (2MB 对象)
                </text>
                <text x="702" y="191" textAnchor="middle" fontSize="10" fill={entryCleared ? '#0F766E' : valueLeaked ? '#B91C1C' : '#475569'}>
                  {entryCleared ? '已被 GC 释放 ✓' : valueLeaked ? '无法回收（内存泄漏）' : '正常使用中'}
                </text>

                {/* Strong ref: tl -> ThreadLocal */}
                {tlRefAlive && (
                  <>
                    <line x1="170" y1="65" x2="284" y2="65" stroke="#1D4ED8" strokeWidth="2.2" />
                    <polygon points="282,60 290,65 282,70" fill="#1D4ED8" />
                    <text x="230" y="57" textAnchor="middle" fontSize="10" fill="#1D4ED8" fontWeight="600">强引用</text>
                  </>
                )}

                {/* Strong ref: Thread -> Map */}
                <line x1="170" y1="177" x2="219" y2="177" stroke="#0F172A" strokeWidth="2.2" />
                <polygon points="217,172 225,177 217,182" fill="#0F172A" />

                {/* Strong ref: Map -> Entry */}
                <line x1="370" y1="177" x2="409" y2="177" stroke="#0F172A" strokeWidth="2.2" />
                <polygon points="407,172 415,177 407,182" fill="#0F172A" />

                {/* Strong ref: Entry -> Value */}
                {!entryCleared && (
                  <>
                    <line
                      x1="580"
                      y1="177"
                      x2="619"
                      y2="177"
                      stroke={valueLeaked ? '#B91C1C' : '#1D4ED8'}
                      strokeWidth="2.4"
                    />
                    <polygon
                      points="617,172 625,177 617,182"
                      fill={valueLeaked ? '#B91C1C' : '#1D4ED8'}
                    />
                    <text x="602" y="167" textAnchor="middle" fontSize="9.5" fill={valueLeaked ? '#B91C1C' : '#1D4ED8'} fontWeight="600">
                      强
                    </text>
                  </>
                )}

                {/* Weak ref: Entry -> ThreadLocal */}
                {!entryCleared && !tlObjCollected && (
                  <>
                    <path
                      d="M 480 148 C 470 112, 420 112, 395 96"
                      fill="none"
                      stroke="#B45309"
                      strokeWidth="1.8"
                      strokeDasharray="5 4"
                    />
                    <text x="466" y="114" fontSize="10" fill="#B45309" fontWeight="600">弱引用 (key)</text>
                  </>
                )}
              </svg>
            </div>
          </div>
        </div>
      </section>

      {/* Deep Q&A + Correct Code Pattern */}
      <section className="py-14 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <h2 className="text-sm font-semibold text-[#0F172A] mb-2">
              高频追问 1：为什么 Entry 的 key 要用弱引用而不是强引用？
            </h2>
            <p className="text-xs leading-relaxed text-[#475569]">
              如果 key 是强引用，即使业务方法结束把 <span className="font-mono">tl = null</span>，
              只要线程不销毁，<strong>连 <span className="font-mono">ThreadLocal</span> 实例本身都永远无法回收</strong>，更谈不上自动清理。
              使用弱引用后，GC 会将无外部引用的 key 置为 <span className="font-mono">null</span>，
              让 <span className="font-mono">ThreadLocalMap</span> 能在后续调用 <span className="font-mono">get() / set() / remove()</span> 时顺便探测并回收这些「key==null 的陈旧槽位」。
            </p>
          </div>
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <h2 className="text-sm font-semibold text-[#0F172A] mb-2">
              高频追问 2：线程池异步跨线程如何传递上下文？
            </h2>
            <p className="text-xs leading-relaxed text-[#475569]">
              普通 <span className="font-mono">ThreadLocal</span> 无法跨线程；
              <span className="font-mono">InheritableThreadLocal</span> 仅在「新建子线程」瞬间拷贝一次，在<strong>线程池复用</strong>场景下会失效或串号。
              生产环境通常使用阿里开源的 <strong>TransmittableThreadLocal (TTL)</strong> 在提交任务瞬间捕获并回放上下文。
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] text-xs font-semibold text-[#0F172A]">
            生产环境唯一安全范式（try-finally 必调 remove）
          </div>
          <pre className="p-4 bg-[#0F172A] text-[#E2E8F0] font-mono text-[12px] leading-[1.65] overflow-x-auto subtle-scroll">
            <code>{`private static final ThreadLocal<UserCtx> CTX =
    new ThreadLocal<>();

public void handleRequest(UserCtx ctx) {
    CTX.set(ctx);
    try {
        doBusiness();
    } finally {
        // 关键：防止内存泄漏与线程池串号
        CTX.remove();
    }
}`}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}
