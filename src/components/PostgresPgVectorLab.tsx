import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero, StepController, useAutoStep } from './lab/LabKit';

interface PgTuple {
  ctid: string;
  xmin: number;
  xmax: number | null;
  val: string;
  dead: boolean;
}

const HNSW_STEPS = [
  { layer: 'Layer 2 (高速稀疏层)', visited: ['N0', 'N7'], desc: '从顶层入口节点 N0 贪心跳转，利用长距离边迅速逼近目标查询向量 q。' },
  { layer: 'Layer 1 (中距导航层)', visited: ['N7', 'N11', 'N14'], desc: '在 N7 处下落到 Layer 1，进一步缩小邻近候选半径，避免全局暴力扫描。' },
  { layer: 'Layer 0 (全量密集层)', visited: ['N14', 'N15', 'N16'], desc: '在底层按 ef_search 候选队列精细搜索，返回 Top-K 最相似向量（通常毫秒级、95%+ 召回率）。' },
];

export function PostgresPgVectorLab() {
  const [tuples, setTuples] = useState<PgTuple[]>([
    { ctid: '(0,1)', xmin: 100, xmax: null, val: 'balance=100', dead: false },
  ]);
  const [txId, setTxId] = useState(101);
  const [autovacuumMsg, setAutovacuumMsg] = useState('每次 UPDATE 在 PG 堆表内都会追加新元组，旧元组标记 xmax 成为“死元组”。');
  const pager = useAutoStep(HNSW_STEPS.length, 2100);
  const hstep = HNSW_STEPS[pager.step];

  const doUpdate = () => {
    const nextTx = txId;
    setTxId((v) => v + 1);
    setTuples((prev) => {
      const updated = prev.map((t) => (t.xmax === null ? { ...t, xmax: nextTx, dead: true } : t));
      const slot = prev.length + 1;
      updated.push({
        ctid: `(0,${slot})`,
        xmin: nextTx,
        xmax: null,
        val: `balance=${100 + slot * 50}`,
        dead: false,
      });
      return updated;
    });
    setAutovacuumMsg(`tx=${nextTx} 执行 UPDATE：旧元组并未原地覆盖，而是追加新物理行 (0,${tuples.length + 1})，表体积悄然膨胀！`);
  };

  const doVacuum = () => {
    const alive = tuples.filter((t) => !t.dead);
    const removed = tuples.length - alive.length;
    setTuples(alive);
    setAutovacuumMsg(
      removed > 0
        ? `VACUUM 回收了 ${removed} 个死元组槽位供后续写入复用（注意：普通 VACUUM 不把磁盘空间立刻还给 OS，VACUUM FULL 才会锁表重写文件）。`
        : '当前没有死元组需要回收。'
    );
  };

  const deadCount = tuples.filter((t) => t.dead).length;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="pg-mvcc"
        eyebrow="v4 市场硬缺口补齐 · 全球第 1 关系型数据库"
        title="PostgreSQL MVCC 堆元组/VACUUM 与 pgvector HNSW 索引"
        description={
          <>
            Stack Overflow 2025 显示 <strong className="text-[#0F172A]">PostgreSQL（58.2%）已远超 MySQL（39.6%）</strong>，
            并凭借 <span className="font-mono text-[#0F766E]">pgvector</span> 成为 AI + Java 复合岗标配。亲手对比 PG 追加写与 MySQL Undo Log 的本质差异，并走通 HNSW 多层跳图检索。
          </>
        }
      />

      {/* Lab 1: PG MVCC vs MySQL Undo */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#0F766E] font-medium">实验 01 · PG 堆表（Heap）Append-Only MVCC 模拟</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              连续点击 UPDATE 制造死元组膨胀，再运行 VACUUM 回收
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={doUpdate}
              disabled={tuples.length >= 8}
              className="px-3.5 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold cursor-pointer disabled:opacity-40"
            >
              执行 UPDATE
            </button>
            <button
              type="button"
              onClick={doVacuum}
              className="px-3.5 py-1.5 rounded border border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-semibold cursor-pointer"
            >
              触发 VACUUM
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-white border border-[#E2E6EC] rounded-lg p-4 overflow-x-auto subtle-scroll">
              <div className="text-[11px] font-mono text-[#64748B] mb-2">
                Heap Data Page #0（当前 {tuples.length} 行，其中死元组 {deadCount} 行）
              </div>
              <table className="w-full min-w-[440px] text-xs font-mono text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E6EC] text-[#64748B]">
                    <th className="py-2 pr-3">ctid</th>
                    <th className="py-2 px-3">xmin</th>
                    <th className="py-2 px-3">xmax</th>
                    <th className="py-2 px-3">数据</th>
                    <th className="py-2 pl-3">状态</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {tuples.map((t) => (
                    <tr key={t.ctid} className={t.dead ? 'bg-[#FEF2F2]/60 text-[#991B1B]' : 'bg-[#F0FDFA]/50 text-[#0F766E]'}>
                      <td className="py-2 pr-3 font-bold">{t.ctid}</td>
                      <td className="py-2 px-3">{t.xmin}</td>
                      <td className="py-2 px-3">{t.xmax ?? 'NULL'}</td>
                      <td className="py-2 px-3">{t.val}</td>
                      <td className="py-2 pl-3 font-semibold">{t.dead ? 'Dead Tuple' : 'Live'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="lg:col-span-4 bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-2.5 text-xs">
              <div className="font-bold text-[#0F172A]">vs MySQL InnoDB 关键差异</div>
              <ul className="space-y-2 text-[#475569] leading-relaxed">
                <li><strong className="text-[#0F172A]">存哪儿：</strong>InnoDB 原地改行、旧版进 Undo Log；PG 新旧版全在主堆表。</li>
                <li><strong className="text-[#0F172A]">读放大：</strong>PG 频繁 UPDATE 必须靠 Autovacuum 清理死元组，否则表与索引膨胀且长事务会阻塞回收。</li>
                <li><strong className="text-[#0F172A]">回滚：</strong>PG 事务回滚瞬间完成（无需像 InnoDB 逆向回放 Undo）。</li>
                <li><strong className="text-[#0F172A]">HOT 优化：</strong>新旧元组若在同一页且未改索引列，PG 可免去追加二级索引项。</li>
              </ul>
            </div>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-3.5 text-xs text-[#334155]">
            {autovacuumMsg}
          </div>
        </div>
      </section>

      {/* Lab 2: pgvector HNSW */}
      <section id="pg-hnsw" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · pgvector HNSW 多层近似最近邻图检索</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{hstep.layer}</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-4 canvas-grid">
          <div className="overflow-x-auto subtle-scroll bg-white border border-[#E2E6EC] rounded-lg p-4">
            <svg viewBox="0 0 680 210" className="w-full min-w-[520px] h-auto block" role="img" aria-label="HNSW三层向量跳跃搜索示意图">
              {[
                { y: 38, label: 'Layer 2', active: pager.step === 0, nodes: [{ id: 'N0', x: 140 }, { id: 'N7', x: 430 }] },
                { y: 105, label: 'Layer 1', active: pager.step === 1, nodes: [{ id: 'N0', x: 140 }, { id: 'N4', x: 260 }, { id: 'N7', x: 430 }, { id: 'N11', x: 520 }, { id: 'N14', x: 600 }] },
                { y: 172, label: 'Layer 0', active: pager.step === 2, nodes: [{ id: 'N0', x: 140 }, { id: 'N2', x: 200 }, { id: 'N4', x: 260 }, { id: 'N7', x: 430 }, { id: 'N11', x: 520 }, { id: 'N14', x: 600 }, { id: 'N15', x: 640 }] },
              ].map((layer) => (
                <g key={layer.label}>
                  <rect
                    x="14"
                    y={layer.y - 20}
                    width="652"
                    height="40"
                    rx="6"
                    fill={layer.active ? '#EFF6FF' : '#F8FAFC'}
                    stroke={layer.active ? '#1D4ED8' : '#E2E6EC'}
                  />
                  <text x="28" y={layer.y + 4} className="fill-[#64748B] text-[11px] font-mono font-bold">
                    {layer.label}
                  </text>
                  {layer.nodes.map((n, i) => {
                    const hit = hstep.visited.includes(n.id);
                    const next = layer.nodes[i + 1];
                    return (
                      <g key={n.id}>
                        {next && (
                          <line x1={n.x} y1={layer.y} x2={next.x} y2={layer.y} stroke={hit ? '#1D4ED8' : '#CBD5E1'} strokeWidth={hit ? 2 : 1} />
                        )}
                        <circle cx={n.x} cy={layer.y} r={hit ? 12 : 9} fill={hit ? '#1D4ED8' : '#FFFFFF'} stroke={hit ? '#1E40AF' : '#94A3B8'} strokeWidth="1.5" />
                        <text x={n.x} y={layer.y + 3} textAnchor="middle" className={`text-[9px] font-mono font-bold ${hit ? 'fill-white' : 'fill-[#334155]'}`}>
                          {n.id}
                        </text>
                      </g>
                    );
                  })}
                </g>
              ))}
            </svg>
          </div>
          <p className="text-xs sm:text-[13px] text-[#334155] leading-relaxed">{hstep.desc}</p>
        </div>

        <StepController
          step={pager.step}
          total={HNSW_STEPS.length}
          label={hstep.layer}
          isPlaying={pager.isPlaying}
          onPrev={pager.prev}
          onNext={pager.next}
          onTogglePlay={pager.togglePlay}
          onReset={pager.reset}
        />
      </section>

      <CodeSnippet
        title="PostgreSQL + pgvector 创建 HNSW 向量索引与混合查询"
        lang="SQL"
        code={`CREATE EXTENSION IF NOT EXISTS vector;
CREATE TABLE docs (
  id bigserial PRIMARY KEY,
  tenant_id bigint NOT NULL,
  content text,
  embedding vector(1536)
);
-- HNSW 索引：召回率高、查询快，但构建耗时与内存开销较高
CREATE INDEX ON docs USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- 结合结构化字段（租户隔离）与余弦相似度 Top-5
SELECT id, content, 1 - (embedding <=> $1) AS score
FROM docs WHERE tenant_id = 42
ORDER BY embedding <=> $1 LIMIT 5;`}
        note="提示：带有高选择性 WHERE 过滤（如按租户筛选）时，pgvector 0.8+ 支持 iterative scan 避免“先拿 Top-K 再过滤导致结果不足”。"
      />

      <FollowUpPanel
        items={[
          {
            q: 'PG 中一个长事务没提交，为什么会导致全库 Autovacuum 失效与表膨胀？',
            intent: '考察 PostgreSQL 生产经典故障',
            answer:
              '只要存在活跃老事务，比它启动时间晚产生的死元组就可能仍对该事务可见，Autovacuum 不敢清除它们；更严重的是如果发生 XID 耗尽（Transaction ID Wraparound），PG 甚至会强制停止写入保护数据。必须监控 idle in transaction 与最老事务时长。',
          },
          {
            q: 'pgvector 里 IVFFlat 和 HNSW 索引怎么选型？',
            intent: '考察 RAG 向量检索落地经验',
            answer:
              'IVFFlat 内存省、构建快，但需先有代表性数据做聚类（centroids），动态增删数据后召回率会下降；HNSW 无需训练阶段、召回率和 QPS 明显更高，缺点是内存占用大、构建慢，适合线上高要求 RAG 检索。',
          },
        ]}
      />
    </div>
  );
}
