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
import { STUDY_TOPICS } from '../data/topics';

type RoleFilter = 'all' | 'mid' | 'senior' | 'ai';

interface SurveyMetric {
  name: string;
  value: number;
  maxValue: number;
  note: string;
  color: string;
}

interface JdDomainGap {
  id: string;
  domain: string;
  tier: '核心必考' | '中高级分水岭' | '2025–2026 新核心' | '架构与差异化';
  jdRange: string;
  jdScore: number;
  coverageScore: number;
  depthScore: number;
  modules: number;
  status: 'strong' | 'growing' | 'caveat';
  honestNote: string;
  roles: RoleFilter[];
  targetTopic: TopicId;
  targetAnchor?: string;
}

interface CompanyProfile {
  id: 'bytedance' | 'alibaba' | 'meituan' | 'tencent';
  name: string;
  businessFocus: string;
  jdKeywords: string[];
  emphasis: string;
  ready: string[];
  focusNext: string[];
}

const GLOBAL_SURVEY_METRICS: SurveyMetric[] = [
  { name: 'Docker', value: 71.1, maxValue: 100, note: '容器化已成为全球后端事实标准', color: '#1D4ED8' },
  { name: 'PostgreSQL', value: 58.2, maxValue: 100, note: '连续三年全球第一（常搭配 pgvector）', color: '#0F766E' },
  { name: 'MySQL', value: 39.6, maxValue: 100, note: '国内 Java 业务生态中存量占比仍极高', color: '#0F766E' },
  { name: 'Redis', value: 30.7, maxValue: 100, note: '主流内存缓存与协调组件首选', color: '#0F766E' },
  { name: 'Java', value: 29.4, maxValue: 100, note: '金融、交易、云后端主力语言', color: '#1D4ED8' },
  { name: 'Kubernetes', value: 28.5, maxValue: 100, note: '中高级与云原生岗位核心门槛', color: '#1D4ED8' },
  { name: 'Spring Boot', value: 14.7, maxValue: 100, note: '占全语言 Web 框架 14.7%；Java 内主导地位极高', color: '#B45309' },
];

const JVM_VERSION_METRICS = [
  { version: 'Java 17 (LTS)', share: 35, detail: 'Spring Boot 3 基线，已反超 Java 8/11', color: '#1D4ED8' },
  { version: 'Java 11 (LTS)', share: 33, detail: '存量过渡版本，占比缓慢回落', color: '#64748B' },
  { version: 'Java 8 (Legacy)', share: 29.5, detail: '老系统仍在运行，新项目持续迁出', color: '#94A3B8' },
  { version: 'Java 21 (LTS)', share: 1.4, detail: '前 6 个月采纳速率较 Java 17 同期快 287%（早期遥测）', color: '#0F766E' },
];

const JD_DOMAIN_GAPS: JdDomainGap[] = [
  {
    id: 'mysql-tx',
    domain: 'MySQL 内核、EXPLAIN、Online DDL 与分片',
    tier: '核心必考',
    jdRange: '超高频（国内抽样 90%+）',
    jdScore: 95,
    coverageScore: 98,
    depthScore: 95,
    modules: 7,
    status: 'strong',
    honestNote: 'v7 补齐 EXPLAIN 慢 SQL 重写/ICP、gh-ost Online DDL、Expand-Contract 零停机回滚边界及 Leaf/UUIDv7 分布式 ID。',
    roles: ['all', 'mid', 'senior'],
    targetTopic: 'sqlplan',
    targetAnchor: 'explain-sandbox',
  },
  {
    id: 'postgres',
    domain: 'PostgreSQL 内核与 pgvector',
    tier: '2025–2026 新核心',
    jdRange: '全球第 1 数据库（SO 2025: 58.2%）',
    jdScore: 90,
    coverageScore: 85,
    depthScore: 82,
    modules: 1,
    status: 'strong',
    honestNote: 'v4 已补齐 ctid/VACUUM 膨胀 vs MySQL Undo 对比与 HNSW 近似向量索引；未涵盖表分区/WAL 复制实操。',
    roles: ['all', 'senior', 'ai'],
    targetTopic: 'postgres',
    targetAnchor: 'pg-mvcc',
  },
  {
    id: 'spring-security',
    domain: 'Spring 核心坑、OAuth 2.1 与 DDD 建模',
    tier: '核心必考',
    jdRange: '超高频（业务安全 + 领域建模）',
    jdScore: 92,
    coverageScore: 90,
    depthScore: 88,
    modules: 5,
    status: 'strong',
    honestNote: '补齐三级缓存、Boot 3、@Transactional 7 大失效、SecurityFilterChain SVG、PKCE 截获攻防与 DDD 限界上下文建模；真实 CVE 渗透仍需离线环境。',
    roles: ['all', 'mid', 'senior', 'ai'],
    targetTopic: 'security',
    targetAnchor: 'sec-pkce',
  },
  {
    id: 'redis-arch',
    domain: 'Redis 数据结构、灾难与分布式锁',
    tier: '核心必考',
    jdRange: '极高频（国内抽样 85%+）',
    jdScore: 90,
    coverageScore: 94,
    depthScore: 90,
    modules: 3,
    status: 'strong',
    honestNote: '覆盖跳表/rehash、穿透击穿雪崩、双写竞态，并新增可拖动 GC STW 暂停滑块与 Fencing Token 拦截时间轴。',
    roles: ['all', 'mid', 'senior', 'ai'],
    targetTopic: 'distlock',
    targetAnchor: 'dist-lock-timeline',
  },
  {
    id: 'juc-collections',
    domain: 'Java 集合、JUC 并发与现代 JDK 21–25',
    tier: '核心必考',
    jdRange: '开场必考内功 + 现代并发升级',
    jdScore: 85,
    coverageScore: 97,
    depthScore: 95,
    modules: 10,
    status: 'strong',
    honestNote: '集合与 JUC（HashMap 5 章、CHM、AQS、线程池、Mark Word、volatile、ThreadLocal）配合 v5 Java 21–25 结构化并发/ScopedValue/AOT 启动全线拉通。',
    roles: ['all', 'mid', 'senior'],
    targetTopic: 'javamodern',
    targetAnchor: 'j21-scope',
  },
  {
    id: 'tcp-network',
    domain: 'TCP / HTTP/2 / TLS 1.3 网络地基',
    tier: '核心必考',
    jdRange: '高频（大厂网络必追问）',
    jdScore: 82,
    coverageScore: 88,
    depthScore: 86,
    modules: 1,
    status: 'strong',
    honestNote: 'v5 已升级 SVG 垂直时序梯图、可调 ssthresh/丢包类型拥塞窗口 cwnd 曲线与 HTTP/1.1–3 队头阻塞对比图。',
    roles: ['all', 'mid', 'senior'],
    targetTopic: 'tcp',
    targetAnchor: 'tcp-handshake',
  },
  {
    id: 'olap-streaming',
    domain: '存储引擎 LSM / Raft 共识 / 实时 OLAP',
    tier: '架构与差异化',
    jdRange: '中高（中大型存储、分布式与风控）',
    jdScore: 80,
    coverageScore: 88,
    depthScore: 85,
    modules: 4,
    status: 'strong',
    honestNote: 'v5 补齐 LSM-Tree vs B+ 树三类放大权衡、Raft 5 节点选主与脑裂分区仿真，并升级 Flink Watermark 实时事件流注入；仍缺少真实背压压测。',
    roles: ['all', 'senior'],
    targetTopic: 'raft',
    targetAnchor: 'raft-sim',
  },
  {
    id: 'ha-sysdesign',
    domain: '高并发秒杀、多活、系统设计与容量',
    tier: '架构与差异化',
    jdRange: '3–5 年+ 大厂分水岭',
    jdScore: 86,
    coverageScore: 90,
    depthScore: 86,
    modules: 6,
    status: 'strong',
    honestNote: '覆盖秒杀、多活、舱壁 BBR、容量拐点曲线、IM/Feed/时间轮沙盘与 DDD 建模；实际容量仍依赖真实压测校准。',
    roles: ['all', 'senior'],
    targetTopic: 'ddd',
    targetAnchor: 'ddd-map',
  },
  {
    id: 'jvm-obs',
    domain: 'Linux / 堆外内存 / JVM 与线上排障',
    tier: '中高级分水岭',
    jdRange: '高频（故障排查与 P99 治理）',
    jdScore: 84,
    coverageScore: 88,
    depthScore: 84,
    modules: 4,
    status: 'growing',
    honestNote: 'v5 新增 Linux epoll LT/ET、PageCache 零拷贝与 RSS vs 堆外内存解剖；局限：纯前端仍无法解析真实二进制 Heap Dump 或录制 JFR。',
    roles: ['all', 'senior'],
    targetTopic: 'linuxoffheap',
    targetAnchor: 'linux-epoll',
  },
  {
    id: 'cloud-native',
    domain: 'Docker / K8s 云原生与 cgroup/金丝雀',
    tier: '中高级分水岭',
    jdRange: '中高（Docker 71.1% / K8s 28.5%）',
    jdScore: 78,
    coverageScore: 85,
    depthScore: 82,
    modules: 2,
    status: 'growing',
    honestNote: 'v5 新增 K8s cgroup 内存 OOMKilled 调优、HPA 弹性冷启动与金丝雀发布仿真；仍未包含 Service Mesh/Envoy 与 GitOps 控制器实操。',
    roles: ['all', 'mid', 'senior', 'ai'],
    targetTopic: 'k8sadv',
    targetAnchor: 'k8s-cgroup',
  },
  {
    id: 'ai-eng',
    domain: 'AI 工程化（RAG / MCP / Gateway & 离线评测）',
    tier: '2025–2026 新核心',
    jdRange: '增速最快（溢价核心项）',
    jdScore: 84,
    coverageScore: 92,
    depthScore: 90,
    modules: 3,
    status: 'strong',
    honestNote: 'v6–v7 补齐 BM25+向量 RRF 融合、AI Gateway 语义缓存多租户隔离、429 降级路由与 Recall@5 / Faithfulness 离线评测。',
    roles: ['all', 'ai', 'senior'],
    targetTopic: 'aigateway',
    targetAnchor: 'aigw-router',
  },
  {
    id: 'rpc-sre',
    domain: 'Protobuf/RPC 协议与线上事故排障剧本',
    tier: '中高级分水岭',
    jdRange: '高频（内部 RPC 与值班指挥）',
    jdScore: 84,
    coverageScore: 92,
    depthScore: 90,
    modules: 2,
    status: 'strong',
    honestNote: 'v7–v8 新增真实字节级 Protobuf Tag/Varint/ZigZag 编码器、Schema 兼容矩阵与 3 场多阶段线上 P1/P2 排障剧本。',
    roles: ['all', 'senior'],
    targetTopic: 'playbook',
    targetAnchor: 'pb-scenarios',
  },
];

const COMPANY_PROFILES: CompanyProfile[] = [
  {
    id: 'bytedance',
    name: '字节跳动',
    businessFocus: '基础架构 · 飞书 · 火山引擎 · 电商商业化 · 大模型工程',
    jdKeywords: ['算法与网络', '高并发', 'AI Infra', 'MCP/Agent', '向量检索', '实时数仓'],
    emphasis: '重计算机基础（OS/网络/算法），Java 需求集中在火山引擎、飞书及商业化团队，对实时链路与大模型后端要求上升。',
    ready: ['TCP/TLS 1.3 状态机', 'CHM / 线程池 / AQS', 'ClickHouse 列式与 Flink 水位线'],
    focusNext: ['LeetCode 中高频手撕', '真实 Linux epoll 与火焰图', '大规模在线压测经验'],
  },
  {
    id: 'alibaba',
    name: '阿里巴巴',
    businessFocus: '淘天电商 · 阿里云 · 菜鸟 · 交易与大促核心链路',
    jdKeywords: ['大促秒杀', '异地多活', '资金安全', '中间件内核', 'Dubbo / RocketMQ', 'JVM 调优'],
    emphasis: '极度看重业务抽象能力、高并发压测稳定性、分布式事务与源码级排错经验。',
    ready: ['百万秒杀与分段库存', '异地多活防脑裂切流', 'Dubbo SPI 与一致性哈希'],
    focusNext: ['真实大促容量压测案例', '复杂电商 DDD 建模', '多机房容灾演练复盘'],
  },
  {
    id: 'meituan',
    name: '美团',
    businessFocus: '外卖履约 · 到店酒旅 · 营销结算 · 供应链 · LBS',
    jdKeywords: ['交易一致性', '防刷限流', 'MySQL 调优', '缓存双写', 'Spring 坑', '可观测性'],
    emphasis: '偏好结合真实交易、履约调度与结算场景追问容灾降级、慢 SQL 治理与缓存双写一致性。',
    ready: ['MySQL MVCC/2PC/LRU', 'Redis 灾难与锁时间轴', 'Spring 事务失效与连接池'],
    focusNext: ['LBS/GeoHash 空间索引', '真实慢 SQL 执行计划排查', '高并发结算对账设计'],
  },
  {
    id: 'tencent',
    name: '腾讯',
    businessFocus: '云服务 · 视频 · 游戏后台 · IM 与 AI 服务后台',
    jdKeywords: ['IM/Feed', '稳定性', '云原生 K8s', 'OAuth 安全', '分布式存储', 'AI 网关'],
    emphasis: '强调工程规范、网络功底、云原生稳定性与海量连接处理能力。',
    ready: ['IM 读/写扩散与 Feed 推拉', 'Security/OAuth 2.1 + PKCE', 'K8s 优雅停机与 Netty'],
    focusNext: ['K8s HPA 与 Mesh 深挖', 'Protobuf 协议演化', 'Linux 内核调优'],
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

  const totalStudyModules = STUDY_TOPICS.length;
  const collectionJucModules = 9;
  const share = Math.round((collectionJucModules / totalStudyModules) * 100);
  const avgDepth = Math.round(
    JD_DOMAIN_GAPS.reduce((s, d) => s + d.depthScore, 0) / JD_DOMAIN_GAPS.length
  );
  const caveatCount = JD_DOMAIN_GAPS.filter((d) => d.status !== 'strong').length;

  return (
    <div id="jd-overview" className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10 sm:space-y-12">
      {/* Hero */}
      <section className="max-w-4xl">
        <div className="text-xs font-mono font-medium text-[#64748B] mb-2">
          v8 诚实市场审计 · 区分「覆盖了名词」与「真正有深度」
        </div>
        <h1 className="text-[clamp(1.65rem,3.4vw,2.85rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          用 2025–2026 真实招聘标尺重新审计 Dancing Java
        </h1>
        <p className="mt-3 text-[14.5px] sm:text-[15px] leading-[1.72] text-[#475569] max-w-[70ch]">
          之前的版本一度把「有页面」等同于「已覆盖」，低估了工程深度差异与 PostgreSQL、安全、网络、实时 OLAP、MCP 等市场硬需求。
          本页撤回失实的“零盲区”宣称，并列展示 <strong className="text-[#0F172A]">JD 需求强度 / 广度覆盖 / 实际深度</strong> 以及纯前端教学的客观边界。
        </p>
      </section>

      {/* Honesty Notice */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <Radar className="w-5 h-5 text-[#1D4ED8] shrink-0 mt-0.5" />
          <div className="space-y-1.5 text-xs leading-relaxed text-[#475569]">
            <div className="font-semibold text-[#0F172A] text-sm">数据来源与诚实边界声明</div>
            <p>
              <span className="font-semibold text-[#0F172A]">① 量化基准</span> 取自公开全球调研与生产遥测
              （Stack Overflow Developer Survey 2025、New Relic State of the Java Ecosystem 2024）；
              <span className="font-semibold text-[#0F172A]"> ② 深度与广度打分</span> 为对照真实国内大厂/海外中高级 JD 的工程自审评分（非虚构爬虫精确样本条数）；
              <span className="font-semibold text-[#0F172A]"> ③ 平台物理局限</span>：纯浏览器应用无法代替真实压测、Heap Dump 二进制解析、Linux 内核抓包与手撕算法白板训练。
            </p>
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
          <div className="text-[11px] sm:text-xs text-[#64748B]">集合 + 并发占比</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0F766E]">
            {collectionJucModules}/{totalStudyModules} ({share}%)
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">已从早期 69% 回归均衡结构</div>
        </div>
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
          <div className="text-[11px] sm:text-xs text-[#64748B]">全站平均深度自审</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#1D4ED8]">
            {avgDepth} / 100
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">重写 v3 薄壳后大幅抬升</div>
        </div>
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
          <div className="text-[11px] sm:text-xs text-[#64748B]">仍有明显局限域</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#B45309]">
            {caveatCount} 大域
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">纯前端仍无法替代真实压测 / Heap Dump</div>
        </div>
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-4">
          <div className="text-[11px] sm:text-xs text-[#64748B]">JDK 代际信号</div>
          <div className="mt-1 text-xl sm:text-2xl font-bold font-mono tabular-nums text-[#0F766E]">
            Java 17 (~35%)
          </div>
          <div className="mt-1 text-[11px] text-[#64748B]">新项目加速向 21+ 虚拟线程演进</div>
        </div>
      </section>

      {/* Matrix */}
      <section id="jd-gap" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5" />
              覆盖度 vs 真实深度审计矩阵
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              不止看“有没有页面”，更要看“能不能扛住三轮追问”
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="岗位层级筛选"
            className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md"
          >
            {(
              [
                { id: 'all', label: '全部' },
                { id: 'mid', label: '1–3 年' },
                { id: 'senior', label: '3–5 年+' },
                { id: 'ai', label: 'AI 复合' },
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

        <div className="px-4 sm:px-6 py-2.5 border-b border-[#E2E6EC] bg-white flex flex-wrap items-center gap-4 text-[11px] text-[#64748B]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-xs bg-[#1D4ED8]" />
            JD 市场需求
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-xs bg-[#0F766E]" />
            知识覆盖度
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-2 rounded-xs bg-[#B45309]" />
            实际交互深度（自审）
          </span>
        </div>

        <div className="divide-y divide-[#E2E6EC]">
          {filteredGaps.map((item) => (
            <div
              key={item.id}
              className="px-4 sm:px-6 py-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center hover:bg-[#F8FAFC]/60 transition-colors"
            >
              <div className="lg:col-span-4 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span
                    className={`font-semibold ${
                      item.status === 'caveat'
                        ? 'text-[#B91C1C]'
                        : item.status === 'growing'
                          ? 'text-[#B45309]'
                          : 'text-[#0F766E]'
                    }`}
                  >
                    {item.status === 'caveat'
                      ? '仍偏薄'
                      : item.status === 'growing'
                        ? '持续深化中'
                        : '深度扎实'}
                  </span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                  <span className="text-[#64748B]">{item.tier}</span>
                  <span aria-hidden="true" className="text-[#CBD5E1]">·</span>
                  <span className="font-mono text-[#64748B]">{item.modules} 模块</span>
                </div>
                <div className="text-sm font-semibold text-[#0F172A]">{item.domain}</div>
                <div className="text-[11px] font-mono text-[#64748B]">{item.jdRange}</div>
              </div>

              <div className="lg:col-span-4 space-y-1.5">
                {[
                  { label: 'JD 需求', val: item.jdScore, color: '#1D4ED8' },
                  { label: '广度覆盖', val: item.coverageScore, color: '#0F766E' },
                  { label: '实测深度', val: item.depthScore, color: '#B45309' },
                ].map((bar) => (
                  <div key={bar.label} className="grid grid-cols-[54px_1fr_30px] items-center gap-2 text-[11px]">
                    <span className="text-[#64748B]">{bar.label}</span>
                    <div className="h-1.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${bar.val}%`, backgroundColor: bar.color }}
                      />
                    </div>
                    <span className="font-mono tabular-nums text-[#334155] text-right">
                      {bar.val}
                    </span>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-4 flex flex-col gap-2">
                <p className="text-xs leading-relaxed text-[#475569]">{item.honestNote}</p>
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigateTopic(item.targetTopic, item.targetAnchor)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:text-[#1E40AF] cursor-pointer whitespace-nowrap"
                  >
                    打开对应实验
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Benchmarks */}
      <section id="jd-benchmarks" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg p-5 sm:p-6">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium mb-1">
            Stack Overflow Developer Survey 2025
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mb-1">全球后端技术栈使用率锚点</h2>
          <p className="text-xs text-[#64748B] mb-5">
            PostgreSQL（58.2%）明显高于 MySQL（39.6%），这正是 v4 补齐 PostgreSQL 与 pgvector 的直接原因。
          </p>
          <div className="space-y-3.5">
            {GLOBAL_SURVEY_METRICS.map((metric) => (
              <div key={metric.name} className="space-y-1">
                <div className="flex items-baseline justify-between gap-3">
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
                <div className="h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${(metric.value / metric.maxValue) * 100}%`, backgroundColor: metric.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="text-xs font-mono text-[#0F766E] font-medium mb-1">
              New Relic State of the Java Ecosystem 2024
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mb-1">生产环境 JDK 版本分布</h2>
            <p className="text-xs text-[#64748B] mb-5">
              Spring Boot 3 推动 Java 17/21 替代 Java 8，纯讲 JDK 8 八股已落后于真实生产。
            </p>
            <div className="space-y-4">
              {JVM_VERSION_METRICS.map((row) => (
                <div key={row.version} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-mono font-semibold text-[#0F172A]">{row.version}</span>
                    <span className="font-mono tabular-nums text-[#475569]">~{row.share}%</span>
                  </div>
                  <div className="h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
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

          <div className="mt-6 pt-4 border-t border-[#E2E6EC] text-xs text-[#B91C1C] flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              站外仍需补足的硬功：手撕算法、真实 Linux/K8s 集群排障与真实项目压测数字复盘。
            </span>
          </div>
        </div>
      </section>

      {/* Big-Tech Profiles */}
      <section id="jd-companies" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              大厂 JD 画像与站外补强提示
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              不同业务基因的考核重点差异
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

        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="space-y-3">
            <div className="text-xs text-[#64748B]">代表业务场景</div>
            <div className="text-sm font-semibold text-[#0F172A] leading-relaxed">
              {company.businessFocus}
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">{company.emphasis}</p>
            <div className="text-xs font-mono text-[#0F172A] leading-relaxed pt-1">
              {company.jdKeywords.join(' · ')}
            </div>
          </div>

          <div className="p-4 bg-[#F8FAFC] border border-[#E2E6EC] rounded-md space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F766E]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              本站可直接练透的专题
            </div>
            <ul className="space-y-1.5 text-xs text-[#334155]">
              {company.ready.map((text) => (
                <li key={text} className="flex items-start gap-2">
                  <span className="font-mono text-[#0F766E]">+</span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 bg-[#FFFBEB]/60 border border-[#FDE68A] rounded-md space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#B45309]">
              <Compass className="w-3.5 h-3.5" />
              需结合真实项目与站外补强
            </div>
            <ul className="space-y-1.5 text-xs text-[#334155]">
              {company.focusNext.map((text) => (
                <li key={text} className="flex items-start gap-2">
                  <span className="font-mono text-[#B45309]">!</span>
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </div>
  );
}
