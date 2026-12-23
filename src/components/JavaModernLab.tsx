import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

export function JavaModernLab() {
  const [failFast, setFailFast] = useState(true);
  const [subTaskFailed, setSubTaskFailed] = useState(false);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="j21-scope"
        eyebrow="v5 现代 Java 演进 · Java 21–25 并发与启动优化"
        title="StructuredTaskScope 结构化并发、ScopedValue 与 CDS/AOT"
        description={
          <>
            传统 <span className="font-mono text-[#B91C1C]">CompletableFuture</span> 并行扇出极易产生“孤儿线程泄漏”。
            现代 Java 21–25 用 <strong className="text-[#0F172A]">Structured Concurrency</strong> 把并发子任务收敛成一棵清晰可取消的生命树，
            并用 <strong className="text-[#0F766E]">ScopedValue</strong> 取代虚拟线程下的 ThreadLocal 隐患。
          </>
        }
      />

      {/* Lab 1: StructuredTaskScope Tree */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            <button type="button" onClick={() => setFailFast(true)} className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${failFast ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'}`}>
              StructuredTaskScope (ShutdownOnFailure)
            </button>
            <button type="button" onClick={() => setFailFast(false)} className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${!failFast ? 'bg-white text-[#B45309] shadow-xs' : 'text-[#475569]'}`}>
              传统线程池 (无联动取消)
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSubTaskFailed((v) => !v)}
            className={`px-3.5 py-1.5 rounded border font-semibold cursor-pointer ${
              subTaskFailed ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]' : 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
            }`}
          >
            {subTaskFailed ? '恢复「查风控 RPC」' : '模拟「查风控 RPC」报错'}
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4 canvas-grid">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className={`p-4 rounded-lg border-2 ${subTaskFailed ? 'bg-[#FEF2F2] border-[#B91C1C]' : 'bg-white border-[#0F766E]'}`}>
              <div className="font-bold text-[#0F172A]">子任务 1：查风控 RPC</div>
              <div className={`mt-1 font-mono font-bold ${subTaskFailed ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                {subTaskFailed ? 'ERROR（抛出异常！）' : 'RUNNING / OK'}
              </div>
            </div>
            <div className={`p-4 rounded-lg border-2 ${subTaskFailed && failFast ? 'bg-[#FFFBEB] border-[#B45309]' : 'bg-white border-[#1D4ED8]'}`}>
              <div className="font-bold text-[#0F172A]">子任务 2：查历史订单 (慢 2s)</div>
              <div className={`mt-1 font-mono font-bold ${subTaskFailed && failFast ? 'text-[#B45309]' : 'text-[#1D4ED8]'}`}>
                {subTaskFailed ? (failFast ? '已自动中断回收！' : '仍在后台白跑浪费 DB！') : 'RUNNING / OK'}
              </div>
            </div>
            <div className={`p-4 rounded-lg border-2 ${subTaskFailed && failFast ? 'bg-[#FFFBEB] border-[#B45309]' : 'bg-white border-[#1D4ED8]'}`}>
              <div className="font-bold text-[#0F172A]">子任务 3：算券优惠</div>
              <div className={`mt-1 font-mono font-bold ${subTaskFailed && failFast ? 'text-[#B45309]' : 'text-[#1D4ED8]'}`}>
                {subTaskFailed ? (failFast ? '已自动中断回收！' : '孤儿任务泄漏运行中') : 'RUNNING / OK'}
              </div>
            </div>
          </div>
          <p className="text-xs text-[#475569] leading-relaxed">
            核心保证：父作用域离开 <span className="font-mono">try-with-resources</span> 块之前，所有子虚拟线程必已结束或被安全取消；在 ThreadDump 里还能直接看到父子调用层级。
          </p>
        </div>
      </section>

      {/* Lab 2: ScopedValue & CDS/AOT Startup Comparison */}
      <section id="j21-aot" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · Spring Boot 3+ 启动加速对照（云原生 HPA 扩容关键）</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">默认 JVM vs CDS 类数据共享 vs GraalVM Native Image</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          {[
            { label: '传统 JVM 启动（JDK 17/21）', time: '4.5 ~ 8.0s', pct: 100, color: '#94A3B8', note: '峰值吞吐高，但冷启动偏慢、初始内存较大' },
            { label: 'Spring Boot 3.3+ CDS / Leyden AOT Cache', time: '2.0 ~ 3.5s', pct: 46, color: '#1D4ED8', note: '几乎零改代码！保留全部 JVM 运行时优化与热诊断工具' },
            { label: 'GraalVM Native Image (AOT)', time: '0.08 ~ 0.25s', pct: 5, color: '#0F766E', note: '极速启动低内存，适合 Serverless；但反射需声明且峰值略低于 C2 JIT' },
          ].map((row) => (
            <div key={row.label} className="space-y-1">
              <div className="flex flex-wrap justify-between text-xs gap-2">
                <span className="font-semibold text-[#0F172A]">{row.label}</span>
                <span className="font-mono font-bold" style={{ color: row.color }}>{row.time}</span>
              </div>
              <div className="h-2.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                <div className="h-full rounded-full" style={{ width: `${row.pct}%`, backgroundColor: row.color }} />
              </div>
              <div className="text-[11px] text-[#64748B]">{row.note}</div>
            </div>
          ))}
        </div>
      </section>

      <CodeSnippet
        title="ScopedValue + StructuredTaskScope 现代 Java 范式"
        lang="Java"
        code={`static final ScopedValue<String> TRACE_ID = ScopedValue.newInstance();

ScopedValue.where(TRACE_ID, incomingTraceId).run(() -> {
  try (var scope = new StructuredTaskScope.ShutdownOnFailure()) {
    var risk = scope.fork(() -> riskClient.check());
    var orders = scope.fork(() -> orderClient.recent());
    scope.join().throwIfFailed();   // 任一失败立刻 cancel 另一条虚拟线程!
    return buildResult(risk.get(), orders.get());
  }
});`}
        note="注意：ScopedValue 在不同 JDK 21–24/25 版本中处于预览/正式定稿演进期，生产使用前请核对项目实际 JDK LTS 版本；不可变特性天然免疫并发篡改与忘记 remove()。"
      />

      <FollowUpPanel
        items={[
          {
            q: '虚拟线程（Project Loom）在什么情况下仍然会被“钉住（pinning）”导致性能雪崩？',
            intent: '考察 JDK 21 生产踩坑点',
            answer:
              '在 JDK 21–23 中，当虚拟线程在 `synchronized` 代码块或 native 方法内部发生阻塞 I/O（如旧版 JDBC 驱动）时，无法从载体线程（Carrier Thread）卸载，导致宝贵的 OS 线程池被占满。解法：换用 ReentrantLock，或升级至已解决 synchronized pinning 的 JDK 24/25。',
          },
          {
            q: '既然 GraalVM Native 启动那么快，为什么大多数企业核心交易服务还没全切过去？',
            intent: '考察技术选型理性判断',
            answer:
              '三个现实限制：① 构建编译耗时数分钟且吃满内存；② 反射、动态代理、序列化框架兼容性改造代价大；③ 长期运行稳态下的峰值吞吐与成熟诊断生态（Arthas/动态 attach）仍不及传统 HotSpot JVM。多数团队优先采用 CDS/AOT Cache 折中方案。',
          },
        ]}
      />
    </div>
  );
}
