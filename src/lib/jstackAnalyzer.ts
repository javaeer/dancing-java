/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { TopicId } from '../data/topics';

export type ThreadState =
  | 'RUNNABLE'
  | 'BLOCKED'
  | 'WAITING'
  | 'TIMED_WAITING'
  | 'NEW'
  | 'TERMINATED'
  | 'UNKNOWN';

export type JstackSeverity = 'critical' | 'warn' | 'info';

export const MAX_JSTACK_BYTES = 512 * 1024;

export interface ParsedThread {
  name: string;
  tid: string | null;
  nid: string | null;
  state: ThreadState;
  stateDetail: string;
  daemon: boolean;
  frames: string[];
  lockedIds: string[];
  lockedClasses: Record<string, string>;
  waitingLockId: string | null;
  waitingLockClass: string | null;
  parkingId: string | null;
  parkingClass: string | null;
  line: number;
  poolPrefix: string;
}

export interface LockHotspot {
  lockId: string;
  lockClass: string;
  ownerName: string | null;
  ownerNid: string | null;
  waiters: string[];
}

export interface DeadlockCycle {
  source: 'jvm-footer' | 'wait-graph';
  threads: string[];
  description: string;
}

export interface PoolCluster {
  prefix: string;
  count: number;
  runnable: number;
  blocked: number;
  waiting: number;
}

export interface StackCluster {
  signature: string;
  topFrames: string[];
  count: number;
  state: ThreadState;
  sampleThreads: string[];
}

export interface JstackFinding {
  ruleId: string;
  severity: JstackSeverity;
  group: '死锁' | '锁竞争' | '线程池' | 'CPU / 热点' | '重复栈';
  title: string;
  evidence: string;
  why: string;
  arthasCmd: string;
  relatedTopicId: TopicId;
}

export interface JstackNotice {
  level: 'error' | 'warn';
  message: string;
}

export interface JstackPreset {
  id: string;
  label: string;
  summary: string;
  input: string;
}

export interface JstackAnalysisResult {
  totalThreads: number;
  stateCounts: Record<ThreadState, number>;
  deadlocks: DeadlockCycle[];
  lockHotspots: LockHotspot[];
  poolClusters: PoolCluster[];
  duplicateStacks: StackCluster[];
  findings: JstackFinding[];
  notices: JstackNotice[];
  suggestedArthas: string[];
  counts: { critical: number; warn: number; info: number };
}

export const JSTACK_PRESETS: JstackPreset[] = [
  {
    id: 'deadlock',
    label: 'Java 级别死锁',
    summary: '订单线程与库存线程互持对方锁形成环，含 wait-for 图与 JVM 尾部检测',
    input: `2026-12-24 10:15:30
Full thread dump OpenJDK 64-Bit Server VM (21.0.5+11 mixed mode):

"http-nio-8080-exec-12" #42 [1234] prio=5 tid=0x00007f10a1 nid=0x1a01 waiting for monitor entry [0x00007f2001]
   java.lang.Thread.State: BLOCKED (on object monitor)
	at com.example.order.OrderService.deduct(OrderService.java:88)
	- waiting to lock <0x0000000712000222> (a java.lang.Object)
	- locked <0x0000000712000111> (a java.lang.Object)
	at com.example.order.OrderController.create(OrderController.java:41)

"http-nio-8080-exec-19" #49 [1241] prio=5 tid=0x00007f10a9 nid=0x1a09 waiting for monitor entry [0x00007f2009]
   java.lang.Thread.State: BLOCKED (on object monitor)
	at com.example.stock.StockService.freeze(StockService.java:63)
	- waiting to lock <0x0000000712000111> (a java.lang.Object)
	- locked <0x0000000712000222> (a java.lang.Object)
	at com.example.order.OrderController.create(OrderController.java:47)

Found one Java-level deadlock:
=============================
"http-nio-8080-exec-12":
  waiting to lock monitor 0x00007f00aa (object 0x0000000712000222, a java.lang.Object),
  which is held by "http-nio-8080-exec-19"
"http-nio-8080-exec-19":
  waiting to lock monitor 0x00007f00bb (object 0x0000000712000111, a java.lang.Object),
  which is held by "http-nio-8080-exec-12"`,
  },
  {
    id: 'tomcat-lock-pileup',
    label: 'Tomcat 锁堆积',
    summary: '多条请求线程争用同一个 synchronized 监控器，导致连接池耗尽与 RT 飙高',
    input: `"http-nio-8080-exec-1" #31 prio=5 tid=0x001 nid=0x201 runnable
   java.lang.Thread.State: RUNNABLE
	at java.net.SocketInputStream.socketRead0(Native Method)
	at com.example.pay.RemoteConfigClient.refresh(RemoteConfigClient.java:104)
	- locked <0x0000000755aa0010> (a com.example.pay.RemoteConfigClient)
	at com.example.pay.PayFacade.loadRate(PayFacade.java:52)

"http-nio-8080-exec-2" #32 prio=5 tid=0x002 nid=0x202 waiting for monitor entry
   java.lang.Thread.State: BLOCKED (on object monitor)
	at com.example.pay.RemoteConfigClient.refresh(RemoteConfigClient.java:99)
	- waiting to lock <0x0000000755aa0010> (a com.example.pay.RemoteConfigClient)
	at com.example.pay.PayFacade.loadRate(PayFacade.java:52)

"http-nio-8080-exec-3" #33 prio=5 tid=0x003 nid=0x203 waiting for monitor entry
   java.lang.Thread.State: BLOCKED (on object monitor)
	at com.example.pay.RemoteConfigClient.refresh(RemoteConfigClient.java:99)
	- waiting to lock <0x0000000755aa0010> (a com.example.pay.RemoteConfigClient)
	at com.example.pay.PayFacade.loadRate(PayFacade.java:52)

"http-nio-8080-exec-4" #34 prio=5 tid=0x004 nid=0x204 waiting for monitor entry
   java.lang.Thread.State: BLOCKED (on object monitor)
	at com.example.pay.RemoteConfigClient.refresh(RemoteConfigClient.java:99)
	- waiting to lock <0x0000000755aa0010> (a com.example.pay.RemoteConfigClient)
	at com.example.pay.PayFacade.loadRate(PayFacade.java:52)

"http-nio-8080-exec-5" #35 prio=5 tid=0x005 nid=0x205 waiting for monitor entry
   java.lang.Thread.State: BLOCKED (on object monitor)
	at com.example.pay.RemoteConfigClient.refresh(RemoteConfigClient.java:99)
	- waiting to lock <0x0000000755aa0010> (a com.example.pay.RemoteConfigClient)
	at com.example.pay.PayFacade.loadRate(PayFacade.java:52)`,
  },
  {
    id: 'redos-cpu',
    label: '正则回溯 / CPU 飙高',
    summary: '多条 RUNNABLE 业务线程卡死在 java.util.regex.Pattern 栈帧',
    input: `"biz-worker-1" #61 prio=5 tid=0x101 nid=0x301 runnable
   java.lang.Thread.State: RUNNABLE
	at java.util.regex.Pattern$Branch.match(java.base/Pattern.java:4732)
	at java.util.regex.Pattern$GroupCurly.match0(java.base/Pattern.java:4601)
	at java.util.regex.Pattern$Curly.match(java.base/Pattern.java:4320)
	at com.example.filter.InputSanitizer.validate(InputSanitizer.java:29)

"biz-worker-2" #62 prio=5 tid=0x102 nid=0x302 runnable
   java.lang.Thread.State: RUNNABLE
	at java.util.regex.Pattern$Branch.match(java.base/Pattern.java:4732)
	at java.util.regex.Pattern$GroupCurly.match0(java.base/Pattern.java:4601)
	at java.util.regex.Pattern$Curly.match(java.base/Pattern.java:4320)
	at com.example.filter.InputSanitizer.validate(InputSanitizer.java:29)

"biz-worker-3" #63 prio=5 tid=0x103 nid=0x303 runnable
   java.lang.Thread.State: RUNNABLE
	at java.util.regex.Pattern$Branch.match(java.base/Pattern.java:4732)
	at java.util.regex.Pattern$GroupCurly.match0(java.base/Pattern.java:4601)
	at java.util.regex.Pattern$Curly.match(java.base/Pattern.java:4320)
	at com.example.filter.InputSanitizer.validate(InputSanitizer.java:29)

"biz-worker-4" #64 prio=5 tid=0x104 nid=0x304 runnable
   java.lang.Thread.State: RUNNABLE
	at java.util.regex.Pattern$Branch.match(java.base/Pattern.java:4732)
	at java.util.regex.Pattern$GroupCurly.match0(java.base/Pattern.java:4601)
	at java.util.regex.Pattern$Curly.match(java.base/Pattern.java:4320)
	at com.example.filter.InputSanitizer.validate(InputSanitizer.java:29)`,
  },
  {
    id: 'healthy',
    label: '健康空闲栈（基线）',
    summary: '线程处于正常 epoll/park 等待状态，无锁竞争与死锁',
    input: `"http-nio-8080-exec-1" #31 daemon prio=5 tid=0x001 nid=0x401 waiting on condition
   java.lang.Thread.State: WAITING (parking)
	at jdk.internal.misc.Unsafe.park(Native Method)
	- parking to wait for <0x0000000700001001> (a java.util.concurrent.locks.AbstractQueuedSynchronizer$ConditionObject)
	at java.util.concurrent.LinkedBlockingQueue.take(LinkedBlockingQueue.java:433)

"http-nio-8080-exec-2" #32 daemon prio=5 tid=0x002 nid=0x402 waiting on condition
   java.lang.Thread.State: WAITING (parking)
	at jdk.internal.misc.Unsafe.park(Native Method)
	- parking to wait for <0x0000000700001001> (a java.util.concurrent.locks.AbstractQueuedSynchronizer$ConditionObject)
	at java.util.concurrent.LinkedBlockingQueue.take(LinkedBlockingQueue.java:433)

"scheduled-pool-1" #40 daemon prio=5 tid=0x003 nid=0x403 waiting on condition
   java.lang.Thread.State: TIMED_WAITING (parking)
	at jdk.internal.misc.Unsafe.park(Native Method)
	- parking to wait for <0x0000000700002002> (a java.util.concurrent.locks.AbstractQueuedSynchronizer$ConditionObject)
	at java.util.concurrent.ScheduledThreadPoolExecutor$DelayedWorkQueue.take(ScheduledThreadPoolExecutor.java:1182)`,
  },
];

function extractPoolPrefix(name: string): string {
  const cleaned = name
    .replace(/-\d+(?:-\d+)*$/, '')
    .replace(/\s+#\d+$/, '')
    .replace(/-\d+-thread-\d+$/, '')
    .trim();
  return cleaned || name;
}

function emptyStateCounts(): Record<ThreadState, number> {
  return {
    RUNNABLE: 0,
    BLOCKED: 0,
    WAITING: 0,
    TIMED_WAITING: 0,
    NEW: 0,
    TERMINATED: 0,
    UNKNOWN: 0,
  };
}

function parseFooterDeadlocks(text: string): DeadlockCycle[] {
  const idx = text.search(/Found\s+(?:\d+|one)\s+Java-level deadlock/i);
  if (idx < 0) return [];
  const section = text.slice(idx);
  const names: string[] = [];
  for (const line of section.split('\n')) {
    const m = line.match(/^"([^"]+)":\s*$/);
    if (m && !names.includes(m[1])) names.push(m[1]);
  }
  if (names.length < 2) return [];
  return [
    {
      source: 'jvm-footer',
      threads: names,
      description: `JVM 明确报告死锁环涉及：${names.join(' ↔ ')}`,
    },
  ];
}

function detectWaitGraphCycles(
  threads: ParsedThread[],
  lockOwnerMap: Map<string, ParsedThread>
): DeadlockCycle[] {
  const waitMap = new Map<string, string>();
  for (const t of threads) {
    if (!t.waitingLockId) continue;
    const owner = lockOwnerMap.get(t.waitingLockId);
    if (owner && owner.name !== t.name) {
      waitMap.set(t.name, owner.name);
    }
  }

  const visited = new Set<string>();
  const cycles: DeadlockCycle[] = [];
  const seenKeys = new Set<string>();

  for (const start of waitMap.keys()) {
    if (visited.has(start)) continue;
    const path: string[] = [];
    const pathIdx = new Map<string, number>();
    let curr: string | undefined = start;

    while (curr && !visited.has(curr)) {
      if (pathIdx.has(curr)) {
        const cycle = path.slice(pathIdx.get(curr)!);
        const key = [...cycle].sort().join('|');
        if (!seenKeys.has(key) && cycle.length >= 2) {
          seenKeys.add(key);
          cycles.push({
            source: 'wait-graph',
            threads: cycle,
            description: `等待图检测到锁环：${cycle.join(' → ')} → ${cycle[0]}`,
          });
        }
        break;
      }
      pathIdx.set(curr, path.length);
      path.push(curr);
      curr = waitMap.get(curr);
    }
    for (const p of path) visited.add(p);
  }
  return cycles;
}

export function analyzeJstack(rawInput: string): JstackAnalysisResult {
  const notices: JstackNotice[] = [];
  const stateCounts = emptyStateCounts();

  if (!rawInput.trim()) {
    return {
      totalThreads: 0,
      stateCounts,
      deadlocks: [],
      lockHotspots: [],
      poolClusters: [],
      duplicateStacks: [],
      findings: [],
      notices: [],
      suggestedArthas: [],
      counts: { critical: 0, warn: 0, info: 0 },
    };
  }

  const byteLen = new TextEncoder().encode(rawInput).length;
  if (byteLen > MAX_JSTACK_BYTES) {
    notices.push({
      level: 'error',
      message: `线程栈体积 ${Math.round(byteLen / 1024)}KB 超过 ${Math.round(MAX_JSTACK_BYTES / 1024)}KB 上限，请截取单次快照粘贴。`,
    });
    return {
      totalThreads: 0,
      stateCounts,
      deadlocks: [],
      lockHotspots: [],
      poolClusters: [],
      duplicateStacks: [],
      findings: [],
      notices,
      suggestedArthas: [],
      counts: { critical: 0, warn: 0, info: 0 },
    };
  }

  const lines = rawInput.replace(/\r\n/g, '\n').split('\n');
  const threads: ParsedThread[] = [];
  let current: ParsedThread | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^Found\s+(?:\d+|one)\s+Java-level deadlock/i.test(line.trim())) {
      break;
    }

    const headerMatch = line.match(/^"([^"]+)"(?:\s+#\d+)?(?:\s+\[\d+\])?.*$/);
    if (headerMatch && !line.trim().endsWith(':')) {
      const tidMatch = line.match(/\btid=(\S+)/);
      const nidMatch = line.match(/\bnid=(\S+)/);
      current = {
        name: headerMatch[1],
        tid: tidMatch?.[1] ?? null,
        nid: nidMatch?.[1] ?? null,
        state: 'UNKNOWN',
        stateDetail: '',
        daemon: /\bdaemon\b/.test(line),
        frames: [],
        lockedIds: [],
        lockedClasses: {},
        waitingLockId: null,
        waitingLockClass: null,
        parkingId: null,
        parkingClass: null,
        line: i + 1,
        poolPrefix: extractPoolPrefix(headerMatch[1]),
      };
      threads.push(current);
      continue;
    }

    if (!current) continue;

    const stateMatch = line.match(/java\.lang\.Thread\.State:\s*([A-Z_]+)(?:\s*\(([^)]*)\))?/);
    if (stateMatch) {
      const s = stateMatch[1] as ThreadState;
      current.state = s in stateCounts ? s : 'UNKNOWN';
      current.stateDetail = stateMatch[2] ?? '';
      continue;
    }

    const frameMatch = line.match(/^\s*at\s+(.+)$/);
    if (frameMatch) {
      current.frames.push(frameMatch[1].trim());
      continue;
    }

    const lockedMatch = line.match(/-\s*locked\s+<([^>]+)>\s*\(a\s+([^)]+)\)/);
    if (lockedMatch) {
      current.lockedIds.push(lockedMatch[1]);
      current.lockedClasses[lockedMatch[1]] = lockedMatch[2];
      continue;
    }

    const waitMatch = line.match(/-\s*waiting to lock\s+<([^>]+)>\s*\(a\s+([^)]+)\)/);
    if (waitMatch) {
      current.waitingLockId = waitMatch[1];
      current.waitingLockClass = waitMatch[2];
      continue;
    }

    const parkMatch = line.match(/-\s*parking to wait for\s+<([^>]+)>\s*\(a\s+([^)]+)\)/);
    if (parkMatch) {
      current.parkingId = parkMatch[1];
      current.parkingClass = parkMatch[2];
    }
  }

  if (threads.length === 0) {
    notices.push({
      level: 'warn',
      message: '未识别到 HotSpot 线程头（形如 "http-nio-8080-exec-1" #31 ...）。请粘贴 jstack -l <pid> 或 jcmd <pid> Thread.print 输出。',
    });
  }

  const lockOwnerMap = new Map<string, ParsedThread>();
  const waitersByLock = new Map<string, { lockClass: string; waiters: string[] }>();

  const poolMap = new Map<string, PoolCluster>();
  const stackMap = new Map<string, StackCluster>();

  for (const t of threads) {
    stateCounts[t.state]++;
    for (const lid of t.lockedIds) {
      lockOwnerMap.set(lid, t);
    }
    if (t.waitingLockId) {
      const existing = waitersByLock.get(t.waitingLockId) ?? {
        lockClass: t.waitingLockClass ?? 'java.lang.Object',
        waiters: [],
      };
      existing.waiters.push(t.name);
      waitersByLock.set(t.waitingLockId, existing);
    }

    const pool = poolMap.get(t.poolPrefix) ?? {
      prefix: t.poolPrefix,
      count: 0,
      runnable: 0,
      blocked: 0,
      waiting: 0,
    };
    pool.count++;
    if (t.state === 'RUNNABLE') pool.runnable++;
    else if (t.state === 'BLOCKED') pool.blocked++;
    else if (t.state === 'WAITING' || t.state === 'TIMED_WAITING') pool.waiting++;
    poolMap.set(t.poolPrefix, pool);

    if (t.frames.length > 0) {
      const topFrames = t.frames.slice(0, 4);
      const sig = `${t.state}|${topFrames.join(' <- ')}`;
      const existingStack = stackMap.get(sig) ?? {
        signature: sig,
        topFrames,
        count: 0,
        state: t.state,
        sampleThreads: [],
      };
      existingStack.count++;
      if (existingStack.sampleThreads.length < 3) {
        existingStack.sampleThreads.push(t.name);
      }
      stackMap.set(sig, existingStack);
    }
  }

  const lockHotspots: LockHotspot[] = Array.from(waitersByLock.entries())
    .map(([lockId, info]) => {
      const owner = lockOwnerMap.get(lockId) ?? null;
      return {
        lockId,
        lockClass: info.lockClass,
        ownerName: owner?.name ?? null,
        ownerNid: owner?.nid ?? null,
        waiters: info.waiters,
      };
    })
    .sort((a, b) => b.waiters.length - a.waiters.length);

  const footerDeadlocks = parseFooterDeadlocks(rawInput);
  const graphDeadlocks = footerDeadlocks.length === 0 ? detectWaitGraphCycles(threads, lockOwnerMap) : [];
  const deadlocks = [...footerDeadlocks, ...graphDeadlocks];

  const poolClusters = Array.from(poolMap.values()).sort((a, b) => b.count - a.count);
  const duplicateStacks = Array.from(stackMap.values())
    .filter((s) => s.count >= 2)
    .sort((a, b) => b.count - a.count);

  const findings: JstackFinding[] = [];
  const suggestedArthas = new Set<string>();

  for (const dl of deadlocks) {
    findings.push({
      ruleId: 'deadlock-cycle',
      severity: 'critical',
      group: '死锁',
      title: `检测到线程死锁环（涉及 ${dl.threads.length} 条线程）`,
      evidence: dl.description,
      why: '线程互持对方等待的监控器锁，在没有重启或打断的情况下永不会自行恢复，相关业务请求会永久挂起。',
      arthasCmd: 'thread -b',
      relatedTopicId: 'sync',
    });
    suggestedArthas.add('thread -b');
  }

  for (const hs of lockHotspots) {
    if (hs.waiters.length >= 2) {
      findings.push({
        ruleId: 'lock-contention',
        severity: hs.waiters.length >= 4 ? 'critical' : 'warn',
        group: '锁竞争',
        title: `锁 <${hs.lockId}>（${hs.lockClass}）堆积 ${hs.waiters.length} 条等待线程`,
        evidence: `持有者：${hs.ownerName ?? '未在当前快照捕获'}${hs.ownerNid ? ` (nid=${hs.ownerNid})` : ''}`,
        why: '同步块内若执行远程 RPC、数据库查询或磁盘 I/O，会把并发请求串行化，瞬间打满上游工作线程池。',
        arthasCmd: hs.ownerName ? `thread -b\n# 如无死锁，进一步查看持锁热点：\nthread -n 3 -i 1000` : 'thread -b',
        relatedTopicId: 'aqs',
      });
      suggestedArthas.add('thread -b');
      suggestedArthas.add('thread --state BLOCKED');
    }
  }

  const regexRunnable = threads.filter(
    (t) =>
      t.state === 'RUNNABLE' &&
      t.frames.some((f) => f.includes('java.util.regex.Pattern'))
  );
  if (regexRunnable.length >= 1) {
    findings.push({
      ruleId: 'regex-redos',
      severity: regexRunnable.length >= 2 ? 'critical' : 'warn',
      group: 'CPU / 热点',
      title: `发现 ${regexRunnable.length} 条 RUNNABLE 线程停留在正则引擎（疑似 ReDoS 回溯）`,
      evidence: `样本线程：${regexRunnable.slice(0, 3).map((t) => t.name).join(', ')}`,
      why: '包含嵌套量词或重叠分支的 Java 正则在恶意或超长输入下会触发指数级回溯，单条请求即可打满单核 CPU。',
      arthasCmd: 'thread -n 5 -i 2000\n# 采样火焰图定位调用方：\nprofiler start --event cpu --duration 15',
      relatedTopicId: 'obs',
    });
    suggestedArthas.add('thread -n 5 -i 2000');
    suggestedArthas.add('profiler start --event cpu --duration 15');
  }

  for (const ds of duplicateStacks) {
    const isIdleWait =
      (ds.state === 'WAITING' || ds.state === 'TIMED_WAITING') &&
      ds.topFrames.some((f) => f.includes('Unsafe.park') || f.includes('Object.wait'));
    if (!isIdleWait && ds.count >= 3) {
      findings.push({
        ruleId: 'duplicate-hot-stack',
        severity: ds.state === 'RUNNABLE' ? 'warn' : 'info',
        group: '重复栈',
        title: `${ds.count} 条 ${ds.state} 线程卡在完全相同的顶层栈帧`,
        evidence: ds.topFrames[0] ?? '',
        why: '大量非空闲线程停在同一调用点，通常意味着共享资源瓶颈（下游接口超时、连接池耗尽、同一把锁或热循环）。',
        arthasCmd: `thread --state ${ds.state}`,
        relatedTopicId: 'threadpool',
      });
      suggestedArthas.add(`thread --state ${ds.state}`);
    }
  }

  const blockedRatio = threads.length > 0 ? stateCounts.BLOCKED / threads.length : 0;
  if (stateCounts.BLOCKED >= 3 && blockedRatio >= 0.25 && deadlocks.length === 0) {
    findings.push({
      ruleId: 'high-blocked-ratio',
      severity: 'warn',
      group: '线程池',
      title: `BLOCKED 线程占比达 ${Math.round(blockedRatio * 100)}%（${stateCounts.BLOCKED}/${threads.length}）`,
      evidence: `RUNNABLE=${stateCounts.RUNNABLE}, WAITING=${stateCounts.WAITING}, TIMED_WAITING=${stateCounts.TIMED_WAITING}`,
      why: '超过四分之一线程处于对象监控器阻塞态，服务吞吐已受锁粒度限制。',
      arthasCmd: 'thread --state BLOCKED',
      relatedTopicId: 'threadpool',
    });
  }

  if (suggestedArthas.size === 0 && threads.length > 0) {
    suggestedArthas.add('thread -n 3 -i 1000');
  }

  const sevOrder: Record<JstackSeverity, number> = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);

  return {
    totalThreads: threads.length,
    stateCounts,
    deadlocks,
    lockHotspots,
    poolClusters,
    duplicateStacks,
    findings,
    notices,
    suggestedArthas: Array.from(suggestedArthas),
    counts: {
      critical: findings.filter((f) => f.severity === 'critical').length,
      warn: findings.filter((f) => f.severity === 'warn').length,
      info: findings.filter((f) => f.severity === 'info').length,
    },
  };
}

export function buildJstackMarkdownReport(result: JstackAnalysisResult): string {
  const lines = [
    '# jstack 线程栈与阻塞分析单',
    '',
    `- 总线程数：${result.totalThreads}`,
    `- 状态分布：RUNNABLE ${result.stateCounts.RUNNABLE} · BLOCKED ${result.stateCounts.BLOCKED} · WAITING ${result.stateCounts.WAITING} · TIMED_WAITING ${result.stateCounts.TIMED_WAITING}`,
    `- 死锁环：${result.deadlocks.length}`,
    `- 锁竞争热点：${result.lockHotspots.filter((h) => h.waiters.length >= 2).length}`,
    '',
  ];
  if (result.findings.length === 0) {
    lines.push('> 当前线程栈快照未发现死锁、严重锁堆积或已知热点反模式。');
    return lines.join('\n');
  }
  lines.push('## 命中风险项', '');
  for (const f of result.findings) {
    const label = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
    lines.push(
      `### [${label}] ${f.title}`,
      `- 证据：\`${f.evidence}\``,
      `- 原因：${f.why}`,
      '',
      '```bash',
      f.arthasCmd,
      '```',
      ''
    );
  }
  return lines.join('\n');
}
