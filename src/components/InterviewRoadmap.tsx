import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { DOMAINS, STUDY_TOPICS, TOPICS, type TopicId } from '../data/topics';

interface InterviewRoadmapProps {
  onNavigateTopic: (topic: TopicId, anchor?: string) => void;
  completed?: TopicId[];
}

const VERSION_GROUPS: Array<{
  id: string;
  version: 'v1' | 'v2' | 'v3' | 'v4' | 'v5' | 'v7' | 'v8';
  title: string;
  badge: string;
  badgeColor: string;
  desc: string;
}> = [
  {
    id: 'roadmap',
    version: 'v1',
    title: '阶段 01–04 · 经典内功基石',
    badge: 'v1 · 13 专题',
    badgeColor: '#0F766E',
    desc: 'Java 集合、JUC 并发、类加载、GC 三色标记、MySQL B+ 树与 Redis 跳表/rehash。',
  },
  {
    id: 'roadmap-v2',
    version: 'v2',
    title: '阶段 05–08 · 真实工程与微服务',
    badge: 'v2 · 9 专题',
    badgeColor: '#1D4ED8',
    desc: 'MySQL MVCC 锁、Redis 灾难与双写、Spring IoC/Boot 3、Nacos/Sentinel、MQ、分布式事务、K8s、Netty/Loom 与基础 RAG。',
  },
  {
    id: 'roadmap-v3',
    version: 'v3',
    title: '阶段 09–11 · 专家内核与高并发高可用（已全面深挖）',
    badge: 'v3 · 9 专题',
    badgeColor: '#B45309',
    desc: 'ES、分布式锁时间轴与 GC STW 仿真、MySQL 2PC/缓冲池、分库分表、百万秒杀、异地多活、舱壁 BBR、Dubbo SPI、可观测排障沙盘与容量拐点计算器。',
  },
  {
    id: 'roadmap-v4',
    version: 'v4',
    title: '阶段 12 · 2025–2026 市场硬缺口补齐',
    badge: 'v4 · 8 专题',
    badgeColor: '#B91C1C',
    desc: 'PostgreSQL & pgvector、TCP/HTTP/2/TLS 1.3 时序与拥塞曲线、Spring 事务与连接池坑、Security/OAuth 2.1 防劫持、CDC/Flink/ClickHouse 实时注入、IM/Feed/时间轮、MCP Agent 与 42 题模拟面试自测。',
  },
  {
    id: 'roadmap-v5',
    version: 'v5',
    title: '阶段 13 · v5 市场底层与进阶补齐（v6 全站已升至旗舰）',
    badge: 'v5 · 6 旗舰专题',
    badgeColor: '#6D28D9',
    desc: '直攻资深后端与架构深水区：K8s cgroup/HPA/金丝雀、Linux epoll/堆外内存 RSS 解剖、Raft 5 节点选主与分区恢复、LSM-Tree vs B+ 树放大权衡、DDD 限界上下文建模与 Java 21–25 结构化并发/AOT 启动。v6 已将早期 11 个标准实验全部补齐至旗舰深度。',
  },
  {
    id: 'roadmap-v7',
    version: 'v7',
    title: '阶段 14 · v7 真实生产深水区专题',
    badge: 'v7 · 5 旗舰专题',
    badgeColor: '#0F766E',
    desc: '补齐高频线上硬核能力：MySQL EXPLAIN 慢 SQL 重写与 ICP、gh-ost Online DDL 与 Expand-Contract 无损发布、Protobuf 字节级 Varint/ZigZag 编码、Leaf 双 Buffer 与 UUIDv7、以及 AI Gateway 语义缓存与离线评测。',
  },
  {
    id: 'roadmap-v8',
    version: 'v8',
    title: '阶段 15 · v8 线上事故排障剧本与工程闭环',
    badge: 'v8 · 综合实战',
    badgeColor: '#0F172A',
    desc: '3 场真实多阶段 P1/P2 事故排障演练（P99 飙升、K8s OOMKilled 137、Kafka Rebalance 积压），并配备 50 题口述自测、Vitest 单元测试门禁与离线 PWA 安装支持。',
  },
];

export function InterviewRoadmap({ onNavigateTopic, completed = [] }: InterviewRoadmapProps) {
  const doneCount = completed.filter((id) => STUDY_TOPICS.some((t) => t.id === id)).length;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <section className="max-w-4xl space-y-3">
        <div className="text-xs font-mono font-medium text-[#64748B]">
          完整八代演进路线图 · {STUDY_TOPICS.length} 大全旗舰专题 + 50 题模拟面试与口述自检
        </div>
        <h1 className="text-[clamp(1.65rem,3.4vw,2.85rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          从「八股底层」到「真实市场全栈架构与事故指挥」
        </h1>
        <p className="text-[14.5px] sm:text-[15px] leading-[1.72] text-[#475569] max-w-[70ch]">
          v6–v8 已将全站 {STUDY_TOPICS.length} 个学习专题<strong className="text-[#0F172A]"> 100% 升级至旗舰深挖级别</strong>，并新增生产级线上排障剧本与离线 PWA 支持。
          当前已完成 <strong className="font-mono text-[#0F766E]">{doneCount}/{STUDY_TOPICS.length}</strong>。
        </p>
      </section>

      <div className="space-y-8">
        {VERSION_GROUPS.map((group) => {
          const items = TOPICS.filter((t) => {
            if (group.version === 'v5' || group.version === 'v7' || group.version === 'v8') {
              return t.version === group.version && t.domain !== 'overview';
            }
            if (group.version === 'v4') {
              return t.version === 'v4' && t.id !== 'home' && t.id !== 'roadmap' && t.id !== 'jd';
            }
            return t.version === group.version && t.domain !== 'overview';
          });

          const groupBadge =
            group.version === 'v5' || group.version === 'v7' || group.version === 'v8'
              ? `${group.version} · ${items.length} 旗舰专题`
              : `${group.version} · ${items.length} 专题`;

          return (
            <section
              key={group.id}
              id={group.id}
              className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden"
            >
              <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div
                    className="text-xs font-mono font-semibold"
                    style={{ color: group.badgeColor }}
                  >
                    {groupBadge}
                  </div>
                  <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{group.title}</h2>
                  <p className="text-xs text-[#64748B] mt-1">{group.desc}</p>
                </div>
              </div>

              <div className="divide-y divide-[#E2E6EC]">
                {items.map((item) => {
                  const isDone = completed.includes(item.id);
                  const domLabel = DOMAINS.find((d) => d.id === item.domain)?.shortLabel ?? '';
                  return (
                    <div
                      key={item.id}
                      className="px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFC]/60 transition-colors"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#64748B]">
                          <span className="font-mono">{domLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              item.depth === 'flagship' ? 'text-[#1D4ED8]' : 'text-[#475569]'
                            }`}
                          >
                            {item.depth === 'flagship' ? '旗舰深挖' : '标准实验'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">~{item.readMinutes} min</span>
                          {isDone && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 text-[#0F766E] font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                已学习
                              </span>
                            </>
                          )}
                        </div>
                        <div className="text-sm font-semibold text-[#0F172A]">{item.label}</div>
                        <div className="text-xs text-[#475569]">{item.subtitle}</div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onNavigateTopic(item.id, item.anchors[0]?.href.slice(1))}
                        className="shrink-0 self-start sm:self-center px-3.5 py-2 rounded-md border border-[#1D4ED8] text-[#1D4ED8] hover:bg-[#1D4ED8] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                      >
                        进入实验
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
