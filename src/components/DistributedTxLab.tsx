import { useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { FollowUpPanel } from './lab/LabKit';

type TxMode = 'seata_at' | 'tcc' | 'mq_half';

interface TxStep {
  phase: string;
  orderSvc: string;
  stockSvc: string;
  coordinator: string;
  note: string;
}

function getTxSteps(mode: TxMode, shouldFail: boolean): TxStep[] {
  if (mode === 'seata_at') {
    if (shouldFail) {
      return [
        { phase: '1. 开启全局事务', orderSvc: '@GlobalTransactional 发起', stockSvc: '等待', coordinator: 'TC 分配全局 XID', note: '所有下游 RPC 透传同一个 XID。' },
        { phase: '2. 分支一阶段提交', orderSvc: '写订单 + 写 undo_log 后提交本地事务', stockSvc: '扣库存业务异常抛出！', coordinator: '记录订单分支已成功、库存分支失败', note: 'AT 模式不阻塞长事务锁，一阶段已释放本地行锁，靠 undo_log + 全局锁兜底。' },
        { phase: '3. 二阶段全局回滚', orderSvc: 'TC 通知回滚 → 按 before_image 生成反向 INSERT/DELETE 补偿', stockSvc: '本地事务已回滚', coordinator: '向所有已注册分支发送 Rollback', note: '若此时有其他全局事务正在改同一行，会被全局锁拦截，防止脏写。' },
        { phase: '4. 释放并结束', orderSvc: '清理 undo_log，订单已撤销', stockSvc: '库存保持原值', coordinator: '全局事务状态 = Rollbacked', note: '优点：业务零侵入；缺点：高并发热点行争抢全局锁性能下降。' },
      ];
    }
    return [
      { phase: '1. 开启全局事务', orderSvc: '@GlobalTransactional 发起', stockSvc: '等待', coordinator: 'TC 分配全局 XID', note: 'TC（Transaction Coordinator）登记全局事务上下文。' },
      { phase: '2. 一阶段业务 + 快照', orderSvc: '写订单 + 写 undo_log（前后镜像）提交', stockSvc: '扣库存 + 写 undo_log 提交', coordinator: 'TC 登记两分支并持有全局锁', note: 'Seata AT 通过解析 SQL 自动生成 before/after 镜像，无需手写回滚代码。' },
      { phase: '3. 二阶段异步提交', orderSvc: '异步批量删除 undo_log', stockSvc: '异步批量删除 undo_log', coordinator: '立即释放全局锁，返回成功', note: '因为一阶段业务已真正落库提交，二阶段只做快照清理，吞吐极高。' },
    ];
  }

  if (mode === 'tcc') {
    if (shouldFail) {
      return [
        { phase: '1. Try 预留资源', orderSvc: '创建状态=INIT 订单', stockSvc: '冻结库存失败（余额不足/超时）', coordinator: 'TM 决定触发 Cancel', note: 'Try 负责检查并预留资源，不直接永久扣减。' },
        { phase: '2. Cancel 补偿释放', orderSvc: '将 INIT 订单改为 CLOSED', stockSvc: '需防范「空回滚」与「悬挂」', coordinator: '反复重试 Cancel 直到全部返回成功', note: '空回滚：Try 根本没执行到却收到 Cancel，需查控制表直接放行；悬挂：Cancel 先于 Try 到达，后续晚到的 Try 必须拒绝！' },
        { phase: '3. 事务终态', orderSvc: '订单已关闭（支持幂等）', stockSvc: '冻结量为 0', coordinator: '全局状态 = Cancelled', note: 'TCC 三阶段接口都必须保证幂等、防空回滚、防悬挂，常用于资金/账户核心链路。' },
      ];
    }
    return [
      { phase: '1. Try 预留资源', orderSvc: '创建 INIT 订单', stockSvc: 'available -= 1, frozen += 1', coordinator: '记录两分支 Try 均成功', note: '资源先“冻结”，对其他并发请求隔离。' },
      { phase: '2. Confirm 确认扣减', orderSvc: 'INIT → CREATED', stockSvc: 'frozen -= 1（真正扣减完成）', coordinator: '异步重试 Confirm 确保最终成功', note: 'Try 成功后，Confirm 默认必须能成功，不再校验业务余额。' },
      { phase: '3. 事务终态', orderSvc: '订单生效', stockSvc: '库存最终一致', coordinator: '全局状态 = Committed', note: 'TCC 无全局锁瓶颈，性能远高于 AT，代价是业务侵入与开发成本最高。' },
    ];
  }

  // RocketMQ half message
  if (shouldFail) {
    return [
      { phase: '1. 发送 Half 半消息', orderSvc: '向 MQ 投递「扣库存」半消息', stockSvc: '不可见（暂不投递）', coordinator: 'Broker 持久化半消息到系统内部主题', note: '消费端此时完全看不到这条消息。' },
      { phase: '2. 执行本地事务失败', orderSvc: '写订单 DB 异常回滚（或进程突然宕机！）', stockSvc: '仍不可见', coordinator: '未收到 Commit，等待超时回查', note: '如果订单服务宕机，Broker 会主动向 Producer 集群发起「事务状态回查」。' },
      { phase: '3. 事务回查确认回滚', orderSvc: '回查本地事务日志表 → 查无此单 → 返回 ROLLBACK', stockSvc: '永远不会被消费', coordinator: 'Broker 删除半消息', note: '通过 MQ 半消息 + 回查机制，完美避免「DB 成功但发消息失败」或「发消息成功但 DB 回滚」的不一致。' },
    ];
  }
  return [
    { phase: '1. 发送 Half 半消息', orderSvc: '发送「扣库存」半消息', stockSvc: '不可见', coordinator: 'Broker 持久化半消息', note: '此时下游还收不到消息。' },
    { phase: '2. 执行本地事务', orderSvc: '本地 DB 创建订单成功 COMMIT', stockSvc: '等待', coordinator: '收到二次确认 COMMIT（或回查确认）', note: '核心本地事务与半消息发送解耦。' },
    { phase: '3. 消息投递与幂等消费', orderSvc: '流程结束', stockSvc: '收到消息并幂等扣减库存 + 手动 ACK', coordinator: '消息转为正式队列投递', note: '典型异步最终一致性（BASE 理论），吞吐最高，几乎是互联网下单标配。' },
  ];
}

export function DistributedTxLab() {
  const [mode, setMode] = useState<TxMode>('seata_at');
  const [shouldFail, setShouldFail] = useState(true);
  const [stepIdx, setStepIdx] = useState(0);
  const [tccCase, setTccCase] = useState<'empty' | 'suspend' | 'idempotent'>('empty');

  const steps = getTxSteps(mode, shouldFail);
  const clampedIdx = Math.min(stepIdx, steps.length - 1);
  const current = steps[clampedIdx];

  return (
    <div id="dist-tx" className="max-w-[1320px] mx-auto px-6 py-12 space-y-10">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v2 第二波 · 分布式事务与最终一致性
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          Seata AT、TCC 与 RocketMQ 半消息事务回查
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          跨服务「下单 + 扣库存」怎么保证数据一致？切换三种主流方案与失败注入，观察各自在
          <strong>业务侵入性、全局锁性能、空回滚/悬挂护栏</strong> 上的核心取舍。
        </p>
      </section>

      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(
              [
                { id: 'seata_at', label: 'Seata AT 模式' },
                { id: 'tcc', label: 'TCC 三阶段' },
                { id: 'mq_half', label: 'RocketMQ 事务消息' },
              ] as Array<{ id: TxMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setMode(opt.id);
                  setStepIdx(0);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  mode === opt.id ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setShouldFail((v) => !v);
                setStepIdx(0);
              }}
              className={`px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                shouldFail
                  ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
                  : 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
              }`}
            >
              {shouldFail ? '场景：异常回滚路径' : '场景：正常提交路径'}
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                disabled={clampedIdx === 0}
                className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                aria-label="上一步"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums text-[#475569] px-1">
                {clampedIdx + 1} / {steps.length}
              </span>
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                disabled={clampedIdx === steps.length - 1}
                className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                aria-label="下一步"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setStepIdx(0)}
                className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                aria-label="重置"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-6 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-1.5">
              <div className="text-[11px] font-mono text-[#1D4ED8] font-semibold">订单服务（Order）</div>
              <div className="text-xs font-medium text-[#0F172A] leading-relaxed">{current.orderSvc}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-1.5">
              <div className="text-[11px] font-mono text-[#B45309] font-semibold">
                {mode === 'mq_half' ? 'MQ Broker（半消息/回查）' : 'Seata TC（协调者）'}
              </div>
              <div className="text-xs font-medium text-[#0F172A] leading-relaxed">{current.coordinator}</div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-1.5">
              <div className="text-[11px] font-mono text-[#0F766E] font-semibold">库存服务（Stock）</div>
              <div className="text-xs font-medium text-[#0F172A] leading-relaxed">{current.stockSvc}</div>
            </div>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-1.5">
            <div className="text-sm font-bold text-[#0F172A]">{current.phase}</div>
            <p className="text-xs leading-relaxed text-[#475569]">{current.note}</p>
          </div>

          {/* Comparison Table */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse min-w-[600px]">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E6EC] text-[#64748B]">
                <tr>
                  <th className="py-2.5 px-4 font-medium">方案</th>
                  <th className="py-2.5 px-4 font-medium">一致性类型</th>
                  <th className="py-2.5 px-4 font-medium">业务侵入性</th>
                  <th className="py-2.5 px-4 font-medium">典型适用场景</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                <tr>
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#0F172A]">Seata AT</td>
                  <td className="py-2.5 px-4 text-[#475569]">弱强折中（全局锁）</td>
                  <td className="py-2.5 px-4 text-[#0F766E]">极低（自动 undo_log）</td>
                  <td className="py-2.5 px-4 text-[#475569]">中低并发内部业务、快速接入</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#0F172A]">TCC</td>
                  <td className="py-2.5 px-4 text-[#475569]">最终一致（资源预留）</td>
                  <td className="py-2.5 px-4 text-[#B91C1C]">高（需写三接口+三异常护栏）</td>
                  <td className="py-2.5 px-4 text-[#475569]">金融支付、钱包、高并发扣减</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-4 font-mono font-semibold text-[#0F172A]">RocketMQ 事务消息</td>
                  <td className="py-2.5 px-4 text-[#475569]">异步最终一致</td>
                  <td className="py-2.5 px-4 text-[#B45309]">中（需提供回查与幂等消费）</td>
                  <td className="py-2.5 px-4 text-[#475569]">电商下单→通知/积分/异步履约</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Lab 2: TCC 3 Guardrails Simulator */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · TCC 三大异常防护（`tx_branch_log` 分支控制表实操）</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">为什么裸写 Try / Confirm / Cancel 上线一定出资损？</h2>
          </div>
          <div className="flex flex-wrap gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(
              [
                { id: 'empty', label: '① 空回滚' },
                { id: 'suspend', label: '② 悬挂' },
                { id: 'idempotent', label: '③ 重复幂等' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTccCase(item.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                  tccCase === item.id ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] space-y-1.5">
            <div className="font-bold text-[#B91C1C]">
              {tccCase === 'empty' ? '事故：网络丢包，Try 根本没到就收到了 Cancel' : tccCase === 'suspend' ? '事故：Cancel 先完成回滚，阻塞在路上的旧 Try 突然抵达' : '事故：TC 未收到 Confirm ACK，反复重试 Confirm'}
            </div>
            <p className="text-[#7F1D1D] leading-relaxed">
              {tccCase === 'empty'
                ? '如果 Cancel 直接执行 frozen -= 1，会把别人正常冻结的库存或余额误释放（凭空多出资金）！'
                : tccCase === 'suspend'
                  ? '迟到的 Try 若照常冻结用户 100 元，由于全局事务早已结束不会再发 Cancel，这 100 元将永久锁死！'
                  : '若 Confirm 不幂等，每次重试都会多扣一次钱/多发一次券。'}
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] space-y-1.5">
            <div className="font-bold text-[#0F766E]">护栏解法（唯一键 `(xid, branch_id)`）</div>
            <p className="text-[#115E59] leading-relaxed">
              {tccCase === 'empty'
                ? 'Cancel 查不到 Try 记录 → 插入一条 state = ROLLBACKED 的占位行，直接返回成功（不执行业务解冻）！'
                : tccCase === 'suspend'
                  ? '迟到的 Try 试图 INSERT (xid, branch_id, state=TRIED) → 触发唯一键冲突，发现已有 ROLLBACKED 记录，直接拒绝冻结！'
                  : 'Confirm 执行前先按唯一键校验当前状态是否为 TRIED，通过 CAS UPDATE state=CONFIRMED WHERE state=TRIED 保证只扣一次！'}
            </p>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'Seata AT 模式遇到热点商品扣库存为什么性能差？',
            intent: '考察 AT 锁粒度瓶颈',
            answer:
              '虽然 AT 在一阶段提交了本地 MySQL 事务并释放行锁，但 TC 上依然持有该主键的「全局写锁」直到二阶段结束。高并发争抢同一行 sku_id 时，大量线程会在 TC 全局锁上排队重试，吞吐断崖式下跌。',
          },
          {
            q: '本地消息表 vs RocketMQ 事务消息，中小团队更推荐哪一个？',
            intent: '考察务实架构选型',
            answer:
              '本地消息表（Transactional Outbox）零依赖任何 MQ 高级特性，只要能用同一 DB 事务写业务行 + outbox 表，再靠定时任务/Debezium 投递，Kafka/RabbitMQ 全部适用，运维与排错心智负担更低。',
          },
        ]}
      />
    </div>
  );
}
