import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Compass,
  Layers,
  Radar,
} from 'lucide-react';
import type { TopicId } from './Header';

type RoleFilter = 'all' | 'mid' | 'senior' | 'ai';

interface SurveyMetric {
  name: string;
  value: number;
  maxValue: number;
  source: string;
  note: string;
  color: string;
}

interface JdDomainGap {
  id: string;
  domain: string;
  tier: '核心必考' | '中高级分水岭' | '架构与差异化' | '2025-2026 新增长';
  jdRange: string;
  jdScore: number; // relative demand intensity 0-100 for visual alignment
  v1Modules: number;
  v1Score: number; // coverage score 0-100
  status: 'covered' | 'partial' | 'gap';
  missingPoints: string;
  v2LabIdea: string;
  roles: RoleFilter[];
  targetTopic?: TopicId;
  targetAnchor?: string;
}

interface CompanyProfile {
  id: 'bytedance' | 'alibaba' | 'meituan' | 'tencent';
  name: string;
  businessFocus: string;
  jdKeywords: string[];
  emphasis: string;
  v1Ready: string[];
  v2Urgent: string[];
}

const GLOBAL_SURVEY_METRICS: SurveyMetric[] = [
  {
    name: 'Docker',
    value: 71.1,
    maxValue: 100,
    source: 'Stack Overflow 2025',
    note: '容器化已成为全球后端事实标准',
    color: '#1D4ED8',
  },
  {
    name: 'PostgreSQL',
    value: 58.2,
    maxValue: 100,
    source: 'Stack Overflow 2025',
    note: '连续三年全球第一（常搭配 PgVector）',
    color: '#0F766E',
  },
  {
    name: 'MySQL',
    value: 39.6,
    maxValue: 100,
    source: 'Stack Overflow 2025',
    note: '国内 Java 业务生态中占比仍显著更高',
    color: '#0F766E',
  },
  {
    name: 'Redis',
    value: 30.7,
    maxValue: 100,
    source: 'Stack Overflow 2025',
    note: '主流内存缓存与分布式协调首选',
    color: '#0F766E',
  },
  {
    name: 'Java',
    value: 29.4,
    maxValue: 100,
    source: 'Stack Overflow 2025',
    note: '企业级金融、交易、云后端核心语言',
    color: '#1D4ED8',
  },
  {
    name: 'Kubernetes',
    value: 28.5,
    maxValue: 100,
    source: 'Stack Overflow 2025',
    note: '中高级与云原生岗位的核心分水岭',
    color: '#1D4ED8',
  },
  {
    name: 'Spring Boot',
    value: 14.7,
    maxValue: 100,
    source: 'Stack Overflow 2025',
    note: '占全语言 Web 框架 14.7%；Java 生态内主导地位极高',
    color: '#B45309',
  },
];

const JVM_VERSION_METRICS = [
  { version: 'Java 17 (LTS)', share: 35, detail: 'Spring Boot 3 最低基线，已反超 Java 8/11', color: '#1D4ED8' },
  { version: 'Java 11 (LTS)', share: 33, detail: '存量过渡版本，占比缓慢回落', color: '#64748B' },
  { version: 'Java 8 (Legacy)', share: 29.5, detail: '仍在旧系统运行，但新项目加速迁移', color: '#94A3B8' },
  { version: 'Java 21 (LTS)', share: 1.4, detail: '前 6 个月采纳速率较 Java 17 同期快 287%（早期遥测）', color: '#0F766E' },
];

const JD_DOMAIN_GAPS: JdDomainGap[] = [
  {
    id: 'spring',
    domain: 'Spring Boot 3 / IoC · AOP / 微服务治理',
    tier: '核心必考',
    jdRange: '超高频（国内抽样 90%+）',
    jdScore: 96,
    v1Modules: 2,
    v1Score: 90,
    status: 'covered',
    missingPoints: '已上线 IoC 三级缓存、Boot 3 自动装配、Nacos CP/AP 长轮询与 Sentinel 滑动窗口限流',
    v2LabIdea: '核心覆盖已齐备，后续可按需补充 Gateway 过滤器链',
    roles: ['all', 'mid', 'senior', 'ai'],
    targetTopic: 'gov',
    targetAnchor: 'gov-nacos',
  },
  {
    id: 'mysql-tx',
    domain: 'MySQL 事务、MVCC、锁与慢 SQL 调优',
    tier: '核心必考',
    jdRange: '超高频（国内抽样 90%+）',
    jdScore: 94,
    v1Modules: 2,
    v1Score: 80,
    status: 'partial',
    missingPoints: '已上线 B+ 树索引与 MVCC ReadView / 间隙锁防幻读；可继续补充 EXPLAIN 慢 SQL 与分库分表',
    v2LabIdea: '后续按需补充 ShardingSphere 与慢 SQL 案例',
    roles: ['all', 'mid', 'senior'],
    targetTopic: 'mvcc',
    targetAnchor: 'mvcc-readview',
  },
  {
    id: 'redis-arch',
    domain: 'Redis 缓存架构、一致性与分布式锁',
    tier: '核心必考',
    jdRange: '极高频（国内抽样 85%+）',
    jdScore: 90,
    v1Modules: 2,
    v1Score: 82,
    status: 'partial',
    missingPoints: '已上线跳表/rehash、三大灾难治理与 Cache Aside 双写竞态；仍缺 Redisson 看门狗与大 Key 治理',
    v2LabIdea: '后续可补充 Redisson 分布式锁续期与热 Key',
    roles: ['all', 'mid', 'senior', 'ai'],
    targetTopic: 'rediscache',
    targetAnchor: 'redis-cache',
  },
  {
    id: 'mq',
    domain: '消息队列 Kafka / RocketMQ 可靠性',
    tier: '中高级分水岭',
    jdRange: '高频（大厂/中高级显著抬升）',
    jdScore: 78,
    v1Modules: 1,
    v1Score: 85,
    status: 'covered',
    missingPoints: '已上线防丢、幂等、顺序、百万积压应急与 Kafka sendfile 零拷贝对比',
    v2LabIdea: '核心考点已闭环',
    roles: ['all', 'mid', 'senior'],
    targetTopic: 'mq',
    targetAnchor: 'mq-reliability',
  },
  {
    id: 'dist-tx',
    domain: '分布式事务与高可用一致性',
    tier: '中高级分水岭',
    jdRange: '高频（交易/电商/金融必考）',
    jdScore: 72,
    v1Modules: 1,
    v1Score: 85,
    status: 'covered',
    missingPoints: '已上线 Seata AT 全局锁与 undo_log、TCC 三异常护栏与 RocketMQ 半消息回查',
    v2LabIdea: '核心考点已闭环',
    roles: ['all', 'senior'],
    targetTopic: 'disttx',
    targetAnchor: 'dist-tx',
  },
  {
    id: 'cloud-native',
    domain: '云原生 Docker / K8s 与可观测性',
    tier: '中高级分水岭',
    jdRange: '中高（全球 Docker 71.1% / K8s 28.5%）',
    jdScore: 68,
    v1Modules: 1,
    v1Score: 85,
    status: 'covered',
    missingPoints: '已上线 K8s Startup/Readiness/Liveness 探针分工与 preStop 优雅停机防 502 时序',
    v2LabIdea: '核心考点已闭环，可按需补充 Prometheus + Grafana',
    roles: ['all', 'mid', 'senior', 'ai'],
    targetTopic: 'k8s',
    targetAnchor: 'k8s-graceful',
  },
  {
    id: 'collections',
    domain: 'Java 集合与哈希底层',
    tier: '核心必考',
    jdRange: '基础开场必问（偏理论内功）',
    jdScore: 70,
    v1Modules: 4,
    v1Score: 100,
    status: 'covered',
    missingPoints: 'v1 已投入 4 个模块（HashMap/CHM/LinkedHashMap/TreeMap，加上契约共 6/15 题），已充分覆盖，短期无需再扩',
    v2LabIdea: '保持维护即可，将精力转向工程与分布式缺口',
    roles: ['all', 'mid'],
    targetTopic: 'hashmap',
    targetAnchor: 'structure',
  },
  {
    id: 'juc',
    domain: 'JUC 并发编程、锁与线程池',
    tier: '核心必考',
    jdRange: '基础与中高级高频',
    jdScore: 80,
    v1Modules: 5,
    v1Score: 95,
    status: 'covered',
    missingPoints: 'v1 已覆盖线程池、AQS、synchronized、volatile、ThreadLocal；可补充 Java 21 虚拟线程对比',
    v2LabIdea: '在并发之上补充 Loom 虚拟线程调度（M:N 挂载/卸载）',
    roles: ['all', 'mid', 'senior'],
    targetTopic: 'threadpool',
    targetAnchor: 'tp-flow',
  },
  {
    id: 'jvm',
    domain: 'JVM 类加载、GC 与线上 OOM 排查',
    tier: '核心必考',
    jdRange: '高频（偏向故障定位与调优）',
    jdScore: 74,
    v1Modules: 2,
    v1Score: 72,
    status: 'partial',
    missingPoints: 'v1 已覆盖双亲委派与三色标记；缺实战化的 CPU 100% / OOM Dump / Arthas 诊断路径',
    v2LabIdea: '交互式线上故障排查沙盘（Arthas + GC 日志定位）',
    roles: ['all', 'senior'],
    targetTopic: 'jvm',
    targetAnchor: 'gc-tricolor',
  },
  {
    id: 'netty-rpc',
    domain: 'Netty Reactor、RPC 与 Dubbo',
    tier: '架构与差异化',
    jdRange: '中高（大厂基础架构/中间件）',
    jdScore: 56,
    v1Modules: 1,
    v1Score: 80,
    status: 'covered',
    missingPoints: '已上线主从 Reactor、LengthField 粘包拆包与 Java 21 虚拟线程（Loom）对比；可补充 Dubbo 负载均衡',
    v2LabIdea: '后续按需补充 Dubbo SPI 与一致性哈希',
    roles: ['all', 'senior'],
    targetTopic: 'netty',
    targetAnchor: 'netty-reactor',
  },
  {
    id: 'es',
    domain: 'Elasticsearch 倒排索引与检索调优',
    tier: '架构与差异化',
    jdRange: '中频（搜索/日志/订单检索场景）',
    jdScore: 50,
    v1Modules: 0,
    v1Score: 0,
    status: 'gap',
    missingPoints: '倒排索引与 FST、Segment Refresh/Flush 准实时机制、分片路由与深分页优化',
    v2LabIdea: '分词 → 倒排表构建 → Refresh 准实时可见性动画',
    roles: ['all', 'mid', 'senior'],
  },
  {
    id: 'ai-eng',
    domain: 'AI 工程化（Spring AI / RAG / 向量库）',
    tier: '2025-2026 新增长',
    jdRange: '增速最快（大厂与 SaaS 差异化溢价项）',
    jdScore: 62,
    v1Modules: 1,
    v1Score: 82,
    status: 'covered',
    missingPoints: '已上线 RAG 文档切片重叠率、余弦相似度召回、Rerank 精排与 Spring AI Prompt 组装',
    v2LabIdea: '核心链路已闭环',
    roles: ['all', 'ai', 'senior'],
    targetTopic: 'ai',
    targetAnchor: 'spring-ai-rag',
  },
];

const COMPANY_PROFILES: CompanyProfile[] = [
  {
    id: 'bytedance',
    name: '字节跳动',
    businessFocus: '基础架构 · 飞书 · 火山引擎 · 电商商业化 · 大模型工程',
    jdKeywords: ['数据结构与算法', '手撕代码', '高并发', 'AI Infra', '向量检索', 'Agent 后端'],
    emphasis: '重计算机基础（OS/网络/算法），Java 需求集中在火山引擎、飞书及商业化团队，近年大模型后端岗位增长显著。',
    v1Ready: ['HashMap / ConcurrentHashMap', '线程池 / AQS / volatile', 'MySQL B+ 树 / Redis 跳表'],
    v2Urgent: ['Netty / epoll / RPC', 'Kafka 高吞吐与零拷贝', 'RAG / 向量检索工程化'],
  },
  {
    id: 'alibaba',
    name: '阿里巴巴',
    businessFocus: '淘天电商 · 阿里云 · 菜鸟 · 高德 · 交易与大促核心链路',
    jdKeywords: ['大促高并发', '高可用容灾', '资金安全', '分布式中间件', 'JVM 调优', 'Dubbo / RocketMQ'],
    emphasis: '极度看重业务抽象能力、高并发压测稳定性、分布式事务与中间件源码级排错经验。',
    v1Ready: ['synchronized / 锁升级', 'GC 三色标记', 'ConcurrentHashMap 协同扩容'],
    v2Urgent: ['RocketMQ 事务消息与防丢', 'Seata AT / TCC 分布式事务', 'Sentinel 限流与熔断降级'],
  },
  {
    id: 'meituan',
    name: '美团',
    businessFocus: '外卖履约 · 到店酒旅 · 营销结算 · 供应链 · LBS',
    jdKeywords: ['高并发交易', '资金安全', '容灾降级', '防刷限流', 'MySQL 调优', '缓存一致性'],
    emphasis: '偏好结合真实交易、外卖调度、结算场景追问容灾方案、慢 SQL 治理与缓存双写一致性。',
    v1Ready: ['LinkedHashMap / LRU', 'ThreadLocal 泄漏治理', 'MySQL B+ 树回表'],
    v2Urgent: ['MySQL MVCC 与间隙锁', 'Redis 穿透/击穿/雪崩与双写', 'Spring Cloud 服务治理'],
  },
  {
    id: 'tencent',
    name: '腾讯',
    businessFocus: '云服务 · 视频 · 游戏后台 · 电商与 AI 语音/模型服务',
    jdKeywords: ['工程规范', '稳定性', '云原生 K8s', 'Docker', '分布式存储', 'AI 服务后台'],
    emphasis: '强调“又快又稳”的代码质量与工程素养，云原生容器编排（K8s/Docker）与模型服务后台需求持续释放。',
    v1Ready: ['双亲委派与类加载隔离', 'Redis 渐进式 rehash', 'ThreadPoolExecutor ctl 状态机'],
    v2Urgent: ['K8s 探针 / 滚动发布 / 优雅停机', 'Spring Boot 3 自动装配与微服务', 'AI API 网关与流式可观测性'],
  },
];

interface JdInsightsLabProps {
  onNavigateTopic: (topic: TopicId, anchor?: string) => void;
}

export function JdInsightsLab({ onNavigateTopic }: JdInsightsLabProps) {
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [selectedCompany, setSelectedCompany] = useState<CompanyProfile['id']>('meituan');

  const filteredGaps = JD_DOMAIN_GAPS.filter((item) => item.roles.includes(roleFilter));
  const company = COMPANY_PROFILES.find((c) => c.id === selectedCompany) ?? COMPANY_PROFILES[0];

  const totalV1Modules = 22; // 13 v1 + 9 v2 (all 3 waves complete)
  const v1CollectionConcurrencyModules = 9; // 4 collections + 5 JUC
  const v1CollectionConcurrencyShare = Math.round((v1CollectionConcurrencyModules / totalV1Modules) * 100);
  const gapCount = JD_DOMAIN_GAPS.filter((d) => d.status === 'gap').length;
  const partialCount = JD_DOMAIN_GAPS.filter((d) => d.status === 'partial').length;

  return (
    <div id="jd-overview" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      {/* Hero Header */}
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          JD 需求洞察与缺口审计 · 校准 v2 扩展方向
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          用真实招聘需求审计我们的「经典面试地图」
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[70ch]">
          Dancing Java 初期把约 69%（9 / 13）的专题集中在「集合 + JUC 并发」；在完成 v2 全部三波扩建后，该占比已健康回落至{' '}
          <strong className="text-[#0F172A]">{v1CollectionConcurrencyShare}%</strong>（{v1CollectionConcurrencyModules} / {totalV1Modules}），
          仅剩可选项 <strong className="text-[#475569]">Elasticsearch 倒排索引与检索调优</strong> 作为未来扩展备选。
        </p>
      </section>

      {/* Methodology & Honesty Strip */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg p-5">
        <div className="flex items-start gap-3">
          <Radar className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-0.5" />
          <div className="space-y-1.5 text-xs leading-relaxed text-[#475569]">
            <div className="font-semibold text-[#0F172A] text-sm">数据来源与口径说明（拒绝编造爬虫样本量）</div>
            <p>
              本页严格区分两层可追溯依据：
              <span className="font-semibold text-[#0F172A]">① 量化基准</span> 取自公开全球调研与生产遥测
              （Stack Overflow Developer Survey 2025、New Relic State of the Java Ecosystem 2024）；
              <span className="font-semibold text-[#0F172A]">② 国内 JD 需求分层</span> 综合腾讯、京东、美团、字节跳动、阿里巴巴公开岗位描述及行业汇总分析，
              采用「分层热度区间 + 缺口审计评分」，不虚构未执行的私有爬虫精确条数。
            </p>
          </div>
        </div>
      </section>

      {/* Summary KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
          <div className="text-xs text-[#64748B]">当前集合 + 并发占比</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F766E]">
            {v1CollectionConcurrencyModules} / {totalV1Modules} ({v1CollectionConcurrencyShare}%)
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">已从初期 69% 收敛至健康分布</div>
        </div>
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
          <div className="text-xs text-[#64748B]">剩余空白域</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F766E]">
            {gapCount} 大域
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">仅剩 Elasticsearch（可选）</div>
        </div>
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
          <div className="text-xs text-[#64748B]">仅覆盖局部的域</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#1D4ED8]">
            {partialCount} 大域
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">MySQL 缺 MVCC 锁 / Redis 缺缓存一致性 / JVM 缺排查</div>
        </div>
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
          <div className="text-xs text-[#64748B]">版本代际迁移信号</div>
          <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F766E]">
            Java 17 (~35%)
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">已反超 Java 8/11（Spring Boot 3 推动）</div>
        </div>
      </section>

      {/* Gap Matrix: JD Demand vs v1 Coverage */}
      <section id="jd-gap" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5" />
              核心缺口矩阵
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              真实 JD 需求强度 vs Dancing Java v1 覆盖率
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="岗位层级筛选"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md"
          >
            {(
              [
                { id: 'all', label: '全部岗位' },
                { id: 'mid', label: '1-3 年中级' },
                { id: 'senior', label: '3-5 年+ 大厂' },
                { id: 'ai', label: 'AI + Java 复合' },
              ] as Array<{ id: RoleFilter; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={roleFilter === tab.id}
                onClick={() => setRoleFilter(tab.id)}
                className={`px-3 py-1 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  roleFilter === tab.id
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Legend */}
        <div className="px-6 py-2.5 border-b border-[#E2E6EC] bg-white flex flex-wrap items-center gap-6 text-[11px] text-[#64748B]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-xs bg-[#1D4ED8]" />
            真实 JD 需求强度（相对指数）
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-xs bg-[#0F766E]" />
            v1 现有覆盖度
          </span>
          <span className="inline-flex items-center gap-1.5 text-[#B91C1C]">
            <AlertTriangle className="w-3 h-3" />
            两条柱差距越大 = v2 扩建 ROI 越高
          </span>
        </div>

        <div className="divide-y divide-[#E2E6EC]">
          {filteredGaps.map((item) => {
            const delta = Math.max(0, item.jdScore - item.v1Score);
            return (
              <div
                key={item.id}
                className="px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center hover:bg-[#F8FAFC]/60 transition-colors"
              >
                <div className="lg:col-span-4 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span
                      className={`font-semibold ${
                        item.status === 'gap'
                          ? 'text-[#B91C1C]'
                          : item.status === 'partial'
                            ? 'text-[#B45309]'
                            : 'text-[#0F766E]'
                      }`}
                    >
                      {item.status === 'gap'
                        ? '重大盲区'
                        : item.status === 'partial'
                          ? '局部覆盖'
                          : '已充分覆盖'}
                    </span>
                    <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                    <span className="text-[#64748B]">{item.tier}</span>
                  </div>
                  <div className="text-sm font-semibold text-[#0F172A]">{item.domain}</div>
                  <div className="text-[11px] font-mono text-[#64748B]">{item.jdRange}</div>
                </div>

                {/* Comparison Bars */}
                <div className="lg:col-span-4 space-y-2">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#475569] font-mono tabular-nums">
                      <span>JD 需求强度</span>
                      <span>{item.jdScore}</span>
                    </div>
                    <div className="h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1D4ED8] rounded-full transition-all duration-300"
                        style={{ width: `${item.jdScore}%` }}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#475569] font-mono tabular-nums">
                      <span>v1 覆盖度（{item.v1Modules} 模块）</span>
                      <span>{item.v1Score}%</span>
                    </div>
                    <div className="h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          item.status === 'covered'
                            ? 'bg-[#0F766E]'
                            : item.status === 'partial'
                              ? 'bg-[#B45309]'
                              : 'bg-[#CBD5E1]'
                        }`}
                        style={{ width: `${Math.max(item.v1Score, 2)}%` }}
                      />
                    </div>
                  </div>
                  {delta >= 40 && (
                    <div className="text-[11px] font-mono text-[#B91C1C]">
                      缺口差值：{delta} 分（高优先级补齐）
                    </div>
                  )}
                </div>

                {/* Missing Points & Action */}
                <div className="lg:col-span-4 flex flex-col gap-2">
                  <p className="text-xs leading-relaxed text-[#475569]">{item.missingPoints}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="text-[11px] text-[#64748B]">
                      建议实验：<span className="text-[#0F172A]">{item.v2LabIdea}</span>
                    </span>
                    {item.targetTopic && (
                      <button
                        type="button"
                        onClick={() => onNavigateTopic(item.targetTopic!, item.targetAnchor)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer whitespace-nowrap"
                      >
                        看现有实验
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Global Survey Benchmarks & JVM Telemetry */}
      <section id="jd-benchmarks" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg p-6">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium mb-1">
            Stack Overflow Developer Survey 2025
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mb-1">
            全球后端基础设施与技术栈使用率锚点
          </h2>
          <p className="text-xs text-[#64748B] mb-5">
            注：全球样本中 PostgreSQL（58.2%）高于 MySQL（39.6%），而国内互联网 Java JD 仍以 MySQL 为主。
          </p>

          <div className="space-y-3.5">
            {GLOBAL_SURVEY_METRICS.map((metric) => (
              <div key={metric.name} className="space-y-1">
                <div className="flex items-baseline justify-between gap-4">
                  <div className="flex items-baseline gap-2 min-w-0">
                    <span className="text-sm font-semibold font-mono text-[#0F172A]">
                      {metric.name}
                    </span>
                    <span className="text-[11px] text-[#64748B] truncate">{metric.note}</span>
                  </div>
                  <span className="text-sm font-semibold font-mono tabular-nums text-[#0F172A] shrink-0">
                    {metric.value.toFixed(1)}%
                  </span>
                </div>
                <div className="h-2.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(metric.value / metric.maxValue) * 100}%`,
                      backgroundColor: metric.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-6 flex flex-col justify-between">
          <div>
            <div className="text-xs font-mono text-[#0F766E] font-medium mb-1">
              New Relic State of the Java Ecosystem 2024
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mb-1">
              生产环境 JDK 版本分布
            </h2>
            <p className="text-xs text-[#64748B] mb-5">
              Spring Boot 3 强制要求 Java 17+，推动老系统从 JDK 8 向 17/21 迁移。
            </p>

            <div className="space-y-4">
              {JVM_VERSION_METRICS.map((row) => (
                <div key={row.version} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-mono font-semibold text-[#0F172A]">{row.version}</span>
                    <span className="font-mono tabular-nums text-[#475569]">~{row.share}%</span>
                  </div>
                  <div className="h-2.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${row.share * 2.4}%`, backgroundColor: row.color }}
                    />
                  </div>
                  <div className="text-[11px] text-[#64748B]">{row.detail}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[#E2E6EC] text-xs leading-relaxed text-[#475569]">
            <span className="font-semibold text-[#0F172A]">内容启示：</span>
            只讲 JDK 8 的 HashMap 已落后于生产现实，v2 需要补入
            <span className="font-mono text-[#0F172A]"> Spring Boot 3 / Java 21 虚拟线程</span>
            的对比实验。
          </div>
        </div>
      </section>

      {/* Big-Tech JD Archetype Explorer */}
      <section id="jd-companies" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              大厂 JD 侧重画像对照
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              不同业务基因的 Java 后端招聘差异
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {COMPANY_PROFILES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedCompany(item.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  selectedCompany === item.id
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="space-y-3">
            <div className="text-xs text-[#64748B]">代表业务场景</div>
            <div className="text-sm font-semibold text-[#0F172A] leading-relaxed">
              {company.businessFocus}
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">{company.emphasis}</p>
            <div className="pt-2">
              <div className="text-[11px] text-[#64748B] mb-1.5">JD 高频关键词</div>
              <div className="text-xs font-mono text-[#0F172A] leading-relaxed">
                {company.jdKeywords.join(' · ')}
              </div>
            </div>
          </div>

          <div className="p-4 bg-[#F8FAFC] border border-[#E2E6EC] rounded-md space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              v1 已有交互实验可直接准备
            </div>
            <ul className="space-y-2 text-xs text-[#334155]">
              {company.v1Ready.map((text) => (
                <li key={text} className="flex items-start gap-2">
                  <span className="font-mono text-[#0F766E]">+</span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 bg-[#FEF2F2]/60 border border-[#FECACA] rounded-md space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B91C1C]">
              <Compass className="w-3.5 h-3.5" />
              对照 JD 最急需补齐的 v2 专题
            </div>
            <ul className="space-y-2 text-xs text-[#334155]">
              {company.v2Urgent.map((text) => (
                <li key={text} className="flex items-start gap-2">
                  <span className="font-mono text-[#B91C1C]">!</span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Recommended Execution Order */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">基于 ROI 的 v2 扩建建议</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              建议按「JD 覆盖缺口 × 面试追问深度」分三波推进
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTopic('roadmap', 'roadmap-v2')}
            className="shrink-0 px-3.5 py-2 rounded-md border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            查看完整 v2 路线图
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="border border-[#E2E6EC] rounded-md p-4 space-y-2">
            <div className="text-[11px] font-mono font-semibold text-[#B91C1C]">第一波 · 补齐 90%+ 必考盲区</div>
            <div className="text-sm font-bold text-[#0F172A]">数据库事务 · 缓存 · Spring</div>
            <p className="text-xs text-[#475569] leading-relaxed">
              1. MySQL MVCC 版本链与间隙锁防幻读<br />
              2. Redis 穿透/击穿/雪崩与双写一致性<br />
              3. Spring IoC 三级缓存与 Boot 3 自动装配
            </p>
          </div>
          <div className="border border-[#E2E6EC] rounded-md p-4 space-y-2">
            <div className="text-[11px] font-mono font-semibold text-[#B45309]">第二波 · 中高级分布式分水岭</div>
            <div className="text-sm font-bold text-[#0F172A]">消息队列 · 分布式事务 · 限流治理</div>
            <p className="text-xs text-[#475569] leading-relaxed">
              4. Kafka / RocketMQ 可靠性与零拷贝<br />
              5. Seata AT / TCC 与事务消息状态机<br />
              6. Nacos CP/AP 与 Sentinel 滑动窗口限流
            </p>
          </div>
          <div className="border border-[#E2E6EC] rounded-md p-4 space-y-2">
            <div className="text-[11px] font-mono font-semibold text-[#0F766E]">第三波 · 2025-2026 溢价与云原生</div>
            <div className="text-sm font-bold text-[#0F172A]">K8s · 虚拟线程 · AI 工程化</div>
            <p className="text-xs text-[#475569] leading-relaxed">
              7. K8s 探针、滚动更新与优雅停机<br />
              8. Netty Reactor 与 Java 21 虚拟线程<br />
              9. Spring AI + RAG 向量检索重排链路
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
