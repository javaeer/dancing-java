import { useState } from 'react';
import { Layers } from 'lucide-react';
import { FollowUpPanel } from './lab/LabKit';

type FrameMode = 'raw' | 'length_field';
type ThreadModel = 'platform' | 'virtual';
type PinMode = 'jdk21_sync' | 'jdk24_jep491';
type ByteBufMode = 'copy' | 'composite';

export function NettyVirtualThreadLab() {
  const [frameMode, setFrameMode] = useState<FrameMode>('length_field');
  const [threadModel, setThreadModel] = useState<ThreadModel>('virtual');
  const [concurrency, setConcurrency] = useState(10000);
  const [pinMode, setPinMode] = useState<PinMode>('jdk21_sync');
  const [byteBufMode, setByteBufMode] = useState<ByteBufMode>('composite');

  const platformMemoryMb = Math.round(concurrency * 1); // ~1MB default stack per OS thread
  const virtualMemoryMb = Math.max(8, Math.round((concurrency * 2) / 1024)); // ~2KB heap continuation estimate
  const carrierThreads = 8; // typical ForkJoinPool parallelism matching CPU cores

  return (
    <div id="netty-reactor" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v2 第三波 · 高性能网络编程与现代 JDK 21 并发
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          Netty Reactor 模型、粘包拆包与 Java 21 虚拟线程
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          面对基础架构、RPC 框架与网关岗位，<strong>Netty 粘包拆包解码</strong> 是必考基础；
          而随着 Spring Boot 3 与 Java 17/21 落地，<strong>Loom 虚拟线程如何改写高并发阻塞模型</strong> 已成为最新高频追问。
        </p>
      </section>

      {/* Lab 1: Netty Reactor & Framing */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · Netty 主从 Reactor 与 TCP 帧解码</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              为什么 TCP 会有粘包/拆包？LengthFieldBasedFrameDecoder 如何还原边界？
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            <button
              type="button"
              onClick={() => setFrameMode('raw')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                frameMode === 'raw' ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              无解码器（粘包/拆包）
            </button>
            <button
              type="button"
              onClick={() => setFrameMode('length_field')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                frameMode === 'length_field' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              长度前缀帧解码器
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6 canvas-grid">
          {/* Reactor Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
              <div className="font-mono font-semibold text-[#1D4ED8]">BossGroup（1 线程）</div>
              <p className="text-[#475569]">仅监听 OP_ACCEPT 新连接建立事件，随即把 Channel 注册到 WorkerGroup。</p>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
              <div className="font-mono font-semibold text-[#0F766E]">WorkerGroup（N 核 EventLoop）</div>
              <p className="text-[#475569]">基于 epoll 多路复用监听 OP_READ/WRITE，单条连接全程绑定同一 EventLoop 避免锁竞争。</p>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
              <div className="font-mono font-semibold text-[#B45309]">ChannelPipeline 责任链</div>
              <p className="text-[#475569]">帧解码 → 反序列化 → 业务 Handler（耗时 DB/RPC 必须投递独立业务线程池）。</p>
            </div>
          </div>

          {/* Packet framing */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
            <div className="text-xs font-mono text-[#64748B]">
              TCP 是无边界字节流，发送方连发两条 JSON 消息：<code className="text-[#0F172A]">{'{"id":1}'}</code> 和 <code className="text-[#0F172A]">{'{"id":2}'}</code>
            </div>

            {frameMode === 'raw' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-md bg-[#FEF2F2] border border-[#FECACA] font-mono text-xs text-[#B91C1C]">
                  读事件 #1 收到：<span className="font-bold">{'{"id":1}{"id"'}</span>
                  <div className="mt-1 font-sans text-[11px] text-[#7F1D1D]">粘包 + 拆包混合！JSON 反序列化直接报错！</div>
                </div>
                <div className="p-4 rounded-md bg-[#FEF2F2] border border-[#FECACA] font-mono text-xs text-[#B91C1C]">
                  读事件 #2 收到：<span className="font-bold">{':2}'}</span>
                  <div className="mt-1 font-sans text-[11px] text-[#7F1D1D]">残缺碎片，业务完全无法还原原始报文边界。</div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-md bg-[#F0FDFA] border border-[#99F6E4] font-mono text-xs text-[#0F766E]">
                  Frame #1：[<span className="font-bold text-[#1D4ED8]">0x0008</span>] | <span className="font-bold">{'{"id":1}'}</span>
                  <div className="mt-1 font-sans text-[11px] text-[#115E59]">按头 2 字节长度=8 精确截取，还原完整消息 1。</div>
                </div>
                <div className="p-4 rounded-md bg-[#F0FDFA] border border-[#99F6E4] font-mono text-xs text-[#0F766E]">
                  Frame #2：[<span className="font-bold text-[#1D4ED8]">0x0008</span>] | <span className="font-bold">{'{"id":2}'}</span>
                  <div className="mt-1 font-sans text-[11px] text-[#115E59]">即使半包到达也先缓存，凑够 8 字节才向下游释放。</div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Lab 2: Java 21 Virtual Threads */}
      <section id="java21-loom" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#0F766E] font-medium">实验 02 · Project Loom（JDK 21 正式特性）</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              平台线程（1:1 OS 线程）vs 虚拟线程（M:N 挂载/卸载）
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
              <button
                type="button"
                onClick={() => setThreadModel('platform')}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  threadModel === 'platform' ? 'bg-white text-[#B45309] shadow-xs' : 'text-[#475569]'
                }`}
              >
                平台线程（1:1）
              </button>
              <button
                type="button"
                onClick={() => setThreadModel('virtual')}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  threadModel === 'virtual' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'
                }`}
              >
                虚拟线程（M:N）
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <label className="flex items-center gap-3 text-xs text-[#475569] flex-1 max-w-md">
              <span className="whitespace-nowrap">并发 I/O 阻塞请求数</span>
              <input
                type="range"
                min={500}
                max={50000}
                step={500}
                value={concurrency}
                onChange={(e) => setConcurrency(Number(e.target.value))}
                className="flex-1 accent-[#1D4ED8]"
              />
              <span className="font-mono font-bold text-[#0F172A] w-16 text-right tabular-nums">
                {concurrency.toLocaleString()}
              </span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC]">
              <div className="text-xs text-[#64748B]">底层占用的 OS 载体线程</div>
              <div className={`mt-1 text-2xl font-bold font-mono tabular-nums ${threadModel === 'virtual' ? 'text-[#0F766E]' : 'text-[#B91C1C]'}`}>
                {threadModel === 'virtual' ? `${carrierThreads} 个` : `${concurrency.toLocaleString()} 个`}
              </div>
            </div>
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC]">
              <div className="text-xs text-[#64748B]">估算线程栈内存开销</div>
              <div className={`mt-1 text-2xl font-bold font-mono tabular-nums ${threadModel === 'virtual' ? 'text-[#0F766E]' : 'text-[#B91C1C]'}`}>
                {threadModel === 'virtual'
                  ? `~${virtualMemoryMb} MB（堆按需伸缩）`
                  : `~${(platformMemoryMb / 1024).toFixed(1)} GB（直接 OOM 风险）`}
              </div>
            </div>
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC]">
              <div className="text-xs text-[#64748B]">遇到 DB / HTTP 阻塞时</div>
              <div className="mt-1 text-sm font-bold text-[#0F172A]">
                {threadModel === 'virtual'
                  ? 'JVM 自动 unmount 卸载，OS 线程立刻服务其他请求'
                  : 'OS 线程死等挂起，发生昂贵内核上下文切换'}
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-4 bg-[#FFFBEB] border border-[#FDE68A] rounded-md text-xs text-[#B45309]">
            <Layers className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              <strong>高频踩坑（JDK 21 Pinning 钉住问题）：</strong>
              如果在虚拟线程内使用 <code className="font-mono font-bold">synchronized</code> 块执行耗时 I/O，虚拟线程会被钉死（pin）在载体 OS 线程上无法卸载！生产实践推荐改用 <code className="font-mono font-bold">ReentrantLock</code>（JDK 24 JEP 491 已进一步修复此限制）。
            </span>
          </div>
        </div>
      </section>

      {/* Lab 3: Pinning vs JEP 491 & Netty ByteBuf Zero-Copy */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 03 · 旗舰深挖：虚拟线程 Pinning 演进与 Netty ByteBuf 零拷贝</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              JDK 21 synchronized 钉住 vs JDK 24 JEP 491 卸载 · 用户态零拷贝 refCnt
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
              <button
                type="button"
                onClick={() => setPinMode('jdk21_sync')}
                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${pinMode === 'jdk21_sync' ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-[#475569]'}`}
              >
                JDK 21 (synchronized)
              </button>
              <button
                type="button"
                onClick={() => setPinMode('jdk24_jep491')}
                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${pinMode === 'jdk24_jep491' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'}`}
              >
                JDK 24 (JEP 491)
              </button>
            </div>
            <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
              <button
                type="button"
                onClick={() => setByteBufMode('copy')}
                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${byteBufMode === 'copy' ? 'bg-white text-[#B45309] shadow-xs' : 'text-[#475569]'}`}
              >
                传统数组合并拷贝
              </button>
              <button
                type="button"
                onClick={() => setByteBufMode('composite')}
                className={`px-2.5 py-1 rounded font-semibold cursor-pointer ${byteBufMode === 'composite' ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'}`}
              >
                CompositeByteBuf / slice
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="border border-[#E2E6EC] rounded-lg bg-[#FCFDFF] p-4 space-y-2">
            <div className="text-xs font-bold text-[#0F172A]">载体线程调度对比（VT-1 阻塞在 monitor 锁内 DB I/O）</div>
            <svg viewBox="0 0 420 130" className="w-full block" role="img" aria-label="虚拟线程 Pinning 对比图">
              <rect x="14" y="18" width="175" height="92" rx="8" fill={pinMode === 'jdk21_sync' ? '#FEF2F2' : '#F0FDFA'} stroke={pinMode === 'jdk21_sync' ? '#B91C1C' : '#0F766E'} strokeWidth="1.8" />
              <text x="101" y="38" textAnchor="middle" fontSize="11" fontWeight="700" fill={pinMode === 'jdk21_sync' ? '#B91C1C' : '#0F766E'}>
                Carrier OS 线程 #1
              </text>
              {pinMode === 'jdk21_sync' ? (
                <>
                  <rect x="30" y="50" width="143" height="28" rx="4" fill="#FEE2E2" stroke="#FCA5A5" />
                  <text x="101" y="68" textAnchor="middle" fontSize="10" fontWeight="700" fill="#991B1B">VT-1 钉死（PINNED）</text>
                  <text x="101" y="96" textAnchor="middle" fontSize="9.5" fill="#7F1D1D">等待 200ms I/O，无法切换</text>
                </>
              ) : (
                <>
                  <rect x="30" y="50" width="143" height="28" rx="4" fill="#CCFBF1" stroke="#5EEAD4" />
                  <text x="101" y="68" textAnchor="middle" fontSize="10" fontWeight="700" fill="#115E59">已切换执行 VT-2 ✓</text>
                  <text x="101" y="96" textAnchor="middle" fontSize="9.5" fill="#0F766E">无钉住，OS 线程满吞吐</text>
                </>
              )}
              <line x1="189" y1="64" x2="225" y2="64" stroke={pinMode === 'jdk21_sync' ? '#B91C1C' : '#0F766E'} strokeWidth="2" strokeDasharray={pinMode === 'jdk21_sync' ? '3 3' : undefined} />
              <rect x="225" y="18" width="180" height="92" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.4" />
              <text x="315" y="38" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">堆内存 Continuation 栈</text>
              <rect x="242" y="50" width="146" height="28" rx="4" fill={pinMode === 'jdk21_sync' ? '#F1F5F9' : '#EFF6FF'} stroke={pinMode === 'jdk21_sync' ? '#CBD5E1' : '#93C5FD'} />
              <text x="315" y="68" textAnchor="middle" fontSize="10" fontWeight="700" fill={pinMode === 'jdk21_sync' ? '#64748B' : '#1D4ED8'}>
                {pinMode === 'jdk21_sync' ? 'VT-2 队列饥饿排队!' : 'VT-1 已安全挂起卸载'}
              </text>
              <text x="315" y="96" textAnchor="middle" fontSize="9.5" fill="#475569">
                {pinMode === 'jdk21_sync' ? '可用载体核数锐减导致 P99 飙升' : 'JEP 491 支持 monitor 锁卸载'}
              </text>
            </svg>
          </div>

          <div className="border border-[#E2E6EC] rounded-lg bg-[#FCFDFF] p-4 space-y-2">
            <div className="text-xs font-bold text-[#0F172A]">Netty 用户态零拷贝与引用计数（ReferenceCounted）</div>
            <svg viewBox="0 0 420 130" className="w-full block" role="img" aria-label="Netty ByteBuf 零拷贝示意图">
              <rect x="16" y="20" width="110" height="36" rx="5" fill="#EFF6FF" stroke="#1D4ED8" />
              <text x="71" y="42" textAnchor="middle" fontSize="10" fontWeight="700" fill="#1D4ED8">Header Buf (ref=1)</text>
              <rect x="16" y="72" width="110" height="36" rx="5" fill="#F0FDFA" stroke="#0F766E" />
              <text x="71" y="94" textAnchor="middle" fontSize="10" fontWeight="700" fill="#0F766E">Body Buf (ref=1)</text>

              <line x1="126" y1="38" x2="180" y2="56" stroke={byteBufMode === 'copy' ? '#B45309' : '#1D4ED8'} strokeWidth="2" />
              <line x1="126" y1="90" x2="180" y2="72" stroke={byteBufMode === 'copy' ? '#B45309' : '#0F766E'} strokeWidth="2" />

              <rect x="180" y="24" width="224" height="80" rx="8" fill={byteBufMode === 'copy' ? '#FFFBEB' : '#F8FAFC'} stroke={byteBufMode === 'copy' ? '#D97706' : '#0F172A'} strokeWidth="1.6" />
              <text x="292" y="46" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">
                {byteBufMode === 'copy' ? '新申请连续 DirectBuffer（内存翻倍）' : 'CompositeByteBuf 逻辑视图（0 拷贝）'}
              </text>
              <text x="292" y="68" textAnchor="middle" fontSize="10" fontFamily="IBM Plex Mono, monospace" fill={byteBufMode === 'copy' ? '#B45309' : '#0F766E'}>
                {byteBufMode === 'copy' ? 'memcpy(header) + memcpy(body)' : '[ ptr → Header, ptr → Body ]'}
              </text>
              <text x="292" y="88" textAnchor="middle" fontSize="9.5" fill="#475569">
                {byteBufMode === 'copy'
                  ? '高频 RPC 合并报文导致堆外内存拷贝与 GC 压力'
                  : 'slice()/duplicate() 共享底层内存；必须配对 release() 防泄漏'}
              </text>
            </svg>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'Netty 的零拷贝和 Linux sendfile 零拷贝是一回事吗？',
            intent: '区分 OS 内核态与 JVM 用户态优化',
            answer:
              '不是一回事。Linux sendfile/mmap 减少的是「内核态 ↔ 用户态」之间的 CPU 拷贝与上下文切换；Netty 的 CompositeByteBuf、slice()、duplicate() 是在「用户态」避免多次 byte[] 合并拷贝，而 FileRegion 则直接调用 FileChannel.transferTo 复用内核零拷贝。',
          },
          {
            q: '虚拟线程既然这么轻量，还需要用线程池限制并发吗？',
            intent: '考察 Loom 正确使用姿势',
            answer:
              '不要池化虚拟线程（每个任务新建即可），但必须用 Semaphore 限制对下游 DB 连接池或第三方 API 的并发度！否则 5 万个虚拟线程瞬间打满下游连接池，反而比平台线程更快引发雪崩。',
          },
        ]}
      />
    </div>
  );
}
