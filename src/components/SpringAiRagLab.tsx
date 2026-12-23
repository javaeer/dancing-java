import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { FollowUpPanel } from './lab/LabKit';

interface RagChunk {
  id: string;
  source: string;
  text: string;
  // 4D illustrative semantic feature vector: [refund, latency, cache, transaction]
  vec: [number, number, number, number];
  bm25Score: Record<'refund' | 'cache', number>; // illustrative lexical match score
  rerankBoost: number; // simulated cross-encoder semantic adjustment
  tag: string;
}

const RAG_QUERIES: Array<{
  id: string;
  query: string;
  vec: [number, number, number, number];
}> = [
  {
    id: 'refund',
    query: '分布式下单扣库存失败怎么回滚退款？',
    vec: [0.9, 0.1, 0.0, 0.95],
  },
  {
    id: 'cache',
    query: '秒杀热点 Key 过期打挂 MySQL 怎么治理？',
    vec: [0.0, 0.7, 0.98, 0.1],
  },
];

const CORPUS_CHUNKS: RagChunk[] = [
  {
    id: 'C-01',
    source: 'order-runbook.md §3.2',
    text: 'Seata AT 通过 before/after undo_log 生成反向补偿 SQL，TCC 通过 Cancel 释放预留资金并校验防悬挂表。',
    vec: [0.85, 0.15, 0.05, 0.96],
    bm25Score: { refund: 8.4, cache: 1.2 },
    rerankBoost: 0.08,
    tag: '核心语义命中',
  },
  {
    id: 'C-02',
    source: 'faq-legacy.md §1.4',
    text: '系统曾记录一条「退款」关键字的旧版前端弹窗样式调整说明，不涉及后端事务逻辑。',
    vec: [0.88, 0.05, 0.0, 0.15],
    bm25Score: { refund: 9.2, cache: 0.5 },
    rerankBoost: -0.35,
    tag: '词面撞车噪音',
  },
  {
    id: 'C-03',
    source: 'redis-sop.md §2.1',
    text: '缓存击穿场景建议使用 SET NX 互斥锁单线程回源，或采用逻辑过期异步后台刷新，避免万级请求直击主库。',
    vec: [0.0, 0.72, 0.99, 0.08],
    bm25Score: { refund: 0.8, cache: 9.6 },
    rerankBoost: 0.09,
    tag: '核心语义命中',
  },
  {
    id: 'C-04',
    source: 'mq-guide.md §4.0',
    text: 'RocketMQ 半消息配合事务状态回查机制，可消除本地 DB 事务与发消息之间的双写不一致窗口。',
    vec: [0.7, 0.25, 0.1, 0.9],
    bm25Score: { refund: 6.1, cache: 1.9 },
    rerankBoost: 0.04,
    tag: '相关补充',
  },
];

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

export function SpringAiRagLab() {
  const [queryId, setQueryId] = useState<'refund' | 'cache'>('refund');
  const [enableRerank, setEnableRerank] = useState(true);
  const [enableHybridRrf, setEnableHybridRrf] = useState(true);
  const [chunkOverlap, setChunkOverlap] = useState<'0%' | '15%'>('15%');
  const [topK, setTopK] = useState(2);

  const activeQuery = RAG_QUERIES.find((q) => q.id === queryId) ?? RAG_QUERIES[0];

  const denseOrder = [...CORPUS_CHUNKS]
    .map((c) => ({ id: c.id, score: cosineSimilarity(activeQuery.vec, c.vec) }))
    .sort((a, b) => b.score - a.score);
  const bm25Order = [...CORPUS_CHUNKS]
    .map((c) => ({ id: c.id, score: c.bm25Score[queryId] }))
    .sort((a, b) => b.score - a.score);

  const RRF_K = 60;
  const scored = CORPUS_CHUNKS.map((chunk) => {
    const vectorScore = cosineSimilarity(activeQuery.vec, chunk.vec);
    const bm25 = chunk.bm25Score[queryId];
    const denseRank = denseOrder.findIndex((x) => x.id === chunk.id) + 1;
    const bm25Rank = bm25Order.findIndex((x) => x.id === chunk.id) + 1;
    const rrfScore = 1 / (RRF_K + denseRank) + 1 / (RRF_K + bm25Rank);
    const baseScore = enableHybridRrf ? rrfScore * 28 : vectorScore;
    const finalScore = enableRerank
      ? Math.max(0, Math.min(0.99, baseScore + chunk.rerankBoost))
      : baseScore;
    return { chunk, vectorScore, bm25, denseRank, bm25Rank, rrfScore, finalScore };
  }).sort((a, b) => b.finalScore - a.finalScore);

  const recalled = scored.slice(0, topK);

  return (
    <div id="spring-ai-rag" className="max-w-[1320px] mx-auto px-6 py-12 space-y-10">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v2 第三波 · 2025-2026 最快增长溢价项（Java AI 工程化）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          Spring AI / LangChain4j 与 RAG 检索增强流水线
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          企业招聘早已不是「会调个大模型 API 就行」，而是重点考察 Java 工程师能否落地
          <strong> 文档分块（Chunking）→ Embedding 向量化 → HNSW 召回 → Rerank 精排 → 引用溯源与 Token 成本可观测</strong>。
        </p>
      </section>

      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">交互式 RAG 全链路沙盘（教学示意 4 维特征向量实时计算余弦相似度）</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              切换问题与 Rerank 精排，观察噪声片段如何被过滤
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
              {RAG_QUERIES.map((q) => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setQueryId(q.id as 'refund' | 'cache')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                    queryId === q.id ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                  }`}
                >
                  {q.id === 'refund' ? '问题：交易回滚' : '问题：热点击穿'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setEnableHybridRrf((v) => !v)}
              className={`px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                enableHybridRrf
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#CBD5E1] bg-white text-[#475569]'
              }`}
            >
              BM25+向量 RRF 融合：{enableHybridRrf ? '已开启' : '纯向量'}
            </button>

            <button
              type="button"
              onClick={() => setEnableRerank((v) => !v)}
              className={`px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                enableRerank
                  ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                  : 'border-[#B45309] bg-[#FFFBEB] text-[#B45309]'
              }`}
            >
              Rerank 精排：{enableRerank ? '已开启' : '已关闭'}
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6 canvas-grid">
          {/* Controls Strip */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white border border-[#E2E6EC] rounded-md p-4 text-xs">
            <div className="space-y-1">
              <div className="text-[#64748B]">用户提问（Embedding 输入）</div>
              <div className="font-semibold text-[#0F172A]">{activeQuery.query}</div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[#64748B] whitespace-nowrap">Chunk 重叠率</span>
              <div className="flex items-center gap-1 p-0.5 bg-[#F1F5F9] rounded">
                {(['0%', '15%'] as const).map((ov) => (
                  <button
                    key={ov}
                    type="button"
                    onClick={() => setChunkOverlap(ov)}
                    className={`px-2.5 py-1 rounded font-mono cursor-pointer ${
                      chunkOverlap === ov ? 'bg-white text-[#1D4ED8] font-bold shadow-xs' : 'text-[#475569]'
                    }`}
                  >
                    {ov}
                  </button>
                ))}
              </div>
              <span className="text-[11px] text-[#64748B]">
                {chunkOverlap === '15%' ? '防止跨段语义切断' : '边界易丢上下文'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[#64748B] whitespace-nowrap">Top-K 注入上下文</span>
              <select
                value={topK}
                onChange={(e) => setTopK(Number(e.target.value))}
                className="px-2 py-1 rounded border border-[#E2E6EC] bg-white font-mono text-[#0F172A]"
              >
                {[1, 2, 3].map((k) => (
                  <option key={k} value={k}>
                    Top-{k}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Ranked Vector Results */}
          <div className="space-y-3">
            {scored.map(({ chunk, vectorScore, bm25, denseRank, bm25Rank, rrfScore, finalScore }, idx) => {
              const selected = idx < topK;
              const isNoise = chunk.rerankBoost < 0;
              return (
                <div
                  key={chunk.id}
                  className={`p-4 rounded-lg border transition-colors bg-white ${
                    selected
                      ? isNoise
                        ? 'border-[#B91C1C] bg-[#FEF2F2]/50'
                        : 'border-[#0F766E] bg-[#F0FDFA]/50'
                      : 'border-[#E2E6EC] opacity-70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[#0F172A]">#{idx + 1} · {chunk.id}</span>
                      <span className="font-mono text-[#64748B]">{chunk.source}</span>
                      <span className={`font-semibold ${isNoise ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                        {chunk.tag}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
                      <span className="text-[#64748B]">Vec #{denseRank}: {vectorScore.toFixed(2)}</span>
                      <span className="text-[#64748B]">BM25 #{bm25Rank}: {bm25.toFixed(1)}</span>
                      {enableHybridRrf && (
                        <span className="text-[#1D4ED8]">RRF: {rrfScore.toFixed(4)}</span>
                      )}
                      <span className={`font-bold ${selected ? 'text-[#0F766E]' : 'text-[#475569]'}`}>
                        终分: {finalScore.toFixed(3)}
                      </span>
                      <span className={`font-sans font-semibold ${selected ? 'text-[#1D4ED8]' : 'text-[#94A3B8]'}`}>
                        {selected ? '→ 喂给 LLM Prompt' : '未入选'}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 text-xs text-[#334155] leading-relaxed">{chunk.text}</p>
                </div>
              );
            })}
          </div>

          <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC] text-xs text-[#475569] leading-relaxed">
            <strong className="text-[#0F172A]">混合检索公式（Reciprocal Rank Fusion, k=60）：</strong>
            <span className="font-mono ml-1 text-[#1D4ED8]">RRF(d) = 1/(60 + rank_dense) + 1/(60 + rank_bm25)</span>。
            它只依赖名次而不依赖不同打分器的量纲（Cosine 在 0~1，BM25 在 0~20+），既能捕捉「语义改写」，又能精准命中错误码、订单号等精确词面！
          </div>

          {/* Assembled Prompt Preview */}
          <div className="bg-[#0F172A] rounded-lg p-5 text-xs font-mono text-[#E2E8F0] space-y-2">
            <div className="flex items-center gap-2 text-[#38BDF8] font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              Spring AI ChatClient 最终组装 Prompt（带引用约束防幻觉）
            </div>
            <div className="text-[#94A3B8]">
              System: 仅依据以下检索片段回答，若无依据直接回复「知识库未收录」，并在句末标注 source。
            </div>
            <div className="text-[#A7F3D0]">
              Context ({recalled.length} Chunks): {recalled.map((r) => `[${r.chunk.id} ${r.chunk.source}]`).join(' · ')}
            </div>
            <div className="text-white">User: {activeQuery.query}</div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
              <div className="font-semibold text-[#0F172A]">框架选型：Spring AI vs LangChain4j</div>
              <p className="text-[#475569]">Spring Boot 微服务内嵌首选 Spring AI（ChatClient / VectorStore）；复杂多步 Agent 编排偏爱 LangChain4j。</p>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
              <div className="font-semibold text-[#0F172A]">向量库索引：PgVector / Milvus / ES</div>
              <p className="text-[#475569]">中小规模优先 PostgreSQL + PgVector 减少运维栈；千万级以上采用 Milvus / HNSW 近似最近邻索引。</p>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
              <div className="font-semibold text-[#0F172A]">生产必考可观测性</div>
              <p className="text-[#475569]">监控首字延迟（TTFT）、单次提问 Token 成本、召回命中率、限流熔断与 Prompt 注入防线。</p>
            </div>
          </div>
        </div>
      </section>
      <FollowUpPanel
        items={[
          {
            q: '为什么线上 RAG 很少只用纯向量检索，而要上 BM25 + 向量 RRF？',
            intent: '考察生产级检索召回率优化',
            answer:
              '纯 Embedding 对专有名词、报错码（如 ORA-01403）、精确 SQL 表名或版本号极易漏召回；BM25 擅长精确词面匹配。用 RRF 融合两路 Top-50 再过 Cross-Encoder Rerank 精排到 Top-5，召回率和精确度通常远高于单路检索。',
          },
          {
            q: '如何避免知识库文档切分后丢失标题或主体上下文？',
            intent: '考察 Chunking 工程实践',
            answer:
              '采用「按 Markdown 标题语义切分 + 15% 重叠窗口」并在每段开头注入文档面包屑路径（如《订单手册 > 退款补偿》），或用 Parent-Child 索引（小块做向量召回，命中后把完整父段喂给大模型）。',
          },
        ]}
      />
    </div>
  );
}
