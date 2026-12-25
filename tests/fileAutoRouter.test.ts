import { describe, expect, it } from 'vitest';
import { detectNodeForFile } from '../src/lib/fileAutoRouter';

describe('fileAutoRouter', () => {
  it('routes all 11 node file types accurately by filename and content fingerprints', () => {
    expect(detectNodeForFile('Dockerfile', 'FROM eclipse-temurin:21-jre\nENTRYPOINT ["java"]')?.nodeId).toBe('docker');
    expect(detectNodeForFile('Dockerfile.prod', 'FROM eclipse-temurin:21-jre')?.nodeId).toBe('docker');
    expect(detectNodeForFile('pom.xml', '<project></project>')?.nodeId).toBe('deps');
    expect(detectNodeForFile('gradle/libs.versions.toml', '[versions]\nboot = "3.3.0"')?.nodeId).toBe('deps');
    expect(detectNodeForFile('V1__init.sql', 'CREATE TABLE orders (id BIGINT PRIMARY KEY);')?.nodeId).toBe('ddl');
    expect(detectNodeForFile('query.sql', 'EXPLAIN SELECT * FROM orders;')?.nodeId).toBe('explain');
    expect(
      detectNodeForFile('chain.json', '{"upstreamTimeoutMs": 5000, "gatewayTimeoutMs": 3000}')?.nodeId
    ).toBe('timeout');
    expect(
      detectNodeForFile('plan.json', '{"query_block": {"table": {"table_name": "orders", "access_type": "ALL"}}}')?.nodeId
    ).toBe('explain');
    expect(
      detectNodeForFile('deploy.yaml', 'apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: app')?.nodeId
    ).toBe('k8s');
    expect(
      detectNodeForFile('mq-prod.yml', 'spring:\n  kafka:\n    producer:\n      acks: all')?.nodeId
    ).toBe('mq');
    expect(
      detectNodeForFile('application-prod.yml', 'server:\n  shutdown: graceful')?.nodeId
    ).toBe('spring');
    expect(
      detectNodeForFile('consumer.properties', 'spring.kafka.consumer.enable-auto-commit=false')?.nodeId
    ).toBe('mq');
    expect(
      detectNodeForFile('application.properties', 'server.port=8080')?.nodeId
    ).toBe('spring');
    expect(
      detectNodeForFile('gc.log', '[0.2s][info][gc] GC(0) Pause Young (Normal) 10ms')?.nodeId
    ).toBe('gc');
    expect(
      detectNodeForFile('dump.txt', 'Full thread dump OpenJDK\n   java.lang.Thread.State: RUNNABLE')?.nodeId
    ).toBe('jstack');
    expect(
      detectNodeForFile('plan.txt', 'id\tselect_type\ttable\tpossible_keys\tkey')?.nodeId
    ).toBe('explain');
    expect(
      detectNodeForFile('java_opts.sh', 'export JAVA_OPTS="-XX:+UseG1GC -XX:MaxRAMPercentage=65.0"')?.nodeId
    ).toBe('jvm');
    expect(
      detectNodeForFile('src/main/java/OrderService.java', 'public class OrderService {}')?.nodeId
    ).toBe('java');
  });

  it('returns null for unrecognized files', () => {
    expect(detectNodeForFile('README.md', '# Hello world')).toBeNull();
    expect(detectNodeForFile('notes.txt', 'just a plain note without signatures')).toBeNull();
  });
});
