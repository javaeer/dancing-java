import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Database, Sparkles } from 'lucide-react';
import { CodeSnippet, FollowUpPanel } from './lab/LabKit';

interface SqlCase {
  id: string;
  title: string;
  tag: string;
  sql: string;
  badExplain: {
    type: string;
    key: string;
    rows: string;
    filtered: string;
    extra: string;
    latency: string;
    diagnosis: string;
  };
  goodSql: string;
  goodExplain: {
    type: string;
    key: string;
    rows: string;
    filtered: string;
    extra: string;
    latency: string;
    fixNote: string;
  };
}

const SQL_CASES: SqlCase[] = [
  {
    id: 'func_on_col',
    title: '索引列套函数导致索引失效',
    tag: '最常见线上事故',
    sql: `SELECT id, order_no, amount\nFROM orders\nWHERE DATE(created_at) = '2026-10-01';`,
    badExplain: {
      type: 'ALL',
      key: 'NULL',
      rows: '12,480,000',
      filtered: '10.00',
      extra: 'Using where',
      latency: '4,820 ms',
      diagnosis: '对索引列 created_at 施加 DATE() 函数后，B+ 树无法按原始有序键做二分查找，直接退化为 1248 万行全表扫描！',
    },
    goodSql: `SELECT id, order_no, amount\nFROM orders\nWHERE created_at >= '2026-10-01 00:00:00'\n  AND created_at <  '2026-10-02 00:00:00';`,
    goodExplain: {
      type: 'range',
      key: 'idx_created_at',
      rows: '38,400',
      filtered: '100.00',
      extra: 'Using index condition',
      latency: '22 ms',
      fixNote: '改为左闭右开范围条件，保持索引列裸露，立即恢复 B+ 树 range 范围扫描（性能提升 ~219x）。',
    },
  },
  {
    id: 'implicit_cast',
    title: '隐式类型转换（VARCHAR 传数字）',
    tag: '极易忽略陷阱',
    sql: `-- user_phone 列为 VARCHAR(20)\nSELECT id, nickname, status\nFROM user_account\nWHERE user_phone = 13800138000;`,
    badExplain: {
      type: 'ALL',
      key: 'NULL',
      rows: '8,620,000',
      filtered: '10.00',
      extra: 'Using where',
      latency: '3,150 ms',
      diagnosis: 'MySQL 比较规则会把字符串列转成浮点数 CAST(user_phone AS DOUBLE) = 13800138000，等价于对索引列套函数，索引彻底失效！',
    },
    goodSql: `SELECT id, nickname, status\nFROM user_account\nWHERE user_phone = '13800138000';`,
    goodExplain: {
      type: 'ref',
      key: 'idx_user_phone',
      rows: '1',
      filtered: '100.00',
      extra: 'NULL',
      latency: '0.4 ms',
      fixNote: '给参数加单引号匹配 VARCHAR 类型，瞬间命中二级索引等值 ref 查找，仅扫描 1 行。',
    },
  },
  {
    id: 'deep_page',
    title: '深分页 OFFSET 1000000 拖垮主库',
    tag: '大表分页必考',
    sql: `SELECT id, user_id, total_fee, status\nFROM orders\nWHERE merchant_id = 88\nORDER BY created_at DESC\nLIMIT 1000000, 20;`,
    badExplain: {
      type: 'ref',
      key: 'idx_merchant_created',
      rows: '1,000,020',
      filtered: '100.00',
      extra: 'Using index condition',
      latency: '2,640 ms',
      diagnosis: 'MySQL 会先扫描并回表 1,000,020 条完整记录，再粗暴丢弃前 100 万条，产生百万次无意义随机回表 I/O！',
    },
    goodSql: `-- 方案 A：延迟关联（子查询先走覆盖索引）\nSELECT o.id, o.user_id, o.total_fee, o.status\nFROM orders o\nJOIN (\n  SELECT id FROM orders\n  WHERE merchant_id = 88\n  ORDER BY created_at DESC LIMIT 1000000, 20\n) t ON o.id = t.id;\n-- 方案 B（最优）：游标分页 WHERE (created_at, id) < (?, ?) LIMIT 20`,
    goodExplain: {
      type: 'ref + eq_ref',
      key: 'idx_merchant_created',
      rows: '20 (回表)',
      filtered: '100.00',
      extra: 'Using index (子查询零回表)',
      latency: '14 ms / 游标 0.8 ms',
      fixNote: '延迟关联把百万次随机回表压减到仅 20 次；若业务允许禁止跳页，游标翻页可实现恒定 O(log n) 延迟。',
    },
  },
  {
    id: 'filesort',
    title: 'ORDER BY 与联合索引不符触发 Filesort',
    tag: '联合索引核心',
    sql: `-- 联合索引: idx_m_s_c (merchant_id, status, created_at)\nSELECT id, order_no FROM orders\nWHERE merchant_id = 88 AND status IN (1, 2)\nORDER BY created_at DESC LIMIT 20;`,
    badExplain: {
      type: 'range',
      key: 'idx_m_s_c',
      rows: '145,000',
      filtered: '100.00',
      extra: 'Using index condition; Using filesort',
      latency: '410 ms',
      diagnosis: 'IN (1,2) 把 status 变成多范围条件，跨多个 status 值时 created_at 整体无序，被迫额外开辟 sort_buffer 做全量 Filesort 排序。',
    },
    goodSql: `-- 拆成两路等值 UNION ALL 或把范围列后置\n(SELECT id, order_no, created_at FROM orders\n WHERE merchant_id=88 AND status=1 ORDER BY created_at DESC LIMIT 20)\nUNION ALL\n(SELECT id, order_no, created_at FROM orders\n WHERE merchant_id=88 AND status=2 ORDER BY created_at DESC LIMIT 20)\nORDER BY created_at DESC LIMIT 20;`,
    goodExplain: {
      type: 'ref (×2)',
      key: 'idx_m_s_c',
      rows: '40',
      filtered: '100.00',
      extra: 'Using index (仅合并 40 行)',
      latency: '1.8 ms',
      fixNote: '每路均保持等值前缀，直接沿索引倒序读出各 20 条再内存归并，彻底消除 14.5 万行 Filesort！',
    },
  },
];

const ACCESS_TYPES = [
  { name: 'system / const', score: 100, note: '主键/唯一索引等值命中最多 1 行', color: '#0F766E' },
  { name: 'eq_ref', score: 90, note: 'JOIN 中按主键/唯一索引精准关联 1 行', color: '#0F766E' },
  { name: 'ref', score: 78, note: '非唯一二级索引等值匹配', color: '#1D4ED8' },
  { name: 'range', score: 62, note: 'BETWEEN / > / < / IN 范围扫描', color: '#2563EB' },
  { name: 'index', score: 34, note: '遍历整棵二级索引树（仅略好于全表）', color: '#D97706' },
  { name: 'ALL', score: 10, note: '全表顺序扫描（生产大表高危红线！）', color: '#B91C1C' },
];

export function MysqlExplainLab() {
  const [activeId, setActiveId] = useState(SQL_CASES[0].id);
  const [optimized, setOptimized] = useState(false);
  const [icpEnabled, setIcpEnabled] = useState(true);
  const [showFilesort, setShowFilesort] = useState(false);

  const current = SQL_CASES.find((c) => c.id === activeId) ?? SQL_CASES[0];
  const ex = optimized ? current.goodExplain : current.badExplain;

  return (
    <div id="explain-sandbox" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v7 真实生产 · 数据库执行计划与慢 SQL 调优实战
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          MySQL EXPLAIN 执行计划诊断与慢 SQL 重写沙盘
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          背完 B+ 树结构只是入场券，真实面试与线上值班一定会甩给你一条慢 SQL 与 <code className="font-mono text-[#0F172A]">EXPLAIN</code> 输出，要求你一眼定位
          <strong> type 退化、隐式转换、Using filesort、索引下推（ICP）与深分页回表爆炸</strong>。
        </p>
      </section>

      {/* Lab 1: Interactive EXPLAIN Sandbox */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 4 大生产高频慢 SQL 对比调优</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">切换典型慢查案例，一键对比改写前后 EXPLAIN 指标</h2>
          </div>
          <button
            type="button"
            onClick={() => setOptimized((v) => !v)}
            className={`px-3.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer transition-colors self-start lg:self-auto ${
              optimized
                ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                : 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            {optimized ? '当前视图：优化后（点击回看慢 SQL）' : '当前视图：慢 SQL 现场（一键应用调优）'}
          </button>
        </div>

        <div className="p-6 space-y-5 canvas-grid">
          <div className="flex flex-wrap gap-2">
            {SQL_CASES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setActiveId(c.id);
                  setOptimized(false);
                }}
                className={`px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                  activeId === c.id
                    ? 'bg-[#0F172A] border-[#0F172A] text-white'
                    : 'bg-white border-[#CBD5E1] text-[#334155] hover:border-[#94A3B8]'
                }`}
              >
                {c.title}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <CodeSnippet
              title={optimized ? `改写后 SQL · ${current.tag}` : `原始慢 SQL · ${current.tag}`}
              lang="sql"
              code={optimized ? current.goodSql : current.sql}
            />

            <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono font-bold text-[#0F172A] flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-[#1D4ED8]" />
                  EXPLAIN 执行计划关键字段
                </span>
                <span
                  className={`font-mono text-sm font-bold tabular-nums ${
                    optimized ? 'text-[#0F766E]' : 'text-[#B91C1C]'
                  }`}
                >
                  耗时 {ex.latency}
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs font-mono border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E6EC]">
                      <th className="py-2 px-2 text-left">type</th>
                      <th className="py-2 px-2 text-left">key</th>
                      <th className="py-2 px-2 text-left">rows</th>
                      <th className="py-2 px-2 text-left">filtered</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-[#F1F5F9]">
                      <td className={`py-2.5 px-2 font-bold ${optimized ? 'text-[#0F766E]' : 'text-[#B91C1C]'}`}>
                        {ex.type}
                      </td>
                      <td className="py-2.5 px-2 text-[#0F172A]">{ex.key}</td>
                      <td className="py-2.5 px-2 text-[#0F172A] tabular-nums">{ex.rows}</td>
                      <td className="py-2.5 px-2 text-[#475569] tabular-nums">{ex.filtered}%</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="text-xs font-mono px-3 py-2 rounded bg-[#F8FAFC] border border-[#E2E6EC] text-[#334155]">
                Extra: <span className={`font-bold ${optimized ? 'text-[#0F766E]' : 'text-[#B45309]'}`}>{ex.extra}</span>
              </div>

              <div
                className={`p-3.5 rounded-md border text-xs leading-relaxed flex items-start gap-2 ${
                  optimized
                    ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                }`}
              >
                {optimized ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E]" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
                )}
                <span>{optimized ? current.goodExplain.fixNote : current.badExplain.diagnosis}</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: ICP & Access Type Ladder */}
      <section id="explain-icp" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · 索引下推（Index Condition Pushdown）</div>
              <h2 className="text-base font-bold text-[#0F172A] mt-0.5">联合索引 (name, age) 查 name LIKE '张%' AND age = 28</h2>
            </div>
            <button
              type="button"
              onClick={() => setIcpEnabled((v) => !v)}
              className={`px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                icpEnabled ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]' : 'border-[#B45309] bg-[#FFFBEB] text-[#B45309]'
              }`}
            >
              ICP：{icpEnabled ? '开启 (默认)' : '关闭'}
            </button>
          </div>

          <svg viewBox="0 0 460 150" className="w-full block border border-[#E2E6EC] rounded-md bg-[#FCFDFF]" role="img" aria-label="MySQL 索引下推对比图">
            <rect x="14" y="20" width="170" height="106" rx="8" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.5" />
            <text x="99" y="42" textAnchor="middle" fontSize="11" fontWeight="700" fill="#1D4ED8">InnoDB 存储引擎层</text>
            <text x="99" y="64" textAnchor="middle" fontSize="10" fill="#334155">二级索引命中 1,000 个「张*」</text>
            <rect x="28" y="76" width="142" height="36" rx="5" fill={icpEnabled ? '#DCFCE7' : '#FEE2E2'} stroke={icpEnabled ? '#0F766E' : '#B91C1C'} />
            <text x="99" y="92" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={icpEnabled ? '#166534' : '#991B1B'}>
              {icpEnabled ? '直接过滤 age = 28 ✓' : '不做 age 过滤，全部回表!'}
            </text>
            <text x="99" y="106" textAnchor="middle" fontSize="9" fill="#475569">
              {icpEnabled ? '仅剩 42 条需要回表' : '回表次数 = 1,000 次'}
            </text>

            <line x1="184" y1="73" x2="266" y2="73" stroke={icpEnabled ? '#0F766E' : '#B91C1C'} strokeWidth={icpEnabled ? 2 : 3.5} />
            <text x="225" y="64" textAnchor="middle" fontSize="10" fontWeight="700" fill={icpEnabled ? '#0F766E' : '#B91C1C'}>
              {icpEnabled ? '42 行回表' : '1,000 行回表'}
            </text>

            <rect x="266" y="20" width="180" height="106" rx="8" fill="#FFFFFF" stroke="#94A3B8" strokeWidth="1.5" />
            <text x="356" y="42" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">MySQL Server 层</text>
            <text x="356" y="70" textAnchor="middle" fontSize="10" fill="#475569">
              {icpEnabled ? '接收已筛选的 42 行完整记录' : '丢弃 958 行不满足 age=28 的记录'}
            </text>
            <text x="356" y="98" textAnchor="middle" fontSize="10" fontWeight="700" fill={icpEnabled ? '#0F766E' : '#B91C1C'}>
              {icpEnabled ? '回表 I/O 下降 95.8%' : '极大浪费聚簇索引随机读'}
            </text>
          </svg>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-mono text-[#1D4ED8] font-medium">EXPLAIN type 性能天梯（从最优到高危）</div>
              <h2 className="text-base font-bold text-[#0F172A] mt-0.5">评审上线 SQL 时，大表禁止出现 index / ALL</h2>
            </div>
            <button
              type="button"
              onClick={() => setShowFilesort((v) => !v)}
              className="px-2.5 py-1 rounded border border-[#CBD5E1] text-[11px] font-medium text-[#334155] cursor-pointer hover:bg-[#F8FAFC]"
            >
              {showFilesort ? '隐藏 Extra 速查' : 'Extra 红灯速查'}
            </button>
          </div>

          {showFilesort ? (
            <div className="space-y-2.5 text-xs">
              <div className="p-3 rounded bg-[#F0FDFA] border border-[#99F6E4] text-[#115E59]">
                <strong>Using index：</strong> 覆盖索引，零回表（绿灯最优）。
              </div>
              <div className="p-3 rounded bg-[#EFF6FF] border border-[#93C5FD] text-[#1E3A8A]">
                <strong>Using index condition：</strong> 触发 ICP 索引下推，减少回表（正常优化）。
              </div>
              <div className="p-3 rounded bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E]">
                <strong>Using filesort：</strong> 无法复用索引有序性，被迫用内存/磁盘临时文件排序（黄灯警戒）。
              </div>
              <div className="p-3 rounded bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]">
                <strong>Using temporary：</strong> GROUP BY / DISTINCT 触发内部临时表，极易把内存打满或落盘（红灯高危）。
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              {ACCESS_TYPES.map((t) => (
                <div key={t.name} className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-[#0F172A]">{t.name}</span>
                    <span className="text-[#64748B] truncate">{t.note}</span>
                  </div>
                  <div className="h-2 rounded bg-[#F1F5F9] overflow-hidden">
                    <div className="h-full rounded transition-all" style={{ width: `${t.score}%`, backgroundColor: t.color }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="text-[11px] text-[#64748B] flex items-center gap-1.5 pt-1">
            <Sparkles className="w-3.5 h-3.5 text-[#1D4ED8] shrink-0" />
            MySQL 8.0 可直接执行 <code className="font-mono text-[#0F172A]">EXPLAIN ANALYZE</code> 查看真实执行耗时与实际返回行数（对比优化器估算误差）。
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'EXPLAIN 里有索引且 rows 也不大，为什么线上 SQL 还是突然抖动到 2 秒？',
            intent: '考察统计信息失真、锁等待与 Buffer Pool',
            answer:
              '常见四大原因：① 优化器统计信息陈旧选错索引（需 ANALYZE TABLE 或 FORCE INDEX）；② 行锁/间隙锁等待（查 performance_schema.data_lock_waits）；③ Buffer Pool 冷数据淘汰导致磁盘随机读毛刺；④ Undo Log 链表过长（长事务未提交导致 MVCC 读旧版本回溯成千上万次）。',
          },
          {
            q: 'MySQL 8.0 的「函数索引」能解决 WHERE DATE(created_at) 失效吗？',
            intent: '考察现代 MySQL 特性视野',
            answer:
              '可以！MySQL 8.0 支持 Functional Key Parts（如 INDEX idx_date ((DATE(created_at)))），但通常仍优先改写 SQL 为范围查询，避免增加写入维护开销并保持与旧版本兼容。',
          },
        ]}
      />
    </div>
  );
}
