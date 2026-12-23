import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero, StepController, useAutoStep } from './lab/LabKit';

const PIPELINE_STAGES = [
  { name: 'MySQL 主库 (OLTP)', role: '业务行存 · 产出 Binlog', detail: '业务订单写入 MySQL，绝不直接跑大范围 GROUP BY 分析查询，避免打满 CPU/缓冲池拖垮交易。' },
  { name: 'Debezium / Canal (CDC)', role: '解析 Row Binlog 无侵入抓取', detail: '伪装成从库订阅 Binlog，实时把 INSERT/UPDATE/DELETE 转为结构化事件流，业务代码零侵入。' },
  { name: 'Kafka (KRaft 无 ZK)', role: '解耦削峰 · 按主键分区保序', detail: '同一 orderId 进同一分区保证变更有序；KRaft 模式用内置 Raft 取代 ZooKeeper，支持百万级分区元数据恢复。' },
  { name: 'Apache Flink', role: '有状态流计算 · Watermark/Checkpoint', detail: '实时关联维度表、按 1 分钟滚动窗口做 GMV 聚合与风控规则判定，靠 Chandy-Lamport Checkpoint 保障 Exactly-Once。' },
  { name: 'ClickHouse (MergeTree)', role: '列式压缩存储 · 亚秒级 OLAP', detail: '批量攒批写入（每批 1w+ 行！），按列压缩只扫描指标所需列，千万/亿级报表查询压进几百毫秒。' },
];

interface StreamEvent {
  id: number;
  eventTime: number;
  arrivalWm: number;
  label: string;
  bucket: 'window' | 'late-side';
}

export function RealtimeOlapLab() {
  const pager = useAutoStep(PIPELINE_STAGES.length, 1900);
  const st = PIPELINE_STAGES[pager.step];
  const [maxOutOfOrderSec, setMaxOutOfOrderSec] = useState(5);
  const [storageMode, setStorageMode] = useState<'row' | 'col'>('col');

  // Live Watermark Event Stream Injector (Window is [0, 10])
  const [maxEventTime, setMaxEventTime] = useState(8);
  const [events, setEvents] = useState<StreamEvent[]>([
    { id: 1, eventTime: 4, arrivalWm: 0, label: 'E1(t=4s)', bucket: 'window' },
    { id: 2, eventTime: 8, arrivalWm: 3, label: 'E2(t=8s)', bucket: 'window' },
  ]);
  const [nextId, setNextId] = useState(3);
  const currentWm = maxEventTime - maxOutOfOrderSec;
  const windowEnd = 10;
  const windowFired = currentWm >= windowEnd;

  const injectEvent = (eventTime: number, tag: string) => {
    const newMax = Math.max(maxEventTime, eventTime);
    const wmBefore = currentWm;
    const isTooLate = eventTime < windowEnd && wmBefore >= windowEnd;
    setEvents((prev) => [
      ...prev.slice(-7),
      {
        id: nextId,
        eventTime,
        arrivalWm: wmBefore,
        label: `${tag}(t=${eventTime}s)`,
        bucket: isTooLate ? 'late-side' : 'window',
      },
    ]);
    setMaxEventTime(newMax);
    setNextId((n) => n + 1);
  };

  const resetStream = () => {
    setMaxEventTime(8);
    setNextId(3);
    setEvents([
      { id: 1, eventTime: 4, arrivalWm: 0, label: 'E1(t=4s)', bucket: 'window' },
      { id: 2, eventTime: 8, arrivalWm: 3, label: 'E2(t=8s)', bucket: 'window' },
    ]);
  };

  const xPos = (t: number) => 56 + (Math.min(20, Math.max(0, t)) / 20) * 580;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="olap-pipeline"
        eyebrow="v5 深化图解 · 实时数仓与 OLAP"
        title="CDC → Kafka KRaft → Flink 水位线流注入 → ClickHouse 列存"
        description={
          <>
            中大型电商、风控与监控系统最标准的架构回答：如何做到<strong className="text-[#0F172A]">业务零侵入</strong>的同时，在亚秒级内给出亿级数据实时大屏？
            亲手向 Flink 窗口注入<strong className="text-[#1D4ED8]">正常/乱序/迟到事件</strong>，实时观察 Watermark 推进与 Side Output 分流。
          </>
        }
      />

      {/* Pipeline Stepper */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 实时数仓 5 跳流转拓扑</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{st.name}</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {PIPELINE_STAGES.map((node, idx) => (
              <button
                key={node.name}
                type="button"
                onClick={() => pager.setStep(idx)}
                className={`text-left p-3.5 rounded-lg border-2 cursor-pointer transition-colors ${
                  idx === pager.step
                    ? 'bg-[#EFF6FF] border-[#1D4ED8]'
                    : idx < pager.step
                      ? 'bg-[#F0FDFA] border-[#99F6E4]'
                      : 'bg-white border-[#E2E6EC]'
                }`}
              >
                <div className="text-[10px] font-mono text-[#64748B]">0{idx + 1}</div>
                <div className="text-xs font-bold text-[#0F172A] mt-0.5">{node.name}</div>
                <div className="text-[10px] text-[#475569] mt-1">{node.role}</div>
              </button>
            ))}
          </div>
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 text-xs sm:text-[13px] text-[#334155] leading-relaxed">
            {st.detail}
          </div>
        </div>

        <StepController
          step={pager.step}
          total={PIPELINE_STAGES.length}
          label={st.name}
          isPlaying={pager.isPlaying}
          onPrev={pager.prev}
          onNext={pager.next}
          onTogglePlay={pager.togglePlay}
          onReset={pager.reset}
        />
      </section>

      {/* Lab 2: Live Flink Event-Time Watermark Injector */}
      <section id="olap-watermark" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · Flink 实时事件流注入（窗口 [0s, 10s)）</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              Watermark = maxEventTime ({maxEventTime}s) − 容忍 ({maxOutOfOrderSec}s) = <span className="font-mono text-[#1D4ED8]">{currentWm}s</span>
            </h2>
          </div>
          <span className={`font-mono text-xs font-bold ${windowFired ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
            {windowFired ? '窗口 [0,10) 已关闭触发！' : '窗口 [0,10) 仍在收数据'}
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-4 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => injectEvent(7, '乱序')}
              className="px-3 py-1.5 rounded border border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-semibold cursor-pointer hover:bg-[#DBEAFE]"
            >
              + 注入乱序订单 (t=7s)
            </button>
            <button
              type="button"
              onClick={() => injectEvent(16, '推进')}
              className="px-3 py-1.5 rounded border border-[#0F766E] bg-[#F0FDFA] text-[#0F766E] font-semibold cursor-pointer hover:bg-[#CCFBF1]"
            >
              + 注入新订单 (t=16s · 推高 WM)
            </button>
            <button
              type="button"
              onClick={() => injectEvent(5, '迟到')}
              className="px-3 py-1.5 rounded border border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C] font-semibold cursor-pointer hover:bg-[#FEE2E2]"
            >
              + 注入迟到订单 (t=5s)
            </button>
            <button
              type="button"
              onClick={resetStream}
              className="px-3 py-1.5 rounded border border-[#CBD5E1] bg-white text-[#475569] font-medium cursor-pointer"
            >
              重置流
            </button>
            <label className="ml-auto flex items-center gap-2 bg-[#F8FAFC] border border-[#E2E6EC] rounded px-3 py-1">
              <span className="text-[#475569]">乱序容忍</span>
              <input type="range" min={1} max={8} value={maxOutOfOrderSec} onChange={(e) => setMaxOutOfOrderSec(Number(e.target.value))} className="w-20 accent-[#1D4ED8]" />
              <span className="font-mono font-bold text-[#1D4ED8]">{maxOutOfOrderSec}s</span>
            </label>
          </div>

          <div className="overflow-x-auto subtle-scroll border border-[#E2E6EC] rounded-lg bg-[#FCFDFF] p-3">
            <svg viewBox="0 0 680 150" className="w-full min-w-[520px] block" role="img" aria-label="Flink Watermark 推进与侧输出流">
              {/* Window [0, 10) highlight */}
              <rect x={xPos(0)} y="24" width={xPos(10) - xPos(0)} height="80" rx="6" fill={windowFired ? '#FEF2F2' : '#F0FDFA'} stroke={windowFired ? '#FECACA' : '#99F6E4'} strokeWidth="1.5" />
              <text x={(xPos(0) + xPos(10)) / 2} y="40" textAnchor="middle" fontSize="10" fontWeight="700" fill={windowFired ? '#B91C1C' : '#0F766E'}>
                Window [0s, 10s) {windowFired ? '· 已触发关窗' : '· 开放接收'}
              </text>

              {/* Time axis */}
              <line x1={xPos(0)} y1="108" x2={xPos(20)} y2="108" stroke="#94A3B8" strokeWidth="1.5" />
              {[0, 5, 10, 15, 20].map((t) => (
                <g key={t}>
                  <line x1={xPos(t)} y1="104" x2={xPos(t)} y2="112" stroke="#64748B" />
                  <text x={xPos(t)} y="126" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#64748B">{t}s</text>
                </g>
              ))}

              {/* Watermark vertical bar */}
              <line x1={xPos(currentWm)} y1="16" x2={xPos(currentWm)} y2="114" stroke="#1D4ED8" strokeWidth="2.5" strokeDasharray="5 3" />
              <rect x={Math.max(8, xPos(currentWm) - 34)} y="2" width="68" height="16" rx="4" fill="#1D4ED8" />
              <text x={Math.max(42, xPos(currentWm))} y="13" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fontWeight="700" fill="#FFFFFF">
                WM={currentWm}s
              </text>

              {/* Injected event dots */}
              {events.map((ev, idx) => {
                const isLate = ev.bucket === 'late-side';
                const cy = 60 + (idx % 3) * 16;
                return (
                  <g key={ev.id}>
                    <circle cx={xPos(ev.eventTime)} cy={cy} r="6.5" fill={isLate ? '#B91C1C' : '#0F766E'} stroke="#FFFFFF" strokeWidth="1.5" />
                    <text x={xPos(ev.eventTime)} y={cy + 3} textAnchor="middle" fontSize="8" fill="#FFFFFF" fontWeight="700">
                      {ev.eventTime}
                    </text>
                  </g>
                );
              })}

              {/* Legend */}
              <circle cx="70" cy="141" r="4" fill="#0F766E" />
              <text x="80" y="144" fontSize="9.5" fill="#475569">进入窗口正常聚合</text>
              <circle cx="210" cy="141" r="4" fill="#B91C1C" />
              <text x="220" y="144" fontSize="9.5" fill="#B91C1C">关窗后到达 → Side Output 侧输出流补偿</text>
            </svg>
          </div>

          <div className="flex flex-wrap gap-2">
            {events.map((ev) => (
              <span
                key={ev.id}
                className={`px-2 py-0.5 rounded font-mono text-[11px] border ${
                  ev.bucket === 'late-side'
                    ? 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                    : 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]'
                }`}
              >
                {ev.label} → {ev.bucket === 'late-side' ? 'SideOutput' : 'Window'}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Lab 3: Row vs Columnar */}
      <section id="olap-ck" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 03 · 为什么查询 SUM(amount) ClickHouse 比 MySQL 快数十倍？</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">假设一张 50 列宽表共 100GB，只统计其中 1 列金额</h2>
          </div>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            <button type="button" onClick={() => setStorageMode('row')} className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${storageMode === 'row' ? 'bg-white text-[#B45309] shadow-xs' : 'text-[#475569]'}`}>
              MySQL 行存
            </button>
            <button type="button" onClick={() => setStorageMode('col')} className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${storageMode === 'col' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'}`}>
              ClickHouse 列存
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-[#64748B]">需读取磁盘数据量</div>
            <div className={`mt-1 text-2xl font-bold font-mono ${storageMode === 'col' ? 'text-[#0F766E]' : 'text-[#B91C1C]'}`}>
              {storageMode === 'col' ? '~0.6 GB' : '~100 GB'}
            </div>
            <div className="text-[10px] text-[#64748B] mt-0.5">
              {storageMode === 'col' ? '只读 amount 列 + 高压缩比' : '被迫把其余 49 个无关列全扫进内存'}
            </div>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-[#64748B]">CPU 执行模式</div>
            <div className="mt-1 font-bold text-[#0F172A]">
              {storageMode === 'col' ? 'SIMD 向量化批处理' : '逐行火山模型解释执行'}
            </div>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-[#64748B]">致命禁忌</div>
            <div className="mt-1 font-bold text-[#B91C1C]">
              {storageMode === 'col' ? '严禁单条高频 INSERT / UPDATE（产生海量碎片 part）' : '严禁无索引大表聚合拖垮主库'}
            </div>
          </div>
        </div>
      </section>

      <CodeSnippet
        title="ClickHouse MergeTree 高效建表核心要素"
        lang="SQL"
        code={`CREATE TABLE order_events (
  event_date Date,
  tenant_id  UInt32,
  order_id   UInt64,
  amount     Decimal64(2)
) ENGINE = MergeTree()
PARTITION BY toYYYYMM(event_date)
ORDER BY (tenant_id, event_date, order_id);  -- 高区分度过滤前缀放最前`}
      />

      <FollowUpPanel
        items={[
          {
            q: 'ClickHouse 为什么不适合做高频单行 UPDATE / DELETE？',
            intent: '考察 OLAP 与 OLTP 边界',
            answer:
              'ClickHouse 的 MergeTree 数据文件（Part）是不可变追加写的；Mutation（ALTER UPDATE/DELETE）会在后台重写整块数据 Part，I/O 极重且是异步最终一致的。若需要高频实时更新，常见方案是用 ReplacingMergeTree（按版本号去重）或转向 Doris/StarRocks 主键模型。',
          },
          {
            q: 'Kafka KRaft 去掉 ZooKeeper 后解决了哪些真实痛点？',
            intent: '考察现代消息队列演进',
            answer:
              '消除了双集群运维负担；旧版 ZK 架构在分区数达到十万级时，Controller 重启拉取元数据非常慢；KRaft 基于 Raft 事件日志，故障转移与元数据恢复从分钟级缩短到秒级。',
          },
        ]}
      />
    </div>
  );
}
