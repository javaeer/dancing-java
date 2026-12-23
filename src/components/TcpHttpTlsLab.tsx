import { useState } from 'react';
import { FollowUpPanel, LabHero, StepController, useAutoStep } from './lab/LabKit';

const TCP_STEPS = [
  { phase: '三次握手 · 1/3', arrow: 'C → S', label: 'SYN=1, seq=x', cState: 'SYN_SENT', sState: 'LISTEN', desc: '客户端发起建连，同步自己的初始序列号 seq=x（此时不能携带 HTTP 载荷）。' },
  { phase: '三次握手 · 2/3', arrow: 'S → C', label: 'SYN=1, ACK=1, seq=y, ack=x+1', cState: 'SYN_SENT', sState: 'SYN_RCVD', desc: '服务端确认客户端序列号并同步自己的 seq=y；若半连接队列（syn backlog）打满会被丢包触发 SYN Flood 防护。' },
  { phase: '三次握手 · 3/3', arrow: 'C → S', label: 'ACK=1, ack=y+1（可带数据）', cState: 'ESTABLISHED', sState: 'ESTABLISHED', desc: '连接就绪，避免“已失效的旧连接请求”让服务端白白浪费资源分配连接上下文。' },
  { phase: '四次挥手 · 1/4', arrow: 'C → S', label: 'FIN=1, seq=u', cState: 'FIN_WAIT_1', sState: 'ESTABLISHED', desc: '主动关闭方（可能是客户端或未开启 Keep-Alive 的服务端）通知数据发完。' },
  { phase: '四次挥手 · 2/4', arrow: 'S → C', label: 'ACK=1, ack=u+1', cState: 'FIN_WAIT_2', sState: 'CLOSE_WAIT', desc: '半关闭状态！如果线上发现大量 CLOSE_WAIT，一定是应用代码收到对方关闭后忘了调 socket.close() / 连接未归还。' },
  { phase: '四次挥手 · 3/4', arrow: 'S → C', label: 'FIN=1, ACK=1, seq=w', cState: 'FIN_WAIT_2', sState: 'LAST_ACK', desc: '服务端把剩余数据全部发完，正式发送 FIN 请求关闭另一半方向。' },
  { phase: '四次挥手 · 4/4', arrow: 'C → S', label: 'ACK=1, ack=w+1 (进入 2MSL TIME_WAIT)', cState: 'TIME_WAIT (2MSL)', sState: 'CLOSED', desc: '主动关闭方等待 2MSL：① 确保最后一个 ACK 丢包时能重发；② 让旧连接的迟到迷路报文彻底消散，避免污染新复用端口的连接。' },
];

export function TcpHttpTlsLab() {
  const pager = useAutoStep(TCP_STEPS.length, 1900);
  const st = TCP_STEPS[pager.step];
  const [proto, setProto] = useState<'http1' | 'http2' | 'http3'>('http2');

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="tcp-handshake"
        eyebrow="v4 市场硬缺口补齐 · 计算机网络地基"
        title="TCP 握手挥手、TIME_WAIT/CLOSE_WAIT 与 HTTP/2 · TLS 1.3"
        description={
          <>
            微服务超时、端口耗尽、连接泄漏与 HTTPS 延迟优化，最终都会落回传输层。
            逐步演示 TCP 全状态机，并直观对比 HTTP/1.1 队头阻塞、HTTP/2 多路复用与 HTTP/3 QUIC。
          </>
        }
      />

      {/* Lab 1: TCP State Machine */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-mono text-[#1D4ED8] font-semibold">{st.phase}</div>
          <div className="text-xs font-mono text-[#64748B]">报文：{st.label}</div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center text-center">
            <div className="bg-white border-2 border-[#1D4ED8] rounded-lg p-4">
              <div className="text-sm font-bold text-[#0F172A]">Client（主动关闭方）</div>
              <div className="mt-1 font-mono text-xs font-bold text-[#1D4ED8]">{st.cState}</div>
            </div>

            <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg p-3.5 font-mono text-xs">
              <div className="font-bold text-[#1D4ED8]">{st.arrow}</div>
              <div className="text-[#0F172A] mt-1">{st.label}</div>
            </div>

            <div className={`bg-white border-2 rounded-lg p-4 ${st.sState === 'CLOSE_WAIT' ? 'border-[#B91C1C]' : 'border-[#0F766E]'}`}>
              <div className="text-sm font-bold text-[#0F172A]">Server（被动关闭方）</div>
              <div className={`mt-1 font-mono text-xs font-bold ${st.sState === 'CLOSE_WAIT' ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                {st.sState}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 text-xs sm:text-[13px] text-[#334155] leading-relaxed">
            {st.desc}
          </div>
        </div>

        <StepController
          step={pager.step}
          total={TCP_STEPS.length}
          label={st.phase}
          isPlaying={pager.isPlaying}
          onPrev={pager.prev}
          onNext={pager.next}
          onTogglePlay={pager.togglePlay}
          onReset={pager.reset}
        />
      </section>

      {/* Lab 2: HTTP & TLS Evolution */}
      <section id="tcp-tls-http2" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#0F172A]">实验 02 · HTTP/1.1 → HTTP/2 → HTTP/3 与 TLS 1.3 演进</h2>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(
              [
                { id: 'http1', label: 'HTTP/1.1 + TLS 1.2' },
                { id: 'http2', label: 'HTTP/2 + TLS 1.3' },
                { id: 'http3', label: 'HTTP/3 (QUIC)' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setProto(p.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                  proto === p.id ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-[#64748B]">建连 + 加密握手 RTT</div>
            <div className="mt-1 text-lg font-bold font-mono text-[#0F172A]">
              {proto === 'http1' ? '3 RTT (1 TCP + 2 TLS)' : proto === 'http2' ? '2 RTT (1 TCP + 1 TLS)' : '1 RTT（恢复连接 0-RTT）'}
            </div>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-[#64748B]">传输层与队头阻塞（HoL）</div>
            <div className="mt-1 font-semibold text-[#0F172A]">
              {proto === 'http1'
                ? '应用层 + TCP 双重阻塞（浏览器开 6 连接绕行）'
                : proto === 'http2'
                  ? '消除 HTTP 队头阻塞，但单 TCP 丢包仍卡住所有流'
                  : '基于 UDP QUIC，各 Stream 彻底独立互不拖累'}
            </div>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-[#64748B]">核心特征</div>
            <div className="mt-1 font-semibold text-[#0F172A]">
              {proto === 'http1'
                ? '明文文本头，冗余体积大'
                : proto === 'http2'
                  ? '二进制分帧 + HPACK 头部压缩（gRPC 底座）'
                  : '内置 TLS 1.3 + 连接迁移（Wi-Fi 切 5G 不断连）'}
            </div>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '线上 `netstat` 看到大量 `TIME_WAIT` vs 大量 `CLOSE_WAIT`，分别怎么排？',
            intent: '考察高频线上网络事故定位',
            answer:
              '• 大量 CLOSE_WAIT：对方已关连接而你的程序没调 close()（典型 HttpClient 响应体未 consume/close 泄漏），查代码！\n• 大量 TIME_WAIT：短连接频繁建连并由本机主动断开导致端口耗尽（65535 限制）。应优先开启 HTTP Keep-Alive 连接池复用，而非盲目乱改 tcp_tw_recycle（Linux 4.12 已移除）。',
          },
          {
            q: '为什么不能用两次握手建立 TCP 连接？',
            intent: '考察经典协议严谨性',
            answer:
              '假设客户端发出的旧 SYN 在网络滞留，客户端超时重发并正常完成通信关闭后，旧 SYN 突然到达服务端。若只有两次握手，服务端会直接进入 ESTABLISHED 白白挂死等待客户端发数据；第三次 ACK 能让客户端校验序列号后丢弃旧确认。',
          },
        ]}
      />
    </div>
  );
}
