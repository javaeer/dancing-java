import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { DOMAINS, type DomainId, type TopicId } from '../data/topics';
import { LabHero } from './lab/LabKit';

interface QuizQuestion {
  id: string;
  domain: DomainId;
  question: string;
  options: string[];
  correctIdx: number;
  explanation: string;
  targetTopic: TopicId;
}

const QUIZ_BANK: QuizQuestion[] = [
  {
    id: 'q-hm-1',
    domain: 'core',
    question: 'JDK 8 HashMap 链表长度达到 8 时，若当前桶数组容量为 32，会发生什么？',
    options: ['立刻树化为红黑树', '先触发 resize() 扩容至 64，暂不树化', '直接抛 IllegalStateException', '退化为头插法'],
    correctIdx: 1,
    explanation: '必须同时满足 TREEIFY_THRESHOLD >= 8 且 capacity >= MIN_TREEIFY_CAPACITY (64) 才会树化；容量 32 时优先扩容分散节点。',
    targetTopic: 'hashmap',
  },
  {
    id: 'q-juc-1',
    domain: 'core',
    question: 'ThreadLocalMap 的 Entry 为什么把 Key 设计成弱引用，但 Value 依然是强引用？',
    options: ['为了防止 Value 被提前回收导致空指针；仍需手动 remove()', '完全杜绝所有内存泄漏', '让 GC 跳过整个 ThreadLocalMap', '提升 hash 计算速度'],
    correctIdx: 0,
    explanation: '若外部无强引用，Key 可被 GC 回收变为 null；但线程池复用导致 Thread 长期存活，Value 仍被 Entry 强引用挂着，必须 try-finally remove()。',
    targetTopic: 'threadlocal',
  },
  {
    id: 'q-tcp-1',
    domain: 'core',
    question: '线上 `netstat` 发现某 Java 服务存在大量 CLOSE_WAIT 连接，最可能的根因是？',
    options: ['短连接太多需要调大 port range', '应用收到对方 FIN 后未及时调用 close() 归还连接', 'TCP 半连接队列溢出', 'DNS 解析超时'],
    correctIdx: 1,
    explanation: 'CLOSE_WAIT 处于被动关闭方：对方已关闭连接，而我方程序忘记释放 HttpClient 响应体/Socket。',
    targetTopic: 'tcp',
  },
  {
    id: 'q-mysql-1',
    domain: 'middleware',
    question: 'MySQL 2PC 崩溃恢复时，若发现 Redo 处于 PREPARE 状态且 Binlog 中已完整存在该 XID，会怎么处理？',
    options: ['直接回滚丢弃事务', '主动补提交该事务，保证主从一致', '进入只读锁死等待人工介入', '清空 Binlog 重启'],
    correctIdx: 1,
    explanation: 'Binlog 已落盘意味着从库可能已拉取并应用该事务，因此重启恢复会以 Binlog 为准补提交 Redo。',
    targetTopic: 'mysqlengine',
  },
  {
    id: 'q-pg-1',
    domain: 'middleware',
    question: '相比 MySQL InnoDB，PostgreSQL 频繁 UPDATE 同一行更容易出现表膨胀的根本原因是？',
    options: ['PG 不支持主键索引', 'PG 采用追加写，旧版本死元组留在主堆表中依赖 VACUUM 清理', 'PG 默认开启全表锁', 'PG 不支持 MVCC'],
    correctIdx: 1,
    explanation: 'InnoDB 原地改行并把旧版本写入 Undo Log；PG 则在主堆表追加新物理行（新 ctid），旧行标记 xmax 成为 dead tuple。',
    targetTopic: 'postgres',
  },
  {
    id: 'q-sharding-1',
    domain: 'middleware',
    question: '基因法分库分表最核心解决什么问题？',
    options: ['彻底替代分布式事务', '让按 user_id 和按 order_id 两个维度查询都能精准命中同一分片', '防止 Snowflake 时钟回拨', '提升单个 SQL 聚合速度'],
    correctIdx: 1,
    explanation: '将分片键 user_id 的低位基因比特嵌入 order_id 末尾，使两类查询无需全库广播扫描。',
    targetTopic: 'sharding',
  },
  {
    id: 'q-olap-1',
    domain: 'middleware',
    question: '为什么不推荐往 ClickHouse MergeTree 高频单条实时 INSERT / UPDATE？',
    options: ['不支持 SQL 语法', '数据 Part 不可变，单条写入和 Mutation 会引发海量碎片合并与重写 I/O', '最大只支持 100 万行', '不支持数字类型'],
    correctIdx: 1,
    explanation: 'ClickHouse 为批量攒批列存 OLAP 设计，推荐在 Flink/Kafka 侧攒批（如 1w 行或 1–5s）写入。',
    targetTopic: 'olap',
  },
  {
    id: 'q-spring-1',
    domain: 'distributed',
    question: '以下哪种情况会导致 @Transactional 静默失效（完全不回滚）？',
    options: ['方法抛出了 NullPointerException', '同类中 outer() 直接调用 this.inner()', '使用 TransactionTemplate 包裹', '方法为 public 且抛 RuntimeException'],
    correctIdx: 1,
    explanation: 'this.inner() 绕过了 Spring 动态代理对象，切面根本不会被触发。',
    targetTopic: 'springpitfalls',
  },
  {
    id: 'q-sec-1',
    domain: 'distributed',
    question: 'OAuth 2.1 强制要求授权码模式搭配 PKCE 的核心目的是？',
    options: ['加密数据库密码', '即使一次性 Authorization Code 在回调 URL 中被截获，攻击者也因缺少明文 code_verifier 无法换取 Token', '省去 HTTPS 证书', '让 JWT 永不过期'],
    correctIdx: 1,
    explanation: '授权码兑换时服务端必须重新计算 SHA256(code_verifier) 并与初始 code_challenge 比对。',
    targetTopic: 'security',
  },
  {
    id: 'q-lock-1',
    domain: 'distributed',
    question: '使用 Redisson `lock.tryLock(3, 30, TimeUnit.SECONDS)` 会带来什么隐藏风险？',
    options: ['看门狗自动续期不会启动，业务执行超过 30 秒锁会被提前释放', '会直接抛死锁异常', '会改成公平锁', '无法释放锁'],
    correctIdx: 0,
    explanation: '只有不显式传入 leaseTime（默认 -1）时，Redisson Watchdog 才会每 10s 自动续期。',
    targetTopic: 'distlock',
  },
  {
    id: 'q-ha-1',
    domain: 'ha',
    question: '异地多活机房光纤中断后，切换前最关键的防脑裂步骤是？',
    options: ['立刻重启所有上海 Pod', '通过独立仲裁中心吊销旧单元写权限（Fencing 围栏），确认无双写再开放接管', '清空旧机房所有表', '把跨城 DB 改成直连同步写'],
    correctIdx: 1,
    explanation: '光纤中断可能是网络分区而非机器宕机，必须用写围栏防止新旧两主同时写入造成脏数据分裂。',
    targetTopic: 'multiregion',
  },
  {
    id: 'q-obs-1',
    domain: 'ha',
    question: '线上 Pod 告警“CPU 只有 22%，但接口 RT 950ms 且活跃线程打满”，第一优先排查？',
    options: ['正则死循环', 'Arthas `thread -b` 抓锁阻塞或检查慢 SQL/下游同步 I/O', '调大 JVM Xmx', '增加 CDN 节点'],
    correctIdx: 1,
    explanation: 'CPU 低 + RT 高 + 线程满是典型的阻塞等待特征（粗粒度锁竞争或慢外部调用）。',
    targetTopic: 'obs',
  },
  {
    id: 'q-ai-1',
    domain: 'cloud',
    question: '在 Spring AI MCP Server 实现订单查询工具时，最致命的安全反模式是？',
    options: ['返回精简 JSON 字段', '让 LLM 直接从模型入参传入 userId 查数据库而不从服务端安全上下文读取', '设置工具超时', '限制最大调用轮次'],
    correctIdx: 1,
    explanation: 'Prompt 注入可能诱导模型传入他人 userId，必须由服务端鉴权上下文强制约束租户/用户归属。',
    targetTopic: 'mcp',
  },
  {
    id: 'q-sd-1',
    domain: 'ha',
    question: '对于 10,000 人活跃大群的 IM 消息存储，最合理的默认架构是？',
    options: ['每次发消息往 1 万个收件箱同步写 1 万行', '读扩散：只写一份群消息表，成员按 seqId 增量拉取', '全部存单机内存 HashMap', '定时全表轮询'],
    correctIdx: 1,
    explanation: '万人大群用写扩散会产生灾难性写放大；读扩散只写 1 份，配合在线推送 + 增量拉取最优。',
    targetTopic: 'sysdesign',
  },
];

interface MockInterviewLabProps {
  onNavigateTopic: (topicId: TopicId) => void;
  wrongQuestions: string[];
  solvedQuestions: string[];
  onRecordAnswer: (questionId: string, correct: boolean) => void;
  onClearMistakes: () => void;
}

export function MockInterviewLab({
  onNavigateTopic,
  wrongQuestions,
  solvedQuestions,
  onRecordAnswer,
  onClearMistakes,
}: MockInterviewLabProps) {
  const [domainFilter, setDomainFilter] = useState<'all' | 'mistakes' | DomainId>('all');
  const [picks, setPicks] = useState<Record<string, number>>({});

  const visible = useMemo(() => {
    if (domainFilter === 'mistakes') {
      return QUIZ_BANK.filter((q) => wrongQuestions.includes(q.id));
    }
    if (domainFilter === 'all') return QUIZ_BANK;
    return QUIZ_BANK.filter((q) => q.domain === domainFilter);
  }, [domainFilter, wrongQuestions]);

  return (
    <div id="quiz-top" className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
      <LabHero
        eyebrow="v4 交互学习闭环 · 持久化错题本"
        title="高频面试连环自测与错题复盘"
        description={
          <>
            光看动画很容易产生“我懂了”的错觉。用这组精选实战题检验掌握度，答错题目会自动存入本地错题本（<span className="font-mono">localStorage</span> 持久化），并支持一键跳回对应可视化实验。
          </>
        }
      />

      {/* Filter & Score Bar */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: `全部 (${QUIZ_BANK.length})` },
            { id: 'mistakes', label: `错题本 (${wrongQuestions.length})` },
            ...DOMAINS.filter((d) => d.id !== 'overview').map((d) => ({ id: d.id, label: d.shortLabel })),
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setDomainFilter(tab.id as typeof domainFilter)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                domainFilter === tab.id
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-[#F8FAFC] text-[#475569] hover:bg-[#E2E6EC]/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-xs font-mono shrink-0">
          <span className="text-[#0F766E] font-semibold">已掌握 {solvedQuestions.length}/{QUIZ_BANK.length}</span>
          {wrongQuestions.length > 0 && (
            <button
              type="button"
              onClick={onClearMistakes}
              className="inline-flex items-center gap-1 text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              清空错题
            </button>
          )}
        </div>
      </section>

      {/* Questions */}
      <div id="quiz-mistakes" className="space-y-4">
        {visible.length === 0 ? (
          <div className="bg-white border border-[#E2E6EC] rounded-xl p-10 text-center text-sm text-[#64748B]">
            错题本目前为空，去「全部」做几道实战题检验一下吧。
          </div>
        ) : (
          visible.map((q, i) => {
            const picked = picks[q.id];
            const answered = picked !== undefined;
            const isCorrect = picked === q.correctIdx;
            const domLabel = DOMAINS.find((d) => d.id === q.domain)?.shortLabel ?? '';
            return (
              <article key={q.id} className="bg-white border border-[#E2E6EC] rounded-xl p-4 sm:p-6 space-y-4">
                <div className="space-y-1">
                  <div className="text-[11px] font-mono text-[#64748B] flex items-center gap-2">
                    <span>#{i + 1} · {domLabel}</span>
                    {solvedQuestions.includes(q.id) && <span className="text-[#0F766E] font-semibold">曾答对</span>}
                    {wrongQuestions.includes(q.id) && <span className="text-[#B91C1C] font-semibold">待复盘</span>}
                  </div>
                  <h2 className="text-sm sm:text-[15px] font-bold text-[#0F172A] leading-snug">
                    {q.question}
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {q.options.map((opt, idx) => {
                    let cls = 'border-[#E2E6EC] bg-[#F8FAFC] hover:border-[#1D4ED8]/60 text-[#334155]';
                    if (answered) {
                      if (idx === q.correctIdx) {
                        cls = 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-semibold';
                      } else if (idx === picked) {
                        cls = 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]';
                      } else {
                        cls = 'border-[#E2E6EC] bg-white text-[#94A3B8]';
                      }
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          if (answered) return;
                          setPicks((prev) => ({ ...prev, [q.id]: idx }));
                          onRecordAnswer(q.id, idx === q.correctIdx);
                        }}
                        className={`text-left p-3 rounded-lg border text-xs sm:text-[13px] leading-relaxed cursor-pointer transition-colors ${cls}`}
                      >
                        <span className="font-mono font-bold mr-2">{String.fromCharCode(65 + idx)}.</span>
                        {opt}
                      </button>
                    );
                  })}
                </div>

                {answered && (
                  <div className={`p-4 rounded-lg border text-xs leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${isCorrect ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]' : 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'}`}>
                    <div className="flex items-start gap-2">
                      {isCorrect ? <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E]" /> : <XCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />}
                      <span>
                        <strong>{isCorrect ? '回答正确：' : '解析：'}</strong>
                        {q.explanation}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigateTopic(q.targetTopic)}
                      className="shrink-0 inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer whitespace-nowrap"
                    >
                      回到对应实验
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
