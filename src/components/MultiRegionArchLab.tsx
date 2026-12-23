import { useState } from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { CodeSnippet, FollowUpPanel, LabHero, StepController, useAutoStep } from './lab/LabKit';

type HaTopo = 'same_city' | 'two_city_three_dc' | 'unitized';

const TOPO_SPECS: Record<
  HaTopo,
  {
    label: string;
    rto: string;
    rpo: string;
    crossCityRtt: string;
    blastRadius: string;
    cost: string;
    summary: string;
  }
> = {
  same_city: {
    label: '同城双活',
    rto: '秒级 ~ 2 分钟',
    rpo: '≈ 0（同步半同步复制）',
    crossCityRtt: '同城 AZ 光纤 < 2ms',
    blastRadius: '无法抵御城市级断电/地震/网络光缆挖断',
    cost: '1.8x 基础设施成本',
    summary: '适合绝大多数成长型互联网业务：成本可控、一致性强，但城市级容灾能力弱。',
  },
  two_city_three_dc: {
    label: '两地三中心',
    rto: '5 ~ 30 分钟',
    rpo: '数秒（异地异步）',
    crossCityRtt: '仅主城读写，异地灾备平日不承压',
    blastRadius: '抗城市级灾难，但异地算力利用率低',
    cost: '2.5x ~ 3x 成本',
    summary: '金融与监管要求标配：异地只做冷/热备灾，切换需严格核对同步位点与人工授权。',
  },
  unitized: {
    label: '异地多活单元化',
    rto: '< 30 秒（按单元自动切流）',
    rpo: '极小窗口（需对账补偿）',
    crossCityRtt: '严禁跨城写，读写 100% 本单元闭环',
    blastRadius: '单城故障仅影响归属单元，其余 100% 正常',
    cost: '2.2x ~ 2.8x（全部参与承流）',
    summary: '超大规模电商/支付终极形态：按 userId 基因路由进独立 Cell（App+Redis+MQ+DB），彻底规避 30ms 跨城 RTT。',
  },
};

const FAILOVER_STEPS = [
  {
    title: '正常运行（全单元闭环）',
    bjStatus: 'HEALTHY',
    shStatus: 'HEALTHY',
    gwTarget: 'bj',
    fenceLocked: false,
    syncActive: true,
    detail: '北京用户（userId 偶数）流量进 Cell A，本机房 App → Redis → MySQL RTT < 1ms；上海用户同理进 Cell B。',
  },
  {
    title: '北京骨干光纤中断告警',
    bjStatus: 'LINK DOWN',
    shStatus: 'HEALTHY',
    gwTarget: 'bj_fail',
    fenceLocked: false,
    syncActive: false,
    detail: '多地拨测连续 3 次探测 Cell A 超时（错误率 > 80%），复制链路断开；注意此时可能只是“网络分区”，旧主库仍活着！',
  },
  {
    title: '防脑裂仲裁：吊销旧单元写权限',
    bjStatus: 'FENCED',
    shStatus: 'HEALTHY',
    gwTarget: 'draining',
    fenceLocked: true,
    syncActive: false,
    detail: '关键一步！向北京入口网关/DB 代理下发断写围栏（或依赖第三城仲裁节点抢租约），防止北京局部用户与上海新主同时双写产生脑裂脏数据。',
  },
  {
    title: '接入层 DNS/GW 秒级切流至上海备 Cell A\'',
    bjStatus: 'OFFLINE',
    shStatus: 'TAKEOVER',
    gwTarget: 'sh_all',
    fenceLocked: true,
    syncActive: false,
    detail: '将偶数 userId 的单元路由规则从 BJ 改为 SH Cell A\'，同时对余额/库存等强一致业务开启「短时降级或只读队列」保护。',
  },
  {
    title: '上海接管流量并承压观测',
    bjStatus: 'OFFLINE',
    shStatus: 'ACTIVE (2x LOAD)',
    gwTarget: 'sh_all',
    fenceLocked: true,
    syncActive: false,
    detail: '验证上海 Pod CPU、数据库连接池与 BBR 过载保护阈值，必要时将非核心推荐/日志链路熔断，死保核心下单与支付。',
  },
  {
    title: '北京恢复后：反向追平 + 对账 + 灰度回切',
    bjStatus: 'CATCHING UP',
    shStatus: 'ACTIVE',
    gwTarget: 'sh_all',
    fenceLocked: false,
    syncActive: true,
    detail: '严禁北京一恢复就直接切回流量！必须先以只读从库身份追平上海新增 Binlog，校验断网窗口差异账单，再按 1%→10%→100% 灰度回切。',
  },
];

export function MultiRegionArchLab() {
  const [topo, setTopo] = useState<HaTopo>('unitized');
  const pager = useAutoStep(FAILOVER_STEPS.length, 2100);
  const spec = TOPO_SPECS[topo];
  const st = FAILOVER_STEPS[pager.step];

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="ha-multi-region"
        eyebrow="v3 专家架构 · 高可用容灾（HA）"
        title="异地多活、单元化闭环与机房级断网切流"
        description={
          <>
            跨城双活绝对不能让北京服务直连上海数据库：一次下单含{' '}
            <strong className="text-[#0F172A]">20 次 DB/RPC 调用 × 30ms 跨城 RTT = 600ms</strong>，连接池瞬间打爆。
            通过分步演练看清如何用「单元化闭环 + 防脑裂仲裁」守住 RTO 与数据一致性。
          </>
        }
      />

      {/* Topology Compare + Animated Failover */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(Object.keys(TOPO_SPECS) as HaTopo[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTopo(k)}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  topo === k ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {TOPO_SPECS[k].label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => pager.setStep(pager.step === 0 ? 1 : 0)}
            className={`px-3.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 self-start lg:self-auto ${
              pager.step > 0
                ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
                : 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
            }`}
          >
            {pager.step > 0 ? <AlertTriangle className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            {pager.step > 0 ? '演练中：切回正常态' : '触发北京光纤中断演练'}
          </button>
        </div>

        <div id="ha-failover-steps" className="p-4 sm:p-6 space-y-5 canvas-grid">
          {/* Interactive SVG Cross-Region Topology */}
          <div className="overflow-x-auto subtle-scroll bg-white border border-[#E2E6EC] rounded-lg p-3 sm:p-4">
            <svg
              viewBox="0 0 880 300"
              className="w-full min-w-[640px] h-auto block"
              role="img"
              aria-label="北京上海异地多活单元化拓扑与切流状态图"
            >
              {/* Global Traffic / DNS */}
              <rect x="330" y="14" width="220" height="48" rx="8" fill="#EFF6FF" stroke="#1D4ED8" strokeWidth="1.5" />
              <text x="440" y="34" textAnchor="middle" className="fill-[#0F172A] text-[12px] font-bold">
                全局接入层（DNS / 单元路由网关）
              </text>
              <text x="440" y="51" textAnchor="middle" className="fill-[#1D4ED8] text-[10px] font-mono">
                {st.gwTarget === 'sh_all'
                  ? '偶数 + 奇数 → 全部切至上海'
                  : st.gwTarget === 'draining'
                    ? '冻结偶数写流量 · 等待仲裁'
                    : '偶数 → 北京 Cell A · 奇数 → 上海 Cell B'}
              </text>

              {/* Arbitrator Node */}
              <rect
                x="355"
                y="120"
                width="170"
                height="52"
                rx="8"
                fill={st.fenceLocked ? '#FEF3C7' : '#F8FAFC'}
                stroke={st.fenceLocked ? '#B45309' : '#CBD5E1'}
                strokeWidth="1.5"
              />
              <text x="440" y="142" textAnchor="middle" className="fill-[#0F172A] text-[11px] font-bold">
                第三城仲裁中心（GZ）
              </text>
              <text
                x="440"
                y="159"
                textAnchor="middle"
                className={`text-[10px] font-mono ${st.fenceLocked ? 'fill-[#B45309] font-bold' : 'fill-[#64748B]'}`}
              >
                {st.fenceLocked ? 'FENCING LOCK 已吊销 BJ 写权' : 'Raft 租约心跳正常'}
              </text>

              {/* Beijing Cell */}
              <rect
                x="30"
                y="102"
                width="265"
                height="168"
                rx="10"
                fill={st.bjStatus === 'HEALTHY' ? '#FFFFFF' : '#FEF2F2'}
                stroke={st.bjStatus === 'HEALTHY' ? '#0F766E' : '#B91C1C'}
                strokeWidth="2"
              />
              <text x="50" y="128" className="fill-[#0F172A] text-[13px] font-bold">
                北京机房 · Cell A (userId 偶数)
              </text>
              <text
                x="276"
                y="128"
                textAnchor="end"
                className={`text-[10px] font-mono font-bold ${
                  st.bjStatus === 'HEALTHY' ? 'fill-[#0F766E]' : 'fill-[#B91C1C]'
                }`}
              >
                {st.bjStatus}
              </text>
              <rect x="50" y="144" width="106" height="44" rx="6" fill="#F8FAFC" stroke="#CBD5E1" />
              <text x="103" y="164" textAnchor="middle" className="fill-[#0F172A] text-[11px] font-semibold">App + Redis</text>
              <text x="103" y="179" textAnchor="middle" className="fill-[#64748B] text-[9px] font-mono">RTT &lt; 1ms</text>
              <rect x="170" y="144" width="106" height="44" rx="6" fill="#F8FAFC" stroke="#CBD5E1" />
              <text x="223" y="164" textAnchor="middle" className="fill-[#0F172A] text-[11px] font-semibold">MySQL 主库 A</text>
              <text x="223" y="179" textAnchor="middle" className="fill-[#64748B] text-[9px] font-mono">
                {st.fenceLocked ? 'READ ONLY 围栏' : 'RW 写入中'}
              </text>
              <rect x="50" y="204" width="226" height="46" rx="6" fill="#F1F5F9" stroke="#E2E6EC" />
              <text x="163" y="224" textAnchor="middle" className="fill-[#334155] text-[10px] font-semibold">
                Cell B' 热备从库（接收上海异步 Binlog）
              </text>
              <text x="163" y="240" textAnchor="middle" className="fill-[#64748B] text-[9px] font-mono">
                {st.syncActive ? '复制延迟 ~120ms' : '复制链路中断'}
              </text>

              {/* Shanghai Cell */}
              <rect
                x="585"
                y="102"
                width="265"
                height="168"
                rx="10"
                fill="#FFFFFF"
                stroke="#0F766E"
                strokeWidth="2"
              />
              <text x="605" y="128" className="fill-[#0F172A] text-[13px] font-bold">
                上海机房 · Cell B (userId 奇数)
              </text>
              <text
                x="832"
                y="128"
                textAnchor="end"
                className={`text-[10px] font-mono font-bold ${
                  st.shStatus.includes('2x') ? 'fill-[#B45309]' : 'fill-[#0F766E]'
                }`}
              >
                {st.shStatus}
              </text>
              <rect x="605" y="144" width="106" height="44" rx="6" fill="#F8FAFC" stroke="#CBD5E1" />
              <text x="658" y="164" textAnchor="middle" className="fill-[#0F172A] text-[11px] font-semibold">App + Redis</text>
              <text x="658" y="179" textAnchor="middle" className="fill-[#64748B] text-[9px] font-mono">
                {st.gwTarget === 'sh_all' ? '承接 100% 流量' : 'RTT < 1ms'}
              </text>
              <rect x="725" y="144" width="106" height="44" rx="6" fill="#F8FAFC" stroke="#CBD5E1" />
              <text x="778" y="164" textAnchor="middle" className="fill-[#0F172A] text-[11px] font-semibold">MySQL 主库 B</text>
              <text x="778" y="179" textAnchor="middle" className="fill-[#64748B] text-[9px] font-mono">奇数 RW</text>
              <rect
                x="605"
                y="204"
                width="226"
                height="46"
                rx="6"
                fill={st.gwTarget === 'sh_all' ? '#FEF3C7' : '#F1F5F9'}
                stroke={st.gwTarget === 'sh_all' ? '#B45309' : '#E2E6EC'}
              />
              <text x="718" y="224" textAnchor="middle" className="fill-[#0F172A] text-[10px] font-semibold">
                Cell A' 备库（接管北京偶数用户写）
              </text>
              <text x="718" y="240" textAnchor="middle" className="fill-[#64748B] text-[9px] font-mono">
                {st.gwTarget === 'sh_all' ? 'PROMOTED → RW 主库' : 'STANDBY 热备'}
              </text>

              {/* Routing Lines */}
              <path
                d="M 380 62 C 300 72, 200 74, 165 102"
                fill="none"
                stroke={st.gwTarget === 'bj' ? '#0F766E' : '#B91C1C'}
                strokeWidth="2.5"
                strokeDasharray={st.gwTarget === 'bj' ? '6 4' : '4 5'}
                className={st.gwTarget === 'bj' ? 'animate-flow-line' : ''}
              />
              <path
                d="M 500 62 C 580 72, 680 74, 715 102"
                fill="none"
                stroke={st.gwTarget === 'sh_all' ? '#B45309' : '#0F766E'}
                strokeWidth={st.gwTarget === 'sh_all' ? '3.5' : '2.5'}
                className="animate-flow-line"
              />

              {/* Cross-City Sync Line */}
              <line
                x1="295"
                y1="227"
                x2="585"
                y2="227"
                stroke={st.syncActive ? '#1D4ED8' : '#B91C1C'}
                strokeWidth="2"
                strokeDasharray={st.syncActive ? '6 4' : '3 6'}
                className={st.syncActive ? 'animate-flow-line' : ''}
              />
              <text
                x="440"
                y="219"
                textAnchor="middle"
                className={`text-[10px] font-mono font-semibold ${st.syncActive ? 'fill-[#1D4ED8]' : 'fill-[#B91C1C]'}`}
              >
                {st.syncActive ? '跨城异步复制 DRC / Binlog (~30ms RTT)' : '✕ 跨城专线中断'}
              </text>
            </svg>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 text-xs sm:text-[13px] leading-relaxed text-[#334155]">
            <strong className="text-[#0F172A]">当前阶段（{st.title}）：</strong>
            {st.detail}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="bg-white border border-[#E2E6EC] rounded-md p-3.5">
              <div className="text-[#64748B]">恢复时间 RTO</div>
              <div className="mt-1 font-bold text-[#0F172A]">{spec.rto}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-3.5">
              <div className="text-[#64748B]">丢失窗口 RPO</div>
              <div className="mt-1 font-bold text-[#0F172A]">{spec.rpo}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-3.5">
              <div className="text-[#64748B]">跨城调用约束</div>
              <div className="mt-1 font-bold text-[#0F172A]">{spec.crossCityRtt}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-3.5">
              <div className="text-[#64748B]">故障爆炸半径</div>
              <div className="mt-1 font-bold text-[#0F172A]">{spec.blastRadius}</div>
            </div>
          </div>
        </div>

        <StepController
          step={pager.step}
          total={FAILOVER_STEPS.length}
          label={st.title}
          isPlaying={pager.isPlaying}
          onPrev={pager.prev}
          onNext={pager.next}
          onTogglePlay={pager.togglePlay}
          onReset={pager.reset}
        />
      </section>

      <CodeSnippet
        title="单元路由网关伪代码（按 userId 基因 + 异常熔断切单元）"
        lang="Java"
        code={`String resolveTargetUnit(long userId, RouteConfig cfg) {
  String homeUnit = (userId % 2 == 0) ? "BJ_CELL_A" : "SH_CELL_B";
  // 若归属单元被仲裁围栏摘除，路由至异地热备单元，避免跨城写
  if (cfg.isFenced(homeUnit)) {
    return cfg.getFailoverUnit(homeUnit); // e.g., "SH_CELL_A_BACKUP"
  }
  return homeUnit;
}`}
        note="真正落地时，单元路由标识会同时嵌入用户 ID、订单 ID、Session Cookie 与 MQ Message Tag，确保全链路同单元闭环。"
      />

      <FollowUpPanel
        items={[
          {
            q: '中心表（如全局商品库存、全局活动配置）无法按 userId 切分怎么办？',
            intent: '考察是否真做过多活而非背概念',
            answer:
              '分为两类：① 读多写少（商品详情/类目）：部署「中心写 + 各单元异步只读缓存/从库」，读本单元 RTT < 1ms；② 强一致写（核心资金/全局库存）：必须收口到单一中心单元（如上海中心库）写，或按库存段预先分配配额到各单元独立扣减。',
          },
          {
            q: '光纤中断后立刻切换主库，怎么避免“旧主还活着”引发脑裂双写？',
            intent: '考察网络分区与分布式一致性常识',
            answer:
              '不能只靠双机互探！必须引入第三地独立仲裁（如广州）以及可吊销的「写围栏」（Fencing）：只有持有最新 epoch 租约的单元才允许向 DB Proxy / 存储引擎写入；旧主收到旧 epoch 写入直接拒绝。',
          },
          {
            q: '为什么不能在北京网络一恢复时就把流量瞬间切回去？',
            intent: '考察真实容灾复盘经验',
            answer:
              '断网期间上海产生了大量新订单和余额变动，直接回切会产生新旧双写冲突。正确 SOP 是：北京先降为只读追平上海 Binlog → 离线/准实时比对断网窗口差异账单 → 确认无积压后再按 1% → 10% → 50% → 100% 灰度回切。',
          },
        ]}
      />
    </div>
  );
}
