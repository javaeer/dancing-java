/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { FollowUpPanel, LabHero } from './lab/LabKit';

type TraceScenario = 'ok' | 'unauth' | 'ratelimit' | 'timeout';

const STAGES = [
  { id: 'tls', label: 'TLS 终结 & X-Forwarded 清洗' },
  { id: 'route', label: '路由匹配 & 灰度权重' },
  { id: 'auth', label: 'JWT/签名校验 & 身份透传' },
  { id: 'limit', label: '限流配额（按租户/IP/接口）' },
  { id: 'downstream', label: '转发下游微服务（单层超时）' },
] as const;

export function ApiGatewayLab() {
  const [scenario, setScenario] = useState<TraceScenario>('ok');
  const stopIdx =
    scenario === 'unauth' ? 2 : scenario === 'ratelimit' ? 3 : scenario === 'timeout' ? 4 : -1;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        eyebrow="Spring 与分布式 · 统一入口边界"
        title="API 网关：路由、鉴权、流量治理与防重试风暴"
        description={
          <>
            网关只做三件横切基础设施的事：<strong className="text-[#0F172A]">路由转发、统一鉴权透传、流量保护</strong>。
            相比线程阻塞模型（Zuul 1），响应式非阻塞网关（Spring Cloud Gateway / Envoy）在下游变慢时不易迅速耗尽线程池拖垮全站。
          </>
        }
      />

      <section
        id="gw-pipeline"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 01 · 请求穿越过滤器链追踪
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              切换异常场景，查看请求在哪一层被安全拦截
            </h2>
          </div>
          <div className="flex flex-wrap gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
            {(
              [
                ['ok', '正常放行 200'],
                ['unauth', '令牌失效 401'],
                ['ratelimit', '触发限流 429'],
                ['timeout', '下游超时 504'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setScenario(k)}
                className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                  scenario === k ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-3 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
            {STAGES.map((stage, idx) => {
              const blocked = idx === stopIdx;
              const skipped = stopIdx !== -1 && idx > stopIdx;
              return (
                <div
                  key={stage.id}
                  className={`p-3.5 rounded-lg border text-xs space-y-1.5 ${
                    blocked
                      ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
                      : skipped
                      ? 'bg-[#F8FAFC] border-[#E2E6EC] opacity-50'
                      : 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] font-bold">
                    <span>0{idx + 1}</span>
                    {blocked ? <XCircle className="w-4 h-4" /> : !skipped ? <CheckCircle2 className="w-4 h-4" /> : null}
                  </div>
                  <div className="font-semibold leading-snug">{stage.label}</div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-[#475569]">
            {scenario === 'ok' && '请求通过全部前置校验，清洗外部伪造身份头后注入可信 X-User-Id / X-Tenant-Id 与 traceId 转发下游。'}
            {scenario === 'unauth' && '鉴权失败在网关层快速返回 401，零压力打到后端业务服务与数据库连接池。'}
            {scenario === 'ratelimit' && '令牌桶耗尽直接返回 429 Too Many Requests，并告知上游勿立即重试。'}
            {scenario === 'timeout' && '下游响应超出网关预算，快速返回 504 并释放连接，避免非阻塞事件循环堆积请求。'}
          </p>
        </div>
      </section>

      <section
        id="gw-retry"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">
            实验 02 · 超时递减与重试风暴放大公式
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            为什么 3 层各配“重试 3 次”会把 1 个请求放大成 27 倍流量？
          </h2>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-[#FEF2F2]/70 border border-[#FECACA] space-y-1">
            <div className="font-mono font-bold text-[#B91C1C]">反例：多层无脑重试</div>
            <p className="text-[#7F1D1D] leading-relaxed">
              网关(3x) × BFF(3x) × RPC 客户端(3x) = 27x 流量洪峰，写接口还会造成重复扣款风险。
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] space-y-1">
            <div className="font-mono font-bold text-[#0F766E]">正例：单层 + 仅幂等读</div>
            <p className="text-[#115E59] leading-relaxed">
              仅在最靠近下游的一层对幂等 GET/查询做有限退避重试，并附带 Retry Budget（重试占比上限）。
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1">
            <div className="font-mono font-bold text-[#1D4ED8]">超时漏斗预算</div>
            <p className="text-[#334155] leading-relaxed">
              入口网关 3s &gt; 聚合服务 2s &gt; 原子服务 800ms &gt; DB/Redis 200ms，严禁下游超时大于上游。
            </p>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '网关应该直接做多个微服务接口的业务聚合吗？',
            intent: '考察网关与 BFF 职责边界。',
            answer:
              '通常不建议。网关是全站统一流量入口，一旦塞入重业务编排或慢聚合，某个冷门业务的故障就可能拖垮网关影响所有健康接口。复杂聚合应下沉至独立 BFF 层并与网关隔离部署。',
          },
          {
            q: '网关校验完 JWT 透传 X-User-Id 给下游，有什么安全前提？',
            intent: '考察零信任边界与头伪造防护。',
            answer:
              '必须在网关入口先剥离客户端自带的同名 Header，防止攻击者伪造管理员身份；同时确保内网服务不直接暴露公网，必要时配合内网 mTLS 或二次签名校验防止内网横向越权。',
          },
        ]}
      />
    </div>
  );
}
