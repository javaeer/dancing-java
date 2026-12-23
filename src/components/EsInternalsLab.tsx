import { useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Search } from 'lucide-react';
import { FollowUpPanel } from './lab/LabKit';

interface DocItem {
  id: string;
  title: string;
  tokens: string[];
}

const SAMPLE_DOCS: DocItem[] = [
  { id: 'Doc 1', title: '分布式事务 Seata 与消息一致', tokens: ['分布式', '事务', 'Seata', '消息', '一致'] },
  { id: 'Doc 2', title: 'Redis 高并发缓存与分布式锁', tokens: ['Redis', '高并发', '缓存', '分布式', '锁'] },
  { id: 'Doc 3', title: 'MySQL 高并发事务与 MVCC 锁', tokens: ['MySQL', '高并发', '事务', 'MVCC', '锁'] },
];

const INVERTED_INDEX: Record<string, string[]> = {};
for (const doc of SAMPLE_DOCS) {
  for (const tok of doc.tokens) {
    if (!INVERTED_INDEX[tok]) INVERTED_INDEX[tok] = [];
    if (!INVERTED_INDEX[tok].includes(doc.id)) INVERTED_INDEX[tok].push(doc.id);
  }
}

const NRT_STEPS = [
  {
    phase: '1. 写入 Memory Buffer + 追加 Translog',
    searchable: false,
    durable: true,
    buffer: '新文档暂存在内存 Indexing Buffer（此时还搜不到）',
    fsCache: '暂无新 Segment',
    translog: '顺序追加到 Translog（防宕机丢失）',
    disk: '仅历史旧 Segment',
    note: '刚写入的文档处于缓冲态，因此搜索暂时不可见。',
  },
  {
    phase: '2. Refresh（默认每 1 秒自动执行）',
    searchable: true,
    durable: true,
    buffer: '清空缓冲，生成轻量级新 Segment',
    fsCache: '新 Segment 写入 OS PageCache（立即可打开供搜索！）',
    translog: '继续保留未 fsync 的操作日志',
    disk: '仅历史旧 Segment',
    note: '这就是 ES 被称为「准实时（NRT）」的原因：默认写入约 1 秒后才对查询可见，跳过昂贵磁盘 fsync。',
  },
  {
    phase: '3. Flush（30 分钟或 Translog 达 512MB）',
    searchable: true,
    durable: true,
    buffer: '清空缓冲',
    fsCache: '新 Segment 合并同步',
    translog: '清空并重建新 Translog',
    disk: '执行 fsync 将 Segment 与 Commit Point 永久刷入物理磁盘',
    note: 'Flush 完成后数据才真正摆脱对 Translog 故障恢复的依赖。',
  },
];

export function EsInternalsLab() {
  const [selectedTerm, setSelectedTerm] = useState<string>('分布式');
  const [nrtIdx, setNrtIdx] = useState(1);
  const [pageMode, setPageMode] = useState<'from_size' | 'search_after'>('search_after');
  const [shardCount, setShardCount] = useState(5);
  const [targetOffset, setTargetOffset] = useState(10000);

  const hitIds = INVERTED_INDEX[selectedTerm] ?? [];
  const nrt = NRT_STEPS[nrtIdx];

  const pageSize = 10;

  return (
    <div id="es-inverted" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v3 专家第一波 · 高频中间件内核（Elasticsearch）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          Elasticsearch 倒排索引、准实时（NRT）与深分页治理
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          面对海量订单、日志与商品多维检索，ES 面试的核心三连问是：
          <strong>倒排索引为什么快？为什么写入后默认 1 秒才搜到？深度翻页怎么避免把协调节点 OOM 打挂？</strong>
        </p>
      </section>

      {/* Lab 1: Inverted Index */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · FST 词典与倒排表</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              点击词项检索 Posting List，实时高亮命中文档
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {['分布式', '事务', '高并发', '缓存', '锁', 'MVCC'].map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => setSelectedTerm(term)}
                className={`px-3 py-1 rounded border text-xs font-semibold cursor-pointer transition-colors inline-flex items-center gap-1 ${
                  selectedTerm === term
                    ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'border-[#E2E6EC] bg-white text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Search className="w-3 h-3" />
                {term}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 canvas-grid">
          <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] text-xs font-mono text-[#64748B]">
              Term Dictionary (FST 索引驻留内存) → Posting List
            </div>
            <div className="divide-y divide-[#E2E6EC] text-xs">
              {Object.entries(INVERTED_INDEX).map(([term, docs]) => {
                const active = term === selectedTerm;
                return (
                  <div
                    key={term}
                    onClick={() => setSelectedTerm(term)}
                    className={`px-4 py-2 flex items-center justify-between cursor-pointer transition-colors ${
                      active ? 'bg-[#EFF6FF] font-semibold text-[#1D4ED8]' : 'hover:bg-[#F8FAFC] text-[#334155]'
                    }`}
                  >
                    <span className="font-mono">{term}</span>
                    <span className="font-mono text-[11px]">[{docs.join(', ')}]</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div className="text-xs text-[#64748B]">
              命中结果：词项 <strong className="font-mono text-[#1D4ED8]">"{selectedTerm}"</strong> 直接定位到{' '}
              <strong className="text-[#0F766E]">{hitIds.length}</strong> 条文档（无需全表扫描）
            </div>
            {SAMPLE_DOCS.map((doc) => {
              const hit = hitIds.includes(doc.id);
              return (
                <div
                  key={doc.id}
                  className={`p-4 rounded-lg border transition-colors bg-white ${
                    hit ? 'border-[#0F766E] bg-[#F0FDFA]/60' : 'border-[#E2E6EC] opacity-55'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-xs font-mono font-bold text-[#0F172A]">{doc.id}</span>
                    <span className={`text-[11px] font-semibold ${hit ? 'text-[#0F766E]' : 'text-[#94A3B8]'}`}>
                      {hit ? '✓ 命中返回' : '未命中'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[#0F172A] mt-1">{doc.title}</div>
                  <div className="text-[11px] font-mono text-[#64748B] mt-1">
                    分词：{doc.tokens.join(' / ')}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Lab 2: Refresh / Translog / Flush */}
      <section id="es-nrt" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · 准实时写入链路</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              Refresh / Translog / Flush 生命周期
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNrtIdx((i) => Math.max(0, i - 1))}
              disabled={nrtIdx === 0}
              className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
              aria-label="上一步"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-mono tabular-nums text-[#475569] px-1">
              {nrtIdx + 1} / {NRT_STEPS.length}
            </span>
            <button
              type="button"
              onClick={() => setNrtIdx((i) => Math.min(NRT_STEPS.length - 1, i + 1))}
              disabled={nrtIdx === NRT_STEPS.length - 1}
              className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
              aria-label="下一步"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setNrtIdx(0)}
              className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
              aria-label="重置"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC] space-y-1">
              <div className="font-mono font-semibold text-[#64748B]">Indexing Buffer</div>
              <div className="text-[#0F172A]">{nrt.buffer}</div>
            </div>
            <div className={`p-4 border rounded-md space-y-1 ${nrt.searchable ? 'border-[#0F766E] bg-[#F0FDFA]' : 'border-[#E2E6EC] bg-[#F8FAFC]'}`}>
              <div className="font-mono font-semibold text-[#0F766E]">OS FileSystem Cache</div>
              <div className="text-[#0F172A]">{nrt.fsCache}</div>
            </div>
            <div className="p-4 border border-[#1D4ED8]/40 rounded-md bg-[#EFF6FF]/60 space-y-1">
              <div className="font-mono font-semibold text-[#1D4ED8]">Translog (WAL)</div>
              <div className="text-[#0F172A]">{nrt.translog}</div>
            </div>
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC] space-y-1">
              <div className="font-mono font-semibold text-[#0F172A]">物理磁盘 Segment</div>
              <div className="text-[#0F172A]">{nrt.disk}</div>
            </div>
          </div>

          <div className="p-4 rounded-md border border-[#E2E6EC] bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <div className="font-bold text-[#0F172A]">{nrt.phase}</div>
              <div className="text-[#475569] mt-0.5">{nrt.note}</div>
            </div>
            <div className="shrink-0 font-mono font-semibold">
              <span className={nrt.searchable ? 'text-[#0F766E]' : 'text-[#B91C1C]'}>
                {nrt.searchable ? '● 当前可搜索' : '○ 暂不可搜索'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Lab 3: Deep Pagination */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 03 · 分布式深分页开销</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              查询第 10,000 条之后的 10 条数据（{shardCount} 个分片）
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            <button
              type="button"
              onClick={() => setPageMode('from_size')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                pageMode === 'from_size' ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              from + size（禁止深翻）
            </button>
            <button
              type="button"
              onClick={() => setPageMode('search_after')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                pageMode === 'search_after' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'
              }`}
            >
              search_after + PIT（推荐）
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">主分片数量（Primary Shards）</span>
                <span className="font-mono font-bold text-[#1D4ED8]">{shardCount} 分片</span>
              </div>
              <input type="range" min={1} max={20} value={shardCount} onChange={(e) => setShardCount(Number(e.target.value))} className="w-full accent-[#1D4ED8]" />
            </label>
            <label className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">目标偏移量（from）</span>
                <span className="font-mono font-bold text-[#B45309]">{targetOffset.toLocaleString()}</span>
              </div>
              <input type="range" min={1000} max={100000} step={1000} value={targetOffset} onChange={(e) => setTargetOffset(Number(e.target.value))} className="w-full accent-[#B45309]" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC]">
              <div className="text-[#64748B]">单个分片返回文档数</div>
              <div className={`mt-1 text-2xl font-bold font-mono tabular-nums ${pageMode === 'search_after' ? 'text-[#0F766E]' : 'text-[#B91C1C]'}`}>
                {pageMode === 'search_after' ? `${pageSize} 条` : `${(targetOffset + pageSize).toLocaleString()} 条`}
              </div>
            </div>
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC]">
              <div className="text-[#64748B]">协调节点汇总排序总量</div>
              <div className={`mt-1 text-2xl font-bold font-mono tabular-nums ${pageMode === 'search_after' ? 'text-[#0F766E]' : 'text-[#B91C1C]'}`}>
                {pageMode === 'search_after'
                  ? `${shardCount * pageSize} 条`
                  : `${(shardCount * (targetOffset + pageSize)).toLocaleString()} 条`}
              </div>
            </div>
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC]">
              <div className="text-[#64748B]">核心机制差异</div>
              <div className="mt-1 text-[#334155] leading-relaxed">
                {pageMode === 'search_after'
                  ? '携带上一页末尾排序键（如 [timestamp, _id]）+ PIT 快照，复杂度稳定 O(size)。'
                  : `默认值 index.max_result_window=10000；当前 ${shardCount * (targetOffset + pageSize) > 100000 ? '已严重超标，极易把协调节点 Heap OOM 打爆！' : '随偏移线性暴涨。'}`}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-mono text-[#64748B]">
              <span>协调节点堆内存排序压力</span>
              <span>{pageMode === 'search_after' ? '恒定 <1%' : `${Math.min(100, Math.round((shardCount * (targetOffset + pageSize)) / 20000))}%`}</span>
            </div>
            <div className="h-3 rounded-full bg-[#F1F5F9] overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${pageMode === 'search_after' ? 'bg-[#0F766E]' : 'bg-[#B91C1C]'}`}
                style={{ width: pageMode === 'search_after' ? '2%' : `${Math.min(100, Math.max(4, Math.round((shardCount * (targetOffset + pageSize)) / 20000)))}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'ES 主分片数一旦建好为什么不能直接改？多租户场景怎么用 routing？',
            intent: '考察分片路由与容量规划',
            answer:
              '文档落盘遵循 hash(_routing) % number_of_primary_shards。改分片数会导致历史文档定位全部错乱，只能新建索引 + _reindex。多租户可指定 routing=tenantId 让同租户写入同一分片，查询时只打 1 个分片大幅降低扇出开销（前提是防大租户热点）。',
          },
          {
            q: 'ES 写入 QPS 突然打满 CPU 和磁盘 IO，优先调哪几个参数？',
            intent: '考察线上写入优化',
            answer:
              '① refresh_interval 从 1s 调大到 30s（或批量导数时设为 -1）；② translog.durability 按容忍度改 async；③ 客户端用 Bulk 批处理（每批 5–15MB）替代逐条写入。',
          },
        ]}
      />
    </div>
  );
}
