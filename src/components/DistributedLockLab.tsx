import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero, StepController, useAutoStep } from './lab/LabKit';

const FAILOVER_TIMELINE = [
  { t: 't = 0s', state: 'A 线程加锁成功', desc: 'Client A 在 Redis Master 写入 lock:order = "uuidA:1" (TTL 30s)。', master: 'A 持锁', slave: '同步中...', danger: false },
  { t: 't = 10s', state: 'Watchdog 自动续期 #1', desc: '只要 Client A 仍活着且未主动 unlock，看门狗后台定时任务（每 TTL/3 = 10s）执行 pexpire 重置回 30s！', master: 'A 持锁 (30s)', slave: 'A 持锁', danger: false },
  { t: 't = 14s', state: 'Redis Master 突然宕机', desc: '异步复制存在毫秒级窗口，lock:order 还没同步到 Slave；Sentinel 选出旧 Slave 升任新 Master！', master: 'OFFLINE', slave: 'NEW MASTER（无锁！）', danger: true },
  { t: 't = 15s', state: 'Client B 抢到同一把锁！', desc: '新 Master 上没有 lock:order，Client B 也成功加锁。此时 A 和 B 同时认为自己独占资源，发生双持锁并发写事故。', master: 'OFFLINE', slave: 'B 持锁（A 仍以为持有）', danger: true },
  { t: '防护：Fencing Token', state: '存储层拒绝过期 Token 写', desc: '若改用 ZooKeeper/Etcd 或 DB 乐观锁版本号，为每次加锁发单调递增 token：B=34 写入后，A 迟到的旧请求 token=33 被存储层直接拒绝！', master: 'CP 仲裁', slave: '仅接受最新 token', danger: false },
];

export function DistributedLockLab() {
  const [mode, setMode] = useState<'redisson' | 'zk' | 'etcd'>('redisson');
  const pager = useAutoStep(FAILOVER_TIMELINE.length, 2100);
  const st = FAILOVER_TIMELINE[pager.step];

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="dist-lock-timeline"
        eyebrow="v3 专家架构 · 分布式协调与锁"
        title="Redisson 看门狗时间轴、主从丢锁反例与 AP vs CP 锁"
        description={
          <>
            分布式锁面试的分水岭不是背 API，而是说清{' '}
            <strong className="text-[#0F172A]">看门狗为什么是 TTL/3 续期</strong>、
            <strong className="text-[#B91C1C]">Redis 主从切换如何丢锁</strong> 以及{' '}
            <strong className="text-[#0F766E]">为什么 Fencing Token 才是终极一致性防线</strong>。
          </>
        }
      />

      {/* Interactive Timeline */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 逐步回放 Redisson 续期与主从切换丢锁事故</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{st.t} — {st.state}</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          {/* Timeline dots */}
          <div className="grid grid-cols-5 gap-2">
            {FAILOVER_TIMELINE.map((item, idx) => (
              <button
                key={item.t}
                type="button"
                onClick={() => pager.setStep(idx)}
                className={`p-2.5 rounded-lg border text-center cursor-pointer transition-colors ${
                  idx === pager.step
                    ? item.danger
                      ? 'bg-[#FEF2F2] border-[#B91C1C] text-[#B91C1C]'
                      : 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                    : 'bg-white border-[#E2E6EC] text-[#64748B] hover:border-[#CBD5E1]'
                }`}
              >
                <div className="text-[11px] font-mono font-bold">{item.t}</div>
                <div className="hidden sm:block text-[10px] truncate mt-0.5">{item.state}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`p-4 rounded-lg border-2 ${st.master === 'OFFLINE' ? 'bg-[#FEF2F2] border-[#B91C1C]' : 'bg-white border-[#0F766E]/60'}`}>
              <div className="text-[11px] font-mono text-[#64748B]">原 Master / 仲裁层</div>
              <div className="mt-1 text-sm font-bold text-[#0F172A]">{st.master}</div>
            </div>
            <div className={`p-4 rounded-lg border-2 ${st.danger ? 'bg-[#FEF2F2] border-[#B91C1C]' : 'bg-white border-[#1D4ED8]/50'}`}>
              <div className="text-[11px] font-mono text-[#64748B]">Slave / 新主</div>
              <div className="mt-1 text-sm font-bold text-[#0F172A]">{st.slave}</div>
            </div>
          </div>

          <div className={`p-4 rounded-lg border text-xs sm:text-[13px] leading-relaxed ${st.danger ? 'bg-[#FEF2F2] border-[#FECACA] text-[#7F1D1D]' : 'bg-white border-[#E2E6EC] text-[#334155]'}`}>
            {st.desc}
          </div>
        </div>

        <StepController
          step={pager.step}
          total={FAILOVER_TIMELINE.length}
          label={st.state}
          isPlaying={pager.isPlaying}
          onPrev={pager.prev}
          onNext={pager.next}
          onTogglePlay={pager.togglePlay}
          onReset={pager.reset}
        />
      </section>

      {/* AP vs CP Selector Matrix */}
      <section id="dist-lock-compare" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#0F172A]">三种主流分布式锁底层机制对比</h2>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(
              [
                { id: 'redisson', label: 'Redisson (AP)' },
                { id: 'zk', label: 'ZooKeeper (CP)' },
                { id: 'etcd', label: 'Etcd (CP)' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMode(t.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer ${
                  mode === t.id ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 overflow-x-auto subtle-scroll">
          <table className="w-full min-w-[560px] text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E2E6EC] text-[#64748B]">
                <th className="py-2.5 pr-4 font-semibold">维度</th>
                <th className="py-2.5 px-4 font-semibold">Redisson (Redis)</th>
                <th className="py-2.5 px-4 font-semibold">ZooKeeper</th>
                <th className="py-2.5 pl-4 font-semibold">Etcd</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[#334155]">
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#0F172A]">一致性模型</td>
                <td className={`py-2.5 px-4 ${mode === 'redisson' ? 'bg-[#EFF6FF]/60 font-semibold text-[#1D4ED8]' : ''}`}>AP（主从异步复制）</td>
                <td className={`py-2.5 px-4 ${mode === 'zk' ? 'bg-[#EFF6FF]/60 font-semibold text-[#1D4ED8]' : ''}`}>CP（Zab 多数派）</td>
                <td className={`py-2.5 pl-4 ${mode === 'etcd' ? 'bg-[#EFF6FF]/60 font-semibold text-[#1D4ED8]' : ''}`}>CP（Raft 多数派）</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#0F172A]">实现原语</td>
                <td className={`py-2.5 px-4 ${mode === 'redisson' ? 'bg-[#EFF6FF]/60' : ''}`}>Hash + Lua 可重入 + Pub/Sub 唤醒</td>
                <td className={`py-2.5 px-4 ${mode === 'zk' ? 'bg-[#EFF6FF]/60' : ''}`}>临时顺序节点 + Watch 前驱（防羊群）</td>
                <td className={`py-2.5 pl-4 ${mode === 'etcd' ? 'bg-[#EFF6FF]/60' : ''}`}>Lease 租约 + Revision 版本号 + Prefix Watch</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#0F172A]">吞吐量级</td>
                <td className={`py-2.5 px-4 font-mono ${mode === 'redisson' ? 'bg-[#EFF6FF]/60' : ''}`}>~数万 TPS（最高）</td>
                <td className={`py-2.5 px-4 font-mono ${mode === 'zk' ? 'bg-[#EFF6FF]/60' : ''}`}>~数千 TPS</td>
                <td className={`py-2.5 pl-4 font-mono ${mode === 'etcd' ? 'bg-[#EFF6FF]/60' : ''}`}>~数千~1w TPS</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#0F172A]">推荐场景</td>
                <td className={`py-2.5 px-4 ${mode === 'redisson' ? 'bg-[#EFF6FF]/60' : ''}`}>防重复提交、缓存击穿重建、高并发效率锁</td>
                <td className={`py-2.5 px-4 ${mode === 'zk' ? 'bg-[#EFF6FF]/60' : ''}`}>选主、强一致任务调度、配置协调</td>
                <td className={`py-2.5 pl-4 ${mode === 'etcd' ? 'bg-[#EFF6FF]/60' : ''}`}>K8s 控制面、云原生选主与 Fencing 强锁</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <CodeSnippet
        title="Redisson 正确的 tryLock / unlock 范式（千万别手动传 leaseTime 关掉看门狗！）"
        lang="Java"
        code={`RLock lock = redissonClient.getLock("lock:order:" + orderId);
// ✅ 不传 leaseTime（默认 -1）才会激活看门狗每 10s 自动续期
boolean ok = lock.tryLock(3, TimeUnit.SECONDS);
if (!ok) return;
try {
    doCriticalBusiness();
} finally {
    // 防止锁已超时释放导致误解锁抛 IllegalMonitorStateException
    if (lock.isHeldByCurrentThread()) {
        lock.unlock();
    }
}`}
        note="若你显式写了 tryLock(3, 30, TimeUnit.SECONDS)，看门狗不会启动！30 秒后业务还没跑完锁就会被自动删掉，引发并发问题。"
      />

      <FollowUpPanel
        items={[
          {
            q: 'Martin Kleppmann 为什么质疑 Redis Redlock？',
            intent: '考察是否了解分布式锁的理论边界',
            answer:
              '核心两点：① Redlock 依赖本地墙上时钟假设（若发生 NTP 跳跃或长时间 GC STW，锁会提前失效却无感知）；② 缺乏单调递增的 Fencing Token，无法阻断“卡顿后醒来的旧客户端”覆盖新客户端写入。因此强安全场景应把校验下沉到数据库版本号/乐观锁。',
          },
          {
            q: '为什么不能用 DEL 直接释放锁，而必须用 Lua 脚本校验 value 后再删？',
            intent: '考察锁释放原子性基础',
            answer:
              '如果 A 的业务执行超时导致锁自动过期，B 此时抢到了锁；A 恢复后若直接 DEL 会把 B 的锁误删。必须先比对 key 中的唯一 uuid/threadId，与当前线程一致才执行 DEL，且“比对 + 删除”必须在同一条 Lua 中原子完成。',
          },
          {
            q: 'ZooKeeper 怎么避免所有等锁客户端同时被唤醒引发“羊群效应”？',
            intent: '考察 ZK 锁实现细节',
            answer:
              '使用「临时顺序节点」排队，每个客户端只 Watch 比自己序号小 1 的紧邻前驱节点（而不是全部 Watch 父目录）。这样前驱释放锁时，只会精准唤醒队头后那 1 个客户端。',
          },
        ]}
      />
    </div>
  );
}
