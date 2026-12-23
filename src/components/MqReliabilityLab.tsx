import { useState } from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { FollowUpPanel } from './lab/LabKit';

type MqScenario = 'loss' | 'duplicate' | 'order' | 'backlog';
type CopyMode = 'traditional' | 'sendfile';

interface MqSpec {
  id: MqScenario;
  label: string;
  riskStage: 'producer' | 'broker' | 'consumer';
  riskTitle: string;
  riskDetail: string;
  fixes: { producer: string; broker: string; consumer: string };
  summary: string;
}

const MQ_SPECS: MqSpec[] = [
  {
    id: 'loss',
    label: '防消息丢失',
    riskStage: 'broker',
    riskTitle: '异步发送 / 刷盘前宕机 / 自动提交 ACK',
    riskDetail: '默认异步发送未等确认、Broker 写 PageCache 未刷盘宕机、或消费者未处理完就自动 commit offset，都会造成静默丢消息。',
    fixes: {
      producer: '同步确认 + 重试（Kafka acks=all / RocketMQ 同步 SendResult）',
      broker: '多副本与同步刷盘（min.insync.replicas=2 / 同步双写）',
      consumer: '关闭自动提交，业务落库成功后再手动 ACK / commit offset',
    },
    summary: '全链路零丢失 = 生产端确认 + 服务端多副本持久 + 消费端手动确认，三段缺一不可。',
  },
  {
    id: 'duplicate',
    label: '重复消费与幂等',
    riskStage: 'consumer',
    riskTitle: '网络抖动重试 / 消费超时触发 Rebalance',
    riskDetail: 'MQ 遵循 At-Least-Once（至少投递一次）语义：ACK 丢失或 Rebalance 都会把同一条消息再推给消费者。',
    fixes: {
      producer: '每条消息携带全局唯一业务 ID（如 orderId + eventType）',
      broker: '保持 At-Least-Once 投递保障，不在 Broker 强求业务去重',
      consumer: 'DB 唯一索引防重表 / Redis SET NX 原子判重 / 乐观锁状态机',
    },
    summary: '分布式网络无法靠 MQ 单独消灭重复投递，业务消费端必须实现幂等。',
  },
  {
    id: 'order',
    label: '分区顺序消息',
    riskStage: 'producer',
    riskTitle: '同订单「创建 → 支付 → 发货」被散落到不同队列',
    riskDetail: '默认轮询分区会让同一笔订单的消息进入不同 Partition，并发消费时“支付”可能先于“创建”被处理。',
    fixes: {
      producer: '按业务键 hash(orderId) % N 固定路由到同一 Partition / Queue',
      broker: '保证单个 Partition / Queue 内部严格 FIFO 追加写入',
      consumer: '单线程顺序拉取该分区，或按 orderId 哈希到固定内存队列串行执行',
    },
    summary: '全局有序吞吐极低；生产上几乎都采用「分区级局部有序 + 业务键哈希路由」。',
  },
  {
    id: 'backlog',
    label: '百万消息积压',
    riskStage: 'consumer',
    riskTitle: '下游 DB 变慢或消费 Bug 导致消费速率远低于生产',
    riskDetail: '如果 Topic 只有 4 个 Partition，即使把消费者实例扩到 20 个，多余的 16 个实例也只会空转闲置！',
    fixes: {
      producer: '临时限流非核心埋点/通知类消息，优先保住主交易链路',
      broker: '紧急新建 10 倍分区的临时 Topic，将积压消息快速转发分流',
      consumer: '修复慢 SQL/Bug，启动 10 倍临时消费组并行消化，完成后切回原组',
    },
    summary: '消费并行度上限受限于 Partition 数量；扩容消费者的前提是分区数充足或先转发扩分区。',
  },
];

export function MqReliabilityLab() {
  const [scenario, setScenario] = useState<MqScenario>('loss');
  const [safeMode, setSafeMode] = useState(true);
  const [copyMode, setCopyMode] = useState<CopyMode>('sendfile');
  const [rebalanceMode, setRebalanceMode] = useState<'eager' | 'cooperative'>('cooperative');
  const [rebalancePhase, setRebalancePhase] = useState<0 | 1 | 2>(1);

  const spec = MQ_SPECS.find((s) => s.id === scenario) ?? MQ_SPECS[0];

  const isRiskNode = (stage: 'producer' | 'broker' | 'consumer') =>
    !safeMode && spec.riskStage === stage;

  return (
    <div id="mq-reliability" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      {/* Hero */}
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v2 第二波 · 消息队列高可用（中高级 JD 核心分水岭）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          Kafka / RocketMQ 可靠性四连击与零拷贝原理
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          异步解耦、削峰填谷只是开场白。真实面试一定会顺着你的业务链路追问：
          <strong>怎么保证消息不丢？重复消费怎么幂等？乱序怎么办？百万积压怎么应急？以及 Kafka 为什么这么快？</strong>
        </p>
      </section>

      {/* Lab 1: End-to-End Reliability */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 端到端链路故障注入</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              Producer → Broker → Consumer 可靠性防线
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
              {MQ_SPECS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScenario(item.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                    scenario === item.id
                      ? 'bg-white text-[#1D4ED8] shadow-xs'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setSafeMode((v) => !v)}
              className={`px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                safeMode
                  ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                  : 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
              }`}
            >
              {safeMode ? '当前：生产可靠配置' : '当前：默认脆弱配置'}
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(
              [
                { key: 'producer', title: 'Producer 生产端', subtitle: '发送与路由策略', text: spec.fixes.producer },
                { key: 'broker', title: 'Broker 服务端', subtitle: '副本、刷盘与分区', text: spec.fixes.broker },
                { key: 'consumer', title: 'Consumer 消费端', subtitle: 'ACK 与业务幂等', text: spec.fixes.consumer },
              ] as const
            ).map((node) => {
              const risk = isRiskNode(node.key);
              return (
                <div
                  key={node.key}
                  className={`bg-white rounded-lg border-2 p-5 space-y-2.5 transition-colors ${
                    risk
                      ? 'border-[#B91C1C] bg-[#FEF2F2]/60'
                      : safeMode
                        ? 'border-[#0F766E]/60'
                        : 'border-[#E2E6EC]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#0F172A]">{node.title}</div>
                      <div className="text-[11px] text-[#64748B]">{node.subtitle}</div>
                    </div>
                    {risk ? (
                      <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0" />
                    ) : safeMode ? (
                      <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0" />
                    ) : null}
                  </div>
                  <div className="pt-2 border-t border-[#E2E6EC] text-xs leading-relaxed text-[#334155]">
                    {risk ? spec.riskTitle : safeMode ? node.text : '默认参数未做加固，在高并发或宕机窗口存在隐患。'}
                  </div>
                </div>
              );
            })}
          </div>

          <div
            className={`p-4 rounded-md border text-xs leading-relaxed ${
              safeMode
                ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
            }`}
          >
            <strong>{safeMode ? '防护闭环总结：' : '故障根因诊断：'}</strong>
            {safeMode ? spec.summary : spec.riskDetail}
          </div>
        </div>
      </section>

      {/* Lab 2: Zero-Copy sendfile vs Traditional I/O */}
      <section id="mq-zerocopy" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · Kafka 高吞吐底层基石</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              传统 read/write vs 零拷贝（sendfile + PageCache）
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            <button
              type="button"
              onClick={() => setCopyMode('traditional')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                copyMode === 'traditional'
                  ? 'bg-white text-[#B91C1C] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              传统 read() + write()
            </button>
            <button
              type="button"
              onClick={() => setCopyMode('sendfile')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                copyMode === 'sendfile'
                  ? 'bg-white text-[#0F766E] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              零拷贝 sendfile()
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC]">
              <div className="text-xs text-[#64748B]">数据拷贝总次数</div>
              <div className={`mt-1 text-2xl font-bold font-mono tabular-nums ${copyMode === 'sendfile' ? 'text-[#0F766E]' : 'text-[#B91C1C]'}`}>
                {copyMode === 'sendfile' ? '2 次（全 DMA）' : '4 次（2 DMA + 2 CPU）'}
              </div>
            </div>
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC]">
              <div className="text-xs text-[#64748B]">用户态/内核态切换</div>
              <div className={`mt-1 text-2xl font-bold font-mono tabular-nums ${copyMode === 'sendfile' ? 'text-[#0F766E]' : 'text-[#B91C1C]'}`}>
                {copyMode === 'sendfile' ? '2 次' : '4 次'}
              </div>
            </div>
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC]">
              <div className="text-xs text-[#64748B]">是否经过 JVM 用户态堆内存</div>
              <div className={`mt-1 text-2xl font-bold font-mono ${copyMode === 'sendfile' ? 'text-[#0F766E]' : 'text-[#B91C1C]'}`}>
                {copyMode === 'sendfile' ? '否（直接直发网卡）' : '是（易触发 GC）'}
              </div>
            </div>
          </div>

          <div className="border border-[#E2E6EC] rounded-lg bg-[#FAFBFD] p-4 overflow-x-auto">
            <svg viewBox="0 0 820 190" className="w-full min-w-[660px] h-auto" role="img" aria-label="零拷贝数据传输对比图">
              {/* Disk */}
              <rect x="20" y="65" width="120" height="65" rx="8" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.5" />
              <text x="80" y="95" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F172A">磁盘 Log 文件</text>
              <text x="80" y="114" textAnchor="middle" fontSize="10" fill="#64748B">顺序追加写</text>

              {/* Kernel PageCache */}
              <rect x="220" y="45" width="170" height="105" rx="8" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="2" />
              <text x="305" y="74" textAnchor="middle" fontSize="12" fontWeight="700" fill="#1D4ED8">内核态 PageCache</text>
              <text x="305" y="94" textAnchor="middle" fontSize="10" fill="#334155">操作系统的页缓存</text>
              <rect x="240" y="108" width="130" height="28" rx="4" fill="#FFFFFF" stroke="#93C5FD" />
              <text x="305" y="126" textAnchor="middle" fontSize="10" fontFamily="IBM Plex Mono, monospace" fill="#1D4ED8">Socket 描述符</text>

              {/* User Buffer */}
              <rect
                x="450"
                y="12"
                width="145"
                height="58"
                rx="8"
                fill={copyMode === 'traditional' ? '#FEF2F2' : '#F1F5F9'}
                stroke={copyMode === 'traditional' ? '#B91C1C' : '#CBD5E1'}
                strokeWidth="1.5"
                strokeDasharray={copyMode === 'sendfile' ? '4 4' : undefined}
              />
              <text x="522" y="38" textAnchor="middle" fontSize="11" fontWeight="700" fill={copyMode === 'traditional' ? '#B91C1C' : '#94A3B8'}>
                用户态 Buffer
              </text>
              <text x="522" y="55" textAnchor="middle" fontSize="10" fill={copyMode === 'traditional' ? '#B91C1C' : '#94A3B8'}>
                {copyMode === 'sendfile' ? '完全绕过（0 拷贝）' : '多出 2 次 CPU 拷贝'}
              </text>

              {/* NIC */}
              <rect x="670" y="65" width="130" height="65" rx="8" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2" />
              <text x="735" y="95" textAnchor="middle" fontSize="12" fontWeight="700" fill="#0F766E">网卡 NIC</text>
              <text x="735" y="114" textAnchor="middle" fontSize="10" fill="#64748B">直发 Consumer</text>

              {/* Arrows */}
              <line x1="140" y1="97" x2="220" y2="97" stroke="#1D4ED8" strokeWidth="2.5" />
              <text x="180" y="88" textAnchor="middle" fontSize="10" fontWeight="600" fill="#1D4ED8">1. DMA</text>

              {copyMode === 'traditional' ? (
                <>
                  <path d="M 390 78 L 450 48" stroke="#B91C1C" strokeWidth="2" fill="none" />
                  <text x="415" y="52" textAnchor="middle" fontSize="10" fontWeight="600" fill="#B91C1C">2. CPU</text>
                  <path d="M 595 48 L 670 82" stroke="#B91C1C" strokeWidth="2" fill="none" />
                  <text x="635" y="52" textAnchor="middle" fontSize="10" fontWeight="600" fill="#B91C1C">3. CPU→Socket</text>
                  <line x1="390" y1="122" x2="670" y2="108" stroke="#64748B" strokeWidth="2" strokeDasharray="4 3" />
                  <text x="530" y="138" textAnchor="middle" fontSize="10" fill="#475569">4. DMA 拷贝到网卡发送</text>
                </>
              ) : (
                <>
                  <line x1="390" y1="115" x2="670" y2="100" stroke="#0F766E" strokeWidth="3" />
                  <text x="530" y="100" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F766E">
                    2. SG-DMA 直接从 PageCache 发送到网卡（无 CPU 搬运）
                  </text>
                </>
              )}
            </svg>
          </div>
        </div>
      </section>

      {/* Lab 3: Kafka Rebalance & RocketMQ CommitLog */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 03 · 旗舰深挖：Consumer Rebalance 抖动与 RocketMQ 磁盘顺序写</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              新消费者 C3 加入时，Eager（全停）vs Cooperative Sticky（渐进式）差异
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
              <button
                type="button"
                onClick={() => setRebalanceMode('eager')}
                className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${rebalanceMode === 'eager' ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-[#475569]'}`}
              >
                Eager（全员停摆）
              </button>
              <button
                type="button"
                onClick={() => setRebalanceMode('cooperative')}
                className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer ${rebalanceMode === 'cooperative' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'}`}
              >
                Cooperative Sticky
              </button>
            </div>
            <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
              {[0, 1, 2].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setRebalancePhase(p as 0 | 1 | 2)}
                  className={`px-2.5 py-1 rounded font-mono font-semibold cursor-pointer ${rebalancePhase === p ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'}`}
                >
                  {p === 0 ? '加入前' : p === 1 ? '重平衡中' : '稳定后'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="overflow-x-auto subtle-scroll border border-[#E2E6EC] rounded-lg bg-[#FCFDFF] p-4">
            <svg viewBox="0 0 680 120" className="w-full min-w-[520px] block" role="img" aria-label="Kafka Rebalance 分区归属演进图">
              {[
                {
                  name: 'Consumer C1',
                  parts:
                    rebalancePhase === 0 ? ['P0', 'P1', 'P2'] : rebalancePhase === 1 ? (rebalanceMode === 'eager' ? [] : ['P0', 'P1']) : ['P0', 'P1'],
                  stopped: rebalanceMode === 'eager' && rebalancePhase === 1,
                },
                {
                  name: 'Consumer C2',
                  parts:
                    rebalancePhase === 0 ? ['P3', 'P4', 'P5'] : rebalancePhase === 1 ? (rebalanceMode === 'eager' ? [] : ['P3', 'P4']) : ['P3', 'P4'],
                  stopped: rebalanceMode === 'eager' && rebalancePhase === 1,
                },
                {
                  name: 'Consumer C3 (新)',
                  parts: rebalancePhase === 2 ? ['P2', 'P5'] : [],
                  stopped: false,
                },
              ].map((c, idx) => {
                const x = 18 + idx * 220;
                return (
                  <g key={c.name}>
                    <rect
                      x={x}
                      y="14"
                      width="202"
                      height="90"
                      rx="8"
                      fill={c.stopped ? '#FEF2F2' : '#FFFFFF'}
                      stroke={c.stopped ? '#B91C1C' : '#CBD5E1'}
                      strokeWidth={c.stopped ? 2 : 1.2}
                    />
                    <text x={x + 12} y="34" fontSize="11.5" fontWeight="700" fill={c.stopped ? '#B91C1C' : '#0F172A'}>
                      {c.name}
                    </text>
                    {c.stopped ? (
                      <text x={x + 101} y="72" textAnchor="middle" fontSize="11" fontWeight="700" fill="#B91C1C">
                        Stop-the-World 暂停!
                      </text>
                    ) : c.parts.length === 0 ? (
                      <text x={x + 101} y="72" textAnchor="middle" fontSize="10.5" fill="#94A3B8">
                        {rebalancePhase === 0 ? '未加入' : '等待回收 P2/P5'}
                      </text>
                    ) : (
                      c.parts.map((p, pi) => (
                        <g key={p}>
                          <rect x={x + 14 + pi * 58} y="54" width="48" height="30" rx="5" fill={p === 'P2' || p === 'P5' ? '#FEF3C7' : '#DBEAFE'} stroke={p === 'P2' || p === 'P5' ? '#B45309' : '#1D4ED8'} />
                          <text x={x + 38 + pi * 58} y="73" textAnchor="middle" fontSize="11" fontFamily="monospace" fontWeight="700" fill="#0F172A">{p}</text>
                        </g>
                      ))
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1">
              <div className="font-bold text-[#0F172A]">Kafka 存储模型</div>
              <p className="text-[#475569] leading-relaxed">
                每个 Partition 独立拥有日志段文件（`.log` + `.index`），Topic/分区数飙升到数万后磁盘容易从顺序写退化为随机写。
              </p>
            </div>
            <div className="p-4 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] space-y-1">
              <div className="font-bold text-[#0F766E]">RocketMQ 存储模型（为何扛住海量 Topic）</div>
              <p className="text-[#334155] leading-relaxed">
                <strong>所有 Topic 共用一个 CommitLog 严格顺序追加写</strong>，再异步分发轻量的定长 `ConsumeQueue`（20B/条）索引，轻松支撑万级 Topic。
              </p>
            </div>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'Kafka 为什么频繁触发 Rebalance，线上怎么根治？',
            intent: '考察消费端稳定性调优',
            answer:
              '常见原因：单批消息处理超时（超过 max.poll.interval.ms）或 GC STW 漏发心跳。根治三招：① 调小 max.poll.records（如 500→100）并做异步批量；② 开启 CooperativeStickyAssignor 避免全组停摆；③ 设置 group.instance.id 静态成员，容器重启不立即踢出触发震荡。',
          },
          {
            q: 'RocketMQ 4.x/5.x 怎么实现精准任意延迟消息？',
            intent: '考察 MQ 底层索引与时间轮',
            answer:
              '4.x 只支持 18 个固定延迟等级（内部建 18 个系统 Topic + 定时任务搬运）；5.x 引入基于 RocksDB / 时间轮的任意秒级定时消息引擎（TimerWheel），无需再写死固定档位。',
          },
        ]}
      />
    </div>
  );
}
