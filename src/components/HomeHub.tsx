import { useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Compass,
  PlayCircle,
  Search,
} from 'lucide-react';
import {
  DOMAINS,
  STUDY_TOPICS,
  TOPICS,
  TOPIC_MAP,
  type CareerTrack,
  type TopicId,
} from '../data/topics';
import { TOPIC_ENRICHMENT, TIER_META } from '../data/topicEnrichment';
import { PRODUCTION_GUIDES } from '../data/productionGuides';

type DirFilter = 'all' | 'todo' | 'bookmarked' | 'quick' | 'standard' | 'deep' | 'prod';

interface HomeHubProps {
  onSelectTopic: (topicId: TopicId, anchor?: string) => void;
  onOpenSearch: () => void;
  completed: TopicId[];
  bookmarks: TopicId[];
  lastTopic: TopicId;
}

const TRACK_INFO: Record<
  CareerTrack,
  { label: string; desc: string; recommended: TopicId[] }
> = {
  mid: {
    label: '1–3 年核心夯实',
    desc: '打穿集合哈希、JUC 并发、TCP/TLS 网络、MySQL 事务锁、Redis 缓存、Docker 分层镜像与测试金字塔。',
    recommended: ['hashmap', 'concurrent', 'threadpool', 'tcp', 'mvcc', 'rediscache', 'docker', 'testpyramid'],
  },
  senior: {
    label: '3–5 年+ 大厂进阶',
    desc: '补齐交付验证链（发布/CI/CD/Flyway/对账）、多租户隔离、API 网关、SLO 错误预算与 K8s 调优。',
    recommended: ['release', 'cicd', 'datavalidate', 'multitenant', 'gateway', 'slo', 'k8sadv', 'obs'],
  },
  architect: {
    label: '架构师 / 高可用专家',
    desc: '从系统边界思考多活容灾、长连接集群、异步任务编排、RabbitMQ/Kafka、DDD 建模与容量模型。',
    recommended: ['multiregion', 'longconn', 'asyncjob', 'rabbitmq', 'ddd', 'sysdesign', 'capacity', 'datavalidate'],
  },
  ai: {
    label: 'AI + Java 复合岗',
    desc: '掌握 PostgreSQL pgvector HNSW、Spring AI RAG 精排、MCP / Agent、AI 网关评测与异步长任务。',
    recommended: ['postgres', 'ai', 'mcp', 'aigateway', 'asyncjob', 'storage'],
  },
};

export function HomeHub({
  onSelectTopic,
  onOpenSearch,
  completed,
  bookmarks,
  lastTopic,
}: HomeHubProps) {
  const [track, setTrack] = useState<CareerTrack>('senior');
  const [dirFilter, setDirFilter] = useState<DirFilter>('all');

  const doneCount = completed.filter((id) => STUDY_TOPICS.some((t) => t.id === id)).length;
  const pct = Math.round((doneCount / STUDY_TOPICS.length) * 100);
  const resumeMeta =
    lastTopic && lastTopic !== 'home' && TOPIC_MAP[lastTopic]
      ? TOPIC_MAP[lastTopic]
      : TOPIC_MAP.hashmap;
  const prodGuideCount = Object.keys(PRODUCTION_GUIDES).length;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
      {/* Hero */}
      <section id="hub-hero" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="text-xs font-mono font-medium text-[#1D4ED8]">
            Java 后端工程与架构交互图解 · {STUDY_TOPICS.length} 大专题
          </div>
          <h1 className="text-[clamp(1.85rem,4vw,3.1rem)] font-bold tracking-tight leading-[1.14] text-[#0F172A] [text-wrap:balance]">
            把后端核心原理、真实事故现场与架构权衡做成可动手拆解的图解实验
          </h1>
          <p className="text-[15px] leading-[1.75] text-[#475569] max-w-[66ch]">
            覆盖集合并发、TCP/TLS 与堆外内存、MySQL/PG/Raft/LSM 存储、Redis/ES/MQ/RabbitMQ/对象存储、
            Spring 安全与多租户网关、Docker/CI/CD/发布/Flyway/测试金字塔/双写对账、SLO 与云原生 AI 工程。
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onSelectTopic(resumeMeta.id)}
              className="px-4 py-2.5 rounded-md bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <PlayCircle className="w-4 h-4" />
              {doneCount > 0 ? `继续：${resumeMeta.label}` : '从 HashMap 开始'}
            </button>
            <button
              type="button"
              onClick={() => onSelectTopic('jd')}
              className="px-4 py-2.5 rounded-md border border-[#E2E6EC] bg-white hover:border-[#CBD5E1] text-[#0F172A] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Compass className="w-4 h-4 text-[#0F766E]" />
              查看真实 JD 深度审计
            </button>
            <button
              type="button"
              onClick={onOpenSearch}
              className="px-4 py-2.5 rounded-md border border-[#E2E6EC] bg-white hover:border-[#CBD5E1] text-[#475569] text-sm font-medium inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Search className="w-4 h-4" />
              检索任意考点
            </button>
          </div>
        </div>

        <aside className="lg:col-span-4 bg-white border border-[#E2E6EC] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#0F172A]">我的学习进度</span>
            <span className="text-xs font-mono font-bold tabular-nums text-[#0F766E]">
              {doneCount} / {STUDY_TOPICS.length} ({pct}%)
            </span>
          </div>
          <div className="h-2 bg-[#F1F5F9] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0F766E] rounded-full transition-all duration-300"
              style={{ width: `${Math.max(pct, doneCount > 0 ? 3 : 0)}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
              <div className="text-[11px] text-[#64748B]">含「生产五问」专题</div>
              <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-[#0F172A]">
                {prodGuideCount}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
              <div className="text-[11px] text-[#64748B]">收藏专题</div>
              <div className="mt-0.5 text-lg font-bold font-mono tabular-nums text-[#B45309]">
                {bookmarks.length}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectTopic('quiz')}
            className="w-full py-2.5 rounded-md border border-[#1D4ED8]/30 bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            进入 40+ 题模拟面试与错题本
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </aside>
      </section>

      {/* Recommended Track Selector */}
      <section id="hub-tracks" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">按目标岗位选 7 天冲刺路径</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              不用从头硬刷 {STUDY_TOPICS.length} 页，先打穿当下最值钱的核心实验
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md overflow-x-auto subtle-scroll">
            {(Object.keys(TRACK_INFO) as CareerTrack[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTrack(key)}
                className={`px-3 py-1.5 text-xs font-semibold rounded whitespace-nowrap cursor-pointer transition-colors ${
                  track === key ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {TRACK_INFO[key].label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <p className="text-xs sm:text-sm text-[#475569] leading-relaxed">
            {TRACK_INFO[track].desc}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {TRACK_INFO[track].recommended.map((tid, idx) => {
              const t = TOPIC_MAP[tid];
              if (!t) return null;
              const isDone = completed.includes(tid);
              return (
                <button
                  key={tid}
                  type="button"
                  onClick={() => onSelectTopic(tid)}
                  className="text-left p-4 rounded-lg border border-[#E2E6EC] hover:border-[#1D4ED8]/50 hover:bg-[#F8FAFC] cursor-pointer transition-all group space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                    <span>0{idx + 1} · {t.readMinutes} min</span>
                    {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E]" />}
                  </div>
                  <div className="text-sm font-bold text-[#0F172A] group-hover:text-[#1D4ED8] transition-colors">
                    {t.label}
                  </div>
                  <div className="text-xs text-[#64748B] line-clamp-2 leading-snug">
                    {t.subtitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 7-Domain Full Directory with Tier & Progress Filters */}
      <section id="hub-domains" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#64748B]">全站知识地图</div>
            <h2 className="text-xl font-bold text-[#0F172A] mt-0.5">{DOMAINS.length - 1} 大能力域完整索引</h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
            {(
              [
                { id: 'all', label: '全部' },
                { id: 'quick', label: '速览入门' },
                { id: 'standard', label: '工程进阶' },
                { id: 'deep', label: '生产深挖' },
                { id: 'prod', label: '含生产五问' },
                { id: 'todo', label: '待学习' },
                { id: 'bookmarked', label: `收藏 (${bookmarks.length})` },
              ] as Array<{ id: DirFilter; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setDirFilter(f.id)}
                className={`px-2.5 py-1 rounded font-semibold cursor-pointer transition-colors ${
                  dirFilter === f.id ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {DOMAINS.filter((d) => d.id !== 'overview').map((dom) => {
            const rawItems = TOPICS.filter((t) => t.domain === dom.id);
            const items = rawItems.filter((t) => {
              const tier = TOPIC_ENRICHMENT[t.id]?.tier;
              if (dirFilter === 'todo') return !completed.includes(t.id);
              if (dirFilter === 'bookmarked') return bookmarks.includes(t.id);
              if (dirFilter === 'quick') return tier === 'quick';
              if (dirFilter === 'standard') return tier === 'standard';
              if (dirFilter === 'deep') return tier === 'deep';
              if (dirFilter === 'prod') return Boolean(PRODUCTION_GUIDES[t.id]);
              return true;
            });
            const domDone = rawItems.filter((t) => completed.includes(t.id)).length;
            return (
              <div
                key={dom.id}
                className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#0F172A]">{dom.label}</h3>
                    <span className="text-[11px] font-mono tabular-nums text-[#64748B]">
                      {domDone}/{rawItems.length}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{dom.desc}</p>
                </div>

                <div className="divide-y divide-[#F1F5F9] flex-1">
                  {items.length === 0 ? (
                    <div className="px-5 py-6 text-xs text-[#94A3B8]">
                      当前筛选下该域暂无条目
                    </div>
                  ) : (
                    items.map((item) => {
                      const isDone = completed.includes(item.id);
                      const isSaved = bookmarks.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSelectTopic(item.id)}
                          className="w-full text-left px-5 py-3 flex items-center justify-between gap-3 hover:bg-[#EFF6FF]/60 cursor-pointer transition-colors group"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[13px] font-semibold text-[#0F172A] group-hover:text-[#1D4ED8] truncate">
                                {item.label}
                              </span>
                              {isDone && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />
                              )}
                              {isSaved && (
                                <Bookmark
                                  className="w-3 h-3 text-[#B45309] shrink-0"
                                  fill="currentColor"
                                />
                              )}
                            </div>
                            <div className="text-[11px] text-[#64748B] truncate mt-0.5">
                              {item.subtitle}
                            </div>
                          </div>
                          <span className="text-[10px] font-mono text-[#64748B] shrink-0">
                            {TIER_META[TOPIC_ENRICHMENT[item.id]?.tier ?? 'standard'].label.slice(0, 2)}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
