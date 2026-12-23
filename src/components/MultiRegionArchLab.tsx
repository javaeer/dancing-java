import { useState } from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';

type HaTopo = 'same_city' | 'two_city_three_dc' | 'unitized';

const TOPO_SPECS: Record<
  HaTopo,
  {
    label: string;
    rto: string;
    rpo: string;
    crossCityWrite: string;
    blastRadius: string;
    summary: string;
  }
> = {
  same_city: {
    label: '同城双活（双可用区）',
    rto: '秒级 ~ 分钟级',
    rpo: '≈ 0（低延迟同步）',
    crossCityWrite: '同城光纤 RTT < 2ms，可同步双写',
    blastRadius: '无法抵御城市级自然灾害/断电',
    summary: '适合绝大多数成长型互联网业务，成本可控且数据强一致。',
  },
  two_city_three_dc: {
    label: '两地三中心（冷/热备灾）',
    rto: '数分钟 ~ 数十分钟',
    rpo: '数秒（异地异步复制）',
    crossCityWrite: '仅主城承载读写，异地灾备平日闲置',
    blastRadius: '可抗城市级灾难，但异地资源利用率低',
    summary: '银行/金融监管标配，确保极端灾难后数据不丢失。',
  },
  unitized: {
    label: '异地多活单元化（Cell-based）',
    rto: '秒级切流（按单元）',
    rpo: '极端断网下存在极小窗口',
    crossCityWrite: '严禁跨城写！所有读写在用户归属单元内闭环',
    blastRadius: '单城断网仅影响该单元，其他城市 100% 正常',
    summary: '阿里/字节/美团超大规模终极架构：按 userId 哈希路由进独立单元（自有 App+Redis+MQ+DB），杜绝跨城 30ms+ RTT 拖垮交易。',
  },
};

export function MultiRegionArchLab() {
  const [topo, setTopo] = useState<HaTopo>('unitized');
  const [bjDown, setBjDown] = useState(false);

  const spec = TOPO_SPECS[topo];

  return (
    <div id="ha-multi-region" className="max-w-[1320px] mx-auto px-6 py-12 space-y-10">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v3 专家第二波 · 高可用架构（HA & 容灾演练）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          异地多活、单元化闭环与机房级断网切流
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          为什么跨城双活不能简单让北京服务直接连上海数据库？因为 <strong>一次业务请求含 20 次 DB/RPC 调用 × 30ms 跨城 RTT = 600ms</strong>。
          单元化架构（Unitization）正是为了消灭跨城同步写！
        </p>
      </section>

      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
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
            onClick={() => setBjDown((v) => !v)}
            className={`px-3.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 ${
              bjDown ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]' : 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
            }`}
          >
            {bjDown ? <AlertTriangle className="w-3.5 h-3.5" /> : <ShieldCheck className="w-3.5 h-3.5" />}
            {bjDown ? '演练中：北京机房光纤中断（点击恢复）' : '模拟：北京机房光纤中断'}
          </button>
        </div>

        <div className="p-6 space-y-6 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div
              className={`rounded-lg border-2 p-5 space-y-2 transition-colors ${
                bjDown ? 'bg-[#FEF2F2] border-[#B91C1C]' : 'bg-white border-[#0F766E]/60'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="text-sm font-bold text-[#0F172A]">北京单元（Cell A · userId 偶数）</div>
                <span className={`text-xs font-mono font-bold ${bjDown ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                  {bjDown ? 'OFFLINE' : 'HEALTHY'}
                </span>
              </div>
              <p className="text-xs text-[#475569]">
                {bjDown
                  ? topo === 'unitized'
                    ? '接入层 DNS/GW 秒级将该单元流量切至上海备用 Cell A\'，并先做防脑裂锁确认后开放接管。'
                    : topo === 'two_city_three_dc'
                      ? '需运维确认异地灾备同步位点，分钟级人工/半自动拉起切换。'
                      : '若为城市级断电，同城两个可用区同时受损！'
                  : 'App → 本单元 Redis → 本单元 MySQL 主库（RTT < 1ms 全闭环）。'}
              </p>
            </div>

            <div className="bg-white rounded-lg border-2 border-[#0F766E]/60 p-5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-sm font-bold text-[#0F172A]">上海单元（Cell B · userId 奇数）</div>
                <span className="text-xs font-mono font-bold text-[#0F766E]">HEALTHY</span>
              </div>
              <p className="text-xs text-[#475569]">
                {bjDown && topo === 'unitized'
                  ? 'Cell B 原有奇数用户 100% 零感知正常运行，同时接管迁入流量。'
                  : '独立承担本单元用户读写，通过异步复制向异地保持热备镜像。'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4">
              <div className="text-[#64748B]">恢复时间目标（RTO）</div>
              <div className="mt-1 font-bold text-[#0F172A]">{spec.rto}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4">
              <div className="text-[#64748B]">数据丢失窗口（RPO）</div>
              <div className="mt-1 font-bold text-[#0F172A]">{spec.rpo}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4">
              <div className="text-[#64748B]">跨城调用特征</div>
              <div className="mt-1 font-bold text-[#0F172A]">{spec.crossCityWrite}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4">
              <div className="text-[#64748B]">故障爆炸半径</div>
              <div className="mt-1 font-bold text-[#0F172A]">{spec.blastRadius}</div>
            </div>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-md p-4 text-xs text-[#475569] leading-relaxed">
            <strong className="text-[#0F172A]">专家架构点评：</strong>
            {spec.summary}
          </div>
        </div>
      </section>
    </div>
  );
}
