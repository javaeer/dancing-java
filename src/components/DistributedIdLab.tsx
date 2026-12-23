import { useState } from 'react';
import { AlertTriangle, Cpu, Hash, RefreshCw } from 'lucide-react';
import { FollowUpPanel } from './lab/LabKit';

type IdStrategy = 'uuidv4' | 'uuidv7' | 'snowflake' | 'leaf';

export function DistributedIdLab() {
  const [strategy, setStrategy] = useState<IdStrategy>('uuidv7');
  const [consumed, setConsumed] = useState(18); // 0..1000 step consumption in current Leaf buffer
  const [clockDriftMs, setClockDriftMs] = useState(0);

  const stepSize = 1000;
  const activePercent = Math.round((consumed / stepSize) * 100);
  const prefetchTriggered = consumed >= 100; // 10% threshold triggers async double-buffer load
  const bufferSwapped = consumed >= stepSize;

  const advanceIds = (delta: number) => {
    setConsumed((c) => Math.min(stepSize, c + delta));
  };

  const resetLeaf = () => setConsumed(0);

  const strategies: Record<
    IdStrategy,
    { label: string; bits: string; trend: string; ioImpact: string; pageSplits: number; color: string }
  > = {
    uuidv4: {
      label: 'UUID v4（完全随机）',
      bits: '128 bit (36B 字符串)',
      trend: '完全无序随机散列',
      ioImpact: '灾难级：每插入新行都可能随机跳页修改',
      pageSplits: 94,
      color: '#B91C1C',
    },
    uuidv7: {
      label: 'UUID v7（RFC 9562 新标准）',
      bits: '128 bit (48b 时间戳 + 随机)',
      trend: '全局毫秒级单调递增',
      ioImpact: '极优：顺序追加至 B+ 树最右侧叶子页',
      pageSplits: 12,
      color: '#0F766E',
    },
    snowflake: {
      label: 'Snowflake 雪花算法',
      bits: '64 bit (8B BIGINT)',
      trend: '单机趋势递增（依赖时钟）',
      ioImpact: '极优：体积仅 UUID 的一半，索引最紧凑',
      pageSplits: 9,
      color: '#1D4ED8',
    },
    leaf: {
      label: '美团 Leaf-Segment 双 Buffer',
      bits: '64 bit (8B BIGINT)',
      trend: '严格号段递增（无时钟依赖）',
      ioImpact: '极优：纯内存自增，DB 挂了还能扛一段号段',
      pageSplits: 8,
      color: '#0F766E',
    },
  };

  const currentSpec = strategies[strategy];

  return (
    <div id="id-leaf" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v7 真实生产 · 分布式主键与高并发发号架构
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          分布式 ID 选型：UUIDv4 vs UUIDv7、Snowflake 时钟回拨与 Leaf 双 Buffer
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          分库分表或微服务拆分后，MySQL 单机自增主键即刻失效。选错分布式 ID 会同时引发
          <strong> InnoDB B+ 树疯狂页分裂、二级索引体积暴涨、以及 NTP 时钟回拨导致的 ID 冲突事故</strong>。
        </p>
      </section>

      {/* Lab 1: Leaf-Segment Double Buffer */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 美团 Leaf-Segment 双 Buffer 预加载状态机</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              消耗达 10% 时异步预取下一个号段，彻底消除 DB 查号段时的长尾毛刺
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => advanceIds(120)}
              className="px-3 py-1.5 rounded bg-[#1D4ED8] text-white font-semibold cursor-pointer hover:bg-[#1E40AF]"
            >
              模拟分配 +120 个 ID
            </button>
            <button
              type="button"
              onClick={() => advanceIds(450)}
              className="px-3 py-1.5 rounded border border-[#CBD5E1] bg-white text-[#0F172A] font-semibold cursor-pointer hover:bg-[#F8FAFC]"
            >
              高峰突发 +450 个
            </button>
            <button
              type="button"
              onClick={resetLeaf}
              className="px-3 py-1.5 rounded border border-[#CBD5E1] bg-white text-[#475569] flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> 重置
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Buffer A */}
            <div className={`p-5 rounded-lg border bg-white space-y-3 ${bufferSwapped ? 'border-[#CBD5E1] opacity-70' : 'border-[#1D4ED8] ring-1 ring-[#93C5FD]'}`}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold text-[#1D4ED8]">
                  Buffer A（当前主号段：1001 ~ 2000）
                </span>
                <span className="font-semibold text-[#0F172A]">
                  {bufferSwapped ? '已耗尽，待回收' : `已消耗 ${activePercent}%`}
                </span>
              </div>
              <div className="h-5 rounded bg-[#F1F5F9] overflow-hidden relative">
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${activePercent}%`,
                    backgroundColor: activePercent >= 10 ? '#1D4ED8' : '#0F766E',
                  }}
                />
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#D97706]"
                  style={{ left: '10%' }}
                  title="10% 异步预加载触发阈值"
                />
              </div>
              <div className="text-[11px] text-[#475569] flex items-center justify-between">
                <span>黄色竖线：10% 异步预加载阈值</span>
                <span className="font-mono">当前 ID: {1000 + consumed}</span>
              </div>
            </div>

            {/* Buffer B */}
            <div
              className={`p-5 rounded-lg border space-y-3 transition-colors ${
                bufferSwapped
                  ? 'bg-[#F0FDFA] border-[#0F766E] ring-1 ring-[#5EEAD4]'
                  : prefetchTriggered
                    ? 'bg-[#EFF6FF]/60 border-[#93C5FD]'
                    : 'bg-[#F8FAFC] border-dashed border-[#CBD5E1]'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono font-bold text-[#0F766E]">
                  Buffer B（备用号段：2001 ~ 3000）
                </span>
                <span className="font-semibold text-[#0F766E]">
                  {bufferSwapped ? '已无缝切换为当前主号段 ✓' : prefetchTriggered ? '异步线程已从 DB 加载就绪 ✓' : '空闲（等待达 10% 触发）'}
                </span>
              </div>
              <div className="h-5 rounded bg-white border border-[#E2E6EC] overflow-hidden">
                <div
                  className="h-full transition-all"
                  style={{
                    width: prefetchTriggered ? '100%' : '0%',
                    backgroundColor: bufferSwapped ? '#0F766E' : '#38BDF8',
                  }}
                />
              </div>
              <div className="text-[11px] text-[#475569]">
                {prefetchTriggered
                  ? '即便此刻 MySQL 号段表短时抖动 10 秒，业务发号依然全程零阻塞、微秒级响应！'
                  : '点击上方按钮模拟发号消耗超过 10%（100 个）即可观察异步预加载触发。'}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                <Cpu className="w-4 h-4 text-[#B45309]" />
                Snowflake 雪花算法 64-bit 结构与 NTP 时钟回拨策略模拟
              </div>
              <label className="flex items-center gap-3 text-xs text-[#475569]">
                <span>模拟服务器 NTP 时钟回拨</span>
                <input
                  type="range"
                  min={0}
                  max={500}
                  step={5}
                  value={clockDriftMs}
                  onChange={(e) => setClockDriftMs(Number(e.target.value))}
                  className="w-44 accent-[#B45309]"
                />
                <span className={`font-mono font-bold tabular-nums ${clockDriftMs > 0 ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                  -{clockDriftMs} ms
                </span>
              </label>
            </div>

            <div className="grid grid-cols-12 gap-1 font-mono text-[11px] text-center">
              <div className="col-span-1 py-2.5 rounded bg-[#E2E8F0] text-[#334155] font-bold">1b<div className="text-[9px] font-sans">符号位 0</div></div>
              <div className="col-span-6 py-2.5 rounded bg-[#DBEAFE] text-[#1E3A8A] font-bold">41-bit 毫秒时间戳差值（可用 ~69 年）<div className="text-[9px] font-sans font-normal">高位递增保证 B+ 树顺序写</div></div>
              <div className="col-span-2 py-2.5 rounded bg-[#FEF3C7] text-[#92400E] font-bold">10-bit<div className="text-[9px] font-sans font-normal">机房+机器ID</div></div>
              <div className="col-span-3 py-2.5 rounded bg-[#DCFCE7] text-[#166534] font-bold">12-bit 序列号<div className="text-[9px] font-sans font-normal">4096/ms/机</div></div>
            </div>

            <div
              className={`p-3.5 rounded border text-xs flex items-start gap-2 ${
                clockDriftMs === 0
                  ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
                  : clockDriftMs <= 5
                    ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]'
                    : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              }`}
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {clockDriftMs === 0
                  ? '时钟正常单调向前：每次发号严格大于上一个时间戳或递增序列号。'
                  : clockDriftMs <= 5
                    ? `轻度回拨 (${clockDriftMs}ms ≤ 5ms)：Leaf-Snowflake 会 sleep 等待 2×${clockDriftMs}ms 让时钟追平，对业务几乎无感。`
                    : `严重回拨 (${clockDriftMs}ms > 5ms)：拒绝发号并告警，或自动切换备用 workerId / 启用历史最大时间戳槽位，绝不能静默发出重复 ID！`}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: UUIDv4 vs UUIDv7 InnoDB Page Split */}
      <section id="id-uuidv7" className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · 主键有序性对 InnoDB 16KB 页分裂的真实冲击</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">横向对比四大分布式 ID 方案（点击切换）</h2>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(strategies) as IdStrategy[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setStrategy(k)}
                className={`px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                  strategy === k ? 'bg-[#0F172A] border-[#0F172A] text-white' : 'bg-[#F8FAFC] border-[#CBD5E1] text-[#334155]'
                }`}
              >
                {k.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
          <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-[#64748B] flex items-center gap-1"><Hash className="w-3.5 h-3.5" /> 方案与位宽</div>
            <div className="mt-1 font-bold text-[#0F172A]">{currentSpec.label}</div>
            <div className="mt-1 font-mono text-[#475569]">{currentSpec.bits}</div>
          </div>
          <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-[#64748B]">写入有序性</div>
            <div className="mt-1 font-bold text-[#0F172A]">{currentSpec.trend}</div>
          </div>
          <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-[#64748B]">InnoDB 写放大 / 页分裂指数</div>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="flex-1 h-2.5 rounded bg-[#E2E8F0] overflow-hidden">
                <div className="h-full rounded transition-all" style={{ width: `${currentSpec.pageSplits}%`, backgroundColor: currentSpec.color }} />
              </div>
              <span className="font-mono font-bold tabular-nums" style={{ color: currentSpec.color }}>{currentSpec.pageSplits}</span>
            </div>
          </div>
          <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC]">
            <div className="text-[#64748B]">核心评价</div>
            <div className="mt-1 text-[#0F172A] leading-relaxed">{currentSpec.ioImpact}</div>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'UUID v7（RFC 9562）为什么正在快速取代传统 UUID v4？',
            intent: '考察现代标准与数据库存储亲和性',
            answer:
              'UUID v7 保留了 128 位无需中心节点协调的优点，同时把高 48 位换成了毫秒级 Unix 时间戳，使生成的 ID 天然按时间递增。这样既能防跨库冲突，又能让 PostgreSQL/MySQL B+ 树回归顺序追加写，页分裂与缓冲池抖动骤降。',
          },
          {
            q: '前端 JavaScript 收到 64 位 Snowflake ID 时有什么著名生产坑？',
            intent: '考察全栈精度丢失细节',
            answer:
              'JavaScript Number（IEEE 754 双精度浮点）安全整数上限仅为 2^53 - 1（约 9e15），而 Snowflake ID 是 18~19 位十进制数！直接返回 JSON 数字会导致末 3 位被静默四舍五入，导致查详情 404！后端必须用 @JsonSerialize(using = ToStringSerializer.class) 转为字符串下发。',
          },
        ]}
      />
    </div>
  );
}
