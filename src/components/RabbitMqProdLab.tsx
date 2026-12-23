/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { FollowUpPanel, LabHero } from './lab/LabKit';

export function RabbitMqProdLab() {
  const [prefetch, setPrefetch] = useState(50);
  const [consumers, setConsumers] = useState(3);
  const [slowConsumer, setSlowConsumer] = useState(true);

  const inFlight = prefetch * consumers;
  const imbalanced = slowConsumer && prefetch > 10;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        eyebrow="数据库与中间件 · 灵活路由消息队列"
        title="RabbitMQ 生产实战：Exchange 路由、Prefetch 与积压治理"
        description={
          <>
            与偏向高吞吐日志流的 Kafka 不同，RabbitMQ 的核心价值是<strong className="text-[#0F172A]">灵活路由（Direct / Topic / Fanout）与细粒度确认</strong>。
            但用错 <code className="font-mono text-[#B91C1C]">prefetch</code> 或缺少死信隔离，会让单台慢节点拖累整个队列。
          </>
        }
      />

      <section
        id="rmq-routing"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">
            实验 01 · Exchange 路由模型与 TTL + DLX 延迟死信
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            消息先发给交换机，再依据 BindingKey 精确路由到目标队列
          </h2>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1.5">
            <div className="font-mono font-bold text-[#1D4ED8]">Direct / Topic / Fanout</div>
            <p className="text-[#334155] leading-relaxed">
              Direct 精确匹配键；Topic 支持 <code className="font-mono">*</code> / <code className="font-mono">#</code> 通配符多维路由；Fanout 忽略键直接广播所有绑定队列。
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1.5">
            <div className="font-mono font-bold text-[#B45309]">TTL + DLX 延迟陷阱</div>
            <p className="text-[#334155] leading-relaxed">
              仅队列头元素过期才会被投递至死信交换机，混放不同 TTL 会引发“队头阻塞”；任意延迟需求应按档建队列或用延迟插件。
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1.5">
            <div className="font-mono font-bold text-[#0F766E]">可靠三件套</div>
            <p className="text-[#334155] leading-relaxed">
              Publisher Confirm + Mandatory（防无路由静默丢弃）+ 持久化队列/消息 + 消费者手动 ACK 与业务幂等去重表。
            </p>
          </div>
        </div>
      </section>

      <section
        id="rmq-backlog"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 02 · Prefetch 预取失衡仿真
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              在途未确认上限：{inFlight} 条（{consumers} 个消费者 × prefetch {prefetch}）
            </h2>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={slowConsumer}
              onChange={(e) => setSlowConsumer(e.target.checked)}
              className="accent-[#B91C1C]"
            />
            模拟存在 1 台慢消费实例
          </label>
        </div>

        <div className="p-4 sm:p-6 space-y-4 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="bg-white border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">basic.qos prefetch</span>
                <span className={`font-mono font-bold ${prefetch > 20 ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>{prefetch}</span>
              </div>
              <input type="range" min={1} max={100} step={1} value={prefetch} onChange={(e) => setPrefetch(Number(e.target.value))} className="w-full accent-[#1D4ED8]" />
            </label>
            <label className="bg-white border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">消费者实例数</span>
                <span className="font-mono font-bold text-[#1D4ED8]">{consumers}</span>
              </div>
              <input type="range" min={1} max={12} step={1} value={consumers} onChange={(e) => setConsumers(Number(e.target.value))} className="w-full accent-[#0F766E]" />
            </label>
          </div>

          <div
            className={`p-3.5 rounded-lg border text-xs flex items-start gap-2 leading-relaxed ${
              imbalanced
                ? 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]'
                : 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
            }`}
          >
            {imbalanced ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B91C1C]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E]" />
            )}
            <span>
              {imbalanced
                ? `负载失衡警告：慢实例同样被一次性推送了 ${prefetch} 条未 ACK 消息并滞留内存，快实例却可能空转！应将 prefetch 调小（耗时任务常设 1~5），配合最大重试后入 DLQ。`
                : '分配均衡：较小 prefetch 配合公平分发能让空闲快的消费者持续拉取处理，并在进程重启时减少未确认重投风暴。'}
            </span>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'RabbitMQ 发生严重消息积压，第一步是直接狂加消费者吗？',
            intent: '考察积压处置的瓶颈定位顺序。',
            answer:
              '先判瓶颈：如果下游 DB/三方接口已经打满或毒丸消息反复重试，盲目扩消费者只会加速雪崩。应先止血限流/把毒丸转死信，确认下游有余量后再扩消费者或启用临时分流消费程序批量转储削峰。',
          },
          {
            q: '既然有了 Kafka，为什么很多业务系统依然保留 RabbitMQ？',
            intent: '考察中间件选型权衡能力。',
            answer:
              'Kafka 强在超高吞吐、顺序日志流与长周期回放，但不擅长按复杂规则路由、单条延迟与细粒度确认；业务事件调度、任务通知与低延迟多路由场景用 RabbitMQ 往往开发与运维成本更低。',
          },
        ]}
      />
    </div>
  );
}
