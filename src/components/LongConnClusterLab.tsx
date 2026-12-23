/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { FollowUpPanel, LabHero } from './lab/LabKit';

export function LongConnClusterLab() {
  const [strategy, setStrategy] = useState<'burst' | 'jitter'>('jitter');

  // Relative normalized reconnect load curve across 10 time slices (unitless %)
  const burstCurve = [100, 96, 88, 52, 24, 15, 10, 8, 6, 6];
  const jitterCurve = [28, 34, 30, 26, 22, 18, 16, 12, 9, 8];
  const curve = strategy === 'burst' ? burstCurve : jitterCurve;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        eyebrow="云原生 & AI · 有状态连接集群"
        title="长连接集群：容量三约束、重连风暴与多节点会话路由"
        description={
          <>
            长连接系统的真正成本往往在<strong className="text-[#0F172A]">“维持连接与发布抖动”</strong>而非单条消息。
            通过分批重启、退避随机抖动（Jitter）与“在线直推 + 离线补拉”，才能让有状态网关平稳度过每一次发版。
          </>
        }
      />

      <section
        id="lc-storm"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 01 · 发布期重连风暴对比（相对握手负载 %）
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              对比“全量瞬间重启”与“分批发布 + 指数退避随机抖动”
            </h2>
          </div>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
            <button
              type="button"
              onClick={() => setStrategy('burst')}
              className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                strategy === 'burst' ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-[#475569]'
              }`}
            >
              全量瞬时重启
            </button>
            <button
              type="button"
              onClick={() => setStrategy('jitter')}
              className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                strategy === 'jitter' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'
              }`}
            >
              分批 + Jitter 退避
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5">
            <div className="h-44 flex items-end justify-between gap-2">
              {curve.map((val, idx) => (
                <div key={idx} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                  <span className="text-[10px] font-mono text-[#64748B] tabular-nums">{val}%</span>
                  <div
                    style={{ height: `${val}%` }}
                    className={`w-full rounded-t transition-all duration-300 ${
                      strategy === 'burst' && val >= 70
                        ? 'bg-[#B91C1C]'
                        : strategy === 'burst'
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#0F766E]'
                    }`}
                  />
                  <span className="text-[10px] font-mono text-[#94A3B8]">T+{idx}</span>
                </div>
              ))}
            </div>
          </div>

          <div
            className={`p-3.5 rounded-lg border text-xs flex items-start gap-2 leading-relaxed ${
              strategy === 'burst'
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'
                : 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
            }`}
          >
            {strategy === 'burst' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E]" />
            )}
            <span>
              {strategy === 'burst'
                ? '风险：全员同一秒重连，CPU 被 TLS 握手与鉴权查询瞬间打满，超时后再次触发整齐划一的重试波峰。'
                : '稳态：分批摘流重启配合客户端 exponential backoff + random jitter（随机打散延迟），把瞬时洪峰平滑摊平到可控窗口内。'}
            </span>
          </div>
        </div>
      </section>

      <section
        id="lc-route"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">
            实验 02 · 多节点会话路由与可靠投递模型
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            区分连接（Connection）、会话（Session）与用户（User 多端）
          </h2>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1.5">
            <div className="font-mono font-bold text-[#1D4ED8]">01 · 分布式路由表</div>
            <p className="text-[#334155] leading-relaxed">
              Redis 记录 userId → (nodeId, deviceId, connEpoch)。跨节点发消息经内部 RPC/MQ 投递给目标网关节点本地 Channel。
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1.5">
            <div className="font-mono font-bold text-[#0F766E]">02 · 在线直推 + 离线补拉</div>
            <p className="text-[#334155] leading-relaxed">
              业务消息先落库持久化并赋予递增 seq，在线尝试实时推送；客户端重连后携带 lastAckSeq 拉取缺口，靠幂等去重。
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1.5">
            <div className="font-mono font-bold text-[#B45309]">03 · 容量三约束</div>
            <p className="text-[#334155] leading-relaxed">
              每节点同时受限于可用内存（上下文与缓冲）、操作系统文件句柄（ulimit -n / sysctl fs.file-max）与心跳/业务处理速率。
            </p>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '心跳间隔应该如何定？为什么不能拍脑袋填 3 秒？',
            intent: '考察网络中间件 NAT 超时与耗电/带宽权衡。',
            answer:
              '心跳上限受链路中间 NAT/负载均衡空闲超时限制（须小于最短 NAT 回收期）；下限则受终端耗电、弱网误判掉线率与服务端无效帧开销约束。正确做法是依据目标网络环境测算并预留多倍容忍窗口。',
          },
          {
            q: '用户刚从节点 A 断线重连到节点 B，A 的迟到断连事件会不会误删路由？',
            intent: '考察分布式状态并发竞态防护。',
            answer:
              '会！因此路由表必须保存连接版本号（connEpoch）或 connId，节点 A 清理路由时用 Lua/CAS 校验“当前记录仍属于我这次 connId”才允许删除。',
          },
        ]}
      />
    </div>
  );
}
