import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

type CtxId = 'trade' | 'inventory' | 'payment' | 'fulfillment';

const CONTEXTS: Record<
  CtxId,
  { name: string; agg: string; invariants: string[]; events: string[]; aclNote: string }
> = {
  trade: {
    name: '交易订单上下文 (Order BC)',
    agg: '聚合根：Order（含 OrderItem 值对象集合）',
    invariants: ['订单总价 == ∑(单价×数量) - 优惠', '仅 CREATED 状态允许取消或支付', '跨聚合只能存 ID（skuId），绝不强持对象引用'],
    events: ['OrderCreatedEvent', 'OrderPaidEvent', 'OrderClosedEvent'],
    aclNote: '通过 ACL 适配器调用外部老 ERP/渠道平台，屏蔽其奇葩字段名与状态码。',
  },
  inventory: {
    name: '库存上下文 (Inventory BC)',
    agg: '聚合根：SkuStock（按仓/桶建模）',
    invariants: ['availableQty >= 0（绝不超卖）', '扣减与预占记录必须在同一局部事务完成'],
    events: ['StockReservedEvent', 'StockReleasedEvent'],
    aclNote: '监听 OrderCreated/OrderClosed 事件完成预占与超时释放，不让订单表直接 JOIN 库存表。',
  },
  payment: {
    name: '支付与清结算 (Payment BC)',
    agg: '聚合根：PaymentOrder + AccountLedger',
    invariants: ['单笔支付单幂等唯一 (bizNo)', '复式记账借贷必须平衡'],
    events: ['PaymentSucceededEvent', 'RefundCompletedEvent'],
    aclNote: '使用防腐层（ACL）统一封装微信/支付宝/Stripe 异步回调，输出域内干净的 PaymentResult。',
  },
  fulfillment: {
    name: '履约发货 (Fulfillment BC)',
    agg: '聚合根：Shipment（包裹单）',
    invariants: ['仅已支付且未取消订单允许生成发货单', '运单号全局唯一'],
    events: ['PackageDispatchedEvent', 'PackageSignedEvent'],
    aclNote: '完全订阅 OrderPaidEvent 驱动，无需和下单接口强同步耦合。',
  },
};

export function DddModelingLab() {
  const [activeCtx, setActiveCtx] = useState<CtxId>('trade');
  const ctx = CONTEXTS[activeCtx];

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="ddd-map"
        eyebrow="v5 架构师高阶建模 · 拒绝贫血事务脚本泥潭"
        title="DDD 领域驱动设计：限界上下文、聚合根与 ACL 防腐层"
        description={
          <>
            中大型系统最怕一张 <span className="font-mono text-[#B91C1C]">Order</span> 表塞进 120 个字段、所有服务共用同一张库乱改状态。
            点击电商四大限界上下文，看清如何用「聚合根不变量 + 领域事件 + ACL 防腐层」守住长期演进边界。
          </>
        }
      />

      {/* Interactive Bounded Context Map */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 电商交易上下文映射图（点击节点查看边界）</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{ctx.name}</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="overflow-x-auto subtle-scroll bg-white border border-[#E2E6EC] rounded-lg p-3">
            <svg viewBox="0 0 780 210" className="w-full min-w-[580px] h-auto block" role="img" aria-label="电商四大限界上下文及防腐层事件关系图">
              {/* Edges */}
              <path d="M 210 105 L 300 105" stroke="#1D4ED8" strokeWidth="2" strokeDasharray="5 3" className="animate-flow-line" />
              <path d="M 480 65 L 560 55" stroke="#0F766E" strokeWidth="2" strokeDasharray="5 3" className="animate-flow-line" />
              <path d="M 480 145 L 560 155" stroke="#B45309" strokeWidth="2" strokeDasharray="5 3" className="animate-flow-line" />

              {[
                { id: 'inventory' as const, x: 20, y: 65, w: 190, h: 80, label: '库存上下文', sub: 'SkuStock 聚合' },
                { id: 'trade' as const, x: 300, y: 65, w: 180, h: 80, label: '交易订单上下文', sub: 'Order 聚合根' },
                { id: 'payment' as const, x: 560, y: 18, w: 200, h: 74, label: '支付清结算上下文', sub: 'ACL 屏蔽三方渠道' },
                { id: 'fulfillment' as const, x: 560, y: 118, w: 200, h: 74, label: '履约发货上下文', sub: '事件驱动异步解耦' },
              ].map((b) => {
                const isSel = activeCtx === b.id;
                return (
                  <g key={b.id} onClick={() => setActiveCtx(b.id)} className="cursor-pointer">
                    <rect
                      x={b.x}
                      y={b.y}
                      width={b.w}
                      height={b.h}
                      rx="10"
                      fill={isSel ? '#EFF6FF' : '#FFFFFF'}
                      stroke={isSel ? '#1D4ED8' : '#CBD5E1'}
                      strokeWidth={isSel ? 2.5 : 1.5}
                    />
                    <text x={b.x + b.w / 2} y={b.y + 34} textAnchor="middle" className="fill-[#0F172A] text-[13px] font-bold">
                      {b.label}
                    </text>
                    <text x={b.x + b.w / 2} y={b.y + 54} textAnchor="middle" className="fill-[#64748B] text-[10px] font-mono">
                      {b.sub}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div id="ddd-agg" className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-1.5">
              <div className="font-bold text-[#1D4ED8]">{ctx.agg}</div>
              <ul className="space-y-1 text-[#334155] leading-relaxed">
                {ctx.invariants.map((inv) => (
                  <li key={inv}>• {inv}</li>
                ))}
              </ul>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-1.5">
              <div className="font-bold text-[#0F766E]">对外发布的领域事件</div>
              <div className="flex flex-wrap gap-1.5">
                {ctx.events.map((ev) => (
                  <span key={ev} className="px-2 py-1 rounded bg-[#F0FDFA] border border-[#99F6E4] font-mono text-[10px] text-[#0F766E]">
                    {ev}
                  </span>
                ))}
              </div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-1.5">
              <div className="font-bold text-[#B45309]">防腐层（ACL）与解耦要点</div>
              <p className="text-[#475569] leading-relaxed">{ctx.aclNote}</p>
            </div>
          </div>
        </div>
      </section>

      <CodeSnippet
        title="充血聚合根示例（业务规则内聚在 Order 内部，杜绝到处 setStatus）"
        lang="Java"
        code={`public class Order {
  private OrderStatus status;
  private final List<DomainEvent> events = new ArrayList<>();

  public void markPaid(Money paidAmount, Instant paidAt) {
    if (this.status != OrderStatus.CREATED) {
      throw new IllegalStateException("非法支付状态: " + status);
    }
    if (!this.payableAmount.equals(paidAmount)) {
      throw new AmountMismatchException(this.payableAmount, paidAmount);
    }
    this.status = OrderStatus.PAID;
    this.events.add(new OrderPaidEvent(this.id, paidAt));
  }
}`}
        note="最佳实践：一个事务尽量只修改 1 个聚合根；跨聚合一致性（如订单支付后通知发货与积分）通过本地事件表 + MQ 最终一致完成。"
      />

      <FollowUpPanel
        items={[
          {
            q: '什么情况下不应该硬上 DDD 四层架构？',
            intent: '考察务实的架构克制力',
            answer:
              '纯后台 CRUD 报表、数据同步工具、生命周期短的运营活动页，直接用简洁的 MVC/Transaction Script 开发最快。DDD 真正的收益只在“业务规则极复杂、团队协作多、长期高频演进”的核心域（如交易、清结算、履约、风控）。',
          },
          {
            q: '为什么聚合根之间只建议保存对方的 ID，而不直接嵌套对象引用？',
            intent: '考察一致性边界控制',
            answer:
              '直接持引用很容易让人顺手写 order.getUser().setVipLevel(...)，无意间把两个不相关的聚合拉进同一个大数据库事务和锁范围里，也破坏了未来按微服务拆分的可能性。',
          },
        ]}
      />
    </div>
  );
}
