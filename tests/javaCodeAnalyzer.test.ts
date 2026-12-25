import { describe, expect, it } from 'vitest';
import {
  JAVA_PRESETS,
  analyzeJavaCode,
  buildJavaMarkdownReport,
  buildJavaNodeSummary,
} from '../src/lib/javaCodeAnalyzer';

describe('javaCodeAnalyzer', () => {
  it('detects @Transactional private/self-call, RestTemplate without timeout, Executors unbounded pool, static SimpleDateFormat, empty catch, @Async+@Transactional, and System.out', () => {
    const res = analyzeJavaCode(JAVA_PRESETS.find((p) => p.id === 'order-service-antipatterns')!.input);
    const ids = new Set(res.findings.map((f) => f.ruleId));

    expect(ids.has('java-transactional-self-call')).toBe(true);
    expect(ids.has('java-resttemplate-no-timeout')).toBe(true);
    expect(ids.has('java-executors-unbounded')).toBe(true);
    expect(ids.has('java-simpledateformat-static')).toBe(true);
    expect(ids.has('java-empty-catch')).toBe(true);
    expect(ids.has('java-async-transactional')).toBe(true);
    expect(ids.has('java-system-out-printStackTrace')).toBe(true);
    expect(buildJavaNodeSummary(res).status).toBe('risk');
    expect(buildJavaMarkdownReport(res)).toContain('SpotBugs');
  });

  it('ignores commented-out antipatterns and passes clean service with zero critical/warn findings', () => {
    const clean = analyzeJavaCode(JAVA_PRESETS.find((p) => p.id === 'clean-order-service')!.input);
    expect(clean.counts.critical).toBe(0);
    expect(clean.counts.warn).toBe(0);
    expect(buildJavaNodeSummary(clean).status).toBe('pass');

    const commented = analyzeJavaCode(`
      public class Safe {
        // new RestTemplate();
        /* Executors.newFixedThreadPool(10); static SimpleDateFormat f = new SimpleDateFormat(); */
        String note = "System.out.println() catch (Exception e) {}";
      }
    `);
    expect(commented.findings).toHaveLength(0);
  });

  it('supports multi-file aggregation with // === File.java === markers', () => {
    const multi = `// === A.java ===
public class A {
  private final RestTemplate rt = new RestTemplate();
}
// === B.java ===
public class B {
  public void run() { list.parallelStream().forEach(x -> repo.save(x)); }
  private Repository repo;
}`;
    const res = analyzeJavaCode(multi);
    expect(res.fileCount).toBe(2);
    expect(res.findings.some((f) => f.location.startsWith('A.java'))).toBe(true);
    expect(res.findings.some((f) => f.location.startsWith('B.java') && f.ruleId === 'java-parallel-stream-io')).toBe(true);
  });
});
