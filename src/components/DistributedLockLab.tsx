import { useState } from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';

type LockStage = 'setnx' | 'setnx_ex' | 'lua_uuid' | 'redisson';

const LOCK_STAGES: Record<
  LockStage,
  {
    label: string;
    code: string;
    status: 'error' | 'warn' | 'ok';
    verdict: string;
    detail: string;
  }
> = {
  setnx: {
    label: '1. 原始 SETNX',
    code: 'if (SETNX lock 1 == 1) { doBiz(); DEL lock; }',
    status: 'error',
    verdict: '致命漏洞：服务宕机永久死锁',
    detail: '获取锁后如果 JVM 崩溃或断电，DEL lock 永远不会执行，该业务资源永久锁死。',
  },
  setnx_ex: {
    label: '2. SET NX EX',
    code: 'SET lock 1 NX EX 30; doBiz(); DEL lock;',
    status: 'error',
    verdict: '致命漏洞：锁过期后误删别人锁',
    detail: '线程 A 业务执行 35s，锁在 30s 自动释放并被线程 B 抢到；35s 时 A 执行 DEL lock，把线程 B 的锁删了！',
  },
  lua_uuid: {
    label: '3. UUID + Lua 解锁',
    code: 'SET lock <uuid> NX EX 30;\n-- 解锁 Lua：\nif get(KEYS[1])==ARGV[1] then return del(KEYS[1]) end',
    status: 'warn',
    verdict: '仍存隐患：锁提前过期引发并发重入',
    detail: 'Lua 保证「校验+删除」原子性，杜绝误删；但如果业务本身超过 30s，A 仍在跑的同时 B 也能拿到锁！',
  },
  redisson: {
    label: '4. Redisson 看门狗',
    code: 'RLock lock = redisson.getLock("order:1");\nlock.lock(); // 默认 30s TTL + 每 10s 自动续期 + Hash 可重入',
    status: 'ok',
    verdict: '生产标准方案：自动续期 + 原子可重入',
    detail: '未显式指定 leaseTime 时启动 Watchdog（后台 Netty 时间轮），每 1/3 TTL（10s）检查若线程仍持有锁则续期回 30s；若进程宕机，看门狗随之消失，锁在 30s 内自动释放。',
  },
};

export function DistributedLockLab() {
  const [stage, setStage] = useState<LockStage>('redisson');
  const [bizDuration, setBizDuration] = useState(35);
  const ttl = 30;
  const spec = LOCK_STAGES[stage];

  const leaseExpiredEarly = stage !== 'redisson' && bizDuration > ttl;

  return (
    <div id="dist-lock" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v3 专家第一波 · 高频中间件内核（分布式锁与协调服务）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          Redisson 分布式锁演进与 ZooKeeper / Etcd 对比
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          分布式锁是最容易「答对一半就翻车」的高频面试题：
          <strong>如何一步步堵住死锁、误删、锁过期三大漏洞？Redis 主从切换丢锁怎么看？ZK 和 Etcd 又强在哪？</strong>
        </p>
      </section>

      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(Object.keys(LOCK_STAGES) as LockStage[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setStage(k)}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  stage === k ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {LOCK_STAGES[k].label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-[#475569]">
            <span>模拟业务耗时</span>
            <input
              type="range"
              min={5}
              max={60}
              step={5}
              value={bizDuration}
              onChange={(e) => setBizDuration(Number(e.target.value))}
              className="w-28 accent-[#1D4ED8]"
            />
            <span className="font-mono font-bold text-[#0F172A] w-10 text-right">{bizDuration}s</span>
          </label>
        </div>

        <div className="p-6 space-y-6 canvas-grid">
          <div className="p-4 bg-[#0F172A] rounded-md text-xs font-mono text-[#E2E8F0] whitespace-pre-wrap">
            {spec.code}
          </div>

          <div
            className={`p-4 rounded-md border flex items-start gap-2.5 text-xs leading-relaxed ${
              spec.status === 'ok'
                ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]'
                : spec.status === 'warn'
                  ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
            }`}
          >
            {spec.status === 'ok' ? (
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <div>
              <div className="font-bold">{spec.verdict}</div>
              <div className="mt-1">{spec.detail}</div>
            </div>
          </div>

          {/* Lease Timeline */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-3 text-xs">
            <div className="flex justify-between font-mono text-[#64748B]">
              <span>0s（加锁成功）</span>
              <span>TTL 初始上限 30s</span>
              <span>60s</span>
            </div>
            <div className="relative h-6 bg-[#F1F5F9] rounded overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  leaseExpiredEarly ? 'bg-[#B91C1C]' : 'bg-[#0F766E]'
                }`}
                style={{ width: `${(bizDuration / 60) * 100}%` }}
              />
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-[#0F172A]"
                style={{ left: '50%' }}
                title="30s 初始 TTL"
              />
            </div>
            <div className="text-[#475569]">
              {stage === 'redisson'
                ? `看门狗在 10s / 20s / 30s 自动续期至业务结束（${bizDuration}s），全程互斥安全。`
                : leaseExpiredEarly
                  ? `警告：业务耗时 ${bizDuration}s > 锁 TTL 30s！第 30s 锁提前失效，发生并发互斥破坏。`
                  : `当前耗时 ${bizDuration}s <= 30s 暂未暴露超时漏洞，但线上 GC/慢 SQL 一旦抖动即翻车。`}
            </div>
          </div>
        </div>
      </section>

      {/* AP vs CP Comparison Table */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">专家级选型对照</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            Redis（Redisson / Redlock）vs ZooKeeper vs Etcd
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse min-w-[660px]">
            <thead className="bg-[#F8FAFC] border-b border-[#E2E6EC] text-[#64748B]">
              <tr>
                <th className="py-2.5 px-4 font-medium">组件</th>
                <th className="py-2.5 px-4 font-medium">一致性模型</th>
                <th className="py-2.5 px-4 font-medium">实现机制</th>
                <th className="py-2.5 px-4 font-medium">致命隐患 / 权衡</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E6EC]">
              <tr>
                <td className="py-3 px-4 font-mono font-semibold text-[#0F172A]">Redis + Redisson</td>
                <td className="py-3 px-4 text-[#B45309]">AP（异步主从）</td>
                <td className="py-3 px-4 text-[#475569]">Hash 可重入 + Lua + Watchdog</td>
                <td className="py-3 px-4 text-[#475569]">主节点刚加锁未同步到从节点就宕机 → 存在短暂丢锁可能；性能最高（万级+）。</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-mono font-semibold text-[#0F172A]">Redlock</td>
                <td className="py-3 px-4 text-[#B45309]">多数派尝试</td>
                <td className="py-3 px-4 text-[#475569]">同时向 5 个独立主节点加锁，≥3 成功</td>
                <td className="py-3 px-4 text-[#475569]">存在系统时钟跳跃/长时间 GC 争议，业界认为强一致应配 fencing token。</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-mono font-semibold text-[#0F172A]">ZooKeeper</td>
                <td className="py-3 px-4 text-[#0F766E]">CP（ZAB 协议）</td>
                <td className="py-3 px-4 text-[#475569]">临时顺序节点 + Watch 前驱节点</td>
                <td className="py-3 px-4 text-[#475569]">强一致且避免惊群，但写吞吐远低于 Redis（数百~千级）。</td>
              </tr>
              <tr>
                <td className="py-3 px-4 font-mono font-semibold text-[#0F172A]">Etcd</td>
                <td className="py-3 px-4 text-[#0F766E]">CP（Raft 协议）</td>
                <td className="py-3 px-4 text-[#475569]">Lease 租约 + Revision 版本号</td>
                <td className="py-3 px-4 text-[#475569]">云原生底座（K8s）标配，天然支持带 fencing 的分布式锁。</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
