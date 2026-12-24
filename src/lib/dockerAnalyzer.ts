/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  DockerFacts,
  NodeReportSummary,
  PreflightSeverity,
  UnifiedFinding,
} from './preflightTypes';

export const MAX_DOCKER_BYTES = 128 * 1024;
export const DOCKER_TOTAL_RULES = 8;

export interface DockerNotice {
  level: 'error' | 'warn';
  message: string;
}

export interface DockerAnalysisResult {
  lineCount: number;
  stageCount: number;
  baseImages: string[];
  findings: UnifiedFinding[];
  counts: { critical: number; warn: number; info: number };
  passedRuleCount: number;
  totalRuleCount: number;
  facts: DockerFacts | null;
  notices: DockerNotice[];
}

export interface DockerPreset {
  id: string;
  label: string;
  description: string;
  input: string;
}

export const DOCKER_PRESETS: DockerPreset[] = [
  {
    id: 'shell-root-latest',
    label: '典型反例（shell ENTRYPOINT + root）',
    description: 'JDK 全量 floating latest、root 运行、shell 形式 ENTRYPOINT 吞 SIGTERM、硬编码环境变量占位',
    input: `FROM openjdk:latest
MAINTAINER legacy-team@example.com
WORKDIR /app
COPY . .
RUN mvn package -DskipTests
RUN apt-get update && apt-get install -y curl
ENV DB_PASSWORD=hardcoded-example-value
EXPOSE 8080
ENTRYPOINT java -Xmx4g -jar target/app.jar`,
  },
  {
    id: 'alpine-netty',
    label: 'Alpine musl + 缺失健康检查',
    description: '多阶段构建但运行镜像使用 Alpine，提示 Netty/RocksDB/ZGC 原生库风险',
    input: `FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B package -DskipTests

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
RUN addgroup -S app && adduser -S app -G app
USER app
COPY --from=build /src/target/app.jar app.jar
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]`,
  },
  {
    id: 'clean-multistage',
    label: '生产合规多阶段构建',
    description: 'Temurin 21 slim JRE、非 root 用户、依赖缓存分层、exec 形式 ENTRYPOINT 与 HEALTHCHECK',
    input: `FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B package -DskipTests

FROM eclipse-temurin:21-jre-jammy
WORKDIR /app
RUN groupadd --system app && useradd --system --gid app app
COPY --from=build /src/target/app.jar /app/app.jar
USER app
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=20s --retries=3 CMD ["sh", "-c", "wget -qO- http://127.0.0.1:8080/actuator/health/readiness || exit 1"]
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=70.0", "-XX:+ExitOnOutOfMemoryError", "-jar", "/app/app.jar"]`,
  },
];

const SECRET_ENV_KEY_RE =
  /^(?:.*_)?(?:PASSWORD|PASSWD|SECRET|API_KEY|ACCESS_KEY|SECRET_KEY|TOKEN|PRIVATE_KEY|JDBC_PASSWORD)$/i;

function parseJdkMajorFromImage(image: string): number | null {
  const m =
    image.match(/(?:temurin|openjdk|corretto|zulu|liberica|semeru|java)[^:]*:(\d{1,2})\b/i) ??
    image.match(/[:/-](\d{1,2})(?:\.\d+)?-(?:jdk|jre)/i) ??
    image.match(/(?:jdk|jre)-?(\d{1,2})\b/i);
  if (!m) return null;
  const n = Number(m[1]);
  return n >= 7 && n <= 25 ? n : null;
}

function classifyBaseImage(image: string): DockerFacts['baseImageKind'] {
  const lower = image.toLowerCase();
  if (lower.includes('distroless')) return 'distroless';
  if (lower.includes('alpine') || lower.includes('musl')) return 'alpine';
  if (lower.includes('jdk') || lower.includes('maven') || lower.includes('gradle')) return 'jdk';
  if (lower.includes('jre') || lower.includes('slim') || lower.includes('jammy') || lower.includes('noble')) return 'jre-slim';
  return 'unknown';
}

function joinContinuedLines(raw: string): Array<{ text: string; startLine: number }> {
  const lines = raw.split(/\r?\n/);
  const result: Array<{ text: string; startLine: number }> = [];
  let buf = '';
  let start = 1;
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!buf && (!trimmed || trimmed.startsWith('#'))) continue;
    if (!buf) start = i + 1;
    if (trimmed.endsWith('\\')) {
      buf += trimmed.slice(0, -1) + ' ';
    } else {
      buf += trimmed;
      result.push({ text: buf.trim(), startLine: start });
      buf = '';
    }
  }
  if (buf.trim()) result.push({ text: buf.trim(), startLine: start });
  return result;
}

export function analyzeDockerfile(raw: string): DockerAnalysisResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      lineCount: 0,
      stageCount: 0,
      baseImages: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      facts: null,
      notices: [],
    };
  }

  if (trimmed.length > MAX_DOCKER_BYTES) {
    return {
      lineCount: trimmed.split(/\r?\n/).length,
      stageCount: 0,
      baseImages: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      facts: null,
      notices: [
        {
          level: 'error',
          message: `Dockerfile 内容超过 ${Math.round(MAX_DOCKER_BYTES / 1024)}KB 安全上限，请精简后重试。`,
        },
      ],
    };
  }

  const instructions = joinContinuedLines(trimmed);
  const fromEntries = instructions.filter((i) => /^FROM\s+/i.test(i.text));
  if (fromEntries.length === 0) {
    return {
      lineCount: trimmed.split(/\r?\n/).length,
      stageCount: 0,
      baseImages: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      facts: null,
      notices: [{ level: 'error', message: '未识别到 FROM 指令，请粘贴有效的 Dockerfile 内容。' }],
    };
  }

  const findings: UnifiedFinding[] = [];
  const baseImages = fromEntries.map((f) => f.text.replace(/^FROM\s+(?:--platform=\S+\s+)?/i, '').split(/\s+/)[0]);
  const finalFrom = fromEntries[fromEntries.length - 1];
  const finalImage = baseImages[baseImages.length - 1];
  const finalStageStart = finalFrom.startLine;

  const finalStageInsts = instructions.filter((i) => i.startLine >= finalStageStart);
  const hasMultiStage = fromEntries.length >= 2;
  const finalBaseKind = classifyBaseImage(finalImage);
  const jdkMajorHint = parseJdkMajorFromImage(finalImage);

  // Rule 1: Shell-form ENTRYPOINT / CMD swallows SIGTERM
  const entrypointInsts = finalStageInsts.filter((i) => /^(?:ENTRYPOINT|CMD)\s+/i.test(i.text));
  const lastEntrypoint =
    [...entrypointInsts].reverse().find((i) => /^ENTRYPOINT\s+/i.test(i.text)) ??
    entrypointInsts[entrypointInsts.length - 1];
  let isShellEntrypoint = false;
  if (lastEntrypoint) {
    const rest = lastEntrypoint.text.replace(/^(?:ENTRYPOINT|CMD)\s+/i, '').trim();
    isShellEntrypoint = !rest.startsWith('[');
    if (isShellEntrypoint) {
      findings.push({
        nodeId: 'docker',
        ruleId: 'docker-shell-entrypoint',
        severity: 'critical',
        group: '停机信号',
        location: `第 ${lastEntrypoint.startLine} 行`,
        title: 'ENTRYPOINT/CMD 使用 shell 形式，JVM 无法直接收到 SIGTERM',
        evidence: rest.slice(0, 80),
        why: 'Docker 会用 /bin/sh -c 包装 shell 形式命令，PID 1 变成 shell 而非 java；K8s 下发 SIGTERM 时 shell 不会转发给 JVM，导致优雅停机彻底失效并最终触发 SIGKILL。',
        remediation: '改为 JSON exec 数组形式：ENTRYPOINT ["java", "-jar", "/app/app.jar"]，或显式使用 exec java。',
        verifyCmd: 'docker inspect --format "{{json .Config.Entrypoint}}" <image>',
        relatedTopicId: 'docker',
      });
    }
  }

  // Rule 2: Missing non-root USER in final stage
  const userInsts = finalStageInsts.filter((i) => /^USER\s+/i.test(i.text));
  const lastUser = userInsts[userInsts.length - 1];
  const lastUserVal = lastUser?.text.replace(/^USER\s+/i, '').trim().split(':')[0].toLowerCase() ?? '';
  const isRootUser =
    !lastUser || lastUserVal === 'root' || lastUserVal === '0'
      ? finalBaseKind !== 'distroless'
      : false;
  if (isRootUser) {
    findings.push({
      nodeId: 'docker',
      ruleId: 'docker-root-user',
      severity: 'warn',
      group: '最小权限',
      location: lastUser ? `第 ${lastUser.startLine} 行` : `最终阶段（第 ${finalStageStart} 行起）`,
      title: '最终运行镜像未切换到非 root 用户',
      evidence: lastUser ? `USER ${lastUserVal}` : '未声明 USER 指令',
      why: '容器若以 root 身份运行且存在 RCE 漏洞，攻击者将拥有更大逃逸与文件系统破坏面；多数企业 K8s 策略也强制禁止 root 容器。',
      remediation: '在最终阶段创建低权限用户（如 useradd --system app）并声明 USER app。',
      verifyCmd: 'docker run --rm --entrypoint id <image>',
      relatedTopicId: 'docker',
    });
  }

  // Rule 3: Floating :latest or untagged base image
  const hasLatestTag = baseImages.some((img) => {
    if (img.includes('@sha256:')) return false;
    const tagPart = img.split('/').pop() ?? img;
    return !tagPart.includes(':') || tagPart.endsWith(':latest');
  });
  if (hasLatestTag) {
    findings.push({
      nodeId: 'docker',
      ruleId: 'docker-floating-latest',
      severity: 'warn',
      group: '可复现构建',
      location: `第 ${finalFrom.startLine} 行`,
      title: '基础镜像使用 :latest 或未固定版本标签',
      evidence: baseImages.join(', '),
      why: '浮动标签会在不同构建时间拉取到不同 JDK 小版本甚至大版本，造成测试与生产镜像不一致以及难以回滚。',
      remediation: '固定到明确的 JDK 小版本标签（如 eclipse-temurin:21-jre-jammy），高合规场景建议追加 @sha256 摘要。',
      verifyCmd: 'docker image inspect --format "{{index .RepoDigests 0}}" <image>',
      relatedTopicId: 'docker',
    });
  }

  // Rule 4: Single-stage JDK / build tool inside runtime image
  const compilesInFinal = finalStageInsts.some((i) =>
    /^RUN\s+.*(?:\bmvn\b|\bmvnw\b|\bgradle\b|\bgradlew\b|\bjavac\b)/i.test(i.text)
  );
  if (!hasMultiStage && (finalBaseKind === 'jdk' || compilesInFinal)) {
    findings.push({
      nodeId: 'docker',
      ruleId: 'docker-single-stage-jdk',
      severity: 'warn',
      group: '镜像瘦身与攻击面',
      location: `第 ${finalFrom.startLine} 行`,
      title: '未采用多阶段构建，生产镜像携带了 JDK/构建工具',
      evidence: `FROM ${finalImage}${compilesInFinal ? '（且在最终阶段执行编译）' : ''}`,
      why: '携带源码、Maven 缓存与编译器会让镜像体积增大数倍，拉取变慢且扩大漏洞扫描面。',
      remediation: '拆分为 build 阶段（JDK/Maven）与 runtime 阶段（jre-jammy / jre-alpine / distroless），仅 COPY 构建产物 JAR。',
      verifyCmd: 'docker images <image> && docker history <image>',
      relatedTopicId: 'docker',
    });
  }

  // Rule 5: Hardcoded secret-like ENV / ARG (never echoes value!)
  const secretKeys: string[] = [];
  let secretLine = 0;
  for (const inst of instructions) {
    const m = inst.text.match(/^(?:ENV|ARG)\s+([A-Za-z_][A-Za-z0-9_]*)\s*[= ]\s*(.+)$/i);
    if (!m) continue;
    const key = m[1];
    const val = m[2].trim().replace(/^["']|["']$/g, '');
    if (SECRET_ENV_KEY_RE.test(key) && val && !val.startsWith('$') && val !== '""') {
      secretKeys.push(key);
      if (!secretLine) secretLine = inst.startLine;
    }
  }
  if (secretKeys.length > 0) {
    findings.push({
      nodeId: 'docker',
      ruleId: 'docker-hardcoded-secret-env',
      severity: 'critical',
      group: '安全与凭据',
      location: `第 ${secretLine} 行`,
      title: `ENV/ARG 疑似硬编码敏感凭据（共 ${secretKeys.length} 项）`,
      evidence: `命中键名：${Array.from(new Set(secretKeys)).join(', ')}（值已脱敏，不回显）`,
      why: 'Dockerfile 构建层中的 ENV/ARG 会永久写入镜像元数据，任何拥有 pull 权限的成员都可通过 docker inspect 读取明文。',
      remediation: '移除镜像内硬编码凭据，改在运行时通过 K8s Secret / Vault / 云厂商密钥管理服务注入。',
      verifyCmd: 'docker history --no-trunc <image> | grep -iE "password|secret|token"',
      relatedTopicId: 'security',
    });
  }

  // Rule 6: Alpine musl compatibility note for Java native libraries
  if (finalBaseKind === 'alpine') {
    findings.push({
      nodeId: 'docker',
      ruleId: 'docker-alpine-musl',
      severity: 'info',
      group: '运行时兼容',
      location: `第 ${finalFrom.startLine} 行`,
      title: '运行镜像基于 Alpine (musl libc)，注意原生库与 DNS 差异',
      evidence: finalImage,
      why: 'Netty epoll、RocksDB、Snappy、Pyroscope、glibc 编译的 JNI 动态库在 musl 上可能缺失或触发 SIGSEGV，且 DNS 搜索域解析行为与 glibc 不同。',
      remediation: '若依赖原生库或追求最稳 glibc 行为，优先选择 eclipse-temurin:21-jre-jammy 或 Debian slim 镜像。',
      verifyCmd: 'docker run --rm --entrypoint ldd <image> /opt/java/openjdk/bin/java',
      relatedTopicId: 'docker',
    });
  }

  // Rule 7: apt-get without cleanup / --no-install-recommends or deprecated MAINTAINER
  const aptNoCleanup = finalStageInsts.find(
    (i) => /^RUN\s+.*apt-get\s+install/i.test(i.text) && !/rm\s+-rf\s+\/var\/lib\/apt\/lists/i.test(i.text)
  );
  const maintainer = instructions.find((i) => /^MAINTAINER\s+/i.test(i.text));
  if (aptNoCleanup || maintainer) {
    findings.push({
      nodeId: 'docker',
      ruleId: 'docker-layer-hygiene',
      severity: 'info',
      group: '镜像构建卫生',
      location: `第 ${(aptNoCleanup ?? maintainer)!.startLine} 行`,
      title: aptNoCleanup
        ? 'apt-get install 未在同一 RUN 层清理索引缓存'
        : '使用了已废弃的 MAINTAINER 指令',
      evidence: aptNoCleanup
        ? '缺少 --no-install-recommends 或 rm -rf /var/lib/apt/lists/*'
        : 'MAINTAINER 已被 LABEL org.opencontainers.image.authors 取代',
      why: '未清理的包缓存会固化在镜像层中增加体积；使用弃用指令会在 BuildKit 审查中持续告警。',
      remediation: '在同一 RUN 层执行 apt-get install -y --no-install-recommends ... && rm -rf /var/lib/apt/lists/*，并将 MAINTAINER 替换为 LABEL。',
      verifyCmd: 'docker buildx build --check .',
      relatedTopicId: 'docker',
    });
  }

  // Rule 8: Missing HEALTHCHECK
  const hasHealthcheck = finalStageInsts.some((i) => /^HEALTHCHECK\s+/i.test(i.text));
  if (!hasHealthcheck) {
    findings.push({
      nodeId: 'docker',
      ruleId: 'docker-missing-healthcheck',
      severity: 'info',
      group: '可观测与探活',
      location: `最终阶段（第 ${finalStageStart} 行起）`,
      title: '未声明 HEALTHCHECK 指令（非 K8s 部署时缺少容器探活）',
      evidence: '未检测到 HEALTHCHECK',
      why: '虽然 K8s 使用自身的 readiness/livenessProbe 覆盖 HEALTHCHECK，但在 Docker Compose 或本地联调场景下缺少健康检查难以判断 Spring 是否启动完成。',
      remediation: '按需补充 HEALTHCHECK 指向 /actuator/health/readiness（distroless 可改用轻量探针或依赖 K8s 探针）。',
      verifyCmd: 'docker inspect --format "{{json .Config.Healthcheck}}" <image>',
      relatedTopicId: 'docker',
    });
  }

  const order: Record<PreflightSeverity, number> = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);

  const counts = {
    critical: findings.filter((f) => f.severity === 'critical').length,
    warn: findings.filter((f) => f.severity === 'warn').length,
    info: findings.filter((f) => f.severity === 'info').length,
  };
  const triggeredRules = new Set(findings.map((f) => f.ruleId)).size;

  return {
    lineCount: trimmed.split(/\r?\n/).length,
    stageCount: fromEntries.length,
    baseImages,
    findings,
    counts,
    passedRuleCount: Math.max(0, DOCKER_TOTAL_RULES - triggeredRules),
    totalRuleCount: DOCKER_TOTAL_RULES,
    facts: {
      baseImageKind: finalBaseKind,
      jdkMajorHint,
      isRootUser,
      isShellEntrypoint,
      hasMultiStage,
      hasLatestTag,
      hasHealthcheck,
    },
    notices: [],
  };
}

export function buildDockerNodeSummary(result: DockerAnalysisResult): NodeReportSummary {
  const hasError = result.notices.some((n) => n.level === 'error');
  if (result.stageCount === 0 && !hasError) {
    return {
      nodeId: 'docker',
      status: 'idle',
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      headline: '待载入 Dockerfile',
      findings: [],
      hasError: false,
    };
  }
  if (hasError) {
    return {
      nodeId: 'docker',
      status: 'error',
      counts: result.counts,
      passedRuleCount: 0,
      totalRuleCount: DOCKER_TOTAL_RULES,
      headline: result.notices[0]?.message ?? 'Dockerfile 解析失败',
      findings: [],
      hasError: true,
    };
  }
  const f = result.facts;
  const headline = `${result.stageCount} 阶段 · JDK ${f?.jdkMajorHint ?? '未知'} · ${f?.isShellEntrypoint ? 'shell 入口' : 'exec 入口'} · ${f?.isRootUser ? 'root' : '非 root'}`;
  return {
    nodeId: 'docker',
    status: result.counts.critical > 0 || result.counts.warn > 0 ? 'risk' : 'pass',
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline,
    findings: result.findings.map((item) => ({
      ruleId: item.ruleId,
      severity: item.severity,
      group: item.group,
      location: item.location,
      title: item.title,
    })),
    hasError: false,
  };
}

export function buildDockerMarkdownReport(result: DockerAnalysisResult): string {
  const lines = [
    '# Dancing Java · Dockerfile 镜像构建体检报告',
    '',
    `- 构建阶段：${result.stageCount} · 风险合计：严重 ${result.counts.critical} · 高危 ${result.counts.warn} · 建议 ${result.counts.info}`,
    `- 规则通过：${result.passedRuleCount}/${result.totalRuleCount}`,
    '',
  ];
  if (result.findings.length === 0) {
    lines.push('> 未检测到显著 Dockerfile 风险。');
  } else {
    for (const f of result.findings) {
      const sev = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
      lines.push(`## [${sev}] ${f.title}`, `- 规则：\`${f.ruleId}\` · 位置：${f.location}`, `- 证据：\`${f.evidence}\``, `- 建议：${f.remediation}`, '');
    }
  }
  return lines.join('\n');
}
