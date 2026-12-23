import { useMemo, useState } from 'react';
import { FollowUpPanel, LabHero, StepController, useAutoStep } from './lab/LabKit';

interface TcpPacket {
  id: number;
  phase: string;
  dir: 'c2s' | 's2c';
  label: string;
  flags: string;
  cState: string;
  sState: string;
  desc: string;
  danger?: boolean;
}

const TCP_STEPS: TcpPacket[] = [
  {
    id: 0,
    phase: '三次握手 · 1/3',
    dir: 'c2s',
    label: 'SYN=1, seq=x',
    flags: 'SYN',
    cState: 'SYN_SENT',
    sState: 'LISTEN',
    desc: '客户端发起建连，同步自己的初始序列号 seq=x（此时不能携带 HTTP 载荷）。',
  },
  {
    id: 1,
    phase: '三次握手 · 2/3',
    dir: 's2c',
    label: 'SYN=1, ACK=1, seq=y, ack=x+1',
    flags: 'SYN+ACK',
    cState: 'SYN_SENT',
    sState: 'SYN_RCVD',
    desc: '服务端确认客户端序列号并同步自己的 seq=y；若半连接队列（syn backlog）打满会被丢包触发 SYN Flood 防护。',
  },
  {
    id: 2,
    phase: '三次握手 · 3/3',
    dir: 'c2s',
    label: 'ACK=1, ack=y+1（可带数据）',
    flags: 'ACK',
    cState: 'ESTABLISHED',
    sState: 'ESTABLISHED',
    desc: '连接就绪，避免“已失效的旧连接请求”让服务端白白浪费资源分配连接上下文。',
  },
  {
    id: 3,
    phase: '四次挥手 · 1/4',
    dir: 'c2s',
    label: 'FIN=1, seq=u',
    flags: 'FIN',
    cState: 'FIN_WAIT_1',
    sState: 'ESTABLISHED',
    desc: '主动关闭方（可能是客户端或未开启 Keep-Alive 的服务端）通知数据发完。',
  },
  {
    id: 4,
    phase: '四次挥手 · 2/4',
    dir: 's2c',
    label: 'ACK=1, ack=u+1',
    flags: 'ACK',
    cState: 'FIN_WAIT_2',
    sState: 'CLOSE_WAIT',
    desc: '半关闭状态！如果线上发现大量 CLOSE_WAIT，一定是应用代码收到对方关闭后忘了调 socket.close() / 连接未归还。',
    danger: true,
  },
  {
    id: 5,
    phase: '四次挥手 · 3/4',
    dir: 's2c',
    label: 'FIN=1, ACK=1, seq=w',
    flags: 'FIN+ACK',
    cState: 'FIN_WAIT_2',
    sState: 'LAST_ACK',
    desc: '服务端把剩余数据全部发完，正式发送 FIN 请求关闭另一半方向。',
  },
  {
    id: 6,
    phase: '四次挥手 · 4/4',
    dir: 'c2s',
    label: 'ACK=1, ack=w+1 (2MSL)',
    flags: 'ACK',
    cState: 'TIME_WAIT (2MSL)',
    sState: 'CLOSED',
    desc: '主动关闭方等待 2MSL：① 确保最后一个 ACK 丢包时能重发；② 让旧连接的迟到迷路报文彻底消散，避免污染新复用端口的连接。',
  },
];

export function TcpHttpTlsLab() {
  const pager = useAutoStep(TCP_STEPS.length, 1900);
  const st = TCP_STEPS[pager.step];

  // Congestion window simulation (Tahoe / Reno AIMD)
  const [ssthreshInit, setSsthreshInit] = useState(16);
  const [lossRtt, setLossRtt] = useState(10);
  const [lossType, setLossType] = useState<'3dup' | 'timeout'>('3dup');
  const [proto, setProto] = useState<'http1' | 'http2' | 'http3'>('http2');

  const cwndSeries = useMemo(() => {
    const pts: { rtt: number; cwnd: number; phase: string }[] = [];
    let cwnd = 1;
    let ssthresh = ssthreshInit;
    const totalRtt = 20;

    for (let rtt = 0; rtt <= totalRtt; rtt++) {
      let phase = cwnd < ssthresh ? '慢启动 (指数)' : '拥塞避免 (线性)';
      if (rtt === lossRtt) {
        phase = lossType === '3dup' ? '3 个重复 ACK · 快恢复' : 'RTO 超时 · 骤降至 1';
      }
      pts.push({ rtt, cwnd, phase });

      if (rtt === lossRtt) {
        ssthresh = Math.max(2, Math.floor(cwnd / 2));
        cwnd = lossType === '3dup' ? ssthresh : 1;
      } else if (cwnd < ssthresh) {
        cwnd = Math.min(ssthresh, cwnd * 2);
      } else {
        cwnd = Math.min(36, cwnd + 1);
      }
    }
    return { pts, finalSsthresh: Math.max(2, Math.floor((pts[lossRtt]?.cwnd ?? 16) / 2)) };
  }, [ssthreshInit, lossRtt, lossType]);

  const svgW = 680;
  const svgH = 220;
  const padL = 44;
  const padR = 20;
  const padT = 20;
  const padB = 34;
  const maxY = 36;
  const xAt = (rtt: number) => padL + (rtt / 20) * (svgW - padL - padR);
  const yAt = (val: number) => padT + (1 - Math.min(maxY, val) / maxY) * (svgH - padT - padB);
  const polylinePts = cwndSeries.pts.map((p) => `${xAt(p.rtt).toFixed(1)},${yAt(p.cwnd).toFixed(1)}`).join(' ');
  const areaPath = `M ${xAt(0)},${yAt(0)} ` + cwndSeries.pts.map((p) => `L ${xAt(p.rtt).toFixed(1)},${yAt(p.cwnd).toFixed(1)}`).join(' ') + ` L ${xAt(20)},${yAt(0)} Z`;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="tcp-handshake"
        eyebrow="v5 深化图解 · 计算机网络地基"
        title="TCP 握手挥手时序梯图、拥塞窗口曲线与 HTTP/2 · HTTP/3"
        description={
          <>
            微服务超时、端口耗尽、连接泄漏与 HTTPS 延迟优化，最终都会落回传输层。
            通过 <strong className="text-[#0F172A]">SVG 垂直时序梯图</strong>、<strong className="text-[#0F172A]">可调参数拥塞窗口（cwnd）曲线</strong>，
            以及 HTTP/1.1 → HTTP/2 → HTTP/3 队头阻塞对比彻底吃透。
          </>
        }
      />

      {/* Lab 1: TCP Vertical Sequence Ladder Diagram */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-mono text-[#1D4ED8] font-semibold">{st.phase}</div>
          <div className="text-xs font-mono text-[#64748B]">当前报文：{st.label}</div>
        </div>

        <div className="p-4 sm:p-6 space-y-4 canvas-grid">
          <div className="overflow-x-auto subtle-scroll">
            <svg viewBox="0 0 680 356" className="w-full min-w-[540px] max-w-[780px] mx-auto block" role="img" aria-label="TCP 三次握手与四次挥手垂直时序梯图">
              <defs>
                <marker id="tcpArrowBlue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#1D4ED8" />
                </marker>
                <marker id="tcpArrowTeal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#0F766E" />
                </marker>
                <marker id="tcpArrowRed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#B91C1C" />
                </marker>
              </defs>

              {/* Header Lifeline Boxes */}
              <rect x="70" y="10" width="160" height="40" rx="8" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.5" />
              <text x="150" y="28" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F172A">Client（主动方）</text>
              <text x="150" y="43" textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#1D4ED8">{st.cState}</text>

              <rect x="450" y="10" width="160" height="40" rx="8" fill={st.danger ? '#FEF2F2' : '#F0FDFA'} stroke={st.danger ? '#B91C1C' : '#0F766E'} strokeWidth="1.5" />
              <text x="530" y="28" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F172A">Server（被动方）</text>
              <text x="530" y="43" textAnchor="middle" fontSize="10" fontFamily="monospace" fill={st.danger ? '#B91C1C' : '#0F766E'}>{st.sState}</text>

              {/* Vertical Lifelines */}
              <line x1="150" y1="50" x2="150" y2="342" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="5 4" />
              <line x1="530" y1="50" x2="530" y2="342" stroke="#CBD5E1" strokeWidth="2" strokeDasharray="5 4" />

              {/* Divider between handshake and teardown */}
              <line x1="40" y1="186" x2="640" y2="186" stroke="#E2E6EC" strokeWidth="1" strokeDasharray="4 4" />
              <rect x="292" y="177" width="96" height="17" rx="4" fill="#F8FAFC" stroke="#E2E6EC" />
              <text x="340" y="189" textAnchor="middle" fontSize="9.5" fill="#64748B" fontWeight="600">数据传输完成</text>

              {TCP_STEPS.map((s, idx) => {
                const y1 = idx < 3 ? 72 + idx * 36 : 204 + (idx - 3) * 35;
                const y2 = y1 + 14;
                const isDone = idx < pager.step;
                const isActive = idx === pager.step;
                const x1 = s.dir === 'c2s' ? 150 : 530;
                const x2 = s.dir === 'c2s' ? 526 : 154;
                const stroke = isActive
                  ? s.danger
                    ? '#B91C1C'
                    : s.dir === 'c2s'
                      ? '#1D4ED8'
                      : '#0F766E'
                  : isDone
                    ? '#64748B'
                    : '#CBD5E1';
                const marker = isActive
                  ? s.danger
                    ? 'url(#tcpArrowRed)'
                    : s.dir === 'c2s'
                      ? 'url(#tcpArrowBlue)'
                      : 'url(#tcpArrowTeal)'
                  : undefined;

                return (
                  <g
                    key={s.id}
                    onClick={() => pager.setStep(idx)}
                    className="cursor-pointer"
                    opacity={isActive ? 1 : isDone ? 0.78 : 0.42}
                  >
                    {/* State badges on sides */}
                    <text x="140" y={y1 + 4} textAnchor="end" fontSize="9.5" fontFamily="monospace" fill={isActive ? '#1D4ED8' : '#64748B'} fontWeight={isActive ? '700' : '400'}>
                      {s.cState}
                    </text>
                    <text x="540" y={y2 + 3} textAnchor="start" fontSize="9.5" fontFamily="monospace" fill={isActive && s.danger ? '#B91C1C' : isActive ? '#0F766E' : '#64748B'} fontWeight={isActive ? '700' : '400'}>
                      {s.sState}
                    </text>

                    {/* Diagonal packet arrow */}
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={stroke}
                      strokeWidth={isActive ? 2.6 : 1.5}
                      markerEnd={marker}
                    />

                    {/* Packet pill label */}
                    <rect
                      x="252"
                      y={y1 - 7}
                      width="176"
                      height="19"
                      rx="4"
                      fill={isActive ? (s.danger ? '#FEF2F2' : '#EFF6FF') : '#FFFFFF'}
                      stroke={isActive ? stroke : '#E2E6EC'}
                      strokeWidth={isActive ? 1.4 : 1}
                    />
                    <text
                      x="340"
                      y={y1 + 6}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="monospace"
                      fontWeight={isActive ? '700' : '500'}
                      fill={isActive ? (s.danger ? '#B91C1C' : '#0F172A') : '#475569'}
                    >
                      {s.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className={`border rounded-lg p-4 text-xs sm:text-[13px] leading-relaxed ${st.danger ? 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]' : 'bg-white border-[#E2E6EC] text-[#334155]'}`}>
            <span className="font-mono font-bold mr-2">[{st.flags}]</span>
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

      {/* Lab 2: Interactive TCP Congestion Window Curve */}
      <section id="tcp-cwnd" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · TCP 拥塞控制（慢启动 → AIMD 拥塞避免 → 丢包恢复）</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">动态调节 ssthresh 与丢包类型，对比 Reno 快恢复与 RTO 超时雪崩</h2>
          </div>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            <button
              type="button"
              onClick={() => setLossType('3dup')}
              className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${lossType === '3dup' ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'}`}
            >
              3 重复 ACK（快恢复）
            </button>
            <button
              type="button"
              onClick={() => setLossType('timeout')}
              className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${lossType === 'timeout' ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-[#475569]'}`}
            >
              RTO 超时（骤降至 1）
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">初始慢启动阈值 ssthresh</span>
                <span className="font-mono font-bold text-[#B45309]">{ssthreshInit} MSS</span>
              </div>
              <input
                type="range"
                min={6}
                max={28}
                step={2}
                value={ssthreshInit}
                onChange={(e) => setSsthreshInit(Number(e.target.value))}
                className="w-full accent-[#B45309]"
              />
            </label>
            <label className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">触发丢包的 RTT 轮次</span>
                <span className="font-mono font-bold text-[#B91C1C]">第 {lossRtt} RTT</span>
              </div>
              <input
                type="range"
                min={4}
                max={16}
                value={lossRtt}
                onChange={(e) => setLossRtt(Number(e.target.value))}
                className="w-full accent-[#B91C1C]"
              />
            </label>
          </div>

          <div className="overflow-x-auto subtle-scroll border border-[#E2E6EC] rounded-lg bg-[#FCFDFF] p-3">
            <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full min-w-[520px] block" role="img" aria-label="TCP 拥塞窗口 cwnd 变化曲线">
              {/* Grid lines */}
              {[0, 8, 16, 24, 32].map((tick) => (
                <g key={tick}>
                  <line x1={padL} y1={yAt(tick)} x2={svgW - padR} y2={yAt(tick)} stroke="#F1F5F9" strokeWidth="1" />
                  <text x={padL - 8} y={yAt(tick) + 4} textAnchor="end" fontSize="10" fontFamily="monospace" fill="#64748B">{tick}</text>
                </g>
              ))}
              {[0, 4, 8, 12, 16, 20].map((rtt) => (
                <text key={rtt} x={xAt(rtt)} y={svgH - 12} textAnchor="middle" fontSize="10" fontFamily="monospace" fill="#64748B">{rtt}</text>
              ))}
              <text x={svgW / 2} y={svgH - 1} textAnchor="middle" fontSize="9.5" fill="#94A3B8">RTT 轮次</text>
              <text x="12" y={svgH / 2} textAnchor="middle" fontSize="9.5" fill="#94A3B8" transform={`rotate(-90 12 ${svgH / 2})`}>cwnd (MSS)</text>

              {/* Initial ssthresh dashed line */}
              <line x1={padL} y1={yAt(ssthreshInit)} x2={xAt(lossRtt)} y2={yAt(ssthreshInit)} stroke="#B45309" strokeWidth="1.2" strokeDasharray="5 4" />
              <text x={padL + 6} y={yAt(ssthreshInit) - 5} fontSize="9.5" fontFamily="monospace" fill="#B45309">初始 ssthresh={ssthreshInit}</text>

              {/* Post-loss ssthresh dashed line */}
              <line x1={xAt(lossRtt)} y1={yAt(cwndSeries.finalSsthresh)} x2={svgW - padR} y2={yAt(cwndSeries.finalSsthresh)} stroke="#0F766E" strokeWidth="1.2" strokeDasharray="5 4" />
              <text x={svgW - padR - 4} y={yAt(cwndSeries.finalSsthresh) - 5} textAnchor="end" fontSize="9.5" fontFamily="monospace" fill="#0F766E">新 ssthresh={cwndSeries.finalSsthresh}</text>

              {/* Area and curve */}
              <path d={areaPath} fill="#1D4ED8" fillOpacity="0.08" />
              <polyline points={polylinePts} fill="none" stroke="#1D4ED8" strokeWidth="2.5" strokeLinejoin="round" />

              {/* Points */}
              {cwndSeries.pts.map((p) => {
                const isLoss = p.rtt === lossRtt;
                return (
                  <g key={p.rtt}>
                    <circle
                      cx={xAt(p.rtt)}
                      cy={yAt(p.cwnd)}
                      r={isLoss ? 5.5 : 2.8}
                      fill={isLoss ? '#B91C1C' : '#1D4ED8'}
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                    {isLoss && (
                      <text x={xAt(p.rtt)} y={yAt(p.cwnd) - 10} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#B91C1C">
                        丢包 ({p.cwnd})
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <p className="text-xs text-[#475569] leading-relaxed">
            {lossType === '3dup'
              ? `当前为 3 个重复 ACK（说明网络并未彻底拥塞，只是单包丢失）：ssthresh 减半为 ${cwndSeries.finalSsthresh} MSS，cwnd 直接进入快恢复线性增长，吞吐损失最小。`
              : `当前为 RTO 超时（严重拥塞信号）：ssthresh 减半为 ${cwndSeries.finalSsthresh} MSS，但 cwnd 被残酷打回 1 MSS 重新慢启动！这也是为什么高丢包弱网下 TCP 延迟抖动远高于 HTTP/3 (QUIC)。`}
          </p>
        </div>
      </section>

      {/* Lab 3: HTTP & TLS Evolution */}
      <section id="tcp-tls-http2" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#0F172A]">实验 03 · HTTP/1.1 → HTTP/2 → HTTP/3 与 TLS 1.3 演进</h2>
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

        <div className="p-4 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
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

          {/* Mini SVG HoL Comparison */}
          <div className="overflow-x-auto subtle-scroll border border-[#E2E6EC] rounded-lg bg-[#FCFDFF] p-3">
            <svg viewBox="0 0 640 72" className="w-full min-w-[460px] block" role="img" aria-label="HTTP 队头阻塞对比">
              <text x="12" y="40" fontSize="11" fontWeight="700" fill="#475569">单连接流：</text>
              {proto === 'http1' && (
                <>
                  <rect x="92" y="18" width="130" height="36" rx="6" fill="#FEE2E2" stroke="#B91C1C" />
                  <text x="157" y="40" textAnchor="middle" fontSize="11" fontFamily="monospace" fill="#B91C1C">Req A (慢阻塞)</text>
                  <rect x="234" y="18" width="120" height="36" rx="6" fill="#F1F5F9" stroke="#CBD5E1" strokeDasharray="4 3" />
                  <text x="294" y="40" textAnchor="middle" fontSize="11" fontFamily="monospace" fill="#64748B">Req B 排队中</text>
                  <rect x="366" y="18" width="120" height="36" rx="6" fill="#F1F5F9" stroke="#CBD5E1" strokeDasharray="4 3" />
                  <text x="426" y="40" textAnchor="middle" fontSize="11" fontFamily="monospace" fill="#64748B">Req C 排队中</text>
                </>
              )}
              {proto === 'http2' && (
                <>
                  {[
                    { x: 92, label: 'A1', bg: '#DBEAFE', fg: '#1D4ED8' },
                    { x: 152, label: 'B1', bg: '#CCFBF1', fg: '#0F766E' },
                    { x: 212, label: '✕ 丢包', bg: '#FEE2E2', fg: '#B91C1C' },
                    { x: 292, label: 'B2/C1 等 TCP 重传', bg: '#FEF3C7', fg: '#B45309', w: 190 },
                  ].map((b) => (
                    <g key={b.label}>
                      <rect x={b.x} y="18" width={b.w ?? 52} height="36" rx="5" fill={b.bg} stroke={b.fg} />
                      <text x={b.x + (b.w ?? 52) / 2} y="40" textAnchor="middle" fontSize="10.5" fontFamily="monospace" fontWeight="600" fill={b.fg}>{b.label}</text>
                    </g>
                  ))}
                  <text x="500" y="40" fontSize="10" fill="#B91C1C">TCP 级仍阻塞</text>
                </>
              )}
              {proto === 'http3' && (
                <>
                  <rect x="92" y="8" width="400" height="16" rx="4" fill="#FEE2E2" stroke="#B91C1C" />
                  <text x="292" y="20" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#B91C1C">Stream A：丢包重传（仅阻塞自己）</text>
                  <rect x="92" y="28" width="400" height="16" rx="4" fill="#CCFBF1" stroke="#0F766E" />
                  <text x="292" y="40" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#0F766E">Stream B：正常秒达，零等待</text>
                  <rect x="92" y="48" width="400" height="16" rx="4" fill="#DBEAFE" stroke="#1D4ED8" />
                  <text x="292" y="60" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#1D4ED8">Stream C：正常秒达，零等待</text>
                  <text x="504" y="40" fontSize="10" fontWeight="600" fill="#0F766E">彻底解耦 ✓</text>
                </>
              )}
            </svg>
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
          {
            q: '为什么 Linux 默认的 Cubic 拥塞控制不如 BBR 适合跨洋高延迟高丢包链路？',
            intent: '考察现代内核网络调优',
            answer:
              'Reno/Cubic 把“丢包”等同于“拥塞”，一丢包就暴力砍半发送窗口，导致跨洋链路带宽利用率极低。Google BBR 通过持续探测实时带宽（BtlBw）和最小 RTT（RTprop），只在真正队列膨胀时降速，高丢包场景吞吐常可提升数倍。',
          },
        ]}
      />
    </div>
  );
}
