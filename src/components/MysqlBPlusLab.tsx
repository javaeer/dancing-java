import { useState } from 'react';
import { FollowUpPanel } from './lab/LabKit';

type QueryMode = 'point' | 'range' | 'secondary';

const ROW_PRESETS = [
  { label: '100 万行', rows: 1_000_000 },
  { label: '2,000 万行', rows: 20_000_000 },
  { label: '1 亿行', rows: 100_000_000 },
];

export function MysqlBPlusLab() {
  const [rows, setRows] = useState(20_000_000);
  const [mode, setMode] = useState<QueryMode>('range');
  const [matchedRows, setMatchedRows] = useState(500);
  const [useCovering, setUseCovering] = useState(false);

  // Exact InnoDB 16KB page capacity modeling:
  // B+ tree non-leaf: bigint PK (8B) + page ptr (6B) = 14B -> ~1170 fanout per 16KB page
  // Leaf page: ~1KB row -> ~16 rows per 16KB page
  const bPlusFanout = 1170;
  const leafRows = 16;
  const bPlusHeight = Math.ceil(Math.log(Math.max(rows / leafRows, 1)) / Math.log(bPlusFanout)) + 1;
  const rbTreeHeight = Math.ceil(Math.log2(rows));
  const bTreeHeight = Math.ceil(Math.log(rows) / Math.log(16));

  return (
    <div className="max-w-[1320px] mx-auto px-6">
      {/* Section 01: Disk I/O Height Calculator */}
      <section id="mysql-io" className="pt-10 pb-16 border-b border-[#E2E6EC]">
        <div className="max-w-3xl mb-8">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            01. 磁盘页（16KB）I/O 数学对比
          </div>
          <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
            MySQL InnoDB 为什么选 B+ 树而不是红黑树或 B 树？
          </h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
            数据库索引的真正瓶颈不是 CPU 比较，而是<strong>磁盘随机 I/O 次数（即树高）</strong>。
            InnoDB B+ 树让非叶子节点<strong>只存主键与页指针（14 字节）</strong>，单张 16KB 索引页能容纳约 1,170 个指针，把两千万行数据压进仅 3 层高度。
          </p>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold text-[#0F172A]">切换表数据规模（单行估算 1KB，InnoDB 页 16KB）：</span>
            <div className="flex items-center gap-1.5">
              {ROW_PRESETS.map((p) => (
                <button
                  key={p.rows}
                  type="button"
                  onClick={() => setRows(p.rows)}
                  className={`px-3 py-1.5 rounded border text-xs font-mono font-medium cursor-pointer transition-colors ${
                    rows === p.rows
                      ? 'bg-[#0F172A] border-[#0F172A] text-white'
                      : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Red-Black Tree */}
            <div className="p-4 rounded-md bg-[#FEF2F2]/60 border border-[#FCA5A5]">
              <div className="text-xs font-semibold text-[#B91C1C]">红黑树（二叉树）</div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#991B1B]">
                {rbTreeHeight} 层
              </div>
              <div className="mt-1 text-xs text-[#475569]">
                约 <strong>{rbTreeHeight} 次</strong> 随机磁盘 I/O（扇出仅 2）
              </div>
              <div className="mt-3 h-2 rounded bg-white overflow-hidden">
                <div className="h-full bg-[#B91C1C]" style={{ width: '100%' }} />
              </div>
            </div>

            {/* B-Tree */}
            <div className="p-4 rounded-md bg-[#FFFBEB]/70 border border-[#FCD34D]">
              <div className="text-xs font-semibold text-[#B45309]">B 树（非叶存整行）</div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#92400E]">
                {bTreeHeight} 层
              </div>
              <div className="mt-1 text-xs text-[#475569]">
                每页仅放 ~16 条整行数据，且无叶子链表
              </div>
              <div className="mt-3 h-2 rounded bg-white overflow-hidden">
                <div
                  className="h-full bg-[#D97706]"
                  style={{ width: `${Math.min(100, (bTreeHeight / rbTreeHeight) * 100)}%` }}
                />
              </div>
            </div>

            {/* B+ Tree */}
            <div className="p-4 rounded-md bg-[#F0FDFA] border border-[#5EEAD4]">
              <div className="text-xs font-semibold text-[#0F766E]">InnoDB B+ 树（胜出）</div>
              <div className="mt-2 text-3xl font-bold font-mono tabular-nums text-[#115E59]">
                {bPlusHeight} 层
              </div>
              <div className="mt-1 text-xs text-[#475569]">
                非叶扇出 ~1,170，顶层常驻内存，仅 <strong>1~2 次</strong> I/O
              </div>
              <div className="mt-3 h-2 rounded bg-white overflow-hidden">
                <div
                  className="h-full bg-[#0F766E]"
                  style={{ width: `${Math.max(12, (bPlusHeight / rbTreeHeight) * 100)}%` }}
                />
              </div>
            </div>
          </div>

          <p className="text-xs text-[#64748B] leading-relaxed">
            补充：为什么不用 <strong>Hash 索引</strong> 作为主索引？Hash 仅支持等值查询（<span className="font-mono text-[#0F172A]">=</span> / <span className="font-mono text-[#0F172A]">IN</span>），无法高效执行<strong>范围查询（<span className="font-mono text-[#0F172A]">BETWEEN</span> / <span className="font-mono text-[#0F172A]">&gt;</span> / <span className="font-mono text-[#0F172A]">&lt;</span>）</strong>、<strong><span className="font-mono text-[#0F172A]">ORDER BY</span> 排序</strong>与<strong>最左前缀匹配</strong>。
          </p>
        </div>
      </section>

      {/* Section 02: Interactive B+ Tree Query & Back-Table Diagram */}
      <section id="mysql-bplus" className="py-14">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div className="max-w-2xl">
            <div className="text-xs font-medium text-[#64748B] mb-2">
              02. 交互式查找路径：点查、范围扫描与回表查询
            </div>
            <h2 className="text-[clamp(1.5rem,2.4vw,2.1rem)] font-bold tracking-tight text-[#0F172A]">
              叶子双向链表与聚簇索引回表机制
            </h2>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/70 rounded-md self-start md:self-auto shrink-0 flex-wrap">
            {(
              [
                ['point', '点查 id = 37'],
                ['range', '范围查询 18 ≤ id ≤ 52'],
                ['secondary', '二级索引回表'],
              ] as Array<[QueryMode, string]>
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                  mode === m ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="p-6 canvas-grid overflow-x-auto subtle-scroll">
            <div className="min-w-[740px] flex justify-center">
              <svg width="800" height="260" viewBox="0 0 800 260" role="img" aria-label="InnoDB B+ 树三层索引查找与叶子双向链表示意图">
                {/* Root page */}
                <rect x="285" y="18" width="230" height="44" rx="6" fill="#0F172A" />
                <text x="400" y="37" textAnchor="middle" fontSize="10" fill="#93C5FD" fontFamily="IBM Plex Mono, monospace">
                  根索引页 (Page 1 · 常驻 Buffer Pool)
                </text>
                <text x="400" y="53" textAnchor="middle" fontSize="12" fontWeight="600" fill="#FFFFFF" fontFamily="IBM Plex Mono, monospace">
                  [ 10 | 30 | 50 ]
                </text>

                {/* Connectors Root -> Level 2 */}
                <line x1="340" y1="62" x2="180" y2="98" stroke={mode === 'range' ? '#1D4ED8' : '#CBD5E1'} strokeWidth={mode === 'range' ? 2.2 : 1.5} />
                <line x1="460" y1="62" x2="520" y2="98" stroke="#1D4ED8" strokeWidth="2.2" />

                {/* Level 2 Index Pages */}
                <rect x="90" y="98" width="180" height="42" rx="6" fill={mode === 'range' ? '#EFF6FF' : '#FFFFFF'} stroke={mode === 'range' ? '#1D4ED8' : '#94A3B8'} />
                <text x="180" y="124" textAnchor="middle" fontSize="11.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#0F172A">
                  [ 10 | 20 ] (指针)
                </text>

                <rect x="430" y="98" width="200" height="42" rx="6" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.5" />
                <text x="530" y="124" textAnchor="middle" fontSize="11.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace" fill="#1E3A8A">
                  [ 30 | 50 ] (指针)
                </text>

                {/* Connectors Level 2 -> Leaf pages */}
                <line x1="180" y1="140" x2="155" y2="176" stroke={mode === 'range' ? '#1D4ED8' : '#CBD5E1'} strokeWidth={mode === 'range' ? 2.2 : 1.5} />
                <line x1="490" y1="140" x2="400" y2="176" stroke="#1D4ED8" strokeWidth="2.2" />
                <line x1="575" y1="140" x2="645" y2="176" stroke={mode === 'range' ? '#0F766E' : '#CBD5E1'} strokeWidth="1.5" />

                {/* Leaf Data Pages */}
                <rect
                  x="45"
                  y="176"
                  width="210"
                  height="60"
                  rx="6"
                  fill={mode === 'range' ? '#F0FDFA' : '#FFFFFF'}
                  stroke={mode === 'range' ? '#0F766E' : '#94A3B8'}
                  strokeWidth={mode === 'range' ? 1.8 : 1}
                />
                <text x="150" y="198" textAnchor="middle" fontSize="10" fill="#64748B" fontFamily="IBM Plex Mono, monospace">
                  叶子页 A (聚簇整行数据)
                </text>
                <text x="150" y="219" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#0F172A" fontFamily="IBM Plex Mono, monospace">
                  12 · 18 · 24 · 29
                </text>

                <rect
                  x="295"
                  y="176"
                  width="210"
                  height="60"
                  rx="6"
                  fill={mode === 'point' || mode === 'range' || mode === 'secondary' ? '#EFF6FF' : '#FFFFFF'}
                  stroke={mode === 'secondary' ? '#B45309' : '#1D4ED8'}
                  strokeWidth="2"
                />
                <text x="400" y="198" textAnchor="middle" fontSize="10" fill="#1D4ED8" fontFamily="IBM Plex Mono, monospace">
                  叶子页 B (聚簇整行数据)
                </text>
                <text x="400" y="219" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#1E3A8A" fontFamily="IBM Plex Mono, monospace">
                  30 · [37] · 44 · 49
                </text>

                <rect
                  x="545"
                  y="176"
                  width="210"
                  height="60"
                  rx="6"
                  fill={mode === 'range' ? '#F0FDFA' : '#FFFFFF'}
                  stroke={mode === 'range' ? '#0F766E' : '#94A3B8'}
                  strokeWidth={mode === 'range' ? 1.8 : 1}
                />
                <text x="650" y="198" textAnchor="middle" fontSize="10" fill="#64748B" fontFamily="IBM Plex Mono, monospace">
                  叶子页 C (聚簇整行数据)
                </text>
                <text x="650" y="219" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#0F172A" fontFamily="IBM Plex Mono, monospace">
                  50 · 52 · 61 · 65
                </text>

                {/* Horizontal doubly-linked leaf pointers */}
                <line x1="255" y1="206" x2="295" y2="206" stroke={mode === 'range' ? '#0F766E' : '#94A3B8'} strokeWidth={mode === 'range' ? 2.6 : 1.5} className={mode === 'range' ? 'animate-flow-line' : ''} />
                <line x1="505" y1="206" x2="545" y2="206" stroke={mode === 'range' ? '#0F766E' : '#94A3B8'} strokeWidth={mode === 'range' ? 2.6 : 1.5} className={mode === 'range' ? 'animate-flow-line' : ''} />
                <text x="275" y="198" textAnchor="middle" fontSize="10" fill={mode === 'range' ? '#0F766E' : '#64748B'} fontWeight="700">⇄</text>
                <text x="525" y="198" textAnchor="middle" fontSize="10" fill={mode === 'range' ? '#0F766E' : '#64748B'} fontWeight="700">⇄</text>
              </svg>
            </div>
          </div>

          <div className="px-5 py-4 border-t border-[#E2E6EC] bg-[#F8FAFC] text-xs leading-relaxed text-[#334155]">
            {mode === 'point' && (
              <span>
                <strong className="text-[#1D4ED8]">点查 id = 37：</strong>
                从根页定位到 30 ≤ 37 &lt; 50 → 读取第二层索引页 → 一次命中叶子页 B 中的完整行记录（整棵树查完只需 3 层二分查找）。
              </span>
            )}
            {mode === 'range' && (
              <span>
                <strong className="text-[#0F766E]">范围查询 18 ≤ id ≤ 52：</strong>
                仅需沿树向下定位起始键 <span className="font-mono text-[#0F172A]">18</span>（叶子页 A）<strong>一次</strong>，随后顺着<strong>双向链表指针 <span className="font-mono">⇄</span></strong> 顺序扫描叶子页 A → B → C 至 <span className="font-mono text-[#0F172A]">52</span> 停止，完全不用像 B 树那样回溯遍历非叶子节点！
              </span>
            )}
            {mode === 'secondary' && (
              <span>
                <strong className="text-[#B45309]">二级索引回表：</strong>
                非聚簇索引 <span className="font-mono text-[#0F172A]">idx_name</span> 的叶子节点只存 <span className="font-mono text-[#0F172A]">name + 主键 id</span>。若执行 <span className="font-mono text-[#0F172A]">SELECT * FROM user WHERE name = 'Alice'</span>，会先查 <span className="font-mono text-[#0F172A]">idx_name</span> 拿到 <span className="font-mono text-[#0F172A]">id = 37</span>，再<strong>回表</strong>查一次上图聚簇索引拿到完整行。若只查 <span className="font-mono text-[#0F172A]">SELECT id, name</span> 则触发<strong>覆盖索引（Covering Index）</strong>，免回表！
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Section 03: Covering Index & Back-Table Cost Estimator */}
      <section className="pb-14">
        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-mono text-[#1D4ED8] font-medium">03. 旗舰深挖：覆盖索引 vs 二级索引回表成本估算</div>
              <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
                为什么匹配行数多时，优化器宁愿放弃索引走全表扫描？
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setUseCovering((v) => !v)}
              className={`px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer self-start lg:self-auto ${
                useCovering ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]' : 'border-[#B45309] bg-[#FFFBEB] text-[#B45309]'
              }`}
            >
              {useCovering ? '当前：覆盖索引 (SELECT id, name)' : '当前：需要回表 (SELECT *)'}
            </button>
          </div>
          <div className="p-6 space-y-5">
            <label className="flex flex-wrap items-center gap-3 text-xs text-[#475569]">
              <span className="whitespace-nowrap">二级索引扫描命中行数</span>
              <input
                type="range"
                min={10}
                max={20000}
                step={10}
                value={matchedRows}
                onChange={(e) => setMatchedRows(Number(e.target.value))}
                className="w-64 accent-[#1D4ED8]"
              />
              <span className="font-mono font-bold text-[#0F172A] tabular-nums">{matchedRows.toLocaleString()} 行</span>
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC]">
                <div className="text-[#64748B]">二级索引顺序扫描页数</div>
                <div className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#0F172A]">
                  {Math.max(1, Math.ceil(matchedRows / 250))} 页
                </div>
                <div className="mt-1 text-[11px] text-[#64748B]">约 250 条二级索引记录/16KB 页</div>
              </div>
              <div className={`p-4 rounded-md border ${useCovering ? 'bg-[#F0FDFA] border-[#99F6E4]' : 'bg-[#FEF2F2] border-[#FECACA]'}`}>
                <div className="text-[#64748B]">聚簇索引随机回表 I/O</div>
                <div className={`mt-1 text-2xl font-bold font-mono tabular-nums ${useCovering ? 'text-[#0F766E]' : 'text-[#B91C1C]'}`}>
                  {useCovering ? '0 次' : `~${matchedRows.toLocaleString()} 次`}
                </div>
                <div className="mt-1 text-[11px] text-[#475569]">
                  {useCovering ? '索引已包含全部查询列，直接返回' : '按主键离散跳页随机读取（可通过 MRR 排序缓解）'}
                </div>
              </div>
              <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC]">
                <div className="text-[#64748B]">优化器策略建议</div>
                <div className="mt-1 text-sm font-bold text-[#0F172A]">
                  {useCovering
                    ? '极速命中覆盖索引 (Extra: Using index)'
                    : matchedRows > 8000
                      ? '回表成本过高 → 可能退化为全表顺序扫'
                      : '走二级索引 + 回表（可开启 MRR 批量排序）'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'MySQL 主键为什么推荐自增 BIGINT 而不是随机 UUID？',
            intent: '考察 B+ 树页分裂与存储碎片',
            answer:
              '自增主键每次只在最右侧叶子页顺序追加，写放大极小；随机 UUID 会把新记录插到已有满页中间，频繁触发 16KB 页分裂（Page Split）、产生大量磁盘碎片与随机 I/O，同时 36 字节字符串主键会让所有二级索引膨胀数倍。若需分布式 ID，优先雪花算法或有序 UUIDv7。',
          },
          {
            q: 'Buffer Pool 为什么不用普通 LRU，而要设计成 Midpoint Insertion LRU？',
            intent: '考察 InnoDB 内存防污染机制',
            answer:
              '普通 LRU 遇到一次全表扫描或 mysqldump，会把热点索引页全部挤出内存！InnoDB 把 LRU 拆为 Young 区（5/8）和 Old 区（3/8），新读入的页先放 Old 区头部，只有停留超过 innodb_old_blocks_time（默认 1s）且再次被访问才晋升 Young 区。',
          },
        ]}
      />
    </div>
  );
}
