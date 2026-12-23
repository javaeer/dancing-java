import { useState } from 'react';
import { AlertTriangle, CheckCircle2, RotateCcw, ShieldAlert, Terminal } from 'lucide-react';
import { FollowUpPanel } from './lab/LabKit';

interface PlaybookOption {
  label: string;
  deltaScore: number;
  outcome: 'best' | 'partial' | 'bad';
  feedback: string;
  metricAfter: string;
}

interface PlaybookStage {
  prompt: string;
  clueTitle: string;
  clueLogs: string;
  options: PlaybookOption[];
}

interface IncidentScenario {
  id: string;
  title: string;
  severity: string;
  alert: string;
  stages: PlaybookStage[];
  postmortem: string;
}

const SCENARIOS: IncidentScenario[] = [
  {
    id: 'p99_spike',
    title: '剧本 01 · 大促晚高峰核心下单接口 P99 飙升至 4.8s',
    severity: 'P1 告警',
    alert: '20:14 监控：order-service P99 从 120ms 暴涨至 4,820ms，错误率 18%，CPU 仅 35%',
    stages: [
      {
        prompt: '第 1 步 · 先看现象定方向（CPU 不高但延迟飙升）',
        clueTitle: '观测大盘线索',
        clueLogs: `HikariPool-1 - Active=50/50, Pending=184, Wait=3890ms\nMySQL CPU=92%, Innodb_row_lock_current_waits=43\nRedis HitRate=98.4%, QPS=82k`,
        options: [
          {
            label: '直接把 order-service Pod 从 20 个扩容到 60 个',
            deltaScore: 5,
            outcome: 'bad',
            feedback: '灾难放大！瓶颈在下游 MySQL 行锁与连接池，扩容 Pod 只会让 60×50=3000 条连接更疯狂地打爆主库！',
            metricAfter: 'MySQL CPU 飙至 100%，错误率升至 42%',
          },
          {
            label: '先查慢 SQL / data_lock_waits 与活动事务，同时对非核心接口限流降级',
            deltaScore: 50,
            outcome: 'best',
            feedback: '精准定位！立刻通过 performance_schema 发现一条批量报表 SQL 缺少索引正在全表扫描并持有间隙锁。',
            metricAfter: 'Pending 连接停止上涨，定位耗时 < 90s',
          },
          {
            label: '直接重启整个 MySQL 主库碰运气',
            deltaScore: 0,
            outcome: 'bad',
            feedback: '严重误操作！重启丢弃 Buffer Pool 热点页且触发主从重连风暴，恢复时间成倍拉长。',
            metricAfter: '全站中断 4 分钟，触发 P0 升级',
          },
        ],
      },
      {
        prompt: '第 2 步 · 止血与根治决策',
        clueTitle: 'EXPLAIN 诊断线索',
        clueLogs: `SELECT * FROM orders WHERE DATE(created_at) = '2026-10-01' FOR UPDATE;\n| type: ALL | key: NULL | rows: 12,480,000 | Extra: Using where |`,
        options: [
          {
            label: '立刻 Kill 慢查 + 临时关闭报表入口，随后改写范围条件并迁往从库只读查询',
            deltaScore: 50,
            outcome: 'best',
            feedback: '完美止血 + 根治！去掉 DATE() 函数恢复范围索引并切到从库，彻底消除主库写锁冲突。',
            metricAfter: 'P99 回落至 95ms，错误率归零 ✓',
          },
          {
            label: '把 HikariCP maximum-pool-size 从 50 调大到 500',
            deltaScore: 10,
            outcome: 'bad',
            feedback: '治标反害！连接池越大 MySQL 上下文切换和锁争用越惨烈，典型反模式。',
            metricAfter: 'MySQL Load 飙升至 180，仍未恢复',
          },
          {
            label: '先口头通知业务方少点几下，等活动结束再说',
            deltaScore: 15,
            outcome: 'partial',
            feedback: '缺少技术止血手段，持续影响真实下单收入。',
            metricAfter: '延迟维持 2.5s+ 长达 20 分钟',
          },
        ],
      },
    ],
    postmortem: '复盘铁律：CPU 低而 RT 高必查外部阻塞（DB 锁 / 下游超时 / 连接池耗尽）；止血优先「限流隔离 + 杀慢事务」，永远不要盲目扩应用 Pod 或放大连接池。',
  },
  {
    id: 'oom_killed',
    title: '剧本 02 · K8s Pod 频繁 OOMKilled（Exit Code 137）但堆监控仅 60%',
    severity: 'P1 告警',
    alert: 'Pod container memory limit = 4GiB，-Xmx=3.6g，每运行 3 小时被内核无征兆 Kill 重启',
    stages: [
      {
        prompt: '第 1 步 · 排查内存泄漏真正位置',
        clueTitle: '现场 Prometheus + NMT 线索',
        clueLogs: `JVM Heap Used: 2.1G / 3.6G (GC 正常)\nNative Memory Tracking (Other/Internal): DirectByteBuf=1.1G ↑ 持续增长\nContainer RSS: 3.98GiB / 4.00GiB (即将触发 cgroup OOM)`,
        options: [
          {
            label: '把 -Xmx 从 3.6g 调大到 3.9g 给堆多留点空间',
            deltaScore: 0,
            outcome: 'bad',
            feedback: '雪上加霜！非堆/DirectByteBuf 也在 cgroup 4GiB 限额内，调大 -Xmx 反而挤压堆外空间死得更快！',
            metricAfter: '重启周期从 3 小时缩短至 45 分钟',
          },
          {
            label: '开启 -Dio.netty.leakDetection.level=ADVANCED 并检查未释放的 ByteBuf / 压缩流',
            deltaScore: 50,
            outcome: 'best',
            feedback: '直击要害！迅速捕获 Netty 入站 Handler 异常分支提前 return 漏掉 ReferenceCountUtil.release(msg)。',
            metricAfter: '精准锁定泄漏类与代码行号 ✓',
          },
          {
            label: '只抓一份 jmap -dump 堆快照反复分析老年代对象',
            deltaScore: 15,
            outcome: 'partial',
            feedback: 'DirectByteBuf 的真实内存分配在堆外，Heap Dump 里只能看到很小的壳对象，容易走弯路。',
            metricAfter: '耗时 1 小时仍未发现明显大对象',
          },
        ],
      },
      {
        prompt: '第 2 步 · 修复并固化容器内存预算',
        clueTitle: '上线加固策略',
        clueLogs: `当前容器 limit: 4GiB\n建议预算分配: Heap(MaxRAMPercentage=65~70%) + Metaspace + DirectMem + Threads + OS 余量`,
        options: [
          {
            label: '修复 release() + 加 -XX:MaxDirectMemorySize=512m + -XX:MaxRAMPercentage=68.0',
            deltaScore: 50,
            outcome: 'best',
            feedback: '教科书级修复！明确限制堆外上限并为 JVM 非堆预留 30%+ 安全缓冲，同时在 CI 加泄漏检测测试。',
            metricAfter: 'RSS 稳定在 2.8GiB，零重启运行 30 天 ✓',
          },
          {
            label: '直接把 K8s limit 改成 16GiB 掩盖泄漏',
            deltaScore: 15,
            outcome: 'partial',
            feedback: '只能暂时延缓重启，成本翻 4 倍且泄漏依然存在。',
            metricAfter: '12 小时后照样被 OOMKilled',
          },
          {
            label: '删掉 K8s memory limit 让 Pod 随便吃宿主机内存',
            deltaScore: 0,
            outcome: 'bad',
            feedback: '高危！会把整台宿主机节点拖垮导致同节点其他核心服务连带雪崩。',
            metricAfter: 'Node 进入 MemoryPressure NotReady',
          },
        ],
      },
    ],
    postmortem: '复盘铁律：Exit 137 是内核 cgroup OOM Killer 所杀，而非 JVM OutOfMemoryError；容器环境下务必牢记「RSS = Heap + Metaspace + Direct + ThreadStack + CodeCache + Native So」。',
  },
  {
    id: 'mq_backlog',
    title: '剧本 03 · Kafka 消费组持续 Rebalance 导致百万消息积压',
    severity: 'P2 告警',
    alert: 'notify-group Lag 飙升至 1,400,000，日志疯狂刷屏 Revoking previously assigned partitions',
    stages: [
      {
        prompt: '第 1 步 · 确认重平衡诱因',
        clueTitle: 'Consumer 日志线索',
        clueLogs: `max.poll.records=500, max.poll.interval.ms=300000\n单条短信网关 HTTP 超时=3s, 本批 500 条总耗时=340s > 300s\nBroker 日志: Member evicted due to poll timeout`,
        options: [
          {
            label: '调小 max.poll.records 到 50，缩短下游超时至 500ms 并开启异步有界并发消费',
            deltaScore: 50,
            outcome: 'best',
            feedback: '根治超时踢出！每批耗时稳稳压在 10 秒内，心跳与 poll 正常，Rebalance 风暴瞬间平息。',
            metricAfter: 'Rebalance 归零，Lag 开始以 8k/s 速率回落 ✓',
          },
          {
            label: '无限调大 max.poll.interval.ms 到 30 分钟',
            deltaScore: 15,
            outcome: 'partial',
            feedback: '只是延迟了问题爆发，真有实例卡死时故障转移也会拖慢到半小时。',
            metricAfter: '短暂平稳，但消费吞吐依旧极低',
          },
          {
            label: '把 Partition 从 12 个直接删重建成 1 个',
            deltaScore: 0,
            outcome: 'bad',
            feedback: '会彻底丢弃历史位点与并发度，直接造成数据丢失事故！',
            metricAfter: '百万消息位点错乱告警',
          },
        ],
      },
      {
        prompt: '第 2 步 · 快速消化存量 140 万积压消息',
        clueTitle: '消费能力评估',
        clueLogs: `当前 Topic Partition 数 = 12，现有 Consumer 实例 = 12\n需要 15 分钟内把积压彻底清零`,
        options: [
          {
            label: '把 Consumer 实例再扩容到 36 个（是分区数的 3 倍）',
            deltaScore: 5,
            outcome: 'bad',
            feedback: '经典误区！Kafka 同一消费组内 1 个分区只能被 1 个消费者占用，多出的 24 个实例完全空转！',
            metricAfter: '24 台新机器 CPU 0%，积压速度纹丝不动',
          },
          {
            label: '临时新启快速转发消费者把消息按新 60 分区 Topic 分流并发消费（或消费端批处理异步）',
            deltaScore: 50,
            outcome: 'best',
            feedback: '大厂标准救急方案！绕过旧分区数上限，吞吐立即提升 5 倍，并顺手切换 CooperativeStickyAssignor 与静态成员防发布抖动。',
            metricAfter: '11 分钟彻底清空积压，业务全量恢复 ✓',
          },
          {
            label: '把 offset 直接 seekToEnd 丢弃所有积压',
            deltaScore: 0,
            outcome: 'bad',
            feedback: '除非业务明确授权丢弃非关键监控埋点，否则交易/通知消息严禁丢弃！',
            metricAfter: '引发大规模用户投诉未收到通知',
          },
        ],
      },
    ],
    postmortem: '复盘铁律：消费者数量 ≤ 分区数；线上务必配置 CooperativeStickyAssignor + group.instance.id 静态成员，并将单批耗时严格控制在 max.poll.interval.ms 的 1/3 以内。',
  },
];

export function IncidentPlaybookLab() {
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const [stageIdx, setStageIdx] = useState(0);
  const [picked, setPicked] = useState<Record<string, number>>({});

  const scenario = SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];
  const stage = scenario.stages[stageIdx];
  const choiceKey = `${scenario.id}-${stageIdx}`;
  const selectedIdx = picked[choiceKey];
  const selectedOpt = selectedIdx !== undefined ? stage.options[selectedIdx] : undefined;

  const totalScore = scenario.stages.reduce((acc, st, i) => {
    const p = picked[`${scenario.id}-${i}`];
    return acc + (p !== undefined ? st.options[p].deltaScore : 0);
  }, 0);
  const allAnswered = scenario.stages.every((_, i) => picked[`${scenario.id}-${i}`] !== undefined);

  const resetScenario = () => {
    setPicked((prev) => {
      const next = { ...prev };
      scenario.stages.forEach((_, i) => delete next[`${scenario.id}-${i}`]);
      return next;
    });
    setStageIdx(0);
  };

  return (
    <div id="pb-scenarios" className="max-w-[1320px] mx-auto px-6 py-12 space-y-10">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v8 综合实战 · 多阶段线上事故排障剧本（SRE / 高级后端模拟演练）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          线上事故排障剧本：从告警线索到止血复盘
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          面试与真实值班最大的差距在于「没有标准选择题标题」。这里提供 3 场真实高频生产事故，请你根据监控日志做出止血与根治决策，实时查看后果与复盘得分。
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        {SCENARIOS.map((sc) => (
          <button
            key={sc.id}
            type="button"
            onClick={() => {
              setScenarioId(sc.id);
              setStageIdx(0);
            }}
            className={`px-3.5 py-2 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
              scenarioId === sc.id
                ? 'bg-[#0F172A] border-[#0F172A] text-white'
                : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#94A3B8]'
            }`}
          >
            {sc.title}
          </button>
        ))}
      </div>

      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#FEF2F2] border-b border-[#FECACA] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs">
            <ShieldAlert className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-[#991B1B]">{scenario.severity} · {scenario.title}</div>
              <div className="text-[#7F1D1D] mt-0.5 font-mono">{scenario.alert}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 shrink-0 text-xs">
            <span className="font-mono font-bold text-[#0F172A] tabular-nums">得分：{totalScore} / 100</span>
            <button
              type="button"
              onClick={resetScenario}
              className="px-2.5 py-1 rounded border border-[#CBD5E1] bg-white text-[#334155] flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> 重演
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="flex items-center gap-2 text-xs">
            {scenario.stages.map((st, idx) => (
              <button
                key={st.prompt}
                type="button"
                onClick={() => setStageIdx(idx)}
                className={`px-3 py-1.5 rounded border font-medium cursor-pointer ${
                  stageIdx === idx
                    ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                    : 'bg-[#F8FAFC] border-[#E2E6EC] text-[#475569]'
                }`}
              >
                阶段 {idx + 1} {picked[`${scenario.id}-${idx}`] !== undefined ? '✓' : ''}
              </button>
            ))}
          </div>

          <div className="space-y-4">
            <h2 className="text-base font-bold text-[#0F172A]">{stage.prompt}</h2>
            <div className="bg-[#0F172A] text-[#E2E8F0] rounded-lg p-4 font-mono text-xs space-y-2">
              <div className="text-[#38BDF8] font-semibold flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5" /> {stage.clueTitle}
              </div>
              <pre className="whitespace-pre-wrap leading-relaxed text-[#CBD5E1]">{stage.clueLogs}</pre>
            </div>

            <div className="space-y-2.5">
              {stage.options.map((opt, i) => {
                const isPicked = selectedIdx === i;
                const styleClass = !isPicked
                  ? 'border-[#E2E6EC] bg-white hover:border-[#94A3B8]'
                  : opt.outcome === 'best'
                    ? 'border-[#0F766E] bg-[#F0FDFA]'
                    : opt.outcome === 'partial'
                      ? 'border-[#D97706] bg-[#FFFBEB]'
                      : 'border-[#B91C1C] bg-[#FEF2F2]';
                return (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setPicked((prev) => ({ ...prev, [choiceKey]: i }))}
                    className={`w-full text-left p-4 rounded-lg border text-xs cursor-pointer transition-colors ${styleClass}`}
                  >
                    <div className="font-semibold text-[#0F172A]">
                      {String.fromCharCode(65 + i)}. {opt.label}
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedOpt && (
              <div
                className={`p-4 rounded-lg border text-xs space-y-1.5 ${
                  selectedOpt.outcome === 'best'
                    ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
                    : selectedOpt.outcome === 'partial'
                      ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                      : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                <div className="font-bold flex items-center gap-1.5">
                  {selectedOpt.outcome === 'best' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#0F766E]" />
                  ) : (
                    <AlertTriangle className="w-4 h-4" />
                  )}
                  演练反馈（+{selectedOpt.deltaScore} 分）· 指标变化：{selectedOpt.metricAfter}
                </div>
                <p className="leading-relaxed">{selectedOpt.feedback}</p>
                {stageIdx < scenario.stages.length - 1 && (
                  <button
                    type="button"
                    onClick={() => setStageIdx(stageIdx + 1)}
                    className="mt-2 px-3 py-1.5 rounded bg-[#0F172A] text-white font-semibold cursor-pointer"
                  >
                    进入下一排障阶段 →
                  </button>
                )}
              </div>
            )}
          </div>

          {allAnswered && (
            <div id="pb-postmortem" className="p-5 rounded-lg bg-[#EFF6FF] border border-[#93C5FD] text-xs space-y-2">
              <div className="font-bold text-[#1E3A8A] text-sm">
                本场事故复盘结论（最终得分：{totalScore} / 100 · {totalScore === 100 ? 'S 级指挥官' : totalScore >= 60 ? '合格值班工程师' : '需强化止血直觉'}）
              </div>
              <p className="text-[#1E3A8A] leading-relaxed">{scenario.postmortem}</p>
            </div>
          )}
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '线上事故处理最核心的黄金原则是什么？',
            intent: '考察 SRE 故障指挥与工程成熟度',
            answer:
              '「先止血恢复业务，再排查根因」！优先评估最近是否有发布变更（能回滚先回滚），其次限流/降级/切流保核心链路；切忌在线上直接做未经验证的重构或盲目重启。',
          },
          {
            q: '写好一份无指责复盘（Blameless Postmortem）必须包含哪些要素？',
            intent: '考察团队工程文化建设',
            answer:
              '必须包含：准确时间线（TTD 发现 / TTM 止血 / TTR 恢复）、影响面与资损、直接原因与 5-Whys 根因、以及「带负责人和截止日期的可自动化防呆改进项」（如 SQL 审核门禁、告警阈值、压测基线）。',
          },
        ]}
      />
    </div>
  );
}
