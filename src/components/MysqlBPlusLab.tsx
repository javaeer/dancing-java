import { useState } from 'react';

type QueryMode = 'point' | 'range' | 'secondary';

const ROW_PRESETS = [
  { label: '100 万行', rows: 1_000_000 },
  { label: '2,000 万行', rows: 20_000_000 },
  { label: '1 亿行', rows: 100_000_000 },
];

export function MysqlBPlusLab() {
  const [rows, setRows] = useState(20_000_000);
  const [mode, setMode] = useState<QueryMode>('range');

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
    </div>
  );
}
