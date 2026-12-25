/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  DIAGNOSTIC_NODE_META,
  DIAGNOSTIC_NODE_ORDER,
  type CrossNodeConflict,
  type DiagnosticNodeId,
  type ExtractedFacts,
  type NodeReportSummary,
  type PreflightReport,
  type SanitizedSnapshot,
} from './preflightTypes';

export const SNAPSHOT_STORAGE_KEY = 'dj_preflight_sanitized_snapshots_v1';
export const MAX_SNAPSHOTS = 30;

export function createIdleNodeSummary(nodeId: DiagnosticNodeId): NodeReportSummary {
  return {
    nodeId,
    status: 'idle',
    counts: { critical: 0, warn: 0, info: 0 },
    passedRuleCount: 0,
    totalRuleCount: 0,
    headline: '待载入配置或日志',
    findings: [],
    hasError: false,
  };
}

export function createInitialNodeSummaries(): Record<DiagnosticNodeId, NodeReportSummary> {
  return {
    spring: createIdleNodeSummary('spring'),
    k8s: createIdleNodeSummary('k8s'),
    docker: createIdleNodeSummary('docker'),
    jvm: createIdleNodeSummary('jvm'),
    deps: createIdleNodeSummary('deps'),
    timeout: createIdleNodeSummary('timeout'),
    mq: createIdleNodeSummary('mq'),
    gc: createIdleNodeSummary('gc'),
    jstack: createIdleNodeSummary('jstack'),
    ddl: createIdleNodeSummary('ddl'),
    explain: createIdleNodeSummary('explain'),
    java: createIdleNodeSummary('java'),
  };
}

/**
 * Deterministic cross-node conflict engine.
 * Only triggers when real structured facts from two or more nodes contradict each other.
 */
export function evaluateCrossNodeConflicts(facts: ExtractedFacts): CrossNodeConflict[] {
  const conflicts: CrossNodeConflict[] = [];
  const { spring, k8s, docker, jvm, deps, timeout, mq, gc, ddl, explain, java } = facts;

  // 1. Spring graceful shutdown window vs K8s terminationGracePeriodSeconds
  if (spring && k8s && k8s.workloadCount > 0 && k8s.terminationGracePeriodSec != null) {
    const springGrace = spring.gracefulEnabled ? (spring.gracefulTimeoutSec ?? 30) : 0;
    const preStop = k8s.preStopSec ?? 0;
    const exitBuffer = 10;
    const needed = preStop + springGrace + exitBuffer;
    if (spring.gracefulEnabled && needed > k8s.terminationGracePeriodSec) {
      conflicts.push({
        id: 'cross-shutdown-gap',
        severity: 'critical',
        title: `Spring 停机窗口与 K8s 宽限期冲突（缺口 ${needed - k8s.terminationGracePeriodSec}s）`,
        nodes: ['spring', 'k8s'],
        evidence: `preStop(${preStop}s) + Spring graceful(${springGrace}s) + 退出缓冲(${exitBuffer}s) = ${needed}s > terminationGracePeriodSeconds(${k8s.terminationGracePeriodSec}s)`,
        why: 'Pod 收到 SIGTERM 后会先串行执行 preStop，再进入 Spring 优雅停机阶段；总耗时超出 K8s 宽限期将触发 SIGKILL 强杀并造成在途请求 502。',
        action: `将 K8s terminationGracePeriodSeconds 上调至至少 ${needed + 10}s，或同步缩减 Spring timeout-per-shutdown-phase。`,
      });
    }
    if (!spring.gracefulEnabled && k8s.preStopSec != null && k8s.preStopSec > 0) {
      conflicts.push({
        id: 'cross-spring-grace-disabled',
        severity: 'warn',
        title: 'K8s 已配 preStop，但 Spring 未开启 server.shutdown=graceful',
        nodes: ['spring', 'k8s'],
        evidence: `K8s preStop=${k8s.preStopSec}s, Spring gracefulEnabled=false`,
        why: 'preStop 仅解决新流量摘除延迟；一旦进入 SIGTERM 阶段，未开启 graceful shutdown 的 Tomcat 会立即切断正在处理的请求。',
        action: '在 application.yml 中显式开启 server.shutdown: graceful 并设置合理的 timeout-per-shutdown-phase。',
      });
    }
  }

  // 2. Tomcat threads vs HikariCP pool size & acquire timeout vs upstream HTTP timeout
  if (spring?.tomcatMaxThreads && spring.hikariMaxPoolSize) {
    const ratio = spring.tomcatMaxThreads / spring.hikariMaxPoolSize;
    if (ratio > 20) {
      conflicts.push({
        id: 'cross-pool-thread-mismatch',
        severity: 'warn',
        title: `Tomcat 线程数与 HikariCP 连接池比例悬殊（${Math.round(ratio)}:1）`,
        nodes: ['spring'],
        evidence: `tomcat.threads.max=${spring.tomcatMaxThreads} vs hikari.maximum-pool-size=${spring.hikariMaxPoolSize}`,
        why: '高并发慢 SQL 场景下，大量 Tomcat 工作线程会同时阻塞等待数据库连接，队列堆积迅速放大尾延迟并触发连锁超时。',
        action: '按单实例真实并发与 SQL 耗时压测标定连接池大小，同时为上游或业务线程池补充舱壁隔离与快速失败。',
      });
    }
  }

  if (spring?.hikariConnTimeoutMs && timeout) {
    if (spring.hikariConnTimeoutMs > timeout.serviceReadTimeoutMs) {
      conflicts.push({
        id: 'cross-hikari-exceeds-read-timeout',
        severity: 'critical',
        title: 'HikariCP 取连接超时高于服务读取超时，存在线程空等泄漏',
        nodes: ['spring', 'timeout'],
        evidence: `hikari.connection-timeout(${spring.hikariConnTimeoutMs}ms) > serviceReadTimeout(${timeout.serviceReadTimeoutMs}ms)`,
        why: '上游或服务层已经超时返回错误，但下游线程仍可能继续阻塞等待数据库连接，放大雪崩。',
        action: '将 hikari.connection-timeout 收紧至明显小于服务读取超时（且保留 SQL 执行预算）。',
      });
    }
  }

  // 3. Multi-layer retry amplification vs small DB connection pool
  if (timeout && spring?.hikariMaxPoolSize) {
    if (timeout.retryAmplificationFactor >= 6 && spring.hikariMaxPoolSize <= 20) {
      conflicts.push({
        id: 'cross-retry-storm-db',
        severity: 'critical',
        title: `多层重试放大 ${timeout.retryAmplificationFactor}× 叠加小连接池（${spring.hikariMaxPoolSize}）`,
        nodes: ['timeout', 'spring'],
        evidence: `retryAmplification=${timeout.retryAmplificationFactor}×, hikari.maximum-pool-size=${spring.hikariMaxPoolSize}`,
        why: '下游短暂抖动时，逐层重试会把瞬时流量成倍打到容量有限的数据库连接池，导致恢复窗口被无限拉长。',
        action: '只保留单层幂等重试并配退避抖动与重试预算，避免网关与微服务客户端叠加重试。',
      });
    }
  }

  // 4. GC Full GC / Humongous pressure vs K8s tight memory headroom
  if (gc && k8s && k8s.memoryLimitMi != null && k8s.headroomMi != null) {
    const gcStressed = gc.fullGcCount > 0 || gc.evacuationFailureCount > 0 || gc.humongousRatioPct >= 10;
    const memTight = k8s.headroomMi < 512;
    if (gcStressed && memTight) {
      conflicts.push({
        id: 'cross-gc-mem-headroom',
        severity: 'critical',
        title: 'GC 已出现内存压力且 K8s 堆外安全余量偏紧',
        nodes: ['gc', 'k8s'],
        evidence: `FullGC=${gc.fullGcCount}, EvacFail=${gc.evacuationFailureCount}, Humongous=${gc.humongousRatioPct}% vs K8s 堆外余量=${k8s.headroomMi}Mi`,
        why: '在容器 cgroup 内存余量不足时调大堆占比或发生 Humongous 突发分配，极易直接触发 OOMKilled (Exit 137) 而来不及打印 HeapDump。',
        action: '先扩容容器 limits.memory 或收紧 MaxRAMPercentage，再排查大对象分配与 G1RegionSize。',
      });
    }
  }

  // 5. DDL + EXPLAIN co-occurrence deployment ordering check
  if (ddl && ddl.lockingDdlCount > 0 && explain && explain.fullScanCount > 0) {
    conflicts.push({
      id: 'cross-ddl-explain-order',
      severity: 'warn',
      title: '同批发布同时存在锁表风险 DDL 与全表扫描查询',
      nodes: ['ddl', 'explain'],
      evidence: `DDL 锁表风险=${ddl.lockingDdlCount} 条, EXPLAIN 全表扫描=${explain.fullScanCount} 步`,
      why: '若先发布依赖新索引的查询流量而 DDL 尚未在线完成，或在线改表期间遭遇大表全扫，会产生长事务阻塞与 Metadata Lock 堆积。',
      action: '严格按 Expand-Contract 顺序发布：低峰期先通过 Online DDL 完成索引/列变更，再灰度发布新版查询代码。',
    });
  }

  // 6. Dockerfile shell ENTRYPOINT silently breaks Spring graceful shutdown & K8s SIGTERM
  if (docker?.isShellEntrypoint && (spring?.gracefulEnabled || (k8s && k8s.workloadCount > 0))) {
    const impacted: DiagnosticNodeId[] = ['docker'];
    if (spring?.gracefulEnabled) impacted.push('spring');
    if (k8s && k8s.workloadCount > 0) impacted.push('k8s');
    conflicts.push({
      id: 'cross-docker-shell-sigterm',
      severity: 'critical',
      title: 'Dockerfile shell 形式 ENTRYPOINT 会拦截 SIGTERM，令优雅停机配置失效',
      nodes: impacted,
      evidence: `docker.isShellEntrypoint=true${spring?.gracefulEnabled ? ', spring.gracefulEnabled=true' : ''}${k8s?.terminationGracePeriodSec != null ? `, k8s.grace=${k8s.terminationGracePeriodSec}s` : ''}`,
      why: '即便 Spring 已开启 graceful 且 K8s 配置了宽限期，/bin/sh -c 作为 PID 1 不会转发 SIGTERM 给 java 进程，发布滚动必等超时强杀。',
      action: '将 Dockerfile ENTRYPOINT 改为 JSON exec 数组形式：ENTRYPOINT ["java", ..., "-jar", "/app/app.jar"]。',
    });
  }

  // 7. Dockerfile JDK major vs JVM startup flags mismatch
  if (docker?.jdkMajorHint != null && jvm) {
    if (docker.jdkMajorHint >= 17 && (jvm.hasLegacyGcLog || jvm.collector === 'CMS')) {
      conflicts.push({
        id: 'cross-docker-jvm-jdk-mismatch',
        severity: 'critical',
        title: `Dockerfile 镜像为 JDK ${docker.jdkMajorHint}，但 JVM 参数含 JDK 8 专属/已移除选项`,
        nodes: ['docker', 'jvm'],
        evidence: `imageJdk=${docker.jdkMajorHint}, collector=${jvm.collector}, hasLegacyGcLog=${jvm.hasLegacyGcLog}`,
        why: 'JDK 17+ 已移除 CMS 与 PrintGCDetails，容器启动时 JVM 会直接以 Unrecognized VM option 退出。',
        action: '移除 CMS/PermSize/PrintGCDetails，切换至 -XX:+UseG1GC 与 -Xlog:gc*。',
      });
    } else if (docker.jdkMajorHint === 8 && (jvm.hasUnifiedGcLog || jvm.collector === 'ZGC')) {
      conflicts.push({
        id: 'cross-docker-jvm-jdk-mismatch',
        severity: 'critical',
        title: 'Dockerfile 镜像为 JDK 8，但 JVM 参数使用了 JDK 9+/11+ 选项',
        nodes: ['docker', 'jvm'],
        evidence: `imageJdk=8, collector=${jvm.collector}, hasUnifiedGcLog=${jvm.hasUnifiedGcLog}`,
        why: 'JDK 8 不识别 -Xlog:gc* 或 ZGC，直接启动必然报错。',
        action: '升级基础镜像至 Temurin 17/21，或回退为 JDK 8 兼容参数。',
      });
    }
  }

  // 8. JVM flags vs K8s memory limit headroom
  if (jvm && k8s && k8s.memoryLimitMi != null && k8s.memoryLimitMi > 0) {
    const estHeap = jvm.xmxMi ?? (jvm.maxRamPercentage != null ? Math.round((k8s.memoryLimitMi * jvm.maxRamPercentage) / 100) : null);
    if (estHeap != null) {
      const gap = k8s.memoryLimitMi - estHeap;
      if (gap < 512) {
        conflicts.push({
          id: 'cross-jvm-k8s-headroom',
          severity: 'critical',
          title: `JVM 堆上限（${estHeap}Mi）逼近 K8s 内存限额（${k8s.memoryLimitMi}Mi）`,
          nodes: ['jvm', 'k8s'],
          evidence: `jvmHeap=${estHeap}Mi, k8s.limit=${k8s.memoryLimitMi}Mi, headroom=${gap}Mi (< 512Mi)`,
          why: 'Metaspace、线程栈、DirectBuffer 与 CodeCache 仍需数百 MiB 堆外空间，余量不足易触发 OOMKilled (Exit 137)。',
          action: '调低 -Xmx / MaxRAMPercentage 至 65%–75%，或同步扩容 K8s limits.memory。',
        });
      }
    }
  }

  // 9. JVM flags vs GC log collector mismatch or missing HeapDump
  if (jvm && gc) {
    if (jvm.collector !== 'Unknown' && gc.collectorType !== 'Unknown' && jvm.collector !== gc.collectorType) {
      conflicts.push({
        id: 'cross-jvm-gc-mismatch',
        severity: 'warn',
        title: `JVM 配置回收器（${jvm.collector}）与 GC 日志实际回收器（${gc.collectorType}）不一致`,
        nodes: ['jvm', 'gc'],
        evidence: `jvm.collector=${jvm.collector} vs gcLog.collector=${gc.collectorType}`,
        why: '可能是环境变量覆盖、启动脚本未生效或粘贴了非同一集群的日志样本，导致调优结论失效。',
        action: '在目标 Pod 执行 jcmd 1 VM.flags 确认真实生效的回收器后再对照分析。',
      });
    } else if (gc.fullGcCount > 0 && !jvm.hasHeapDump) {
      conflicts.push({
        id: 'cross-jvm-gc-mismatch',
        severity: 'warn',
        title: `GC 日志已出现 ${gc.fullGcCount} 次 Full GC，但 JVM 参数未开启 HeapDump`,
        nodes: ['jvm', 'gc'],
        evidence: `gc.fullGcCount=${gc.fullGcCount}, jvm.hasHeapDump=false`,
        why: '一旦恶化为 OOM，现场内存快照无法保留，难以定位泄漏对象链。',
        action: '补充 -XX:+HeapDumpOnOutOfMemoryError 与独立的 HeapDumpPath 存储挂载。',
      });
    }
  }

  // 10. Spring Boot 3.x dependency vs JDK < 17 image/flags
  if (deps?.springBootMajor != null && deps.springBootMajor >= 3) {
    const badJdk =
      (docker?.jdkMajorHint != null && docker.jdkMajorHint < 17) ||
      (jvm?.detectedJdkTarget != null && jvm.detectedJdkTarget < 17);
    if (badJdk) {
      const nodes: DiagnosticNodeId[] = ['deps'];
      if (docker?.jdkMajorHint != null && docker.jdkMajorHint < 17) nodes.push('docker');
      if (jvm?.detectedJdkTarget != null && jvm.detectedJdkTarget < 17) nodes.push('jvm');
      conflicts.push({
        id: 'cross-deps-boot3-jdk',
        severity: 'critical',
        title: 'Spring Boot 3.x 依赖与 JDK < 17 环境/参数不兼容',
        nodes,
        evidence: `springBootMajor=${deps.springBootMajor}, dockerJdk=${docker?.jdkMajorHint ?? 'unset'}, jvmTarget=${jvm?.detectedJdkTarget ?? 'unset'}`,
        why: 'Spring Boot 3 最低要求 Java 17 字节码与运行时，使用 JDK 8/11 镜像或已移除的旧 JVM 参数均无法正常启动。',
        action: '将 Dockerfile 基础镜像升级为 JDK 17/21，并清理旧版 JVM 选项。',
      });
    }
  }

  // 11. MQ Kafka poll batch × downstream timeout > max.poll.interval.ms
  if (mq?.maxPollRecords && mq.maxPollIntervalMs && timeout?.serviceReadTimeoutMs) {
    const worstBatchMs = mq.maxPollRecords * timeout.serviceReadTimeoutMs;
    if (worstBatchMs > mq.maxPollIntervalMs) {
      conflicts.push({
        id: 'cross-mq-timeout-rebalance',
        severity: 'critical',
        title: 'Kafka 单批最坏处理耗时超过 max.poll.interval.ms，存在 Rebalance 风暴风险',
        nodes: ['mq', 'timeout'],
        evidence: `${mq.maxPollRecords} 条 × ${timeout.serviceReadTimeoutMs}ms = ${worstBatchMs}ms > max.poll.interval.ms(${mq.maxPollIntervalMs}ms)`,
        why: '下游接口一旦接近超时边界，单个消费线程在批处理完毕前就会错过 poll 周期，被 Broker 移出消费组引发反复重平衡与重复消费。',
        action: '降低 max-poll-records、缩短下游读取超时，或按实测耗时合理放宽 max.poll.interval.ms。',
      });
    }
  }

  // 12. MQ active consumer + Spring graceful shutdown disabled
  if (mq && mq.broker !== 'unknown' && spring && !spring.gracefulEnabled) {
    conflicts.push({
      id: 'cross-mq-spring-grace',
      severity: 'warn',
      title: '存在活跃 MQ 消费配置，但 Spring 未开启优雅停机',
      nodes: ['mq', 'spring'],
      evidence: `broker=${mq.broker}, spring.gracefulEnabled=false`,
      why: '滚动发布时消费端可能在中途直接中断业务事务或来不及提交 ack，造成重复消费与短暂积压。',
      action: '在 application.yml 开启 server.shutdown: graceful，确保监听容器有足够时间完成在途消息处理。',
    });
  }

  // 13. Java RestTemplate without timeout overrides Gateway/Service timeout budget
  if (java && java.restTemplateNoTimeoutCount > 0 && timeout) {
    conflicts.push({
      id: 'cross-java-resttemplate-timeout',
      severity: 'critical',
      title: `源码含 ${java.restTemplateNoTimeoutCount} 处无超时 RestTemplate，绕过超时预算护栏`,
      nodes: ['java', 'timeout'],
      evidence: `java.restTemplateNoTimeoutCount=${java.restTemplateNoTimeoutCount}, serviceReadTimeoutMs=${timeout.serviceReadTimeoutMs}`,
      why: '即便网关和链路预算设计了递减超时，下游业务代码若使用无参 new RestTemplate() 仍会在对端悬挂时无限占用线程。',
      action: '统一通过 RestTemplateBuilder 或带超时 Factory 的 Spring Bean 注入 HTTP 客户端，并与链路预算表保持一致。',
    });
  }

  // 14. Java unbounded Executors/queue + tight K8s memory headroom
  if (java && java.unboundedPoolCount > 0 && k8s && k8s.headroomMi != null && k8s.headroomMi < 512) {
    conflicts.push({
      id: 'cross-java-pool-k8s-oom',
      severity: 'critical',
      title: '无界线程池/队列叠加 K8s 紧张内存余量，极易触发 OOMKilled',
      nodes: ['java', 'k8s'],
      evidence: `java.unboundedPoolCount=${java.unboundedPoolCount}, k8s.headroomMi=${k8s.headroomMi}Mi`,
      why: '无界队列堆内积压或无限创建线程堆栈会同时消耗堆与堆外内存，在容器 cgroup 裕量偏低时直接触发 Exit 137。',
      action: '将 Executors 工厂改为有界 ThreadPoolExecutor，并同步复核容器 limits.memory 与 MaxRAMPercentage。',
    });
  }

  const order: Record<'critical' | 'warn' | 'info', number> = { critical: 0, warn: 1, info: 2 };
  conflicts.sort((a, b) => order[a.severity] - order[b.severity]);
  return conflicts;
}

export function buildUnifiedPreflightReport(
  nodes: Record<DiagnosticNodeId, NodeReportSummary>,
  facts: ExtractedFacts,
  conflicts: CrossNodeConflict[]
): PreflightReport {
  let critical = 0;
  let warn = 0;
  let info = 0;
  let checkedNodeCount = 0;

  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = nodes[id];
    if (n.status !== 'idle') checkedNodeCount++;
    critical += n.counts.critical;
    warn += n.counts.warn;
    info += n.counts.info;
  }

  for (const c of conflicts) {
    if (c.severity === 'critical') critical++;
    else if (c.severity === 'warn') warn++;
    else info++;
  }

  return {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    checkedNodeCount,
    totalNodeCount: DIAGNOSTIC_NODE_ORDER.length,
    counts: { critical, warn, info },
    nodes,
    conflicts,
    facts,
  };
}

export function buildPreflightMarkdownReport(report: PreflightReport): string {
  const lines: string[] = [
    '# Dancing Java · 发布体检清单（Pre-flight Check）',
    '',
    `- 生成时间：\`${report.generatedAt}\``,
    `- 已体检节点：${report.checkedNodeCount}/${report.totalNodeCount}`,
    `- 风险合计：严重 ${report.counts.critical} · 高危 ${report.counts.warn} · 建议 ${report.counts.info}`,
    `- 跨节点冲突：${report.conflicts.length} 项`,
    '',
    '## 一、跨节点联动冲突',
    '',
  ];

  if (report.conflicts.length === 0) {
    lines.push('> 当前已载入节点间未检测到跨层参数冲突。', '');
  } else {
    for (const c of report.conflicts) {
      const sev = c.severity === 'critical' ? '严重' : c.severity === 'warn' ? '高危' : '建议';
      lines.push(
        `### [${sev}] ${c.title}`,
        `- 涉及节点：${c.nodes.map((n) => DIAGNOSTIC_NODE_META[n].shortLabel).join(' × ')}`,
        `- 证据：\`${c.evidence}\``,
        `- 建议：${c.action}`,
        ''
      );
    }
  }

  lines.push('## 二、各节点检查矩阵', '', '| 节点 | 状态 | 严重 | 高危 | 建议 | 摘要 |', '| :--- | :--- | ---: | ---: | ---: | :--- |');
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const meta = DIAGNOSTIC_NODE_META[id];
    const n = report.nodes[id];
    const statusText =
      n.status === 'idle' ? '未载入' : n.status === 'pass' ? '通过' : n.status === 'error' ? '解析错误' : '有风险';
    lines.push(`| ${meta.label} | ${statusText} | ${n.counts.critical} | ${n.counts.warn} | ${n.counts.info} | ${n.headline} |`);
  }

  lines.push('', '## 三、命中规则明细（脱敏）', '');
  let hasFindings = false;
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = report.nodes[id];
    if (n.findings.length === 0) continue;
    hasFindings = true;
    lines.push(`### ${DIAGNOSTIC_NODE_META[id].label}`);
    for (const f of n.findings) {
      const sev = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
      lines.push(`- [${sev}] \`${f.ruleId}\` (${f.location})：${f.title}`);
    }
    lines.push('');
  }
  if (!hasFindings) {
    lines.push('> 当前暂无规则命中项。', '');
  }
  lines.push('---', '说明：本报告仅含脱敏后的规则元数据与数字型指标，不包含原始配置、SQL 或日志正文。');
  return lines.join('\n');
}

export function buildPreflightSanitizedSummary(report: PreflightReport): string {
  const header = `Dancing Java 发布体检摘要 · 节点 ${report.checkedNodeCount}/${report.totalNodeCount} · 严重 ${report.counts.critical} · 高危 ${report.counts.warn} · 建议 ${report.counts.info} · 跨节点冲突 ${report.conflicts.length}`;
  const conflictLines = report.conflicts.map(
    (c) => `- [冲突/${c.severity === 'critical' ? '严重' : '高危'}] ${c.id}: ${c.title}`
  );
  const nodeLines = DIAGNOSTIC_NODE_ORDER.filter((id) => report.nodes[id].status !== 'idle').map((id) => {
    const n = report.nodes[id];
    return `- ${DIAGNOSTIC_NODE_META[id].shortLabel}: 严重${n.counts.critical}/高危${n.counts.warn}/建议${n.counts.info}`;
  });
  return [header, ...conflictLines, ...nodeLines, '（已脱敏，不含原始 YAML/SQL/日志/密钥）'].join('\n');
}

/**
 * Projects a live PreflightReport into a strictly allowlisted SanitizedSnapshot.
 * Zero raw strings, SQL statements, env values, or stack traces can pass through.
 */
export function projectToSanitizedSnapshot(
  report: PreflightReport,
  label?: string,
  meta?: { serviceName?: string; appVersion?: string }
): SanitizedSnapshot {
  const safeLabel = (label ?? '').trim().slice(0, 48) || `快照 ${new Date().toLocaleString('zh-CN', { hour12: false })}`;
  const safeService = meta?.serviceName?.trim().slice(0, 40) || undefined;
  const safeVersion = meta?.appVersion?.trim().slice(0, 24) || undefined;
  const nodeCounts = {} as SanitizedSnapshot['nodeCounts'];
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const n = report.nodes[id];
    nodeCounts[id] = {
      status: n.status,
      critical: n.counts.critical,
      warn: n.counts.warn,
      info: n.counts.info,
    };
  }

  return {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label: safeLabel,
    ...(safeService ? { serviceName: safeService } : {}),
    ...(safeVersion ? { appVersion: safeVersion } : {}),
    savedAt: report.generatedAt,
    checkedNodeCount: report.checkedNodeCount,
    counts: {
      critical: report.counts.critical,
      warn: report.counts.warn,
      info: report.counts.info,
    },
    nodeCounts,
    conflictIds: report.conflicts.map((c) => c.id),
    metrics: {
      ...(report.facts.k8s
        ? {
            k8sGraceSec: report.facts.k8s.terminationGracePeriodSec,
            k8sPreStopSec: report.facts.k8s.preStopSec,
            k8sHeadroomMi: report.facts.k8s.headroomMi,
          }
        : {}),
      ...(report.facts.spring
        ? {
            springGraceSec: report.facts.spring.gracefulTimeoutSec,
            hikariMaxPool: report.facts.spring.hikariMaxPoolSize,
            tomcatMaxThreads: report.facts.spring.tomcatMaxThreads,
          }
        : {}),
      ...(report.facts.timeout
        ? { retryAmplification: report.facts.timeout.retryAmplificationFactor }
        : {}),
      ...(report.facts.gc
        ? {
            gcMaxPauseMs: report.facts.gc.maxPauseMs,
            gcP95PauseMs: report.facts.gc.p95PauseMs,
            gcFullGcCount: report.facts.gc.fullGcCount,
          }
        : {}),
      ...(report.facts.ddl ? { ddlLockingCount: report.facts.ddl.lockingDdlCount } : {}),
      ...(report.facts.explain ? { explainFullScanCount: report.facts.explain.fullScanCount } : {}),
      ...(report.facts.jstack ? { jstackDeadlockCount: report.facts.jstack.deadlockCount } : {}),
      ...(report.facts.docker ? { dockerJdkMajor: report.facts.docker.jdkMajorHint } : {}),
      ...(report.facts.jvm
        ? {
            jvmXmxMi: report.facts.jvm.xmxMi,
            jvmMaxRamPct: report.facts.jvm.maxRamPercentage,
          }
        : {}),
      ...(report.facts.deps
        ? {
            depsCount: report.facts.deps.dependencyCount,
            depsCriticalBaselineCount: report.facts.deps.criticalBaselineCount,
          }
        : {}),
      ...(report.facts.mq
        ? {
            mqMaxPollRecords: report.facts.mq.maxPollRecords,
            mqPrefetch: report.facts.mq.prefetch,
          }
        : {}),
      ...(report.facts.java
        ? {
            javaUnboundedPoolCount: report.facts.java.unboundedPoolCount,
            javaNoTimeoutCount: report.facts.java.restTemplateNoTimeoutCount,
          }
        : {}),
    },
  };
}

export interface SnapshotDiff {
  criticalDelta: number;
  warnDelta: number;
  infoDelta: number;
  conflictDelta: number;
  gcMaxPauseDeltaMs: number | null;
  retryAmpDelta: number | null;
}

export function diffSnapshots(base: SanitizedSnapshot, current: PreflightReport): SnapshotDiff {
  const gcMaxPauseDeltaMs =
    base.metrics.gcMaxPauseMs != null && current.facts.gc
      ? Math.round((current.facts.gc.maxPauseMs - base.metrics.gcMaxPauseMs) * 10) / 10
      : null;
  const retryAmpDelta =
    base.metrics.retryAmplification != null && current.facts.timeout
      ? Math.round((current.facts.timeout.retryAmplificationFactor - base.metrics.retryAmplification) * 10) / 10
      : null;

  return {
    criticalDelta: current.counts.critical - base.counts.critical,
    warnDelta: current.counts.warn - base.counts.warn,
    infoDelta: current.counts.info - base.counts.info,
    conflictDelta: current.conflicts.length - base.conflictIds.length,
    gcMaxPauseDeltaMs,
    retryAmpDelta,
  };
}

const VALID_NODE_STATUSES = new Set(['idle', 'pass', 'risk', 'error']);
const ALLOWED_METRIC_KEYS = new Set([
  'k8sGraceSec',
  'k8sPreStopSec',
  'k8sHeadroomMi',
  'springGraceSec',
  'hikariMaxPool',
  'tomcatMaxThreads',
  'retryAmplification',
  'gcMaxPauseMs',
  'gcP95PauseMs',
  'gcFullGcCount',
  'ddlLockingCount',
  'explainFullScanCount',
  'jstackDeadlockCount',
  'dockerJdkMajor',
  'jvmXmxMi',
  'jvmMaxRamPct',
  'depsCount',
  'depsCriticalBaselineCount',
  'mqMaxPollRecords',
  'mqPrefetch',
  'javaUnboundedPoolCount',
  'javaNoTimeoutCount',
]);

function isFiniteOrNull(val: unknown): val is number | null {
  return val === null || (typeof val === 'number' && Number.isFinite(val));
}

/**
 * Strictly validates and re-projects untrusted snapshot objects from localStorage
 * or imported JSON files so unexpected keys/raw text can never pass through.
 */
export function validateAndSanitizeSnapshot(raw: unknown): SanitizedSnapshot | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.id !== 'string' || typeof obj.savedAt !== 'string' || typeof obj.label !== 'string') {
    return null;
  }
  const countsObj = obj.counts as Record<string, unknown> | undefined;
  if (
    !countsObj ||
    typeof countsObj.critical !== 'number' ||
    typeof countsObj.warn !== 'number' ||
    typeof countsObj.info !== 'number'
  ) {
    return null;
  }

  const rawNodeCounts = (obj.nodeCounts ?? {}) as Record<string, unknown>;
  const nodeCounts = {} as SanitizedSnapshot['nodeCounts'];
  for (const id of DIAGNOSTIC_NODE_ORDER) {
    const entry = rawNodeCounts[id] as Record<string, unknown> | undefined;
    const status = typeof entry?.status === 'string' && VALID_NODE_STATUSES.has(entry.status)
      ? (entry.status as SanitizedSnapshot['nodeCounts'][DiagnosticNodeId]['status'])
      : 'idle';
    nodeCounts[id] = {
      status,
      critical: typeof entry?.critical === 'number' && Number.isFinite(entry.critical) ? entry.critical : 0,
      warn: typeof entry?.warn === 'number' && Number.isFinite(entry.warn) ? entry.warn : 0,
      info: typeof entry?.info === 'number' && Number.isFinite(entry.info) ? entry.info : 0,
    };
  }

  const rawMetrics = (obj.metrics ?? {}) as Record<string, unknown>;
  const metrics: SanitizedSnapshot['metrics'] = {};
  for (const [k, v] of Object.entries(rawMetrics)) {
    if (ALLOWED_METRIC_KEYS.has(k) && isFiniteOrNull(v)) {
      (metrics as Record<string, number | null>)[k] = v;
    }
  }

  const conflictIds = Array.isArray(obj.conflictIds)
    ? obj.conflictIds.filter((c): c is string => typeof c === 'string' && /^[a-z0-9-]+$/i.test(c)).slice(0, 50)
    : [];

  const safeService =
    typeof obj.serviceName === 'string' && obj.serviceName.trim()
      ? obj.serviceName.trim().slice(0, 40)
      : undefined;
  const safeVersion =
    typeof obj.appVersion === 'string' && obj.appVersion.trim()
      ? obj.appVersion.trim().slice(0, 24)
      : undefined;

  return {
    id: obj.id.slice(0, 64),
    label: obj.label.trim().slice(0, 48) || '导入快照',
    ...(safeService ? { serviceName: safeService } : {}),
    ...(safeVersion ? { appVersion: safeVersion } : {}),
    savedAt: obj.savedAt.slice(0, 40),
    checkedNodeCount:
      typeof obj.checkedNodeCount === 'number' && Number.isFinite(obj.checkedNodeCount)
        ? Math.max(0, Math.min(DIAGNOSTIC_NODE_ORDER.length, obj.checkedNodeCount))
        : 0,
    counts: {
      critical: Math.max(0, countsObj.critical),
      warn: Math.max(0, countsObj.warn),
      info: Math.max(0, countsObj.info),
    },
    nodeCounts,
    conflictIds,
    metrics,
  };
}

export function buildTrendMarkdownTable(snapshots: SanitizedSnapshot[], serviceFilter?: string): string {
  const ordered = [...snapshots]
    .filter((s) => !serviceFilter || serviceFilter === '__all__' || (s.serviceName ?? '未分组') === serviceFilter)
    .sort((a, b) => Date.parse(a.savedAt) - Date.parse(b.savedAt));
  const lines = [
    `# Dancing Java 发布体检趋势${serviceFilter && serviceFilter !== '__all__' ? `（${serviceFilter}）` : ''}`,
    '',
    '| 时间 | 服务 | 版本 | 备注 | 严重 | 高危 | 跨层冲突 | GC P95(ms) |',
    '| :--- | :--- | :--- | :--- | ---: | ---: | ---: | ---: |',
  ];
  for (const s of ordered) {
    lines.push(
      `| ${s.savedAt.slice(0, 16).replace('T', ' ')} | ${s.serviceName ?? '未分组'} | ${s.appVersion ?? '-'} | ${s.label} | ${s.counts.critical} | ${s.counts.warn} | ${s.conflictIds.length} | ${s.metrics.gcP95PauseMs ?? '-'} |`
    );
  }
  lines.push('', '说明：仅含脱敏指标与版本标签，不含任何原始配置、源码或日志正文。');
  return lines.join('\n');
}

export function parseImportedSnapshotJson(jsonText: string): {
  snapshot: SanitizedSnapshot | null;
  error?: string;
} {
  try {
    const parsed = JSON.parse(jsonText);
    const snap = validateAndSanitizeSnapshot(parsed);
    if (!snap) {
      return { snapshot: null, error: '快照 JSON 结构不符合白名单规范。' };
    }
    return { snapshot: snap };
  } catch {
    return { snapshot: null, error: '无法解析 JSON 文件。' };
  }
}

/**
 * Optionally strips table names from exported JSON report facts for strict compliance sharing.
 */
export function sanitizeReportForExport(
  report: PreflightReport,
  options: { stripTableNames?: boolean } = {}
): PreflightReport {
  if (!options.stripTableNames) return report;
  const facts: ExtractedFacts = { ...report.facts };
  if (facts.ddl) {
    facts.ddl = { ...facts.ddl, tableNames: facts.ddl.tableNames.map((_, idx) => `<table_${idx + 1}>`) };
  }
  if (facts.explain) {
    facts.explain = { ...facts.explain, tableNames: facts.explain.tableNames.map((_, idx) => `<table_${idx + 1}>`) };
  }
  const nodes = { ...report.nodes };
  for (const id of ['ddl', 'explain'] as const) {
    if (nodes[id].findings.length > 0) {
      nodes[id] = {
        ...nodes[id],
        findings: nodes[id].findings.map((f) => ({ ...f, location: '<redacted>' })),
      };
    }
  }
  return { ...report, facts, nodes };
}

export function loadSanitizedSnapshots(): SanitizedSnapshot[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => validateAndSanitizeSnapshot(item))
      .filter((item): item is SanitizedSnapshot => item !== null)
      .slice(0, MAX_SNAPSHOTS);
  } catch {
    return [];
  }
}

export function saveSanitizedSnapshot(snapshot: SanitizedSnapshot): SanitizedSnapshot[] {
  const safe = validateAndSanitizeSnapshot(snapshot);
  if (!safe) return loadSanitizedSnapshots();
  const existing = loadSanitizedSnapshots();
  const next = [safe, ...existing.filter((s) => s.id !== safe.id)].slice(0, MAX_SNAPSHOTS);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota or storage restriction errors
    }
  }
  return next;
}

export function deleteSanitizedSnapshot(id: string): SanitizedSnapshot[] {
  const next = loadSanitizedSnapshots().filter((s) => s.id !== id);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore
    }
  }
  return next;
}

export function clearSanitizedSnapshots(): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(SNAPSHOT_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
}
