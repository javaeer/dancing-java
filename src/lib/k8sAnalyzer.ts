/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LineCounter, isMap, isScalar, isSeq, parseAllDocuments, type Node } from 'yaml';
import type { TopicId } from '../data/topics';

export type DiagnosticSeverity = 'critical' | 'warn' | 'info';

export type RuleGroup = '停机与流量' | '内存与网络' | '配置与安全' | '高可用韧性';

export interface DiagnosticFinding {
  ruleId: string;
  workloadName: string;
  group: RuleGroup;
  severity: DiagnosticSeverity;
  title: string;
  line: number;
  evidence: string;
  why: string;
  patchSnippet: string;
  verifyCmd: string;
  relatedTopicId: TopicId;
}

export interface MemoryBudget {
  workloadName: string;
  limitMi: number | null;
  requestMi: number | null;
  estimatedHeapMi: number | null;
  heapSource: 'xmx' | 'max-ram-pct' | 'jvm-default' | 'unknown';
  heapPct: number | null;
  headroomMi: number | null;
  risk: 'ok' | 'warn' | 'critical' | 'missing';
}

export interface ShutdownBudget {
  workloadName: string;
  preStopSec: number;
  springGraceSec: number;
  poolAwaitSec: number;
  exitBufferSec: number;
  serialTotalSec: number;
  gracePeriodSec: number;
  marginSec: number;
  willSigkill: boolean;
}

export interface ParseNotice {
  level: 'error' | 'warn' | 'info';
  message: string;
  line?: number;
}

export interface AnalyzeOptions {
  /** Override Spring graceful shutdown seconds when not declared in YAML */
  springGraceSec?: number;
  /** Override custom threadpool/scheduled awaitTermination seconds */
  poolAwaitSec?: number;
  /** Optional override for preStop sleep seconds */
  preStopOverrideSec?: number | null;
}

export interface AnalysisResult {
  findings: DiagnosticFinding[];
  notices: ParseNotice[];
  memoryBudgets: MemoryBudget[];
  shutdownBudgets: ShutdownBudget[];
  workloadCount: number;
  hasHelmTemplates: boolean;
  skippedNonServiceKinds: string[];
  counts: {
    critical: number;
    warn: number;
    info: number;
  };
  passedRuleCount: number;
  totalRuleCount: number;
}

export const MAX_INPUT_BYTES = 256 * 1024;
export const TOTAL_RULE_COUNT = 14;

const SERVICE_KINDS = new Set(['Deployment', 'StatefulSet', 'DaemonSet']);
const NON_SERVICE_KINDS = new Set(['Job', 'CronJob']);
const SENSITIVE_ENV_REGEX = /(PASSWORD|PASSWD|SECRET|TOKEN|PRIVATE_KEY|API_KEY|ACCESS_KEY|CREDENTIAL)/i;
const HELM_TEMPLATE_REGEX = /\{\{[\s\S]*?\}\}/;

function getLine(node: Node | null | undefined, lineCounter: LineCounter): number {
  if (!node || !node.range) return 1;
  return lineCounter.linePos(node.range[0]).line;
}

function getMapEntry(
  mapNode: Node | null | undefined,
  key: string
): { keyNode: Node; valueNode: Node } | null {
  if (!isMap(mapNode)) return null;
  for (const pair of mapNode.items) {
    if (isScalar(pair.key) && String(pair.key.value) === key && pair.value) {
      return { keyNode: pair.key, valueNode: pair.value as Node };
    }
  }
  return null;
}

function getAt(mapNode: Node | null | undefined, path: string[]): Node | null {
  let curr: Node | null | undefined = mapNode;
  for (const seg of path) {
    const entry = getMapEntry(curr, seg);
    if (!entry) return null;
    curr = entry.valueNode;
  }
  return curr ?? null;
}

function getString(node: Node | null | undefined): string | null {
  if (!isScalar(node) || node.value == null) return null;
  return String(node.value);
}

function getNumber(node: Node | null | undefined): number | null {
  if (!isScalar(node) || node.value == null) return null;
  const n = Number(node.value);
  return Number.isFinite(n) ? n : null;
}

function getBoolean(node: Node | null | undefined): boolean | null {
  if (!isScalar(node) || node.value == null) return null;
  if (typeof node.value === 'boolean') return node.value;
  if (node.value === 'true') return true;
  if (node.value === 'false') return false;
  return null;
}

function getStringSeq(node: Node | null | undefined): string[] {
  if (!isSeq(node)) return [];
  const out: string[] = [];
  for (const item of node.items) {
    const s = getString(item as Node);
    if (s !== null) out.push(s);
  }
  return out;
}

/** Parse Kubernetes memory quantity (e.g., 512Mi, 2Gi, 1024M, 2G) into MiB. */
export function parseMemoryToMi(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const match = /^(\d+(?:\.\d+)?)\s*(Ki|Mi|Gi|Ti|K|M|G|T|k|m|g|t)?$/.exec(trimmed);
  if (!match) return null;
  const value = Number(match[1]);
  const unit = match[2] ?? '';
  if (!Number.isFinite(value) || value < 0) return null;
  switch (unit) {
    case 'Ti':
      return value * 1024 * 1024;
    case 'Gi':
      return value * 1024;
    case 'Mi':
      return value;
    case 'Ki':
      return value / 1024;
    case 'T':
    case 't':
      return (value * 1_000_000_000_000) / (1024 * 1024);
    case 'G':
    case 'g':
      return (value * 1_000_000_000) / (1024 * 1024);
    case 'M':
    case 'm':
      return (value * 1_000_000) / (1024 * 1024);
    case 'K':
    case 'k':
      return (value * 1_000) / (1024 * 1024);
    default:
      return value / (1024 * 1024);
  }
}

function parseJvmSizeMi(raw: string): number | null {
  const m = /^(\d+(?:\.\d+)?)([kKmMgG])$/.exec(raw.trim());
  if (!m) return null;
  const v = Number(m[1]);
  const unit = m[2].toLowerCase();
  if (unit === 'g') return v * 1024;
  if (unit === 'm') return v;
  return v / 1024;
}

function extractPreStopSleepSec(containerNode: Node): { found: boolean; sleepSec: number | null } | null {
  const preStopNode = getAt(containerNode, ['lifecycle', 'preStop']);
  if (!preStopNode) return null;
  const cmdNode = getAt(preStopNode, ['exec', 'command']);
  const joined = getStringSeq(cmdNode).join(' ');
  const sleepMatch = /\bsleep\s+(\d+(?:\.\d+)?)/.exec(joined);
  const httpGetNode = getAt(preStopNode, ['httpGet']);
  const sleepActionNode = getAt(preStopNode, ['sleep', 'seconds']);
  if (sleepActionNode) {
    return { found: true, sleepSec: getNumber(sleepActionNode) };
  }
  if (sleepMatch) {
    return { found: true, sleepSec: Number(sleepMatch[1]) };
  }
  if (httpGetNode) {
    return { found: true, sleepSec: null };
  }
  return { found: true, sleepSec: null };
}

function probeSignature(probeNode: Node | null): string | null {
  if (!probeNode || !isMap(probeNode)) return null;
  const httpPath = getString(getAt(probeNode, ['httpGet', 'path']));
  const httpPort = getString(getAt(probeNode, ['httpGet', 'port']));
  if (httpPath) return `http:${httpPath}:${httpPort ?? ''}`;
  const tcpPort = getString(getAt(probeNode, ['tcpSocket', 'port']));
  if (tcpPort) return `tcp:${tcpPort}`;
  const execCmd = getStringSeq(getAt(probeNode, ['exec', 'command'])).join(' ');
  if (execCmd) return `exec:${execCmd}`;
  return null;
}

function selectorMatches(pdbSelector: Record<string, string>, podLabels: Record<string, string>): boolean {
  const keys = Object.keys(pdbSelector);
  if (keys.length === 0) return false;
  return keys.every((k) => podLabels[k] === pdbSelector[k]);
}

function extractLabels(mapNode: Node | null): Record<string, string> {
  const out: Record<string, string> = {};
  if (!isMap(mapNode)) return out;
  for (const pair of mapNode.items) {
    if (isScalar(pair.key) && isScalar(pair.value) && pair.value.value != null) {
      out[String(pair.key.value)] = String(pair.value.value);
    }
  }
  return out;
}

export function analyzeK8sYaml(input: string, options: AnalyzeOptions = {}): AnalysisResult {
  const springGraceSec = options.springGraceSec ?? 25;
  const poolAwaitSec = options.poolAwaitSec ?? 15;
  const exitBufferSec = 10;

  const notices: ParseNotice[] = [];
  const findings: DiagnosticFinding[] = [];
  const memoryBudgets: MemoryBudget[] = [];
  const shutdownBudgets: ShutdownBudget[] = [];
  const skippedNonServiceKinds: string[] = [];

  const trimmed = input.trim();
  if (!trimmed) {
    return {
      findings,
      notices,
      memoryBudgets,
      shutdownBudgets,
      workloadCount: 0,
      hasHelmTemplates: false,
      skippedNonServiceKinds,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_RULE_COUNT,
    };
  }

  if (new TextEncoder().encode(input).length > MAX_INPUT_BYTES) {
    return {
      findings,
      notices: [
        {
          level: 'error',
          message: `输入体积超过 ${Math.round(MAX_INPUT_BYTES / 1024)}KB 上限，请仅粘贴目标服务的 Deployment / PDB 清单。`,
        },
      ],
      memoryBudgets,
      shutdownBudgets,
      workloadCount: 0,
      hasHelmTemplates: false,
      skippedNonServiceKinds,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_RULE_COUNT,
    };
  }

  const hasHelmTemplates = HELM_TEMPLATE_REGEX.test(input);
  if (hasHelmTemplates) {
    notices.push({
      level: 'warn',
      message: '检测到 Helm / 模板占位符（{{ ... }}）：请先运行 helm template 渲染后再体检，涉及模板变量的规则已尽量保守处理。',
    });
  }

  const lineCounter = new LineCounter();
  const docs = parseAllDocuments(input, { lineCounter, prettyErrors: false });

  for (const doc of docs) {
    for (const err of doc.errors) {
      const line = err.pos ? lineCounter.linePos(err.pos[0]).line : 1;
      notices.push({
        level: 'error',
        message: `YAML 语法错误（第 ${line} 行）：${err.message.split('\n')[0]}`,
        line,
      });
    }
  }

  // First pass: collect PDB selectors across multi-doc YAML
  const pdbSelectors: Array<Record<string, string>> = [];
  for (const doc of docs) {
    if (doc.errors.length > 0 || !doc.contents) continue;
    const root = doc.contents;
    const kind = getString(getAt(root, ['kind']));
    if (kind === 'PodDisruptionBudget') {
      const matchLabels = extractLabels(getAt(root, ['spec', 'selector', 'matchLabels']));
      if (Object.keys(matchLabels).length > 0) {
        pdbSelectors.push(matchLabels);
      }
    }
  }

  let workloadCount = 0;
  const triggeredRuleIds = new Set<string>();

  const pushFinding = (f: DiagnosticFinding) => {
    triggeredRuleIds.add(f.ruleId);
    findings.push(f);
  };

  for (const doc of docs) {
    if (doc.errors.length > 0 || !doc.contents) continue;
    const root = doc.contents;
    const kind = getString(getAt(root, ['kind']));
    const name = getString(getAt(root, ['metadata', 'name'])) ?? 'unnamed-workload';

    if (kind && NON_SERVICE_KINDS.has(kind)) {
      skippedNonServiceKinds.push(`${kind}/${name}`);
      continue;
    }

    if (!kind || !SERVICE_KINDS.has(kind)) continue;
    workloadCount += 1;

    const specNode = getAt(root, ['spec']);
    const podSpecNode = getAt(root, ['spec', 'template', 'spec']);
    const podLabels = extractLabels(getAt(root, ['spec', 'template', 'metadata', 'labels']));
    if (!podSpecNode) continue;

    // 12. HA replicas
    const replicasNode = getAt(specNode, ['replicas']);
    const replicasRaw = getString(replicasNode);
    const replicas = replicasNode ? getNumber(replicasNode) : 1;
    if (kind !== 'DaemonSet' && replicas !== null && !(hasHelmTemplates && replicasRaw && HELM_TEMPLATE_REGEX.test(replicasRaw))) {
      if (replicas < 2) {
        pushFinding({
          ruleId: 'ha-replicas',
          workloadName: name,
          group: '高可用韧性',
          severity: 'warn',
          title: '工作负载单副本运行（无滚动与节点故障冗余）',
          line: getLine(replicasNode ?? specNode, lineCounter),
          evidence: `replicas: ${replicas}`,
          why: '单副本在滚动发布、宿主机驱逐或突发 GC 停顿期间会直接导致服务短时完全中断。',
          patchSnippet: `spec:\n  replicas: 2`,
          verifyCmd: `kubectl get deploy ${name} -o jsonpath='{.spec.replicas}/{.status.availableReplicas}\\n'`,
          relatedTopicId: 'release',
        });
      }
    }

    // 13. Anti-affinity / TopologySpread
    if (kind !== 'DaemonSet' && (replicas ?? 1) >= 2) {
      const hasAntiAffinity = Boolean(getAt(podSpecNode, ['affinity', 'podAntiAffinity']));
      const hasSpread = Boolean(getAt(podSpecNode, ['topologySpreadConstraints']));
      if (!hasAntiAffinity && !hasSpread) {
        pushFinding({
          ruleId: 'ha-spread',
          workloadName: name,
          group: '高可用韧性',
          severity: 'info',
          title: '多副本缺少节点/可用区打散策略',
          line: getLine(podSpecNode, lineCounter),
          evidence: `replicas: ${replicas}，未配置 podAntiAffinity 或 topologySpreadConstraints`,
          why: '多个副本可能被调度到同一台宿主机上，单节点宕机或维护仍会导致服务全灭。',
          patchSnippet: `topologySpreadConstraints:\n  - maxSkew: 1\n    topologyKey: kubernetes.io/hostname\n    whenUnsatisfiable: ScheduleAnyway\n    labelSelector:\n      matchLabels:\n        app: ${podLabels.app ?? name}`,
          verifyCmd: `kubectl get pods -l app=${podLabels.app ?? name} -o wide`,
          relatedTopicId: 'k8sspring',
        });
      }

      // 14. Matching PDB
      const hasMatchingPdb = pdbSelectors.some((sel) => selectorMatches(sel, podLabels));
      if (!hasMatchingPdb) {
        pushFinding({
          ruleId: 'ha-pdb',
          workloadName: name,
          group: '高可用韧性',
          severity: 'info',
          title: '多文档清单缺少配套 PodDisruptionBudget',
          line: getLine(specNode ?? root, lineCounter),
          evidence: `已声明 ${replicas} 副本，但当前清单内未找到匹配的 PDB`,
          why: '集群升级或节点排空（drain）时，缺乏 PDB 保护可能同时驱逐所有副本造成业务中断。',
          patchSnippet: `---\napiVersion: policy/v1\nkind: PodDisruptionBudget\nmetadata:\n  name: ${name}-pdb\nspec:\n  minAvailable: 1\n  selector:\n    matchLabels:\n      app: ${podLabels.app ?? name}`,
          verifyCmd: `kubectl get pdb -n <namespace>`,
          relatedTopicId: 'k8sspring',
        });
      }
    }

    // Pod-level security context
    const podSecNode = getAt(podSpecNode, ['securityContext']);
    const podRunAsNonRoot = getBoolean(getAt(podSecNode, ['runAsNonRoot']));
    const podRunAsUser = getNumber(getAt(podSecNode, ['runAsUser']));

    // Grace period
    const graceNode = getAt(podSpecNode, ['terminationGracePeriodSeconds']);
    const gracePeriodSec = graceNode ? (getNumber(graceNode) ?? 30) : 30;

    const containersNode = getAt(podSpecNode, ['containers']);
    if (!isSeq(containersNode)) continue;

    let maxPreStopSec = 0;

    for (const item of containersNode.items) {
      const c = item as Node;
      if (!isMap(c)) continue;
      const cName = getString(getAt(c, ['name'])) ?? 'app';
      const label = `${name}/${cName}`;

      // Collect env vars
      const envNode = getAt(c, ['env']);
      const envPairs: Array<{ name: string; value: string | null; hasValueFrom: boolean; line: number }> = [];
      let combinedJvmFlags = '';
      if (isSeq(envNode)) {
        for (const eItem of envNode.items) {
          const e = eItem as Node;
          if (!isMap(e)) continue;
          const eName = getString(getAt(e, ['name'])) ?? '';
          const eVal = getString(getAt(e, ['value']));
          const hasValueFrom = Boolean(getAt(e, ['valueFrom']));
          const eLine = getLine(e, lineCounter);
          envPairs.push({ name: eName, value: eVal, hasValueFrom, line: eLine });
          if (eVal && /(JAVA_OPTS|JAVA_TOOL_OPTIONS|JVM_OPTS|_JAVA_OPTIONS)/i.test(eName)) {
            combinedJvmFlags += ` ${eVal}`;
          }
        }
      }

      const commandSeq = getStringSeq(getAt(c, ['command']));
      const argsSeq = getStringSeq(getAt(c, ['args']));
      const cmdLineText = [...commandSeq, ...argsSeq].join(' ');
      if (cmdLineText) {
        combinedJvmFlags += ` ${cmdLineText}`;
      }

      // 1. preStop check
      const preStopNode = getAt(c, ['lifecycle', 'preStop']);
      let containerPreStopSec = 0;
      if (!preStopNode) {
        pushFinding({
          ruleId: 'grace-prestop',
          workloadName: label,
          group: '停机与流量',
          severity: 'critical',
          title: '缺少 lifecycle.preStop 摘流缓冲',
          line: getLine(c, lineCounter),
          evidence: '未配置 preStop sleep 或摘流钩子',
          why: 'K8s 发送 SIGTERM 与 EndpointSlice / Ingress 摘流是并行异步的；没有 preStop 等待，应用停机期间仍会收到新请求并产生 502。',
          patchSnippet: `lifecycle:\n  preStop:\n    exec:\n      command: ["sh", "-c", "sleep 15"]`,
          verifyCmd: `kubectl rollout restart deploy/${name} # 同时持续压测观察 HTTP 502/504 占比`,
          relatedTopicId: 'k8s',
        });
      } else {
        const parsedPre = extractPreStopSleepSec(c);
        containerPreStopSec = parsedPre?.sleepSec ?? 15;
      }

      if (typeof options.preStopOverrideSec === 'number') {
        containerPreStopSec = options.preStopOverrideSec;
      }
      if (containerPreStopSec > maxPreStopSec) maxPreStopSec = containerPreStopSec;

      // 3. Shell form swallowing SIGTERM
      const cmdNode = getAt(c, ['command']);
      const argsNode = getAt(c, ['args']);
      const fullCmdStr = [...commandSeq, ...argsSeq].join(' ');
      const isShellWrapper =
        (commandSeq.length > 0 && /^(sh|bash|\/bin\/sh|\/bin\/bash)$/.test(commandSeq[0]) && commandSeq.includes('-c')) ||
        (commandSeq.length === 1 && /\s+/.test(commandSeq[0]));
      if (isShellWrapper && /\bjava\b/.test(fullCmdStr) && !/\bexec\s+java\b/.test(fullCmdStr)) {
        pushFinding({
          ruleId: 'grace-shell-exec',
          workloadName: label,
          group: '停机与流量',
          severity: 'warn',
          title: 'Shell 启动命令未加 exec，可能吞掉 SIGTERM',
          line: getLine(cmdNode ?? argsNode ?? c, lineCounter),
          evidence: fullCmdStr.slice(0, 96),
          why: '以 sh -c "java ..." 启动时，PID 1 是 shell 进程而不是 JVM，K8s 停机信号不会转发给 Spring Boot，最终只能等满宽限期被 SIGKILL 强杀。',
          patchSnippet: `command: ["sh", "-c", "exec java $JAVA_OPTS -jar /app/app.jar"]`,
          verifyCmd: `kubectl exec <pod> -- ps -ef # 确认 PID 1 为 java 而非 sh`,
          relatedTopicId: 'k8s',
        });
      }

      // 4. Probe check
      const readinessNode = getAt(c, ['readinessProbe']);
      const livenessNode = getAt(c, ['livenessProbe']);
      const startupNode = getAt(c, ['startupProbe']);
      if (!readinessNode) {
        pushFinding({
          ruleId: 'probe-config',
          workloadName: label,
          group: '停机与流量',
          severity: 'warn',
          title: '缺少 readinessProbe 就绪探针',
          line: getLine(c, lineCounter),
          evidence: '未配置 readinessProbe',
          why: '没有就绪探针时，容器刚拉起就会立即承接业务流量，Spring Boot 启动完成前会产生大量 Connection Refused / 502。',
          patchSnippet: `startupProbe:\n  httpGet:\n    path: /actuator/health/liveness\n    port: 8080\n  periodSeconds: 3\n  failureThreshold: 30\nreadinessProbe:\n  httpGet:\n    path: /actuator/health/readiness\n    port: 8080\n  periodSeconds: 5`,
          verifyCmd: `kubectl describe pod <pod> | grep -A 6 "Readiness"`,
          relatedTopicId: 'k8s',
        });
      } else if (livenessNode) {
        const rSig = probeSignature(readinessNode);
        const lSig = probeSignature(livenessNode);
        if (rSig && lSig && rSig === lSig && !startupNode) {
          pushFinding({
            ruleId: 'probe-config',
            workloadName: label,
            group: '停机与流量',
            severity: 'warn',
            title: 'readiness 与 liveness 共用同一端点且缺 startupProbe',
            line: getLine(livenessNode, lineCounter),
            evidence: `两者均探测 ${rSig.replace(/^http:/, '')}`,
            why: '当 DB/Redis 短暂抖动或慢启动时，共用探针会让 liveness 误杀健康实例引发雪崩式 CrashLoopBackOff。',
            patchSnippet: `startupProbe:\n  httpGet:\n    path: /actuator/health/liveness\n    port: 8080\n  periodSeconds: 3\n  failureThreshold: 30\nreadinessProbe:\n  httpGet:\n    path: /actuator/health/readiness\n    port: 8080\nlivenessProbe:\n  httpGet:\n    path: /actuator/health/liveness\n    port: 8080`,
            verifyCmd: `kubectl get events --field-selector reason=Unhealthy --sort-by='.lastTimestamp'`,
            relatedTopicId: 'k8s',
          });
        }
      }

      // 5. Resources limits & requests
      const limitMemNode = getAt(c, ['resources', 'limits', 'memory']);
      const reqMemNode = getAt(c, ['resources', 'requests', 'memory']);
      const limitMemStr = getString(limitMemNode);
      const reqMemStr = getString(reqMemNode);
      const limitMi = parseMemoryToMi(limitMemStr);
      const reqMi = parseMemoryToMi(reqMemStr);
      if (!limitMemNode || !reqMemNode) {
        pushFinding({
          ruleId: 'mem-limits',
          workloadName: label,
          group: '内存与网络',
          severity: 'critical',
          title: '缺少内存 requests 或 limits 配额',
          line: getLine(getAt(c, ['resources']) ?? c, lineCounter),
          evidence: `requests.memory=${reqMemStr ?? '缺失'}, limits.memory=${limitMemStr ?? '缺失'}`,
          why: '缺少 memory limit 会导致单服务内存泄漏拖垮整台宿主机；缺少 requests 会让调度器误判节点容量并在高压下优先驱逐该 Pod。',
          patchSnippet: `resources:\n  requests:\n    cpu: 500m\n    memory: 2Gi\n  limits:\n    cpu: "2"\n    memory: 2Gi`,
          verifyCmd: `kubectl describe pod <pod> | grep -A 8 "Limits"`,
          relatedTopicId: 'k8sadv',
        });
      }

      // 6. JVM heap vs container memory limit
      const xmxMatch = /-Xmx(\d+(?:\.\d+)?[kKmMgG])/.exec(combinedJvmFlags);
      const maxRamPctMatch = /-XX:MaxRAMPercentage=(\d+(?:\.\d+)?)/.exec(combinedJvmFlags);
      let estimatedHeapMi: number | null = null;
      let heapSource: MemoryBudget['heapSource'] = 'unknown';
      let heapPct: number | null = null;

      if (xmxMatch) {
        estimatedHeapMi = parseJvmSizeMi(xmxMatch[1]);
        heapSource = 'xmx';
        if (limitMi && estimatedHeapMi !== null) {
          heapPct = Math.round((estimatedHeapMi / limitMi) * 1000) / 10;
        }
      } else if (maxRamPctMatch) {
        const pct = Number(maxRamPctMatch[1]);
        heapSource = 'max-ram-pct';
        heapPct = pct;
        if (limitMi && Number.isFinite(pct)) {
          estimatedHeapMi = Math.round((limitMi * pct) / 100);
        }
      } else if (limitMi) {
        heapSource = 'jvm-default';
        heapPct = 25;
        estimatedHeapMi = Math.round(limitMi * 0.25);
      }

      const headroomMi = limitMi !== null && estimatedHeapMi !== null ? Math.round(limitMi - estimatedHeapMi) : null;
      let memRisk: MemoryBudget['risk'] = 'ok';
      if (limitMi === null) {
        memRisk = 'missing';
      } else if (heapPct !== null && heapPct > 75) {
        memRisk = 'critical';
        pushFinding({
          ruleId: 'mem-jvm-conflict',
          workloadName: label,
          group: '内存与网络',
          severity: 'critical',
          title: 'JVM 堆上限占容器内存过高，极易触发 OOMKilled (Exit 137)',
          line: getLine(limitMemNode ?? envNode ?? c, lineCounter),
          evidence:
            heapSource === 'xmx'
              ? `-Xmx${xmxMatch?.[1]} / limits.memory=${limitMemStr}（占比 ${heapPct}%，堆外仅剩 ${headroomMi}Mi）`
              : `MaxRAMPercentage=${heapPct}%（堆外仅剩 ${headroomMi}Mi）`,
          why: 'JVM 真实 RSS = 堆 + Metaspace + DirectBuffer + 线程栈 + CodeCache；堆占比超过 75% 时，高并发堆外分配或 Netty 缓冲会直接击穿 cgroup 上限被内核强杀。',
          patchSnippet: `env:\n  - name: JAVA_TOOL_OPTIONS\n    value: "-XX:MaxRAMPercentage=65.0 -XX:InitialRAMPercentage=65.0"`,
          verifyCmd: `kubectl exec <pod> -- jcmd 1 VM.native_memory summary`,
          relatedTopicId: 'linuxoffheap',
        });
      } else if (heapSource === 'jvm-default') {
        memRisk = 'warn';
        pushFinding({
          ruleId: 'mem-jvm-conflict',
          workloadName: label,
          group: '内存与网络',
          severity: 'warn',
          title: '未显式声明 MaxRAMPercentage，容器可能仅用 25% 内存',
          line: getLine(limitMemNode ?? c, lineCounter),
          evidence: `limits.memory=${limitMemStr}，未检测到 -Xmx 或 -XX:MaxRAMPercentage`,
          why: '现代 JDK 默认容器感知堆上限仅约 25%，既浪费购买的内存资源，又容易因堆过小触发频繁 GC。',
          patchSnippet: `env:\n  - name: JAVA_TOOL_OPTIONS\n    value: "-XX:MaxRAMPercentage=65.0 -XX:InitialRAMPercentage=65.0"`,
          verifyCmd: `kubectl exec <pod> -- java -XX:+PrintFlagsFinal -version | grep -E "MaxHeapSize|MaxRAMPercentage"`,
          relatedTopicId: 'k8sadv',
        });
      }

      memoryBudgets.push({
        workloadName: label,
        limitMi: limitMi !== null ? Math.round(limitMi) : null,
        requestMi: reqMi !== null ? Math.round(reqMi) : null,
        estimatedHeapMi: estimatedHeapMi !== null ? Math.round(estimatedHeapMi) : null,
        heapSource,
        heapPct,
        headroomMi,
        risk: memRisk,
      });

      // 7. JVM DNS TTL alignment
      if (!/sun\.net\.inetaddr\.ttl|networkaddress\.cache\.ttl/.test(combinedJvmFlags)) {
        pushFinding({
          ruleId: 'net-dns-ttl',
          workloadName: label,
          group: '内存与网络',
          severity: 'info',
          title: '未显式限制 JVM DNS 缓存 TTL（CoreDNS 默认 30s）',
          line: getLine(envNode ?? c, lineCounter),
          evidence: '未检测到 -Dsun.net.inetaddr.ttl',
          why: '在 Headless Service 或域名直连场景下，JVM 默认长/无限 DNS 缓存会导致扩缩容或发布后流量持续打向已销毁 Pod IP。',
          patchSnippet: `env:\n  - name: JAVA_TOOL_OPTIONS\n    value: "-XX:MaxRAMPercentage=65.0 -Dsun.net.inetaddr.ttl=30 -Dsun.net.inetaddr.negative.ttl=10"`,
          verifyCmd: `kubectl exec <pod> -- jcmd 1 VM.system_properties | grep inetaddr`,
          relatedTopicId: 'k8sspring',
        });
      }

      // 8. subPath mount check
      const mountsNode = getAt(c, ['volumeMounts']);
      if (isSeq(mountsNode)) {
        for (const mItem of mountsNode.items) {
          const m = mItem as Node;
          const subPathVal = getString(getAt(m, ['subPath']));
          if (subPathVal) {
            pushFinding({
              ruleId: 'cfg-subpath',
              workloadName: label,
              group: '配置与安全',
              severity: 'warn',
              title: 'volumeMounts 使用 subPath，ConfigMap/Secret 不会自动更新',
              line: getLine(getAt(m, ['subPath']) ?? m, lineCounter),
              evidence: `subPath: ${subPathVal}`,
              why: 'Kubelet 依赖原子符号链接替换刷新配置卷；subPath 属于单文件 bind mount，集群侧改完配置后容器内永远停留在旧值。',
              patchSnippet: `volumeMounts:\n  - name: app-config\n    mountPath: /config\n    readOnly: true\n# 启动参数配合 spring.config.additional-location=file:/config/`,
              verifyCmd: `kubectl exec <pod> -- stat /config`,
              relatedTopicId: 'k8sspring',
            });
          }
        }
      }

      // 9. runAsNonRoot / UID 0
      const cSecNode = getAt(c, ['securityContext']);
      const cRunAsNonRoot = getBoolean(getAt(cSecNode, ['runAsNonRoot']));
      const cRunAsUser = getNumber(getAt(cSecNode, ['runAsUser']));
      const effectiveNonRoot = cRunAsNonRoot ?? podRunAsNonRoot;
      const effectiveUid = cRunAsUser ?? podRunAsUser;
      if (effectiveUid === 0 || effectiveNonRoot !== true) {
        pushFinding({
          ruleId: 'sec-nonroot',
          workloadName: label,
          group: '配置与安全',
          severity: 'warn',
          title: effectiveUid === 0 ? '容器显式以 root (UID 0) 运行' : '未显式声明 runAsNonRoot: true',
          line: getLine(cSecNode ?? podSecNode ?? c, lineCounter),
          evidence:
            effectiveUid === 0 ? 'runAsUser: 0' : `runAsNonRoot=${String(effectiveNonRoot ?? '未设置')}`,
          why: '以 root 身份运行 Java 应用会显著放大依赖漏洞或命令注入被容器逃逸的爆炸半径，也违背多数生产安全审计基线。',
          patchSnippet: `securityContext:\n  runAsNonRoot: true\n  runAsUser: 10001\n  fsGroup: 10001\n  seccompProfile:\n    type: RuntimeDefault`,
          verifyCmd: `kubectl exec <pod> -- id`,
          relatedTopicId: 'docker',
        });
      }

      // 10. Mutable image tag
      const imageNode = getAt(c, ['image']);
      const imageStr = getString(imageNode);
      if (imageStr && !(hasHelmTemplates && HELM_TEMPLATE_REGEX.test(imageStr))) {
        const hasDigest = imageStr.includes('@sha256:');
        const afterSlash = imageStr.split('/').pop() ?? imageStr;
        const hasExplicitTag = afterSlash.includes(':') && !afterSlash.endsWith(':latest');
        if (!hasDigest && !hasExplicitTag) {
          pushFinding({
            ruleId: 'sec-image-tag',
            workloadName: label,
            group: '配置与安全',
            severity: 'info',
            title: '镜像使用可变 :latest 标签或缺少明确版本号',
            line: getLine(imageNode ?? c, lineCounter),
            evidence: `image: ${imageStr}`,
            why: '可变标签破坏了“一次构建、不可变晋升”，导致回滚时无法确保拉回的是哪一版制品，各节点还可能跑出不同版本。',
            patchSnippet: `image: registry.example.com/backend/${cName}:v1.4.2-sha8f3a1c`,
            verifyCmd: `kubectl get deploy ${name} -o jsonpath='{.spec.template.spec.containers[*].image}\\n'`,
            relatedTopicId: 'cicd',
          });
        }
      }

      // 11. Plaintext secret in env
      for (const ep of envPairs) {
        if (
          !ep.hasValueFrom &&
          ep.value &&
          SENSITIVE_ENV_REGEX.test(ep.name) &&
          !(hasHelmTemplates && HELM_TEMPLATE_REGEX.test(ep.value))
        ) {
          pushFinding({
            ruleId: 'sec-plain-secret',
            workloadName: label,
            group: '配置与安全',
            severity: 'warn',
            title: `环境变量 ${ep.name} 疑似明文硬编码凭证`,
            line: ep.line,
            evidence: `${ep.name}: (明文 value，未通过 secretKeyRef 引用)`,
            why: '明文凭证直接进入 Git 仓库与 Deploy 定义，任何有只读权限的平台或 CI 日志都可能泄漏敏感密钥。',
            patchSnippet: `- name: ${ep.name}\n  valueFrom:\n    secretKeyRef:\n      name: ${name}-secret\n      key: ${ep.name.toLowerCase()}`,
            verifyCmd: `kubectl get deploy ${name} -o yaml | grep -n -C 2 "${ep.name}"`,
            relatedTopicId: 'security',
          });
          break; // report once per container to avoid noise
        }
      }
    }

    // 2. Serial shutdown budget check (per workload)
    const serialTotalSec = maxPreStopSec + springGraceSec + poolAwaitSec + exitBufferSec;
    const marginSec = gracePeriodSec - serialTotalSec;
    const willSigkill = marginSec < 0;
    shutdownBudgets.push({
      workloadName: name,
      preStopSec: maxPreStopSec,
      springGraceSec,
      poolAwaitSec,
      exitBufferSec,
      serialTotalSec,
      gracePeriodSec,
      marginSec,
      willSigkill,
    });

    if (willSigkill) {
      pushFinding({
        ruleId: 'grace-budget',
        workloadName: name,
        group: '停机与流量',
        severity: 'critical',
        title: `停机宽限期不足（缺口 ${Math.abs(marginSec)}s，存在 SIGKILL 风险）`,
        line: getLine(graceNode ?? podSpecNode, lineCounter),
        evidence: `terminationGracePeriodSeconds=${gracePeriodSec}s < 串行需求 ${serialTotalSec}s（preStop ${maxPreStopSec}s + Spring ${springGraceSec}s + 线程池 ${poolAwaitSec}s + 缓冲 ${exitBufferSec}s）`,
        why: 'K8s 停机预算严格串行消耗；总时长超出宽限期后，仍在处理中的请求和定时任务会被内核强杀中断（Exit 137）。',
        patchSnippet: `spec:\n  template:\n    spec:\n      terminationGracePeriodSeconds: ${Math.max(serialTotalSec + 5, 60)}`,
        verifyCmd: `kubectl describe pod <pod> | grep -E "Last State|Exit Code|Reason"`,
        relatedTopicId: 'k8sspring',
      });
    }
  }

  const severityRank: Record<DiagnosticSeverity, number> = {
    critical: 0,
    warn: 1,
    info: 2,
  };
  findings.sort((a, b) => severityRank[a.severity] - severityRank[b.severity] || a.line - b.line);

  const counts = {
    critical: findings.filter((f) => f.severity === 'critical').length,
    warn: findings.filter((f) => f.severity === 'warn').length,
    info: findings.filter((f) => f.severity === 'info').length,
  };

  const passedRuleCount = workloadCount > 0 ? Math.max(0, TOTAL_RULE_COUNT - triggeredRuleIds.size) : 0;

  return {
    findings,
    notices,
    memoryBudgets,
    shutdownBudgets,
    workloadCount,
    hasHelmTemplates,
    skippedNonServiceKinds,
    counts,
    passedRuleCount,
    totalRuleCount: TOTAL_RULE_COUNT,
  };
}

export function buildMarkdownReport(result: AnalysisResult): string {
  const lines: string[] = [
    '# K8s + JVM + Spring Boot 配置体检单',
    '',
    `- 扫描工作负载：${result.workloadCount} 个`,
    `- 严重阻断：${result.counts.critical} · 高危风险：${result.counts.warn} · 建议加固：${result.counts.info}`,
    `- 已通过规则：${result.passedRuleCount} / ${result.totalRuleCount}`,
    '',
  ];

  if (result.findings.length === 0) {
    lines.push('当前清单未命中阻断项、高危项或加固建议。');
    return lines.join('\n');
  }

  for (const f of result.findings) {
    const sev = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
    lines.push(`## [${sev}] ${f.title}`);
    lines.push(`- 位置：\`${f.workloadName}\` 第 ${f.line} 行（${f.group}）`);
    lines.push(`- 现状：${f.evidence}`);
    lines.push(`- 原因：${f.why}`);
    lines.push(`- 核验命令：\`${f.verifyCmd}\``);
    lines.push('```yaml');
    lines.push(f.patchSnippet);
    lines.push('```');
    lines.push('');
  }

  return lines.join('\n');
}
