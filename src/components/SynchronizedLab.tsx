import { useState } from 'react';
import { AlertTriangle, Lock, RotateCcw, Shield, Zap } from 'lucide-react';

type LockLevel = 'unlocked' | 'biased' | 'lightweight' | 'heavyweight' | 'gc_marked';

interface MarkWordSegment {
  label: string;
  bits: number;
  value: string;
  tone: 'slate' | 'blue' | 'teal' | 'amber' | 'red';
}

const MARK_WORD_LAYOUTS: Record<LockLevel, MarkWordSegment[]> = {
  unlocked: [
    { label: 'unused', bits: 25, value: '0...0', tone: 'slate' },
    { label: 'identity_hashCode', bits: 31, value: '未计算 / 0x2F8A...', tone: 'blue' },
    { label: 'unused', bits: 1, value: '0', tone: 'slate' },
    { label: 'age', bits: 4, value: '0000', tone: 'slate' },
    { label: 'biased', bits: 1, value: '0', tone: 'teal' },
    { label: 'lock', bits: 2, value: '01', tone: 'teal' },
  ],
  biased: [
    { label: 'JavaThread* (T1 线程指针)', bits: 54, value: '0x00007F8A1C00', tone: 'teal' },
    { label: 'epoch', bits: 2, value: '01', tone: 'slate' },
    { label: 'unused', bits: 1, value: '0', tone: 'slate' },
    { label: 'age', bits: 4, value: '0000', tone: 'slate' },
    { label: 'biased', bits: 1, value: '1', tone: 'teal' },
    { label: 'lock', bits: 2, value: '01', tone: 'teal' },
  ],
  lightweight: [
    { label: 'ptr_to_lock_record (指向栈帧 Lock Record)', bits: 62, value: '0x00007FFEE410B820', tone: 'amber' },
    { label: 'lock', bits: 2, value: '00', tone: 'amber' },
  ],
  heavyweight: [
    { label: 'ptr_to_ObjectMonitor (指向堆中监视器)', bits: 62, value: '0x0000600002C49A00', tone: 'red' },
    { label: 'lock', bits: 2, value: '10', tone: 'red' },
  ],
  gc_marked: [
    { label: 'GC 垃圾回收转发指针 / 标记', bits: 62, value: 'forwarding pointer', tone: 'slate' },
    { label: 'lock', bits: 2, value: '11', tone: 'slate' },
  ],
};

const LEVEL_META: Record<LockLevel, { name: string; tag: string; desc: string }> = {
  unlocked: {
    name: '无锁态',
    tag: '0 | 01',
    desc: '新创建且尚未竞争的 Java 对象默认状态，可存储 31 位 identity_hashCode 与 4 位分代 GC 年龄。',
  },
  biased: {
    name: '偏向锁',
    tag: '1 | 01',
    desc: 'Mark Word 直接记录持有线程指针。同一线程后续重入时仅比对 ThreadID，连 CAS 都不需要。',
  },
  lightweight: {
    name: '轻量级锁',
    tag: '00',
    desc: '线程栈帧创建 Lock Record 拷贝原 Mark Word，用 CAS 将对象头替换为指向该记录的指针；适合短耗时交替执行。',
  },
  heavyweight: {
    name: '重量级锁',
    tag: '10',
    desc: '膨胀为操作系统层面的互斥量封装 ObjectMonitor，未抢到锁的线程进入 EntryList 阻塞（用户态 → 内核态切换）。',
  },
  gc_marked: {
    name: 'GC 标记态',
    tag: '11',
    desc: '仅在垃圾回收期间短暂使用，用于对象转发与存活标记。',
  },
};

function toneClass(tone: MarkWordSegment['tone']) {
  if (tone === 'blue') return 'bg-[#EFF6FF] border-[#93C5FD] text-[#1E3A8A]';
  if (tone === 'teal') return 'bg-[#F0FDFA] border-[#5EEAD4] text-[#115E59]';
  if (tone === 'amber') return 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]';
  if (tone === 'red') return 'bg-[#FEF2F2] border-[#FCA5A5] text-[#991B1B]';
  return 'bg-[#F8FAFC] border-[#CBD5E1] text-[#475569]';
}

export function SynchronizedLab() {
  const [level, setLevel] = useState<LockLevel>('unlocked');
  const [hasHash, setHasHash] = useState(false);
  const [owner, setOwner] = useState<string | null>(null);
  const [reentry, setReentry] = useState(0);
  const [entryList, setEntryList] = useState<string[]>([]);
  const [log, setLog] = useState(
    '初始状态：对象刚在堆中创建，Mark Word 处于无锁态（001）。依次点击右侧事件触发锁升级！'
  );

  const handleT1Lock = () => {
    if (level === 'unlocked') {
      if (hasHash) {
        setLevel('lightweight');
        setOwner('T1');
        setReentry(1);
        setLog(
          '跳过偏向锁！因为该对象之前已计算过 identity_hashCode，Mark Word 无法再腾出 54 位存储 ThreadID，直接 CAS 升级为轻量级锁（00）。'
        );
      } else {
        setLevel('biased');
        setOwner('T1');
        setReentry(1);
        setLog(
          'T1 首次加锁：CAS 将 Mark Word 的 biased_lock 置 1 并写入 T1 线程指针，进入偏向锁状态（101）。'
        );
      }
      return;
    }
    if (owner === 'T1') {
      setReentry((r) => r + 1);
      setLog(
        level === 'biased'
          ? `T1 重入偏向锁（第 ${reentry + 1} 次）：只需比对对象头 ThreadID == T1，零 CAS 零阻塞极速放行。`
          : `T1 重入${LEVEL_META[level].name}（第 ${reentry + 1} 次）：${level === 'lightweight' ? '栈帧压入一条 displaced 为 null 的 Lock Record。' : 'ObjectMonitor._recursions 计数器加 1。'}`
      );
      return;
    }
    if (level === 'heavyweight') {
      setEntryList((list) => (list.includes('T1') ? list : [...list, 'T1']));
      setLog('当前重量级锁由其他线程持有，T1 进入 ObjectMonitor._EntryList 阻塞等待唤醒。');
    }
  };

  const handleCallHashCode = () => {
    setHasHash(true);
    if (level === 'unlocked') {
      setLog(
        '已在无锁态计算并写入 31 位 identity_hashCode！此后该对象永远不能再进入偏向锁，下次加锁将直接升级轻量级锁。'
      );
    } else if (level === 'biased') {
      setLevel('lightweight');
      setLog(
        '关键机制！在偏向锁状态下调用 obj.hashCode()，Mark Word 无空间同时存 ThreadID 和 hashCode，JVM 立即撤销偏向锁并升级为轻量级锁（00），原哈希值转存至栈帧 Displaced Mark Word！'
      );
    } else if (level === 'lightweight') {
      setLog('轻量级锁下调用 hashCode()：哈希值写入栈帧 Lock Record 副本，或直接膨胀至重量级锁存放在 ObjectMonitor。');
    } else if (level === 'heavyweight') {
      setLog('重量级锁下 identity_hashCode 保存在堆中 ObjectMonitor._header 字段中，互不冲突。');
    }
  };

  const handleT2Contend = () => {
    if (level === 'unlocked') {
      setLevel('biased');
      setOwner('T2');
      setReentry(1);
      setLog('T2 抢先无竞争加锁，对象直接偏向 T2（101）。');
      return;
    }
    if (level === 'biased') {
      setLevel('lightweight');
      setLog(
        '出现第二线程 T2 交替访问！在全局安全点（Safepoint）撤销偏向锁，升级为轻量级锁（00），T1 与 T2 通过 CAS 尝试替换对象头。'
      );
      return;
    }
    if (level === 'lightweight') {
      setLevel('heavyweight');
      setEntryList(['T2']);
      setLog(
        '激烈并发竞争！T2 自旋 CAS 抢锁失败，锁正式膨胀为重量级锁（10）：对象头指向堆中 ObjectMonitor，T2 被挂起进入 _EntryList！'
      );
      return;
    }
    if (level === 'heavyweight') {
      setEntryList((list) => {
        const next = `T${list.length + 2}`;
        return list.includes(next) ? list : [...list, next];
      });
      setLog('重量级锁竞争持续：新线程加入 ObjectMonitor._EntryList 队列阻塞，等待持有者退出同步块后唤醒。');
    }
  };

  const handleReset = () => {
    setLevel('unlocked');
    setHasHash(false);
    setOwner(null);
    setReentry(0);
    setEntryList([]);
    setLog('已重置为全新无锁对象（001）。');
  };

  const segments = MARK_WORD_LAYOUTS[level];

  return (
    <div className="max-w-[1320px] mx-auto px-6">
      <section id="sync-upgrade" className="pt-10 pb-16 border-b border-[#E2E6EC]">
        <div className="max-w-3xl mb-8">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            01. HotSpot 64 位 Mark Word 实时比特演变
          </div>
          <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
            synchronized 锁升级：从无锁到 ObjectMonitor
          </h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
            JDK 6 起，HotSpot 为消除早期 <span className="font-mono text-[#0F172A]">synchronized</span> 直接陷入内核态的巨大开销，
            设计了 <strong>无锁 → 偏向锁 → 轻量级锁 → 重量级锁</strong> 渐进升级机制（<strong>不可逆降级</strong>，仅 GC 回收或安全点特殊情况例外）。
          </p>
        </div>

        {/* Escalation stage tabs */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-6">
          {(['unlocked', 'biased', 'lightweight', 'heavyweight', 'gc_marked'] as LockLevel[]).map(
            (lv) => (
              <button
                key={lv}
                type="button"
                onClick={() => setLevel(lv)}
                className={`p-3 rounded-md border text-left cursor-pointer transition-all ${
                  level === lv
                    ? 'bg-[#0F172A] border-[#0F172A] text-white'
                    : 'bg-white border-[#CBD5E1] text-[#0F172A] hover:border-[#64748B]'
                }`}
              >
                <div className="text-xs font-semibold">{LEVEL_META[lv].name}</div>
                <div
                  className={`font-mono text-[10.5px] mt-1 ${
                    level === lv ? 'text-[#93C5FD]' : 'text-[#64748B]'
                  }`}
                >
                  标志位: {LEVEL_META[lv].tag}
                </div>
              </button>
            )
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Mark Word Stage */}
          <div className="lg:col-span-8 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#0F172A]">
                对象头 Mark Word（64 位 HotSpot 内存布局）
              </span>
              <span className="font-mono text-[#64748B]">
                持有线程：{owner ?? '无'} · 重入：{reentry} · hasHash：{hasHash ? '是' : '否'}
              </span>
            </div>

            <div className="p-6 canvas-grid space-y-5">
              {/* 64-bit Proportional Bar */}
              <div>
                <div className="flex justify-between text-[10.5px] font-mono text-[#64748B] mb-1.5">
                  <span>bit 63 (MSB)</span>
                  <span>当前态：{LEVEL_META[level].name}</span>
                  <span>bit 0 (LSB)</span>
                </div>
                <div className="flex flex-wrap sm:flex-nowrap gap-1.5">
                  {segments.map((seg, i) => (
                    <div
                      key={i}
                      style={{ flexGrow: Math.max(seg.bits, 6) }}
                      className={`p-3 rounded border min-w-[72px] transition-all duration-200 ${toneClass(seg.tone)}`}
                    >
                      <div className="font-mono text-[10px] opacity-80">{seg.bits} bit</div>
                      <div className="text-[11px] font-semibold mt-0.5 truncate" title={seg.label}>
                        {seg.label}
                      </div>
                      <div className="font-mono text-[10.5px] mt-1 truncate" title={seg.value}>
                        {level === 'unlocked' && seg.label === 'identity_hashCode'
                          ? hasHash
                            ? '0x2F8A19C4'
                            : '未计算'
                          : seg.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 rounded bg-white border border-[#E2E6EC] text-xs text-[#334155] leading-relaxed">
                <strong className="text-[#0F172A]">{LEVEL_META[level].name}：</strong>
                {LEVEL_META[level].desc}
              </div>

              {/* Heavyweight ObjectMonitor Diagram when level === 'heavyweight' */}
              {level === 'heavyweight' && (
                <div className="p-4 rounded-md bg-[#FEF2F2]/60 border border-[#FCA5A5] space-y-3 animate-node-enter">
                  <div className="text-xs font-semibold text-[#991B1B] font-mono">
                    ObjectMonitor 内部核心队列（C++ 结构体）
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
                    <div className="p-3 rounded bg-white border border-[#FCA5A5]">
                      <div className="text-[10.5px] text-[#64748B]">_owner (持有线程)</div>
                      <div className="mt-1 font-bold text-[#B91C1C]">{owner ?? 'T1'}</div>
                    </div>
                    <div className="p-3 rounded bg-white border border-[#FCA5A5]">
                      <div className="text-[10.5px] text-[#64748B]">_EntryList (竞争阻塞)</div>
                      <div className="mt-1 font-semibold text-[#0F172A]">
                        {entryList.length > 0 ? entryList.join(' → ') : 'T2'}
                      </div>
                    </div>
                    <div className="p-3 rounded bg-white border border-[#CBD5E1]">
                      <div className="text-[10.5px] text-[#64748B]">_WaitSet (wait() 等待)</div>
                      <div className="mt-1 text-[#64748B]">等待 notify() 移入 EntryList</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Live event log */}
              <div className="p-3.5 rounded bg-[#EFF6FF]/70 border border-[#93C5FD] text-xs leading-relaxed text-[#1E3A8A]">
                {log}
              </div>
            </div>
          </div>

          {/* Interactive Trigger Deck */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-2.5">
              <div className="flex items-center justify-between mb-1">
                <h2 className="text-sm font-semibold text-[#0F172A]">触发锁状态演变</h2>
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-xs text-[#64748B] hover:text-[#0F172A] flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  重置
                </button>
              </div>

              <button
                type="button"
                onClick={handleT1Lock}
                className="w-full h-9 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                线程 T1 加锁 / 重入
              </button>
              <button
                type="button"
                onClick={handleCallHashCode}
                className="w-full h-9 rounded border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-medium text-[#B45309] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                调用 obj.hashCode()（陷阱测试）
              </button>
              <button
                type="button"
                onClick={handleT2Contend}
                className="w-full h-9 rounded border border-[#FCA5A5] bg-[#FEF2F2] hover:bg-[#FEE2E2] text-xs font-semibold text-[#B91C1C] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                线程 T2 加入竞争（触发升级）
              </button>
            </div>

            <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 text-xs leading-relaxed text-[#475569] space-y-2">
              <div className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-[#0F766E]" />
                JDK 15+ 为什么默认废弃偏向锁？
              </div>
              <p>
                偏向锁诞生于单线程同步容器（Hashtable/Vector）盛行的年代。在现代高并发微服务中，撤销偏向锁需要进入全局安全点（Safepoint），反而得不偿失。JDK 15 默认关闭偏向锁（JDK 18 彻底移除）。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison Matrix */}
      <section className="py-14">
        <div className="max-w-2xl mb-6">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            02. 三种锁形态对比速查
          </div>
          <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
            适用场景、性能优点与额外代价
          </h2>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-[#64748B]">
                  <th className="py-3 px-4 font-medium">锁级别</th>
                  <th className="py-3 px-4 font-medium">优点</th>
                  <th className="py-3 px-4 font-medium">缺点 / 代价</th>
                  <th className="py-3 px-4 font-medium">适用场景</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC] text-[#334155]">
                <tr>
                  <td className="py-3 px-4 font-semibold text-[#0F766E]">偏向锁 (101)</td>
                  <td className="py-3 px-4">加解锁几乎零开销，仅比对 ThreadID</td>
                  <td className="py-3 px-4">多线程竞争撤销偏向需进入安全点，STW 代价大</td>
                  <td className="py-3 px-4">始终只有单个线程访问同步块</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-semibold text-[#B45309]">轻量级锁 (00)</td>
                  <td className="py-3 px-4">竞争线程不阻塞，响应快（CAS 自旋）</td>
                  <td className="py-3 px-4">长期自旋会空耗 CPU 资源</td>
                  <td className="py-3 px-4">线程交替执行、同步块执行极快</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-semibold text-[#B91C1C]">重量级锁 (10)</td>
                  <td className="py-3 px-4">阻塞不空耗 CPU，吞吐稳定</td>
                  <td className="py-3 px-4">涉及操作系统内核态切换，开销大</td>
                  <td className="py-3 px-4">激烈多线程并发、同步块耗时较长</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
