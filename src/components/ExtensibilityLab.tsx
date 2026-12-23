import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

const STATE_MACHINE = [
  { from: 'CREATED', event: 'PAY_SUCCESS', to: 'PAID', guard: '实付金额 == 应付金额', ok: true },
  { from: 'CREATED', event: 'TIMEOUT_CLOSE', to: 'CLOSED', guard: '超过 15 分钟未支付', ok: true },
  { from: 'PAID', event: 'REFUND_REQUEST', to: 'REFUNDING', guard: '未超过售后保护期', ok: true },
  { from: 'CLOSED', event: 'PAY_SUCCESS', to: 'REJECTED（拦截！）', guard: '非法逆向迁移，走异常挂账退款', ok: false },
];

export function ExtensibilityLab() {
  const [plugin, setPlugin] = useState<'alipay' | 'wechat' | 'stripe'>('alipay');
  const [nodeBDown, setNodeBDown] = useState(false);
  const [useVirtualNodes, setUseVirtualNodes] = useState(true);
  const [smIdx, setSmIdx] = useState(0);

  const nodes = useVirtualNodes
    ? [
        { name: 'A#1', angle: 20, owner: 'A' },
        { name: 'B#1', angle: 85, owner: 'B' },
        { name: 'C#1', angle: 145, owner: 'C' },
        { name: 'A#2', angle: 205, owner: 'A' },
        { name: 'B#2', angle: 270, owner: 'B' },
        { name: 'C#2', angle: 325, owner: 'C' },
      ]
    : [
        { name: 'Node A', angle: 30, owner: 'A' },
        { name: 'Node B', angle: 70, owner: 'B' },
        { name: 'Node C', angle: 110, owner: 'C' },
      ];

  const reqKeys = [
    { key: 'u101', angle: 10 },
    { key: 'u204', angle: 65 },
    { key: 'u309', angle: 130 },
    { key: 'u412', angle: 240 },
  ];

  const resolveOwner = (angle: number) => {
    const alive = nodes.filter((n) => !(nodeBDown && n.owner === 'B'));
    const sorted = [...alive].sort((a, b) => a.angle - b.angle);
    return sorted.find((n) => n.angle >= angle) ?? sorted[0];
  };

  const sm = STATE_MACHINE[smIdx];

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="ext-spi"
        eyebrow="v3 专家架构 · 可扩展性与 RPC 路由"
        title="SPI 扩展点、订单状态机与 Dubbo 一致性哈希虚拟节点"
        description={
          <>
            让业务持续迭代而不变成千行 <span className="font-mono text-[#B91C1C]">if-else</span> 泥潭的核心是「开闭原则 + 显式扩展点」；
            而让有状态 RPC 集群扩容缩容时不发生雪崩，靠的是一致性哈希环 + 虚拟节点。
          </>
        }
      />

      {/* Lab 1: SPI & State Machine */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#0F172A]">实验 01 · SPI 插件热替换 &amp; 订单状态机守卫</h2>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(['alipay', 'wechat', 'stripe'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPlugin(p)}
                className={`px-3 py-1.5 text-xs font-mono font-semibold rounded cursor-pointer ${
                  plugin === p ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-2 text-xs">
            <div className="font-semibold text-[#0F172A]">Dubbo @SPI / @Adaptive 动态装配路径</div>
            <div className="font-mono text-[11px] text-[#1D4ED8] bg-white border border-[#E2E6EC] rounded p-3">
              URL: pay://order?channel={plugin}<br />
              → ExtensionLoader.getExtension("{plugin}")<br />
              → 实例化 {plugin === 'alipay' ? 'AlipayExtension' : plugin === 'wechat' ? 'WechatPayExtension' : 'StripePayExtension'}（新增渠道零改老代码！）
            </div>
            <p className="text-[#475569] leading-relaxed">
              对比 JDK <span className="font-mono">ServiceLoader</span>：JDK 一次性实例化全部实现类，而 Dubbo SPI 按需懒加载、支持 IoC/AOP 自动包装（Wrapper）与自适应参数路由。
            </p>
          </div>

          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-3 text-xs">
            <div className="font-semibold text-[#0F172A]">显式订单状态机（杜绝非法状态跳跃）</div>
            <div className="flex flex-wrap gap-1.5">
              {STATE_MACHINE.map((item, idx) => (
                <button
                  key={item.event + item.from}
                  type="button"
                  onClick={() => setSmIdx(idx)}
                  className={`px-2.5 py-1 rounded border font-mono text-[11px] cursor-pointer ${
                    smIdx === idx ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8] font-bold' : 'border-[#E2E6EC] bg-white text-[#475569]'
                  }`}
                >
                  {item.from} + {item.event}
                </button>
              ))}
            </div>
            <div className={`p-3 rounded border font-mono text-[11px] ${sm.ok ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]' : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'}`}>
              {sm.from} --({sm.event})→ {sm.to} | 校验：{sm.guard}
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: Consistent Hash Ring SVG */}
      <section id="ext-hash" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · Dubbo 一致性哈希环（0 ~ 2^32-1）</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              切换「虚拟节点」与「Node B 宕机」，观察请求迁移影响范围
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <button
              type="button"
              onClick={() => setUseVirtualNodes((v) => !v)}
              className={`px-3 py-1.5 rounded border font-semibold cursor-pointer ${
                useVirtualNodes ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]' : 'border-[#E2E6EC] bg-white text-[#475569]'
              }`}
            >
              {useVirtualNodes ? '虚拟节点：开启（均匀）' : '虚拟节点：关闭（倾斜！）'}
            </button>
            <button
              type="button"
              onClick={() => setNodeBDown((v) => !v)}
              className={`px-3 py-1.5 rounded border font-semibold cursor-pointer ${
                nodeBDown ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]' : 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
              }`}
            >
              {nodeBDown ? '恢复 Node B' : '模拟 Node B 宕机'}
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center canvas-grid">
          <div className="lg:col-span-5 flex justify-center">
            <svg viewBox="0 0 280 280" className="w-60 h-60 sm:w-64 sm:h-64 block" role="img" aria-label="一致性哈希环与虚拟节点分布图">
              <circle cx="140" cy="140" r="102" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="3" />
              {nodes.map((n) => {
                const rad = ((n.angle - 90) * Math.PI) / 180;
                const x = 140 + Math.cos(rad) * 102;
                const y = 140 + Math.sin(rad) * 102;
                const isDown = nodeBDown && n.owner === 'B';
                const fill = isDown ? '#CBD5E1' : n.owner === 'A' ? '#1D4ED8' : n.owner === 'B' ? '#0F766E' : '#B45309';
                return (
                  <g key={n.name}>
                    <circle cx={x} cy={y} r="9" fill={fill} stroke="#FFFFFF" strokeWidth="2" />
                    <text
                      x={140 + Math.cos(rad) * 124}
                      y={140 + Math.sin(rad) * 124 + 3}
                      textAnchor="middle"
                      className={`text-[10px] font-mono font-bold ${isDown ? 'fill-[#94A3B8]' : 'fill-[#0F172A]'}`}
                    >
                      {n.name}
                    </text>
                  </g>
                );
              })}
              {reqKeys.map((r) => {
                const rad = ((r.angle - 90) * Math.PI) / 180;
                const x = 140 + Math.cos(rad) * 76;
                const y = 140 + Math.sin(rad) * 76;
                return (
                  <g key={r.key}>
                    <rect x={x - 16} y={y - 8} width="32" height="16" rx="4" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1" />
                    <text x={x} y={y + 3} textAnchor="middle" className="fill-[#1D4ED8] text-[9px] font-mono">
                      {r.key}
                    </text>
                  </g>
                );
              })}
              <text x="140" y="144" textAnchor="middle" className="fill-[#64748B] text-[10px] font-mono">
                顺时针寻最近节点
              </text>
            </svg>
          </div>

          <div className="lg:col-span-7 space-y-2.5 text-xs">
            <div className="font-semibold text-[#0F172A] mb-1">实时路由结果（仅影响顺时针紧邻 B 的部分请求）</div>
            {reqKeys.map((r) => {
              const target = resolveOwner(r.angle);
              return (
                <div
                  key={r.key}
                  className="bg-white border border-[#E2E6EC] rounded-md px-4 py-2.5 flex items-center justify-between font-mono"
                >
                  <span className="text-[#475569]">key={r.key} ({r.angle}°)</span>
                  <span className="font-bold text-[#0F766E]">→ 命中 {target.name}</span>
                </div>
              );
            })}
            <p className="text-[11px] text-[#475569] leading-relaxed pt-1">
              {useVirtualNodes
                ? '开启虚拟节点后（Dubbo 默认每个物理节点 160 个虚拟节点），哈希分布极均匀，宕机流量也会均匀摊给 A 和 C。'
                : '关闭虚拟节点时，A/B/C 挤在 30°–110° 之间，导致超过 70% 的请求全部压在 Node A 上造成严重数据倾斜！'}
            </p>
          </div>
        </div>
      </section>

      <CodeSnippet
        title="Dubbo 一致性哈希负载均衡默认关键参数"
        lang="Java"
        code={`// Dubbo ConsistentHashLoadBalance 默认虚拟节点数 = 160
@DubboReference(loadbalance = "consistenthash", parameters = {
  "hash.nodes", "160",      // 虚拟节点数，越均匀但内存微增
  "hash.arguments", "0"     // 对第 0 个参数（如 userId）做哈希，保证同用户打到同一节点
})
private OrderService orderService;`}
      />

      <FollowUpPanel
        items={[
          {
            q: '普通 hash(key) % N 扩容时和一致性哈希相比差在哪？',
            intent: '考察缓存/有状态路由基础',
            answer:
              '普通取模 N→N+1 时约 N/(N+1)（超过 75%–90%）的 Key 会换节点，瞬间造成全集群缓存失效雪崩；一致性哈希新增节点仅影响约 1/(N+1) 的数据迁移。',
          },
          {
            q: '什么时候应该用策略模式 + Spring 工厂，什么时候该用 Dubbo SPI？',
            intent: '考察技术选型克制力',
            answer:
              '普通业务应用内扩展（不同支付渠道、优惠券规则）用 Spring 注入 List<Strategy> / Map 注册表即可，简洁够用；需要做成通用框架/中间件供外部依赖方按配置热插拔扩展时，再上 Dubbo SPI 或 JDK ServiceLoader。',
          },
        ]}
      />
    </div>
  );
}
