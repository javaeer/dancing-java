/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  JvmFacts,
  NodeReportSummary,
  PreflightSeverity,
  UnifiedFinding,
} from './preflightTypes';

export const MAX_JVM_BYTES = 64 * 1024;
export const JVM_TOTAL_RULES = 10;

export interface JvmFlagsAnalysisResult {
  tokenCount: number;
  flagCount: number;
  detectedCollector: JvmFacts['collector'];
  detectedJdkTarget: number | null;
  findings: UnifiedFinding[];
  counts: { critical: number; warn: number; info: number };
  passedRuleCount: number;
  totalRuleCount: number;
  facts: JvmFacts | null;
  notices: Array<{ level: 'error' | 'warn'; message: string }>;
}

export interface JvmPreset {
  id: string;
  label: string;
  description: string;
  input: string;
}

export const JVM_PRESETS: JvmPreset[] = [
  {
    id: 'legacy-jdk8-cms',
    label: '典型反例（CMS + PermSize + JDWP）',
    description: '包含 JDK 17/21 已移除的 CMS/PermSize、固定大 Xmx、缺失 HeapDump 与调试端口',
    input: `JAVA_OPTS="-Xms2g -Xmx4g -XX:PermSize=256m -XX:MaxPermSize=512m -XX:+UseConcMarkSweepGC -XX:+UseParNewGC -XX:+AggressiveOpts -XX:+PrintGCDetails -agentlib:jdwp=transport=dt_socket,server=y,suspend=n,address=5005"`,
  },
  {
    id: 'conflict-collectors',
    label: '双 GC 冲突 + 无认证 JMX',
    description: '同时启用 G1 与 ZGC、无认证暴露 JMX 端口、GC 日志未滚动',
    input: `java -XX:+UseG1GC -XX:+UseZGC -XX:MaxRAMPercentage=90.0 -Dcom.sun.management.jmxremote -Dcom.sun.management.jmxremote.port=9010 -Dcom.sun.management.jmxremote.authenticate=false -Xlog:gc*:/var/log/gc.log -jar app.jar`,
  },
  {
    id: 'clean-jdk21',
    label: '生产基线（JDK 21 G1 + 容器自适应）',
    description: '容器比例堆上限、ExitOnOOM、HeapDump、滚动 Unified GC 日志与安全 DNS TTL',
    input: `java -XX:+UseContainerSupport -XX:InitialRAMPercentage=70.0 -XX:MaxRAMPercentage=70.0 -XX:+UseG1GC -XX:MaxGCPauseMillis=200 -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps/heap.hprof -XX:+ExitOnOutOfMemoryError -Xlog:gc*,gc+age=trace:file=/logs/gc-%t.log:time,uptime,level,tags:filecount=5,filesize=20M -Dsun.net.inetaddr.ttl=30 -jar /app/app.jar`,
  },
];

function parseSizeToMi(val: string): number | null {
  const m = val.trim().match(/^(\d+(?:\.\d+)?)([kKmMgG]?)$/);
  if (!m) return null;
  const num = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (unit === 'g') return Math.round(num * 1024);
  if (unit === 'k') return Math.round(num / 1024);
  if (unit === 'm') return Math.round(num);
  return Math.round(num / (1024 * 1024));
}

function tokenizeJvmInput(raw: string): string[] {
  const cleaned = raw
    .replace(/^(?:export\s+)?(?:JAVA_OPTS|JAVA_TOOL_OPTIONS|JVM_OPTS|JDK_JAVA_OPTIONS)\s*=\s*/i, '')
    .replace(/^["']|["']$/g, '')
    .replace(/\\\r?\n/g, ' ');
  const tokens: string[] = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(cleaned)) !== null) {
    const tok = (match[1] ?? match[2] ?? match[3] ?? '').trim();
    if (tok && tok !== ',') tokens.push(tok);
  }
  return tokens;
}

export function analyzeJvmFlags(raw: string): JvmFlagsAnalysisResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      tokenCount: 0,
      flagCount: 0,
      detectedCollector: 'Unknown',
      detectedJdkTarget: null,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      facts: null,
      notices: [],
    };
  }
  if (trimmed.length > MAX_JVM_BYTES) {
    return {
      tokenCount: 0,
      flagCount: 0,
      detectedCollector: 'Unknown',
      detectedJdkTarget: null,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      facts: null,
      notices: [{ level: 'error', message: `JVM 参数文本超过 ${Math.round(MAX_JVM_BYTES / 1024)}KB 上限。` }],
    };
  }

  const tokens = tokenizeJvmInput(trimmed);
  const flags = tokens.filter((t) => t.startsWith('-'));
  if (flags.length === 0) {
    return {
      tokenCount: tokens.length,
      flagCount: 0,
      detectedCollector: 'Unknown',
      detectedJdkTarget: null,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      facts: null,
      notices: [{ level: 'error', message: '未检测到 JVM 参数（如 -Xmx、-XX:+UseG1GC、-Xlog:gc*）。' }],
    };
  }

  const joined = flags.join(' ');
  const findings: UnifiedFinding[] = [];

  const collectors: JvmFacts['collector'][] = [];
  if (flags.some((f) => f === '-XX:+UseG1GC')) collectors.push('G1');
  if (flags.some((f) => f === '-XX:+UseZGC')) collectors.push('ZGC');
  if (flags.some((f) => f === '-XX:+UseParallelGC' || f === '-XX:+UseParallelOldGC')) collectors.push('Parallel');
  if (flags.some((f) => f === '-XX:+UseConcMarkSweepGC')) collectors.push('CMS');
  if (flags.some((f) => f === '-XX:+UseSerialGC')) collectors.push('Serial');
  const collector: JvmFacts['collector'] = collectors.length === 1 ? collectors[0] : collectors.length > 1 ? collectors[0] : 'Unknown';

  // Memory parsing
  let xmxMi: number | null = null;
  let xmsMi: number | null = null;
  let maxRamPercentage: number | null = null;
  let directMemMi: number | null = null;
  for (const f of flags) {
    if (f.startsWith('-Xmx')) xmxMi = parseSizeToMi(f.slice(4));
    else if (f.startsWith('-Xms')) xmsMi = parseSizeToMi(f.slice(4));
    else if (/^-XX:MaxRAMPercentage=/i.test(f)) {
      const v = Number(f.split('=')[1]);
      if (Number.isFinite(v)) maxRamPercentage = v;
    } else if (/^-XX:MaxDirectMemorySize=/i.test(f)) {
      directMemMi = parseSizeToMi(f.split('=')[1]);
    }
  }

  const hasHeapDump = flags.some((f) => f === '-XX:+HeapDumpOnOutOfMemoryError');
  const hasExitOnOom = flags.some((f) => f === '-XX:+ExitOnOutOfMemoryError' || f === '-XX:+CrashOnOutOfMemoryError');
  const hasUnifiedGcLog = flags.some((f) => f.startsWith('-Xlog:gc'));
  const hasLegacyGcLog = flags.some((f) => /^-XX:\+PrintGC(?:Details|DateStamps|TimeStamps)?$/i.test(f));
  const hasGcLog = hasUnifiedGcLog || hasLegacyGcLog;
  const hasJdwp = flags.some((f) => f.includes('jdwp'));
  const hasUnauthJmx =
    flags.some((f) => f.includes('com.sun.management.jmxremote.port=')) &&
    flags.some((f) => f.toLowerCase().includes('jmxremote.authenticate=false'));

  const usesJdk8OnlyFlags =
    hasLegacyGcLog ||
    flags.some((f) => /^-XX:(?:Max)?PermSize=/i.test(f)) ||
    flags.some((f) => f === '-XX:+UseConcMarkSweepGC' || f === '-XX:+UseParNewGC' || f === '-XX:+AggressiveOpts');
  const detectedJdkTarget = hasUnifiedGcLog || collectors.includes('ZGC') ? 17 : usesJdk8OnlyFlags ? 8 : null;

  // Rule 1: Multiple GC collectors conflict
  if (collectors.length > 1) {
    findings.push({
      nodeId: 'jvm',
      ruleId: 'jvm-conflicting-collectors',
      severity: 'critical',
      group: 'GC 选项冲突',
      location: 'JAVA_OPTS',
      title: `同时指定了多个冲突的垃圾回收器：${collectors.join(' / ')}`,
      evidence: collectors.join(', '),
      why: 'HotSpot 启动时会直接报错 Conflicting collector combinations 并拒绝启动容器，导致发布 CrashLoopBackOff。',
      remediation: '仅保留一个回收器参数（JDK 17/21 通用推荐 -XX:+UseG1GC 或低延迟场景 -XX:+UseZGC）。',
      verifyCmd: 'java -XX:+PrintFlagsFinal -version | grep -E "Use(G1|Z|Parallel|Serial)GC"',
      relatedTopicId: 'jvm',
    });
  }

  // Rule 2: Removed / deprecated JDK flags
  const deprecatedMatches: string[] = [];
  if (flags.some((f) => f === '-XX:+UseConcMarkSweepGC' || f === '-XX:+UseParNewGC')) deprecatedMatches.push('CMS/ParNew（JDK 14 移除）');
  if (flags.some((f) => /^-XX:(?:Max)?PermSize=/i.test(f))) deprecatedMatches.push('PermSize（JDK 8 起忽略，应改用 MetaspaceSize）');
  if (flags.some((f) => f === '-XX:+AggressiveOpts')) deprecatedMatches.push('AggressiveOpts（JDK 12 移除）');
  if (flags.some((f) => f === '-XX:+UseBiasedLocking')) deprecatedMatches.push('UseBiasedLocking（JDK 15 废弃）');
  if (deprecatedMatches.length > 0) {
    findings.push({
      nodeId: 'jvm',
      ruleId: 'jvm-removed-flags',
      severity: 'critical',
      group: 'JDK 升级兼容',
      location: 'JAVA_OPTS',
      title: `存在已废弃或新版本移除的 JVM 参数（${deprecatedMatches.length} 类）`,
      evidence: deprecatedMatches.join(' · '),
      why: '从 JDK 8 升迁到 17/21 时，移除参数会导致 VM 直接退出（Unrecognized VM option），即使忽略参数也会误导调优预期。',
      remediation: '删除 CMS/ParNew/PermSize/AggressiveOpts，改用 -XX:+UseG1GC 与 -XX:MaxMetaspaceSize。',
      verifyCmd: 'java -XX:+IgnoreUnrecognizedVMOptions -version',
      relatedTopicId: 'javamodern',
    });
  }

  // Rule 3: Exposed JDWP debug port
  if (hasJdwp) {
    findings.push({
      nodeId: 'jvm',
      ruleId: 'jvm-jdwp-exposed',
      severity: 'critical',
      group: '安全与凭据',
      location: '-agentlib:jdwp',
      title: '生产参数开启了 JDWP 远程调试端口',
      evidence: flags.find((f) => f.includes('jdwp')) ?? '-agentlib:jdwp',
      why: 'JDWP 协议没有任何身份认证，一旦网络可达即可直接执行任意字节码实现 RCE。',
      remediation: '立即移除生产启动命令中的 JDWP 参数，排障优先使用 Arthas（内网/本地 attach）或 JFR。',
      verifyCmd: 'ps aux | grep -i jdwp',
      relatedTopicId: 'security',
    });
  }

  // Rule 4: Unauthenticated JMX port
  if (hasUnauthJmx) {
    findings.push({
      nodeId: 'jvm',
      ruleId: 'jvm-unauth-jmx',
      severity: 'critical',
      group: '安全与凭据',
      location: 'jmxremote',
      title: 'JMX 远程端口关闭了身份认证（authenticate=false）',
      evidence: 'com.sun.management.jmxremote.authenticate=false',
      why: '无认证 JMX 暴露可被用于反序列化攻击、读取敏感 MBean 甚至触发任意方法调用。',
      remediation: '生产环境关闭远程 JMX 改用 Actuator/Prometheus Micrometer，或强制启用认证与 TLS。',
      verifyCmd: 'jcmd <pid> VM.flags',
      relatedTopicId: 'security',
    });
  }

  // Rule 5: MaxRAMPercentage too aggressive or Xmx != Xms
  if (maxRamPercentage != null && maxRamPercentage > 80) {
    findings.push({
      nodeId: 'jvm',
      ruleId: 'jvm-ram-pct-high',
      severity: 'critical',
      group: '容器内存',
      location: `-XX:MaxRAMPercentage=${maxRamPercentage}`,
      title: `MaxRAMPercentage (${maxRamPercentage}%) 过高，堆外内存余量不足`,
      evidence: `-XX:MaxRAMPercentage=${maxRamPercentage}`,
      why: 'JVM 除堆外还需消耗 Metaspace、线程栈、DirectBuffer、CodeCache 与 Native 分配；在 K8s 中堆占超 80% 极易触发 cgroup OOMKilled (Exit 137)。',
      remediation: '一般建议将 MaxRAMPercentage 控制在 65%–75%，并按实例实测 RSS 校验堆外余量。',
      verifyCmd: 'jcmd <pid> VM.native_memory summary',
      relatedTopicId: 'linuxoffheap',
    });
  } else if (xmxMi != null && xmsMi != null && xmxMi !== xmsMi) {
    findings.push({
      nodeId: 'jvm',
      ruleId: 'jvm-xms-xmx-unequal',
      severity: 'info',
      group: '内存稳定性',
      location: `-Xms${xmsMi}m / -Xmx${xmxMi}m`,
      title: 'Xms 与 Xmx 不相等，运行时可能发生堆扩缩容抖动',
      evidence: `Xms=${xmsMi}Mi, Xmx=${xmxMi}Mi`,
      why: '堆在流量波峰扩容期间会触发 OS 缺页中断与额外 GC 停顿；固定上下界有助于降低首波突发毛刺。',
      remediation: '容器场景优先使用成对的 -XX:InitialRAMPercentage 与 -XX:MaxRAMPercentage（如 70.0）。',
      verifyCmd: 'jcmd <pid> GC.heap_info',
      relatedTopicId: 'jvm',
    });
  }

  // Rule 6: Legacy PrintGCDetails mixed with Unified Logging or missing rotation
  if (hasLegacyGcLog && hasUnifiedGcLog) {
    findings.push({
      nodeId: 'jvm',
      ruleId: 'jvm-mixed-gc-log-flags',
      severity: 'warn',
      group: 'GC 日志',
      location: '-Xlog:gc / -XX:+PrintGCDetails',
      title: '混用了 JDK 8 PrintGCDetails 与 JDK 9+ Unified Logging (-Xlog:gc)',
      evidence: '同时出现 -Xlog:gc* 与 -XX:+PrintGCDetails',
      why: 'JDK 9 及以上已移除 PrintGCDetails，混用会导致启动报错；JDK 8 则不识别 -Xlog 语法。',
      remediation: 'JDK 8 保留 PrintGCDetails + GCLogFileSize；JDK 11/17/21 统一使用 -Xlog:gc* 并配置 filecount/filesize 滚动。',
      verifyCmd: 'java -Xlog:help',
      relatedTopicId: 'jvm',
    });
  } else if (hasUnifiedGcLog && /file=/i.test(joined) && (!/filecount=/i.test(joined) || !/filesize=/i.test(joined))) {
    findings.push({
      nodeId: 'jvm',
      ruleId: 'jvm-gclog-unrotated',
      severity: 'warn',
      group: 'GC 日志',
      location: '-Xlog:gc',
      title: 'GC 日志写入文件但未配置 filecount/filesize 滚动策略',
      evidence: flags.find((f) => f.startsWith('-Xlog:gc')) ?? '-Xlog:gc',
      why: '长周期运行的实例若不限制 GC 日志总量，可能撑爆容器临时存储（ephemeral-storage）并触发 Pod 驱逐。',
      remediation: '追加 :filecount=5,filesize=20M（或挂载滚动日志目录）。',
      verifyCmd: 'ls -lh /logs/gc*.log',
      relatedTopicId: 'jvm',
    });
  } else if (!hasGcLog) {
    findings.push({
      nodeId: 'jvm',
      ruleId: 'jvm-missing-gc-log',
      severity: 'info',
      group: '可观测取证',
      location: 'JAVA_OPTS',
      title: '未开启 GC 日志，出现 STW 尖刺或 OOM 前兆时缺少复盘证据',
      evidence: '未检测到 -Xlog:gc* 或 -XX:+PrintGCDetails',
      why: 'GC 日志开销极低，却能直接还原 Full GC、Humongous 分配与晋升失败现场。',
      remediation: 'JDK 11+ 添加 -Xlog:gc*,gc+age=trace:file=/logs/gc-%t.log:time,uptime,level,tags:filecount=5,filesize=20M。',
      verifyCmd: 'jcmd <pid> VM.log list',
      relatedTopicId: 'jvm',
    });
  }

  // Rule 7: Missing HeapDumpOnOutOfMemoryError / ExitOnOutOfMemoryError
  if (!hasHeapDump || !hasExitOnOom) {
    findings.push({
      nodeId: 'jvm',
      ruleId: 'jvm-missing-oom-forensics',
      severity: 'warn',
      group: '可观测取证',
      location: 'JAVA_OPTS',
      title: `缺失 OOM 兜底参数：${[!hasHeapDump && 'HeapDumpOnOutOfMemoryError', !hasExitOnOom && 'ExitOnOutOfMemoryError'].filter(Boolean).join('、')}`,
      evidence: `hasHeapDump=${hasHeapDump}, hasExitOnOom=${hasExitOnOom}`,
      why: '缺少 HeapDump 会丢失内存泄漏根因现场；缺少 ExitOnOutOfMemoryError 会使发生 OOM 的实例继续处于半死不活状态并持续返回 500。',
      remediation: '建议配置 -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps/heap.hprof（注意挂载独立卷与大小规划）与 -XX:+ExitOnOutOfMemoryError。',
      verifyCmd: 'jcmd <pid> VM.flags | grep OutOfMemory',
      relatedTopicId: 'playbook',
    });
  }

  // Rule 8: Missing MaxDirectMemorySize note for Netty/NIO heavy apps
  if (directMemMi != null && xmxMi != null && directMemMi > xmxMi) {
    findings.push({
      nodeId: 'jvm',
      ruleId: 'jvm-direct-mem-large',
      severity: 'warn',
      group: '容器内存',
      location: `-XX:MaxDirectMemorySize=${directMemMi}m`,
      title: '堆外 DirectMemory 上限大于 -Xmx，容器总内存核算易被忽略',
      evidence: `Direct=${directMemMi}Mi > Xmx=${xmxMi}Mi`,
      why: 'DirectByteBuffer 不计入堆监控面板，但在 K8s cgroup 中会直接计入 Pod RSS，易造成误判“堆明明很空却被 OOMKilled”。',
      remediation: '结合容器 limits.memory 重新核算：Xmx + MaxDirectMemorySize + Metaspace + 线程栈 + 缓冲 < limit。',
      verifyCmd: 'jcmd <pid> VM.native_memory detail',
      relatedTopicId: 'linuxoffheap',
    });
  }

  // Rule 9: Missing DNS cache TTL hint (default JDK caches forever when SecurityManager present or 30s)
  if (!flags.some((f) => f.includes('networkaddress.cache.ttl') || f.includes('sun.net.inetaddr.ttl'))) {
    findings.push({
      nodeId: 'jvm',
      ruleId: 'jvm-dns-ttl-unset',
      severity: 'info',
      group: '云原生网络',
      location: 'JAVA_OPTS',
      title: '未显式设置 DNS 缓存 TTL，后端切换 IP 时可能短暂连向旧地址',
      evidence: '未检测到 -Dsun.net.inetaddr.ttl 或 networkaddress.cache.ttl',
      why: '在 K8s headless service、RDS 主从切换或 CDN 扩缩容时，显式控制 DNS 缓存时间可缩短故障自愈窗口。',
      remediation: '视环境添加 -Dsun.net.inetaddr.ttl=30（或在 java.security 中设置 networkaddress.cache.ttl=30）。',
      verifyCmd: 'jcmd <pid> VM.system_properties | grep inetaddr',
      relatedTopicId: 'tcp',
    });
  }

  const order: Record<PreflightSeverity, number> = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);

  const counts = {
    critical: findings.filter((f) => f.severity === 'critical').length,
    warn: findings.filter((f) => f.severity === 'warn').length,
    info: findings.filter((f) => f.severity === 'info').length,
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;

  return {
    tokenCount: tokens.length,
    flagCount: flags.length,
    detectedCollector: collector,
    detectedJdkTarget,
    findings,
    counts,
    passedRuleCount: Math.max(0, JVM_TOTAL_RULES - triggered),
    totalRuleCount: JVM_TOTAL_RULES,
    facts: {
      collector,
      detectedJdkTarget,
      xmxMi,
      xmsMi,
      maxRamPercentage,
      directMemMi,
      hasHeapDump,
      hasExitOnOom,
      hasGcLog,
      hasUnifiedGcLog,
      hasLegacyGcLog,
      hasJdwp,
      hasUnauthJmx,
    },
    notices: [],
  };
}

export function buildJvmNodeSummary(result: JvmFlagsAnalysisResult): NodeReportSummary {
  const hasError = result.notices.some((n) => n.level === 'error');
  if (result.flagCount === 0 && !hasError) {
    return {
      nodeId: 'jvm',
      status: 'idle',
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      headline: '待载入 JVM 启动参数',
      findings: [],
      hasError: false,
    };
  }
  if (hasError) {
    return {
      nodeId: 'jvm',
      status: 'error',
      counts: result.counts,
      passedRuleCount: 0,
      totalRuleCount: JVM_TOTAL_RULES,
      headline: result.notices[0]?.message ?? 'JVM 参数解析失败',
      findings: [],
      hasError: true,
    };
  }
  const heapDesc = result.facts?.maxRamPercentage != null
    ? `RAM ${result.facts.maxRamPercentage}%`
    : result.facts?.xmxMi != null
      ? `Xmx ${result.facts.xmxMi}Mi`
      : '堆未显式设定';
  return {
    nodeId: 'jvm',
    status: result.counts.critical > 0 || result.counts.warn > 0 ? 'risk' : 'pass',
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline: `${result.flagCount} 参数 · ${result.detectedCollector} · ${heapDesc}`,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.location,
      title: f.title,
    })),
    hasError: false,
  };
}

export function buildJvmMarkdownReport(result: JvmFlagsAnalysisResult): string {
  const lines = [
    '# Dancing Java · JVM 启动参数体检报告',
    '',
    `- 参数数：${result.flagCount} · 回收器：${result.detectedCollector} · 风险合计：严重 ${result.counts.critical} · 高危 ${result.counts.warn} · 建议 ${result.counts.info}`,
    '',
  ];
  if (result.findings.length === 0) {
    lines.push('> 未检测到显著 JVM 参数风险。');
  } else {
    for (const f of result.findings) {
      const sev = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
      lines.push(`## [${sev}] ${f.title}`, `- 规则：\`${f.ruleId}\` · 证据：\`${f.evidence}\``, `- 建议：${f.remediation}`, '');
    }
  }
  return lines.join('\n');
}
