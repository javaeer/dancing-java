import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

export function LinuxJvmOffheapLab() {
  const [ioModel, setIoModel] = useState<'select' | 'epoll_lt' | 'epoll_et'>('epoll_et');
  const [activeMem, setActiveMem] = useState<'heap' | 'metaspace' | 'direct' | 'stack' | 'native'>('direct');

  const regions = [
    { id: 'heap' as const, label: 'Java Heap', mb: 2048, color: '#1D4ED8', desc: '对象实例与新生代/老年代，可通过 jmap/MAT 支配树分析。' },
    { id: 'metaspace' as const, label: 'Metaspace', mb: 240, color: '#0F766E', desc: '类元数据（Native 内存）。若动态生成大量代理类/Groovy 脚本且未设 MaxMetaspaceSize，会悄悄吃爆 RSS！' },
    { id: 'direct' as const, label: 'DirectByteBuffer', mb: 620, color: '#B91C1C', desc: 'Netty/NIO 堆外零拷贝缓冲！常见泄漏：ByteBuf 引用计数未 release()，监控看 Heap 很低但物理内存飙升。' },
    { id: 'stack' as const, label: 'Thread Stacks', mb: 320, color: '#B45309', desc: '默认每线程 -Xss1m；320 个平台线程即占 ~320MB（且不含内核态栈）。' },
    { id: 'native' as const, label: 'CodeCache + glibc', mb: 280, color: '#475569', desc: 'JIT 编译机器码、G1 RSet、gzip/SSL native 库及 glibc arena 内存碎片。' },
  ];

  const total = regions.reduce((s, r) => s + r.mb, 0);
  const selected = regions.find((r) => r.id === activeMem) ?? regions[2];

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="linux-epoll"
        eyebrow="v5 专家底层补齐 · Linux 内核与堆外排障"
        title="epoll LT/ET 触发模型与 JVM RSS 堆外内存法医解剖"
        description={
          <>
            中高级面试最爱考的两个系统级黑盒：<strong className="text-[#0F172A]">为什么 Redis/Netty 单线程能扛十万并发连接（epoll）</strong>，
            以及 <strong className="text-[#B91C1C]">为什么 Heap 才用了 50% 但 Linux 进程内存 RSS 已经爆掉</strong>。
          </>
        }
      />

      {/* Lab 1: select vs epoll */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#0F172A]">实验 01 · I/O 多路复用模型对比（假设同时挂 10 万条 TCP 连接）</h2>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(
              [
                { id: 'select', label: 'select / poll' },
                { id: 'epoll_lt', label: 'epoll LT (水平)' },
                { id: 'epoll_et', label: 'epoll ET (边缘)' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setIoModel(m.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                  ioModel === m.id ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-[#64748B]">每次就绪返回扫描复杂度</div>
            <div className={`mt-1 text-xl font-bold font-mono ${ioModel === 'select' ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
              {ioModel === 'select' ? 'O(N) 全量轮询拷贝' : 'O(K) 仅遍历活跃 rdlist'}
            </div>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-[#64748B]">内核通知触发行为</div>
            <div className="mt-1 font-semibold text-[#0F172A]">
              {ioModel === 'select'
                ? '每次调用重拷 fd 集合，select 上限默认 1024'
                : ioModel === 'epoll_lt'
                  ? '只要缓冲区还有未读数据就会反复通知（安全不易漏）'
                  : '仅在状态变化瞬间通知 1 次！必须循环读到 EAGAIN'}
            </div>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-[#64748B]">典型代表</div>
            <div className="mt-1 font-mono font-bold text-[#1D4ED8]">
              {ioModel === 'select' ? '早期老式网络程序' : ioModel === 'epoll_lt' ? 'JDK NIO 默认 / Redis' : 'Netty Native Epoll / Nginx'}
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: Off-Heap Forensic Map */}
      <section id="jvm-offheap" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono text-[#B91C1C] font-medium">实验 02 · 进程物理内存 RSS 组成解剖（点击任意分区查看排查命令）</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              总 RSS 估算：{total} MiB（Heap 仅占 {Math.round((2048 / total) * 100)}%）
            </h2>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="flex flex-wrap gap-2">
            {regions.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setActiveMem(r.id)}
                style={{
                  borderColor: activeMem === r.id ? r.color : '#E2E6EC',
                  backgroundColor: activeMem === r.id ? `${r.color}12` : '#FFFFFF',
                }}
                className="px-3.5 py-2.5 rounded-lg border-2 text-left cursor-pointer transition-all"
              >
                <div className="text-xs font-bold text-[#0F172A]">{r.label}</div>
                <div className="text-[11px] font-mono font-semibold" style={{ color: r.color }}>
                  {r.mb} MiB
                </div>
              </button>
            ))}
          </div>

          <div className="h-6 w-full rounded-md overflow-hidden flex bg-[#F1F5F9]">
            {regions.map((r) => (
              <div
                key={r.id}
                onClick={() => setActiveMem(r.id)}
                style={{ width: `${(r.mb / total) * 100}%`, backgroundColor: r.color }}
                className="h-full cursor-pointer transition-opacity hover:opacity-85"
                title={`${r.label}: ${r.mb} MiB`}
              />
            ))}
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 text-xs sm:text-[13px] text-[#334155] leading-relaxed">
            <strong style={{ color: selected.color }}>{selected.label}（{selected.mb} MiB）：</strong>
            {selected.desc}
          </div>
        </div>
      </section>

      <CodeSnippet
        title="堆外内存泄漏标准排查三连（NMT + pmap + jemalloc）"
        lang="Shell"
        code={`# 1. 启动参数开启 Native Memory Tracking（仅增加 ~5% 轻微开销）
-XX:NativeMemoryTracking=summary

# 2. 运行期查看 Heap/Class/Thread/Internal/Code 实时分布
jcmd <pid> VM.native_memory summary

# 3. 遇到 Netty ByteBuf 泄漏临时加 paranoid 抓申请栈（仅灰度/压测用！）
-Dio.netty.leakDetection.level=paranoid`}
      />

      <FollowUpPanel
        items={[
          {
            q: 'epoll 为什么比 select 快那么多？本质数据结构是什么？',
            intent: '考察 Linux 内核 IO 机制',
            answer:
              'epoll 在内核维护两套结构：① 红黑树存所有被监控的 socket fd（增删改 O(log N)，无需每次从用户态全量拷贝）；② 双向链表 rdlist 存已就绪事件（由网卡中断回调主动挂载），epoll_wait 只取 rdlist 即可，复杂度降到 O(活跃连接数)。',
          },
          {
            q: 'Netty 里 DirectByteBuffer 泄漏了，为什么不能靠普通 `jmap -dump` 查出来？',
            intent: '考察线上堆外泄漏实战经验',
            answer:
              'Heap Dump 只记录 Java 堆内对象，堆外真正占着的那几百 MB 不在堆里！正确抓法是开启 NMT 看 Internal 段、用 pmap / jemalloc prof 抓 native 分配栈，以及在 Netty 开启 leakDetection 定位忘记调用 ReferenceCountUtil.release(msg) 的业务代码。',
          },
        ]}
      />
    </div>
  );
}
