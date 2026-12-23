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

  // Interactive GC STW Pause vs Fencing Token simulator
  const [gcPauseSec, setGcPauseSec] = useState(22);
  const [useFencing, setUseFencing] = useState(true);
  const lockTtl = 15;
  const clientAStart = 2;
  const clientAExpires = clientAStart + lockTtl; // 17s
  const clientAStwEnd = 6 + gcPauseSec; // pauses at t=6s
  const clientBStart = clientAExpires + 1; // 18s
  const overlapDanger = clientAStwEnd > clientBStart;
  const scaleX = (t: number) => 96 + (t / 48) * 560;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="dist-lock-timeline"
        eyebrow="v5 深化图解 · 分布式协调与锁"
        title="Redisson 看门狗时间轴、GC STW 丢锁仿真与 Fencing Token"
        description={
          <>
            分布式锁面试的分水岭不是背 API，而是拖动 <strong className="text-[#0F172A]">GC STW 暂停滑块</strong> 看清锁过期瞬间，
            理解 <strong className="text-[#B91C1C]">Redis 主从切换丢锁</strong> 以及{' '}
            <strong className="text-[#0F766E]">Fencing Token 如何成为终极一致性防线</strong>。
          </>
        }
      />

      {/* Interactive GC STW + Fencing Token Timeline SVG */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 拖动 GC STW 暂停时长（0–40s），观察锁过期覆盖写与 Fencing Token 拦截</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">假设锁 TTL = {lockTtl}s，Client A 在 t=6s 突然触发 Full GC 冻结</h2>
          </div>
          <button
            type="button"
            onClick={() => setUseFencing((v) => !v)}
            className={`px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer ${
              useFencing ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]' : 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
            }`}
          >
            {useFencing ? 'Fencing Token 防护：开启' : 'Fencing Token 防护：关闭（危险）'}
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <label className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-3.5 text-xs space-y-1.5 block max-w-md">
            <div className="flex justify-between">
              <span className="font-semibold text-[#0F172A]">Client A GC STW 暂停时长</span>
              <span className={`font-mono font-bold ${overlapDanger ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>{gcPauseSec} 秒</span>
            </div>
            <input type="range" min={0} max={40} value={gcPauseSec} onChange={(e) => setGcPauseSec(Number(e.target.value))} className="w-full accent-[#1D4ED8]" />
          </label>

          <div className="overflow-x-auto subtle-scroll border border-[#E2E6EC] rounded-lg bg-[#FCFDFF] p-3">
            <svg viewBox="0 0 680 184" className="w-full min-w-[540px] block" role="img" aria-label="GC STW 与 Fencing Token 时间轴仿真">
              {/* Time ticks */}
              {[0, 10, 20, 30, 40, 48].map((t) => (
                <g key={t}>
                  <line x1={scaleX(t)} y1="16" x2={scaleX(t)} y2="152" stroke="#F1F5F9" strokeWidth="1" />
                  <text x={scaleX(t)} y="170" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#64748B">{t}s</text>
                </g>
              ))}

              {/* Row Labels */}
              <text x="12" y="42" fontSize="11" fontWeight="700" fill="#0F172A">Client A</text>
              <text x="12" y="92" fontSize="11" fontWeight="700" fill="#0F172A">Client B</text>
              <text x="12" y="138" fontSize="11" fontWeight="700" fill="#0F172A">Storage</text>

              {/* Lock TTL dashed vertical line */}
              <line x1={scaleX(clientAExpires)} y1="18" x2={scaleX(clientAExpires)} y2="152" stroke="#B45309" strokeWidth="1.5" strokeDasharray="4 3" />
              <text x={scaleX(clientAExpires)} y="13" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fontWeight="700" fill="#B45309">
                A 锁过期 ({clientAExpires}s)
              </text>

              {/* Client A bar */}
              <rect x={scaleX(clientAStart)} y="26" width={scaleX(6) - scaleX(clientAStart)} height="24" rx="4" fill="#DBEAFE" stroke="#1D4ED8" />
              <text x={(scaleX(clientAStart) + scaleX(6)) / 2} y="42" textAnchor="middle" fontSize="9" fill="#1D4ED8" fontWeight="600">持锁 #33</text>

              {gcPauseSec > 0 && (
                <>
                  <rect x={scaleX(6)} y="26" width={scaleX(clientAStwEnd) - scaleX(6)} height="24" rx="4" fill="#FEE2E2" stroke="#B91C1C" strokeDasharray="4 2" />
                  <text x={(scaleX(6) + scaleX(clientAStwEnd)) / 2} y="42" textAnchor="middle" fontSize="9" fill="#B91C1C" fontWeight="700">GC STW ({gcPauseSec}s)</text>
                </>
              )}
              <rect x={scaleX(clientAStwEnd)} y="26" width={Math.max(46, scaleX(clientAStwEnd + 4) - scaleX(clientAStwEnd))} height="24" rx="4" fill={overlapDanger ? '#FEF3C7' : '#CCFBF1'} stroke={overlapDanger ? '#B45309' : '#0F766E'} />
              <text x={scaleX(clientAStwEnd) + 24} y="42" textAnchor="middle" fontSize="9" fontWeight="700" fill={overlapDanger ? '#B45309' : '#0F766E'}>
                写 #33
              </text>

              {/* Client B bar (only acquires after A expires) */}
              {overlapDanger && (
                <>
                  <rect x={scaleX(clientBStart)} y="76" width={scaleX(clientBStart + 10) - scaleX(clientBStart)} height="24" rx="4" fill="#CCFBF1" stroke="#0F766E" />
                  <text x={scaleX(clientBStart + 5)} y="92" textAnchor="middle" fontSize="9.5" fill="#0F766E" fontWeight="700">抢锁成功 · 写 token=#34</text>
                </>
              )}

              {/* Storage outcome */}
              {overlapDanger ? (
                <>
                  <rect x={scaleX(clientBStart)} y="122" width="110" height="24" rx="4" fill="#CCFBF1" stroke="#0F766E" />
                  <text x={scaleX(clientBStart) + 55} y="138" textAnchor="middle" fontSize="9.5" fill="#0F766E" fontWeight="600">接受 #34 (max=34)</text>

                  <rect x={scaleX(clientAStwEnd)} y="122" width="128" height="24" rx="4" fill={useFencing ? '#EFF6FF' : '#FEF2F2'} stroke={useFencing ? '#1D4ED8' : '#B91C1C'} strokeWidth="1.6" />
                  <text x={scaleX(clientAStwEnd) + 64} y="138" textAnchor="middle" fontSize="9.5" fontWeight="700" fill={useFencing ? '#1D4ED8' : '#B91C1C'}>
                    {useFencing ? '拒绝过期 #33 ✓' : '⚠ 脏覆盖 B 的写入!'}
                  </text>
                </>
              ) : (
                <text x="120" y="138" fontSize="10.5" fill="#0F766E" fontWeight="600">
                  ✓ Client A 在锁过期前恢复并完成写入（当前未触发并发重叠）
                </text>
              )}
            </svg>
          </div>
        </div>
      </section>

      {/* Interactive Failover Stepper */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · 逐步回放 Redisson 续期与主从切换丢锁事故</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{st.t} — {st.state}</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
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
