/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { parseAllDocuments } from 'yaml';
import type { TopicId } from '../data/topics';
import type { NodeReportSummary, PreflightSeverity, SpringFacts } from './preflightTypes';

export const MAX_SPRING_BYTES = 256 * 1024;
export const TOTAL_SPRING_RULES = 10;

export interface SpringFinding {
  ruleId: string;
  severity: PreflightSeverity;
  group: '停机与线程' | '连接池与超时' | '安全暴露' | 'JPA 与事务';
  keyPath: string;
  title: string;
  evidence: string;
  why: string;
  patchSnippet: string;
  verifyCmd: string;
  relatedTopicId: TopicId;
}

export interface SpringNotice {
  level: 'error' | 'warn';
  message: string;
}

export interface SpringPreset {
  id: string;
  label: string;
  summary: string;
  input: string;
}

export interface SpringAnalysisResult {
  format: 'yaml' | 'properties' | 'unknown';
  findings: SpringFinding[];
  notices: SpringNotice[];
  facts: SpringFacts | null;
  counts: { critical: number; warn: number; info: number };
  passedRuleCount: number;
  totalRuleCount: number;
}

export const SPRING_PRESETS: SpringPreset[] = [
  {
    id: 'prod-risky',
    label: '高危生产配置反例',
    summary: '未开优雅停机、Actuator 全暴露、open-in-view 开启、ddl-auto: update 与连接池失衡',
    input: `server:
  port: 8080
  shutdown: immediate
  tomcat:
    threads:
      max: 400
      min-spare: 20

spring:
  lifecycle:
    timeout-per-shutdown-phase: 45s
  datasource:
    url: jdbc:mysql://db.internal:3306/orders
    username: app_user
    password: demo-plain-password-replace
    hikari:
      maximum-pool-size: 12
      connection-timeout: 30000
  jpa:
    open-in-view: true
    hibernate:
      ddl-auto: update
  servlet:
    multipart:
      max-file-size: 100MB
  threads:
    virtual:
      enabled: false

management:
  endpoints:
    web:
      exposure:
        include: "*"
  endpoint:
    health:
      show-details: always`,
  },
  {
    id: 'grace-mismatch',
    label: '联动演练（停机窗口超长）',
    summary: 'graceful 开启但窗口设 45s，搭配 K8s 宽限期 20–30s 必触发跨节点 SIGKILL 冲突',
    input: `server:
  port: 8080
  shutdown: graceful
  tomcat:
    threads:
      max: 250

spring:
  lifecycle:
    timeout-per-shutdown-phase: 45s
  datasource:
    hikari:
      maximum-pool-size: 10
      connection-timeout: 5000
  jpa:
    open-in-view: false
    hibernate:
      ddl-auto: validate

management:
  endpoints:
    web:
      exposure:
        include: health,info,prometheus
  endpoint:
    health:
      probes:
        enabled: true`,
  },
  {
    id: 'properties-sample',
    label: 'application.properties 反例',
    summary: '支持解析 .properties 扁平键值对与 Duration 语法',
    input: `server.port=8080
server.shutdown=immediate
server.tomcat.threads.max=300
spring.datasource.hikari.maximum-pool-size=10
spring.datasource.hikari.connection-timeout=10000
spring.jpa.open-in-view=true
spring.jpa.hibernate.ddl-auto=create-drop
management.endpoints.web.exposure.include=*
springdoc.swagger-ui.enabled=true`,
  },
  {
    id: 'clean-prod',
    label: '健康生产基线',
    summary: '全部 10 条 Spring Boot 生产检查项通过',
    input: `server:
  port: 8080
  shutdown: graceful
  tomcat:
    threads:
      max: 200
      accept-count: 100

spring:
  lifecycle:
    timeout-per-shutdown-phase: 25s
  datasource:
    url: jdbc:mysql://db.internal:3306/orders
    username: \${DB_USER}
    password: \${DB_PASSWORD}
    hikari:
      maximum-pool-size: 20
      minimum-idle: 10
      connection-timeout: 2000
      max-lifetime: 1740000
  jpa:
    open-in-view: false
    hibernate:
      ddl-auto: validate

springdoc:
  swagger-ui:
    enabled: false

management:
  endpoints:
    web:
      exposure:
        include: health,info,prometheus
  endpoint:
    health:
      probes:
        enabled: true
      show-details: when-authorized`,
  },
];

function flattenObject(obj: unknown, prefix = '', out: Map<string, unknown> = new Map()): Map<string, unknown> {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    if (prefix) out.set(prefix.toLowerCase(), obj);
    return out;
  }
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const nextKey = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      flattenObject(v, nextKey, out);
    } else {
      out.set(nextKey.toLowerCase(), v);
    }
  }
  return out;
}

function parseProperties(text: string): Map<string, unknown> {
  const map = new Map<string, unknown>();
  for (const rawLine of text.replace(/\r\n/g, '\n').split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith('!')) continue;
    const eqIdx = line.search(/[=:]/);
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim().toLowerCase();
    const val = line.slice(eqIdx + 1).trim();
    map.set(key, val);
  }
  return map;
}

function getStr(map: Map<string, unknown>, ...keys: string[]): string | null {
  for (const k of keys) {
    const v = map.get(k.toLowerCase());
    if (v != null && String(v).trim() !== '') return String(v).trim();
  }
  return null;
}

function getBool(map: Map<string, unknown>, ...keys: string[]): boolean | null {
  const s = getStr(map, ...keys);
  if (s === null) return null;
  if (s.toLowerCase() === 'true') return true;
  if (s.toLowerCase() === 'false') return false;
  return null;
}

function getNum(map: Map<string, unknown>, ...keys: string[]): number | null {
  const s = getStr(map, ...keys);
  if (s === null) return null;
  const n = Number(s.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

export function parseDurationToSec(raw: string | null): number | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s);
  const m = s.match(/^(\d+(?:\.\d+)?)(ms|s|m|h)$/);
  if (!m) return null;
  const n = Number(m[1]);
  if (m[2] === 'ms') return n / 1000;
  if (m[2] === 's') return n;
  if (m[2] === 'm') return n * 60;
  if (m[2] === 'h') return n * 3600;
  return null;
}

function parseDurationToMs(raw: string | null): number | null {
  if (!raw) return null;
  const s = raw.trim().toLowerCase();
  if (/^\d+(\.\d+)?$/.test(s)) return Number(s); // Spring Hikari raw integers default to ms
  const sec = parseDurationToSec(s);
  return sec != null ? Math.round(sec * 1000) : null;
}

function parseSizeToMb(raw: string | null): number | null {
  if (!raw) return null;
  const m = raw.trim().toUpperCase().match(/^(\d+(?:\.\d+)?)\s*(KB|MB|GB|B)?$/);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2] ?? 'B';
  if (unit === 'GB') return n * 1024;
  if (unit === 'MB') return n;
  if (unit === 'KB') return n / 1024;
  return n / (1024 * 1024);
}

const SENSITIVE_KEY_RE = /(password|passwd|secret|private-key|api-key|access-key|token)$/i;

export function analyzeSpringConfig(rawInput: string): SpringAnalysisResult {
  const notices: SpringNotice[] = [];
  const findings: SpringFinding[] = [];
  const trimmed = rawInput.trim();

  if (!trimmed) {
    return {
      format: 'unknown',
      findings: [],
      notices: [],
      facts: null,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: TOTAL_SPRING_RULES,
      totalRuleCount: TOTAL_SPRING_RULES,
    };
  }

  const bytes = new TextEncoder().encode(rawInput).length;
  if (bytes > MAX_SPRING_BYTES) {
    notices.push({
      level: 'error',
      message: `配置体积 ${Math.round(bytes / 1024)}KB 超过 ${Math.round(MAX_SPRING_BYTES / 1024)}KB 上限，请仅粘贴服务主配置文件。`,
    });
    return {
      format: 'unknown',
      findings: [],
      notices,
      facts: null,
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_SPRING_RULES,
    };
  }

  const lines = rawInput.replace(/\r\n/g, '\n').split('\n');
  const looksLikeProps = lines.some((l) => {
    const t = l.trim();
    return t && !t.startsWith('#') && !t.startsWith('!') && /^[a-zA-Z0-9._-]+\s*=/.test(t);
  });
  const looksLikeYaml = lines.some((l) => /^\s*[a-zA-Z0-9_-]+:\s*/.test(l));

  let format: 'yaml' | 'properties' | 'unknown' = 'unknown';
  let map = new Map<string, unknown>();

  if (looksLikeProps && !looksLikeYaml) {
    format = 'properties';
    map = parseProperties(rawInput);
  } else {
    try {
      const docs = parseAllDocuments(rawInput, { prettyErrors: true });
      const errDoc = docs.find((d) => d.errors.length > 0);
      if (errDoc) {
        if (looksLikeProps) {
          format = 'properties';
          map = parseProperties(rawInput);
        } else {
          notices.push({
            level: 'error',
            message: `YAML 语法解析失败：${errDoc.errors[0].message.split('\n')[0]}`,
          });
          return {
            format: 'yaml',
            findings: [],
            notices,
            facts: null,
            counts: { critical: 0, warn: 0, info: 0 },
            passedRuleCount: 0,
            totalRuleCount: TOTAL_SPRING_RULES,
          };
        }
      } else {
        format = 'yaml';
        for (const doc of docs) {
          const js = doc.toJS();
          if (js && typeof js === 'object') {
            flattenObject(js, '', map);
          }
        }
      }
    } catch (err) {
      notices.push({
        level: 'error',
        message: `配置解析失败：${err instanceof Error ? err.message : '请检查缩进与语法'}`,
      });
      return {
        format: 'unknown',
        findings: [],
        notices,
        facts: null,
        counts: { critical: 0, warn: 0, info: 0 },
        passedRuleCount: 0,
        totalRuleCount: TOTAL_SPRING_RULES,
      };
    }
  }

  if (map.size === 0) {
    notices.push({
      level: 'warn',
      message: '未识别到有效的 Spring Boot 配置项。支持 application.yml 或 application.properties。',
    });
  }

  // 1. server.shutdown
  const shutdownMode = getStr(map, 'server.shutdown');
  const gracefulEnabled = shutdownMode?.toLowerCase() === 'graceful';
  const gracefulTimeoutSec = parseDurationToSec(
    getStr(map, 'spring.lifecycle.timeout-per-shutdown-phase')
  );
  if (!gracefulEnabled) {
    findings.push({
      ruleId: 'spring-graceful-off',
      severity: 'critical',
      group: '停机与线程',
      keyPath: 'server.shutdown',
      title: '未开启 Spring Boot 优雅停机（server.shutdown!=graceful）',
      evidence: shutdownMode ? `server.shutdown=${shutdownMode}` : '未显式配置（默认 immediate）',
      why: '滚动发布或缩容收到 SIGTERM 时，immediate 模式会立刻终止容器接收并打断正在执行的在途请求，造成发布期 502。',
      patchSnippet: `server:\n  shutdown: graceful\nspring:\n  lifecycle:\n    timeout-per-shutdown-phase: 25s`,
      verifyCmd: 'kubectl rollout restart deploy/<app> && # 观察在途请求日志是否完整完成',
      relatedTopicId: 'k8sspring',
    });
  }

  // 2. management.endpoints.web.exposure.include
  const rawExposure = map.get('management.endpoints.web.exposure.include');
  const exposureStr = Array.isArray(rawExposure)
    ? rawExposure.map(String).join(',')
    : rawExposure != null
      ? String(rawExposure)
      : '';
  if (exposureStr.trim() === '*' || exposureStr.toLowerCase().includes('env') || exposureStr.toLowerCase().includes('heapdump')) {
    findings.push({
      ruleId: 'spring-actuator-exposed',
      severity: 'critical',
      group: '安全暴露',
      keyPath: 'management.endpoints.web.exposure.include',
      title: 'Actuator 暴露范围过大（含 "*" / env / heapdump 等敏感端点）',
      evidence: `include=${exposureStr}`,
      why: '暴露全量管理端点可能泄露环境变量密钥、内存快照与路由拓扑，一旦被网关误转发将造成严重安全事件。',
      patchSnippet: `management:\n  endpoints:\n    web:\n      exposure:\n        include: health,info,prometheus\n  endpoint:\n    health:\n      probes:\n        enabled: true\n      show-details: when-authorized`,
      verifyCmd: 'curl -i http://localhost:8080/actuator/env',
      relatedTopicId: 'security',
    });
  }

  // 3. Health probes readiness/liveness
  const probesEnabled = getBool(map, 'management.endpoint.health.probes.enabled');
  if (probesEnabled === false) {
    findings.push({
      ruleId: 'spring-probes-disabled',
      severity: 'warn',
      group: '停机与线程',
      keyPath: 'management.endpoint.health.probes.enabled',
      title: '显式关闭了 K8s 健康探针分组（probes.enabled=false）',
      evidence: 'management.endpoint.health.probes.enabled=false',
      why: '关闭后无法使用独立的 /actuator/health/readiness 与 /liveness，容易退回共享 /health 引发级联重启。',
      patchSnippet: `management:\n  endpoint:\n    health:\n      probes:\n        enabled: true`,
      verifyCmd: 'curl -s http://localhost:8080/actuator/health/readiness',
      relatedTopicId: 'k8sspring',
    });
  }

  // 4. spring.jpa.hibernate.ddl-auto
  const ddlAuto = getStr(map, 'spring.jpa.hibernate.ddl-auto')?.toLowerCase() ?? null;
  if (ddlAuto && ['update', 'create', 'create-drop'].includes(ddlAuto)) {
    findings.push({
      ruleId: 'spring-ddl-auto-unsafe',
      severity: 'critical',
      group: 'JPA 与事务',
      keyPath: 'spring.jpa.hibernate.ddl-auto',
      title: `生产环境禁用的 Hibernate 自动改表策略（ddl-auto=${ddlAuto}）`,
      evidence: `spring.jpa.hibernate.ddl-auto=${ddlAuto}`,
      why: 'update 可能在启动期隐式执行锁表 ALTER TABLE；create / create-drop 会直接清空线上数据。',
      patchSnippet: `spring:\n  jpa:\n    hibernate:\n      ddl-auto: validate`,
      verifyCmd: 'grep -rn "ddl-auto" src/main/resources/',
      relatedTopicId: 'flyway',
    });
  }

  // 5. spring.jpa.open-in-view
  const openInView = getBool(map, 'spring.jpa.open-in-view');
  if (openInView === true) {
    findings.push({
      ruleId: 'spring-open-in-view',
      severity: 'warn',
      group: 'JPA 与事务',
      keyPath: 'spring.jpa.open-in-view',
      title: '开启了 Open Session in View（open-in-view=true）',
      evidence: 'spring.jpa.open-in-view=true',
      why: '数据库连接会被绑定在整个 HTTP 请求渲染期，即便业务事务已结束仍占着连接；下游 RPC 抖动时极易瞬间耗尽 HikariCP 连接池。',
      patchSnippet: `spring:\n  jpa:\n    open-in-view: false`,
      verifyCmd: '# 在启动日志确认不再出现 "spring.jpa.open-in-view is enabled by default" 告警',
      relatedTopicId: 'springpitfalls',
    });
  }

  // 6. HikariCP connection-timeout & pool ratio
  const hikariMaxPoolSize = getNum(map, 'spring.datasource.hikari.maximum-pool-size');
  const hikariConnTimeoutMs = parseDurationToMs(
    getStr(map, 'spring.datasource.hikari.connection-timeout')
  );
  const tomcatMaxThreads = getNum(map, 'server.tomcat.threads.max', 'server.tomcat.max-threads');

  if (hikariConnTimeoutMs != null && hikariConnTimeoutMs >= 10_000) {
    findings.push({
      ruleId: 'spring-hikari-timeout-high',
      severity: 'warn',
      group: '连接池与超时',
      keyPath: 'spring.datasource.hikari.connection-timeout',
      title: `HikariCP 取连接超时偏高（${hikariConnTimeoutMs}ms）`,
      evidence: `connection-timeout=${hikariConnTimeoutMs}ms`,
      why: '数据库连接打满时，每个业务线程最长等待 10s–30s（默认 30s），远超多数前端网关超时，导致大量无效请求堆积在 Tomcat 队列。',
      patchSnippet: `spring:\n  datasource:\n    hikari:\n      connection-timeout: 2000\n      maximum-pool-size: 20`,
      verifyCmd: '# 检查 HikariCP 指标 hikaricp_connections_pending 与 acquire 耗时',
      relatedTopicId: 'springpitfalls',
    });
  }

  if (tomcatMaxThreads != null && hikariMaxPoolSize != null && tomcatMaxThreads / hikariMaxPoolSize > 20) {
    findings.push({
      ruleId: 'spring-thread-pool-ratio',
      severity: 'warn',
      group: '停机与线程',
      keyPath: 'server.tomcat.threads.max / hikari.maximum-pool-size',
      title: `Tomcat 最大线程（${tomcatMaxThreads}）远超数据库连接池（${hikariMaxPoolSize}）`,
      evidence: `比值 ${Math.round(tomcatMaxThreads / hikariMaxPoolSize)}:1`,
      why: 'DB 成为瓶颈时，过多工作线程只会一起阻塞排队并增加上下文切换和堆外栈内存消耗。',
      patchSnippet: `server:\n  tomcat:\n    threads:\n      max: 200\nspring:\n  datasource:\n    hikari:\n      maximum-pool-size: 20`,
      verifyCmd: 'jcmd <pid> Thread.print | grep -c "HikariPool"',
      relatedTopicId: 'springpitfalls',
    });
  }

  // 7. Swagger / Springdoc left enabled
  const swaggerEnabled =
    getBool(map, 'springdoc.swagger-ui.enabled') ??
    getBool(map, 'springdoc.api-docs.enabled') ??
    getBool(map, 'springfox.documentation.enabled');
  if (swaggerEnabled === true) {
    findings.push({
      ruleId: 'spring-swagger-enabled',
      severity: 'warn',
      group: '安全暴露',
      keyPath: 'springdoc.swagger-ui.enabled',
      title: '在线 API 文档（Swagger/Springdoc）未关闭',
      evidence: 'swagger/api-docs enabled=true',
      why: '在生产暴露 Swagger UI 会完整暴露全部接口路径、参数结构与内部 DTO，增大攻击面。',
      patchSnippet: `springdoc:\n  api-docs:\n    enabled: false\n  swagger-ui:\n    enabled: false`,
      verifyCmd: 'curl -I http://localhost:8080/swagger-ui/index.html',
      relatedTopicId: 'security',
    });
  }

  // 8. Plaintext credentials inside config file (never echo the raw value!)
  let secretKeyHit: string | null = null;
  for (const [k, v] of map.entries()) {
    if (!SENSITIVE_KEY_RE.test(k)) continue;
    const s = String(v ?? '').trim();
    if (!s || s.startsWith('${') || s.startsWith('ENC(') || s.startsWith('vault:')) continue;
    secretKeyHit = k;
    break;
  }
  if (secretKeyHit) {
    findings.push({
      ruleId: 'spring-plain-secret',
      severity: 'critical',
      group: '安全暴露',
      keyPath: secretKeyHit,
      title: '配置文件中疑似存在明文敏感凭证',
      evidence: `命中键名 ${secretKeyHit}（已隐去值，未引用 \${ENV} 或密文占位）`,
      why: '硬编码口令一旦提交进 Git 仓库或打包进镜像层，极难彻底撤回与轮换。',
      patchSnippet: `spring:\n  datasource:\n    password: \${DB_PASSWORD}`,
      verifyCmd: '# 改为引用环境变量 / K8s Secret，并使用 git-secrets 或 gitleaks 扫描历史提交',
      relatedTopicId: 'security',
    });
  }

  // 9. Oversized multipart upload limit
  const maxFileMb = parseSizeToMb(getStr(map, 'spring.servlet.multipart.max-file-size'));
  if (maxFileMb != null && maxFileMb >= 50) {
    findings.push({
      ruleId: 'spring-multipart-large',
      severity: 'info',
      group: '连接池与超时',
      keyPath: 'spring.servlet.multipart.max-file-size',
      title: `单文件上传上限偏大（${Math.round(maxFileMb)}MB）`,
      evidence: `max-file-size=${Math.round(maxFileMb)}MB`,
      why: '若无前置对象存储直传签名与磁盘配额，多并发大文件上传容易占满容器临时目录与带宽。',
      patchSnippet: `# 建议大文件走对象存储预签名直传，应用层收紧上传上限\nspring:\n  servlet:\n    multipart:\n      max-file-size: 10MB`,
      verifyCmd: '# 对照 Nginx/Ingress client_max_body_size 与容器 /tmp 磁盘上限',
      relatedTopicId: 'storage',
    });
  }

  // 10. Virtual threads reminder
  const virtualThreadsEnabled = getBool(map, 'spring.threads.virtual.enabled') === true;
  if (virtualThreadsEnabled) {
    findings.push({
      ruleId: 'spring-virtual-threads-check',
      severity: 'info',
      group: '停机与线程',
      keyPath: 'spring.threads.virtual.enabled',
      title: '已开启虚拟线程，需确认依赖与 synchronized Pinning 兼容',
      evidence: 'spring.threads.virtual.enabled=true',
      why: '在 JDK 21 下，古老 JDBC 驱动或 synchronized 块内执行阻塞 I/O 会固定载体线程（Pinning），吞吐可能不升反降（JDK 24+ 已缓解）。',
      patchSnippet: `# 压测环境附加以下参数观测 Pinning 栈：\nJAVA_TOOL_OPTIONS="-Djdk.tracePinnedThreads=full"`,
      verifyCmd: 'java -version # 确认运行版本并配合 JFR jdk.VirtualThreadPinned 事件复核',
      relatedTopicId: 'javamodern',
    });
  }

  const httpClientReadTimeoutMs = parseDurationToMs(
    getStr(
      map,
      'spring.cloud.openfeign.client.config.default.read-timeout',
      'feign.client.config.default.read-timeout',
      'spring.http.client.read-timeout'
    )
  );

  const facts: SpringFacts = {
    gracefulEnabled,
    gracefulTimeoutSec,
    tomcatMaxThreads,
    hikariMaxPoolSize,
    hikariConnTimeoutMs,
    httpClientReadTimeoutMs,
    virtualThreadsEnabled,
    openInViewEnabled: openInView,
  };

  const sevOrder: Record<PreflightSeverity, number> = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);

  const counts = {
    critical: findings.filter((f) => f.severity === 'critical').length,
    warn: findings.filter((f) => f.severity === 'warn').length,
    info: findings.filter((f) => f.severity === 'info').length,
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;

  return {
    format,
    findings,
    notices,
    facts,
    counts,
    passedRuleCount: Math.max(0, TOTAL_SPRING_RULES - triggered),
    totalRuleCount: TOTAL_SPRING_RULES,
  };
}

export function buildSpringNodeSummary(result: SpringAnalysisResult): NodeReportSummary {
  const hasError = result.notices.some((n) => n.level === 'error');
  if (!result.facts && !hasError) {
    return {
      nodeId: 'spring',
      status: 'idle',
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: TOTAL_SPRING_RULES,
      headline: '待载入 application.yml / .properties',
      findings: [],
      hasError: false,
    };
  }
  const status = hasError
    ? 'error'
    : result.counts.critical > 0 || result.counts.warn > 0
      ? 'risk'
      : 'pass';
  const headline = hasError
    ? '配置语法解析失败'
    : result.facts
      ? `graceful=${result.facts.gracefulEnabled ? `${result.facts.gracefulTimeoutSec ?? 30}s` : '关闭'} · Hikari=${result.facts.hikariMaxPoolSize ?? '默认'}`
      : '已解析';
  return {
    nodeId: 'spring',
    status,
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: TOTAL_SPRING_RULES,
    headline,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.keyPath,
      title: f.title,
    })),
    hasError,
  };
}

export function buildSpringMarkdownReport(result: SpringAnalysisResult): string {
  const lines = [
    '# Spring Boot 生产配置体检单',
    '',
    `- 格式：\`${result.format}\``,
    `- 风险统计：严重 ${result.counts.critical} · 高危 ${result.counts.warn} · 建议 ${result.counts.info}`,
    `- 通过规则：${result.passedRuleCount}/${result.totalRuleCount}`,
    '',
  ];
  if (result.findings.length === 0) {
    lines.push('> 当前配置通过全部 10 条生产基线检查。');
    return lines.join('\n');
  }
  for (const f of result.findings) {
    const label = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
    lines.push(
      `### [${label}] ${f.title}`,
      `- 配置路径：\`${f.keyPath}\` · 证据：\`${f.evidence}\``,
      `- 原因：${f.why}`,
      '',
      '```yaml',
      f.patchSnippet,
      '```',
      '',
      `核验命令：\`${f.verifyCmd}\``,
      ''
    );
  }
  return lines.join('\n');
}
