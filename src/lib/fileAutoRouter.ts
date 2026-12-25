/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { DiagnosticNodeId } from './preflightTypes';

export interface RouteMatch {
  nodeId: DiagnosticNodeId;
  reason: string;
  confidence: 'high' | 'medium';
}

/**
 * Identifies which diagnostic node owns a dropped or scanned file,
 * based strictly on filename conventions and deterministic content fingerprints.
 */
export function detectNodeForFile(fileName: string, content: string): RouteMatch | null {
  const base = fileName.split(/[\\/]/).pop()?.toLowerCase() ?? '';
  const sample = content.slice(0, 8192);

  // 1. Dockerfile
  if (base === 'dockerfile' || base.startsWith('dockerfile.') || base.endsWith('.dockerfile')) {
    return { nodeId: 'docker', reason: '文件名匹配 Dockerfile', confidence: 'high' };
  }

  // 2. Maven / Gradle / Version Catalog
  if (
    base === 'pom.xml' ||
    base === 'build.gradle' ||
    base === 'build.gradle.kts' ||
    base === 'libs.versions.toml' ||
    /dependency[-_]?tree/.test(base)
  ) {
    return { nodeId: 'deps', reason: '文件名匹配依赖清单', confidence: 'high' };
  }

  // 2.5 Java source files (static lint)
  if (base.endsWith('.java')) {
    return { nodeId: 'java', reason: '文件名匹配 Java 源码', confidence: 'high' };
  }

  // 3. Flyway / SQL DDL
  if (base.endsWith('.sql')) {
    if (/^\s*EXPLAIN\b/im.test(sample)) {
      return { nodeId: 'explain', reason: 'SQL 内容含 EXPLAIN 计划', confidence: 'medium' };
    }
    return { nodeId: 'ddl', reason: '文件名匹配 SQL DDL 脚本', confidence: 'high' };
  }

  // 4. Timeout chain JSON
  if (base.endsWith('.json')) {
    if (/upstreamTimeoutMs|gatewayTimeoutMs|serviceReadTimeoutMs|dbAcquireTimeoutMs/.test(sample)) {
      return { nodeId: 'timeout', reason: 'JSON 匹配超时链路预算结构', confidence: 'high' };
    }
    if (/query_block|"table_name"|"access_type"/.test(sample)) {
      return { nodeId: 'explain', reason: 'JSON 匹配 MySQL EXPLAIN FORMAT=JSON', confidence: 'high' };
    }
  }

  // 5. K8s YAML vs Spring YAML vs MQ YAML
  if (base.endsWith('.yml') || base.endsWith('.yaml')) {
    if (/^\s*kind:\s*(?:Deployment|StatefulSet|DaemonSet|PodDisruptionBudget|Service|ConfigMap)\b/m.test(sample) && /^\s*apiVersion:/m.test(sample)) {
      return { nodeId: 'k8s', reason: 'YAML 包含 K8s apiVersion/kind', confidence: 'high' };
    }
    if (/spring\s*:\s*[\s\S]{0,120}(?:kafka|rabbitmq)\s*:/i.test(sample) || /^mq[-_]/i.test(base) || /kafka|rabbitmq/.test(base)) {
      return { nodeId: 'mq', reason: '配置包含 Kafka / RabbitMQ 段落', confidence: 'high' };
    }
    if (/(?:^|\.)(?:application|bootstrap)(?:-[a-z0-9_]+)?\.ya?ml$/i.test(base) || /^\s*(?:server|spring|management|logging)\s*:/m.test(sample)) {
      return { nodeId: 'spring', reason: '匹配 Spring Boot YAML 配置', confidence: 'high' };
    }
  }

  // 6. Properties files: MQ vs Spring
  if (base.endsWith('.properties')) {
    if (/kafka|rabbitmq/.test(base) || /(?:enable[-.]auto[-.]commit|max[-.]poll[-.]|producer\.acks|spring\.kafka\.|spring\.rabbitmq\.)/.test(sample)) {
      return { nodeId: 'mq', reason: '属性文件包含 Kafka / RabbitMQ 键', confidence: 'high' };
    }
    return { nodeId: 'spring', reason: '匹配 Spring Boot properties 配置', confidence: 'high' };
  }

  // 7. GC logs
  if (
    base.endsWith('.log') ||
    /gc[-_]?\d*\.log|gclog/.test(base) ||
    /\[gc(?:\s*,|\])|GC pause \(|Pause Young|\[Full GC \(/.test(sample)
  ) {
    if (/\[gc(?:\s*,|\])|GC pause \(|Pause Young|\[Full GC \(/.test(sample)) {
      return { nodeId: 'gc', reason: '内容匹配 JDK 8/Unified GC 日志', confidence: 'high' };
    }
  }

  // 8. jstack thread dumps
  if (
    /jstack|threaddump|thread[-_]?dump/.test(base) ||
    /java\.lang\.Thread\.State:|Full thread dump/.test(sample)
  ) {
    return { nodeId: 'jstack', reason: '内容匹配 JVM jstack 线程栈', confidence: 'high' };
  }

  // 9. MySQL EXPLAIN text / TSV / \G
  if (
    /explain/.test(base) ||
    (/select_type/.test(sample) && /possible_keys/.test(sample)) ||
    /\*{10,}\s*1\.\s*row\s*\*{10,}/.test(sample)
  ) {
    return { nodeId: 'explain', reason: '内容匹配 MySQL EXPLAIN 输出', confidence: 'high' };
  }

  // 10. JVM startup flags (txt/sh/env/conf)
  if (
    /jvm|java[-_]?opts/.test(base) ||
    /(?:JAVA_OPTS|JAVA_TOOL_OPTIONS|-XX:\+Use(?:G1|Z|Parallel|ConcMarkSweep|ContainerSupport)|-XX:MaxRAMPercentage)/.test(sample)
  ) {
    return { nodeId: 'jvm', reason: '内容匹配 JVM 启动参数', confidence: 'high' };
  }

  // 11. Content fallbacks for extensionless files
  if (/^\s*FROM\s+\S+/m.test(sample) && /^\s*(?:ENTRYPOINT|CMD|RUN|COPY)\s+/m.test(sample)) {
    return { nodeId: 'docker', reason: '内容匹配 Dockerfile 指令', confidence: 'medium' };
  }
  if (/<project[\s>]|<dependencies[\s>]/i.test(sample)) {
    return { nodeId: 'deps', reason: '内容匹配 Maven pom.xml', confidence: 'medium' };
  }
  if (/\b(?:CREATE|ALTER)\s+TABLE\b/i.test(sample)) {
    return { nodeId: 'ddl', reason: '内容匹配 SQL DDL 语句', confidence: 'medium' };
  }

  return null;
}
