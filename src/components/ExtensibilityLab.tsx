import { useState } from 'react';

type ExtMode = 'ifelse' | 'spi';
type HashNode = 'Node-A' | 'Node-B' | 'Node-C';

const STATE_MACHINE_EDGES = [
  { from: 'CREATED（待支付）', event: 'PAY_SUCCESS', to: 'PAID（已支付）', guard: '幂等 + 金额校验' },
  { from: 'PAID（已支付）', event: 'SHIP', to: 'SHIPPED（已发货）', guard: '库存扣减完成' },
  { from: 'CREATED（待支付）', event: 'TIMEOUT_CLOSE', to: 'CLOSED（已关闭）', guard: '延迟消息关单 + 释库存' },
  { from: 'PAID（已支付）', event: 'REFUND', to: 'REFUNDED（已退款）', guard: 'TCC/资金对账闭环' },
];

export function ExtensibilityLab() {
  const [extMode, setExtMode] = useState<ExtMode>('spi');
  const [bizCode, setBizCode] = useState<'normal' | 'seckill' | 'crossborder'>('crossborder');
  const [nodeBDown, setNodeBDown] = useState(false);
  const [virtualNodes, setVirtualNodes] = useState(true);

  const ringDistribution: Record<HashNode, number> = nodeBDown
    ? { 'Node-A': virtualNodes ? 52 : 76, 'Node-B': 0, 'Node-C': virtualNodes ? 48 : 24 }
    : { 'Node-A': virtualNodes ? 34 : 58, 'Node-B': virtualNodes ? 32 : 12, 'Node-C': virtualNodes ? 34 : 30 };

  const activeProvider =
    bizCode === 'seckill'
      ? 'SeckillOrderExtImpl'
      : bizCode === 'crossborder'
        ? 'CrossBorderOrderExtImpl'
        : 'DefaultOrderExtImpl';

  return (
    <div id="ext-spi" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v3 专家第三波 · 可扩展架构设计（Extensibility）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          SPI 扩展点插件化、状态机与 Dubbo 一致性哈希
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          面对十余条业务线并行迭代，专家级架构追求 <strong>对扩展开放、对修改关闭（OCP）</strong>：
          用扩展点 + 状态机收敛复杂度，用虚拟节点一致性哈希让节点扩缩容波动最小化。
        </p>
      </section>

      {/* Lab 1: SPI vs if-else */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            <button
              type="button"
              onClick={() => setExtMode('ifelse')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                extMode === 'ifelse' ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              反面：if-else 大泥球
            </button>
            <button
              type="button"
              onClick={() => setExtMode('spi')}
              className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                extMode === 'spi' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'
              }`}
            >
              正例：ExtensionPoint + 路由
            </button>
          </div>

          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-[#64748B]">模拟业务身份 bizCode：</span>
            {(
              [
                { id: 'normal', label: '普通电商' },
                { id: 'seckill', label: '大促秒杀' },
                { id: 'crossborder', label: '跨境清关' },
              ] as const
            ).map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setBizCode(b.id)}
                className={`px-2.5 py-1 rounded border cursor-pointer ${
                  bizCode === b.id ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-semibold' : 'border-[#E2E6EC] bg-white text-[#475569]'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 canvas-grid">
          <div className="lg:col-span-7 bg-[#0F172A] rounded-lg p-5 font-mono text-xs text-[#E2E8F0] whitespace-pre-wrap leading-relaxed">
            {extMode === 'ifelse'
              ? `// 每次新增一条业务线，都必须修改核心交易主类（极易回归事故！）\npublic void createOrder(OrderCtx ctx) {\n  if (ctx.type == NORMAL) { /* 80 行 */ }\n  else if (ctx.type == SECKILL) { /* 120 行 */ }\n  else if (ctx.type == CROSS_BORDER) { /* 新加税费/报关 95 行 */ }\n  // else if ... 最终膨胀为 3000 行上帝类\n}`
              : `// 核心编排主流程冻结不变；新业务只需新增一个插件类并注册！\npublic void createOrder(OrderCtx ctx) {\n  OrderExt ext = ExtensionExecutor.route(ctx.bizCode);\n  ext.validate(ctx);  // 当前命中：${activeProvider}\n  ext.calcPrice(ctx);\n  ext.postCreate(ctx);\n}`}
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-3 text-xs">
            <div className="font-mono font-semibold text-[#1D4ED8]">订单状态机核心流转（杜绝乱改状态）</div>
            <div className="space-y-2">
              {STATE_MACHINE_EDGES.map((edge) => (
                <div key={edge.event} className="p-2.5 rounded border border-[#E2E6EC] bg-[#F8FAFC]">
                  <div className="font-mono font-semibold text-[#0F172A]">
                    {edge.from} --[{edge.event}]→ {edge.to}
                  </div>
                  <div className="text-[11px] text-[#64748B] mt-0.5">守卫条件：{edge.guard}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: Dubbo Consistent Hash */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · Dubbo 一致性哈希负载均衡</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              虚拟节点打散倾斜 + 单节点宕机最小迁徙（~1/N）
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => setVirtualNodes((v) => !v)}
              className={`px-3 py-1.5 rounded border font-semibold cursor-pointer ${
                virtualNodes ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]' : 'border-[#B45309] bg-[#FFFBEB] text-[#B45309]'
              }`}
            >
              虚拟节点：{virtualNodes ? '160 个（均衡）' : '无（数据倾斜）'}
            </button>
            <button
              type="button"
              onClick={() => setNodeBDown((v) => !v)}
              className={`px-3 py-1.5 rounded border font-semibold cursor-pointer ${
                nodeBDown ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]' : 'border-[#E2E6EC] bg-white text-[#475569]'
              }`}
            >
              {nodeBDown ? '故障中：Node-B 已宕机' : '模拟：Node-B 宕机'}
            </button>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {(['Node-A', 'Node-B', 'Node-C'] as HashNode[]).map((node) => {
              const pct = ringDistribution[node];
              const dead = node === 'Node-B' && nodeBDown;
              return (
                <div key={node} className={`p-4 rounded-lg border space-y-2 ${dead ? 'border-[#FECACA] bg-[#FEF2F2] opacity-75' : 'border-[#E2E6EC] bg-white'}`}>
                  <div className="flex justify-between font-mono font-bold">
                    <span className="text-[#0F172A]">{node}</span>
                    <span className={dead ? 'text-[#B91C1C]' : 'text-[#1D4ED8]'}>{dead ? 'OFFLINE' : `${pct}% 流量`}</span>
                  </div>
                  <div className="h-2.5 bg-[#F1F5F9] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${dead ? 'bg-[#B91C1C]' : 'bg-[#1D4ED8]'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-[#475569]">
            对比传统 <code className="font-mono text-[#0F172A]">hash % N</code>（增删 1 台机器几乎全量缓存/会话失效），一致性哈希 + 160 虚拟节点仅迁移 <strong>约 1/N（~33%）</strong> 流量，且各节点负载高度均匀。
          </p>
        </div>
      </section>
    </div>
  );
}
