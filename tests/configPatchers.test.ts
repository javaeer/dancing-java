import { describe, expect, it } from 'vitest';
import {
  DOCKER_PATCH_OPTIONS,
  JVM_PATCH_OPTIONS,
  MQ_PATCH_OPTIONS,
  SPRING_PATCH_OPTIONS,
  applyPatchOptions,
  buildUnifiedDiff,
} from '../src/lib/configPatchers';
import { analyzeDockerfile } from '../src/lib/dockerAnalyzer';
import { analyzeJvmFlags } from '../src/lib/jvmFlagsAnalyzer';
import { analyzeMqConfig } from '../src/lib/mqConfigAnalyzer';
import { analyzeSpringConfig } from '../src/lib/springConfigAnalyzer';

describe('configPatchers & Unified Diff generator', () => {
  it('returns empty diff when before and after match', () => {
    const res = buildUnifiedDiff('line1\nline2', 'line1\nline2', 'app.yml');
    expect(res.diff).toBe('');
    expect(res.changedLines).toBe(0);
  });

  it('patches Dockerfile shell ENTRYPOINT, root user, and apt cleanup to resolve findings', () => {
    const raw = `FROM eclipse-temurin:21-jdk-jammy
RUN apt-get update && apt-get install -y curl
COPY app.jar /app/app.jar
ENTRYPOINT java -jar /app/app.jar`;

    const before = analyzeDockerfile(raw);
    expect(before.findings.some((f) => f.ruleId === 'docker-shell-entrypoint')).toBe(true);
    expect(before.findings.some((f) => f.ruleId === 'docker-root-user')).toBe(true);

    const patch = applyPatchOptions(
      raw,
      'Dockerfile',
      DOCKER_PATCH_OPTIONS,
      DOCKER_PATCH_OPTIONS.map((o) => o.id)
    );
    expect(patch.unifiedDiff).toContain('--- a/Dockerfile');
    expect(patch.unifiedDiff).toContain('+++ b/Dockerfile');
    expect(patch.changedLines).toBeGreaterThan(0);

    const after = analyzeDockerfile(patch.patchedText);
    expect(after.findings.some((f) => f.ruleId === 'docker-shell-entrypoint')).toBe(false);
    expect(after.findings.some((f) => f.ruleId === 'docker-root-user')).toBe(false);
  });

  it('patches Spring Boot graceful shutdown, OSIV, and Actuator exposure', () => {
    const raw = `server:
  port: 8080
spring:
  jpa:
    open-in-view: true
management:
  endpoints:
    web:
      exposure:
        include: "*"`;

    const patch = applyPatchOptions(
      raw,
      'application.yml',
      SPRING_PATCH_OPTIONS,
      SPRING_PATCH_OPTIONS.map((o) => o.id)
    );
    expect(patch.appliedIds).toHaveLength(3);
    const after = analyzeSpringConfig(patch.patchedText);
    expect(after.findings.some((f) => f.ruleId === 'spring-open-in-view')).toBe(false);
    expect(after.findings.some((f) => f.ruleId === 'spring-graceful-disabled')).toBe(false);
  });

  it('patches JVM removed flags, adds OOM forensics, and enforces single G1GC', () => {
    const raw = 'JAVA_OPTS="-XX:+UseConcMarkSweepGC -XX:PermSize=128m -XX:+UseParallelGC -jar app.jar"';
    const patch = applyPatchOptions(
      raw,
      'jvm.opts',
      JVM_PATCH_OPTIONS,
      JVM_PATCH_OPTIONS.map((o) => o.id)
    );
    expect(patch.patchedText).not.toContain('UseConcMarkSweepGC');
    expect(patch.patchedText).not.toContain('PermSize');
    expect(patch.patchedText).toContain('HeapDumpOnOutOfMemoryError');
    expect(patch.patchedText).toContain('ExitOnOutOfMemoryError');
    expect(patch.patchedText).toContain('UseG1GC');

    const after = analyzeJvmFlags(patch.patchedText);
    expect(after.findings.some((f) => f.ruleId === 'jvm-dual-gc')).toBe(false);
    expect(after.findings.some((f) => f.ruleId === 'jvm-removed-flags')).toBe(false);
  });

  it('patches Kafka acks/auto-commit and RabbitMQ confirm/prefetch', () => {
    const rawKafka = `spring:
  kafka:
    producer:
      acks: 0
    consumer:
      enable-auto-commit: true`;
    const kafkaPatch = applyPatchOptions(rawKafka, 'mq.yml', MQ_PATCH_OPTIONS, ['mq-kafka-acks-all']);
    const afterKafka = analyzeMqConfig(kafkaPatch.patchedText);
    expect(afterKafka.facts?.acks).toBe('all');
    expect(afterKafka.facts?.autoCommitEnabled).toBe(false);

    const rawRabbit = `spring:
  rabbitmq:
    publisher-confirm-type: none
    publisher-returns: false
    listener:
      simple:
        acknowledge-mode: auto
        prefetch: 0`;
    const rabbitPatch = applyPatchOptions(rawRabbit, 'mq.yml', MQ_PATCH_OPTIONS, ['mq-rabbit-safe-prefetch']);
    expect(rabbitPatch.patchedText).toContain('publisher-confirm-type: correlated');
    expect(rabbitPatch.patchedText).toContain('prefetch: 20');
  });
});
