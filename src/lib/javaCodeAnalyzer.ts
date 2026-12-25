/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { JavaCodeFacts, NodeReportSummary, UnifiedFinding } from './preflightTypes';

export const JAVA_MAX_BYTES = 512 * 1024;
export const JAVA_TOTAL_RULES = 8;

export interface JavaCodePreset {
  id: string;
  label: string;
  summary: string;
  input: string;
}

export interface JavaAnalysisResult {
  fileCount: number;
  lineCount: number;
  findings: UnifiedFinding[];
  counts: { critical: number; warn: number; info: number };
  passedRuleCount: number;
  totalRuleCount: number;
  facts: JavaCodeFacts | null;
  notices: Array<{ level: 'error' | 'warn'; message: string }>;
}

export const JAVA_PRESETS: JavaCodePreset[] = [
  {
    id: 'order-service-antipatterns',
    label: '典型生产反例（事务自调用 / 无界线程池 / 无超时）',
    summary: '集中展示 Spring @Transactional 失效、Executors OOM、RestTemplate 无限等待、static SimpleDateFormat 与空 catch',
    input: `// === OrderService.java ===
package com.example.order;

import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;
import java.text.SimpleDateFormat;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

@Service
public class OrderService {
    private static final SimpleDateFormat FMT = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss");
    private final ExecutorService pool = Executors.newFixedThreadPool(16);
    private final ThreadPoolExecutor worker = new ThreadPoolExecutor(
        4, 8, 60L, TimeUnit.SECONDS, new LinkedBlockingQueue<>()
    );
    private final RestTemplate restTemplate = new RestTemplate();

    public void createOrder(String orderId) {
        try {
            saveWithTx(orderId);
            restTemplate.getForObject("http://inventory/api/" + orderId, String.class);
        } catch (Exception e) {
        }
    }

    @Transactional
    private void saveWithTx(String orderId) {
        System.out.println("saving " + orderId + " at " + FMT.format(System.currentTimeMillis()));
    }

    @Async
    @Transactional
    public void notifyAsync(String orderId) {
        // Async breaks caller transaction boundary
    }
}`,
  },
  {
    id: 'clean-order-service',
    label: '规范写法正例（构造器注入 / 有界线程池 / 超时显式）',
    summary: '使用 DateTimeFormatter、显式有界队列与拒绝策略、RestClient/SimpleClientHttpRequestFactory 超时及 SLF4J 日志',
    input: `// === CleanOrderService.java ===
package com.example.order;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestTemplate;
import java.time.format.DateTimeFormatter;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

@Service
public class CleanOrderService {
    private static final Logger log = LoggerFactory.getLogger(CleanOrderService.class);
    private static final DateTimeFormatter FMT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");

    private final ThreadPoolExecutor worker = new ThreadPoolExecutor(
        4, 8, 60L, TimeUnit.SECONDS,
        new ArrayBlockingQueue<>(256),
        new ThreadPoolExecutor.CallerRunsPolicy()
    );
    private final RestTemplate restTemplate;

    public CleanOrderService() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(1500);
        factory.setReadTimeout(2500);
        this.restTemplate = new RestTemplate(factory);
    }

    @Transactional(rollbackFor = Exception.class)
    public void createOrder(String orderId) {
        log.info("creating order {}", orderId);
        try {
            restTemplate.getForObject("http://inventory/api/" + orderId, String.class);
        } catch (RuntimeException ex) {
            log.warn("inventory call failed for {}", orderId, ex);
            throw ex;
        }
    }
}`,
  },
];

/**
 * Strips line/block comments and string/char literal bodies while preserving exact newlines
 * so line numbers stay accurate and commented-out code never triggers false positives.
 */
function stripJavaCommentsAndStrings(src: string): string {
  const out: string[] = [];
  let i = 0;
  const len = src.length;
  while (i < len) {
    const ch = src[i];
    const next = src[i + 1];
    // Preserve // === File.java === virtual section markers? Strip normally for rule scan.
    if (ch === '/' && next === '/') {
      while (i < len && src[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < len && !(src[i] === '*' && src[i + 1] === '/')) {
        if (src[i] === '\n') out.push('\n');
        i++;
      }
      i += 2;
      continue;
    }
    if (ch === '"' && next === '"' && src[i + 2] === '"') {
      // Java text block """..."""
      i += 3;
      out.push('""');
      while (i < len && !(src[i] === '"' && src[i + 1] === '"' && src[i + 2] === '"')) {
        if (src[i] === '\n') out.push('\n');
        i++;
      }
      i += 3;
      continue;
    }
    if (ch === '"' || ch === "'") {
      const quote = ch;
      out.push(quote);
      i++;
      while (i < len && src[i] !== quote) {
        if (src[i] === '\\') {
          i += 2;
          continue;
        }
        if (src[i] === '\n') out.push('\n');
        i++;
      }
      if (i < len) {
        out.push(quote);
        i++;
      }
      continue;
    }
    out.push(ch);
    i++;
  }
  return out.join('');
}

function lineNumberAt(text: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < text.length; i++) {
    if (text[i] === '\n') line++;
  }
  return line;
}

interface JavaChunk {
  fileName: string;
  raw: string;
}

function splitJavaFiles(raw: string): JavaChunk[] {
  const markerRe = /^\/\/\s*===\s*(.+?)\s*===\s*$/gm;
  const matches: Array<{ name: string; start: number; bodyStart: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = markerRe.exec(raw)) !== null) {
    matches.push({ name: m[1].trim(), start: m.index, bodyStart: m.index + m[0].length });
  }
  if (matches.length === 0) {
    return [{ fileName: 'Source.java', raw }];
  }
  return matches.map((cur, idx) => ({
    fileName: cur.name,
    raw: raw.slice(cur.bodyStart, idx + 1 < matches.length ? matches[idx + 1].start : raw.length),
  }));
}

export function analyzeJavaCode(rawInput: string): JavaAnalysisResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      fileCount: 0,
      lineCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JAVA_TOTAL_RULES,
      facts: null,
      notices: [],
    };
  }
  if (rawInput.length > JAVA_MAX_BYTES) {
    return {
      fileCount: 0,
      lineCount: 0,
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: JAVA_TOTAL_RULES,
      facts: null,
      notices: [{ level: 'error', message: `Java 源码输入超过 ${Math.round(JAVA_MAX_BYTES / 1024)}KB 安全上限。` }],
    };
  }

  const chunks = splitJavaFiles(rawInput);
  const findings: UnifiedFinding[] = [];
  let totalLines = 0;
  let txSelfCallCount = 0;
  let restTemplateNoTimeoutCount = 0;
  let unboundedPoolCount = 0;
  let unsafeDateFormatCount = 0;

  for (const chunk of chunks) {
    const cleaned = stripJavaCommentsAndStrings(chunk.raw);
    const lines = chunk.raw.split(/\r?\n/);
    totalLines += lines.length;
    const loc = (line: number) => `${chunk.fileName} (第 ${line} 行)`;

    // Rule 1: @Transactional on private/final or same-class self-invocation
    const txMethods = new Set<string>();
    const txDeclRe = /@Transactional(?:\s*\([^)]*\))?\s+(?:@[A-Za-z0-9_]+(?:\s*\([^)]*\))?\s+)*(public|protected|private)?\s*(static\s+)?(final\s+)?[\w<>\[\],.?]+\s+([A-Za-z_][A-Za-z0-9_]*)\s*\(/g;
    let tm: RegExpExecArray | null;
    while ((tm = txDeclRe.exec(cleaned)) !== null) {
      const visibility = tm[1] ?? '';
      const isStatic = Boolean(tm[2]);
      const isFinal = Boolean(tm[3]);
      const methodName = tm[4];
      const line = lineNumberAt(cleaned, tm.index);
      if (visibility === 'private' || isFinal || isStatic) {
        txSelfCallCount++;
        findings.push({
          nodeId: 'java',
          ruleId: 'java-transactional-self-call',
          severity: 'warn',
          group: 'Spring 代理与事务',
          location: loc(line),
          title: `@Transactional 标注在 ${visibility === 'private' ? 'private' : isStatic ? 'static' : 'final'} 方法 ${methodName}() 上会导致代理失效`,
          evidence: `${visibility || 'package'} ${isStatic ? 'static ' : ''}${isFinal ? 'final ' : ''}${methodName}()`,
          why: 'Spring AOP 默认基于动态代理拦截外部调用，private/static/final 方法无法被代理覆盖，事务注解会静默失效。',
          remediation: '改为 public 非 final 实例方法并抽离到独立 Spring Bean 调用，或显式使用 TransactionTemplate。',
          verifyCmd: 'mvn -q test-compile && grep -rn "@Transactional" src/main/java',
          relatedTopicId: 'spring',
        });
      } else {
        txMethods.add(methodName);
      }
    }

    for (const methodName of txMethods) {
      const callRe = new RegExp(`(?<!\\.)\\b(?:this\\.)?${methodName}\\s*\\(`, 'g');
      const matches: number[] = [];
      let cm: RegExpExecArray | null;
      while ((cm = callRe.exec(cleaned)) !== null) {
        const prefix = cleaned.slice(Math.max(0, cm.index - 40), cm.index);
        // Skip method declaration header itself
        if (/\b(?:public|protected|private|void|boolean|int|long|String|Object|List|Map|Set|Optional)\s+$/.test(prefix)) {
          continue;
        }
        matches.push(lineNumberAt(cleaned, cm.index));
      }
      if (matches.length > 0) {
        txSelfCallCount++;
        findings.push({
          nodeId: 'java',
          ruleId: 'java-transactional-self-call',
          severity: 'warn',
          group: 'Spring 代理与事务',
          location: loc(matches[0]),
          title: `疑似同类自调用 @Transactional 方法 ${methodName}()`,
          evidence: `同文件直接调用 ${methodName}()（第 ${matches.slice(0, 3).join('/')} 行）`,
          why: '同类内部调用绕过了 Spring 代理对象，事务边界、传播行为与回滚切面均不会生效。',
          remediation: '将事务方法拆到独立 Service Bean，或改用编程式 TransactionTemplate 管理事务边界。',
          verifyCmd: 'grep -rnE "@Transactional|TransactionTemplate" src/main/java',
          relatedTopicId: 'spring',
        });
      }
    }

    // Rule 2: new RestTemplate() without timeout factory
    const hasTimeoutSetup = /(?:setConnectTimeout|setReadTimeout|connectTimeout|readTimeout|RequestConfig|ClientHttpRequestFactory|SimpleClientHttpRequestFactory|HttpComponentsClientHttpRequestFactory)/.test(cleaned);
    const rtRe = /new\s+RestTemplate\s*\(\s*\)/g;
    let rm: RegExpExecArray | null;
    while ((rm = rtRe.exec(cleaned)) !== null) {
      if (!hasTimeoutSetup) {
        restTemplateNoTimeoutCount++;
        findings.push({
          nodeId: 'java',
          ruleId: 'java-resttemplate-no-timeout',
          severity: 'critical',
          group: '超时与弹性',
          location: loc(lineNumberAt(cleaned, rm.index)),
          title: 'new RestTemplate() 未显式配置连接/读取超时',
          evidence: 'new RestTemplate()',
          why: '无参构造默认使用无界超时（无限等待），下游悬挂会迅速打满 Tomcat 工作线程并引发级联雪崩。',
          remediation: '使用 RestTemplateBuilder.setConnectTimeout/setReadTimeout 或传入配置了超时的 ClientHttpRequestFactory（或迁移至 RestClient）。',
          verifyCmd: 'grep -rn "new RestTemplate()" src/main/java',
          relatedTopicId: 'gov',
        });
      }
    }

    // Rule 3: Executors factory methods / unbounded LinkedBlockingQueue<>()
    const execRe = /Executors\s*\.\s*(newFixedThreadPool|newSingleThreadExecutor|newCachedThreadPool)\s*\(|new\s+LinkedBlockingQueue\s*(?:<[^>]*>)?\s*\(\s*\)/g;
    let em: RegExpExecArray | null;
    while ((em = execRe.exec(cleaned)) !== null) {
      unboundedPoolCount++;
      const expr = em[1] ? `Executors.${em[1]}(...)` : 'new LinkedBlockingQueue<>()';
      findings.push({
        nodeId: 'java',
        ruleId: 'java-executors-unbounded',
        severity: 'critical',
        group: '并发与线程池',
        location: loc(lineNumberAt(cleaned, em.index)),
        title: `${expr} 存在无界队列或无界线程数 OOM 风险`,
        evidence: expr,
        why: 'newFixedThreadPool / newSingleThreadExecutor 默认采用 Integer.MAX_VALUE 队列，newCachedThreadPool 可无限创建线程，突增流量极易触发 OOM。',
        remediation: '显式使用 ThreadPoolExecutor 并传入有界队列（如 ArrayBlockingQueue<>(256) 或带容量的 LinkedBlockingQueue）及明确拒绝策略。',
        verifyCmd: 'grep -rnE "Executors\\.new(Fixed|Single|Cached)|new LinkedBlockingQueue" src/main/java',
        relatedTopicId: 'threadpool',
      });
    }

    // Rule 4: static SimpleDateFormat
    const sdfRe = /\bstatic\b[^;]{0,60}\bSimpleDateFormat\b/g;
    let sm: RegExpExecArray | null;
    while ((sm = sdfRe.exec(cleaned)) !== null) {
      unsafeDateFormatCount++;
      findings.push({
        nodeId: 'java',
        ruleId: 'java-simpledateformat-static',
        severity: 'critical',
        group: '并发与线程池',
        location: loc(lineNumberAt(cleaned, sm.index)),
        title: 'static 共享 SimpleDateFormat 非线程安全',
        evidence: sm[0].replace(/\s+/g, ' ').trim(),
        why: 'SimpleDateFormat 内部维护可变的 Calendar 状态，多线程并发 format/parse 会造成日期错乱或 NumberFormatException。',
        remediation: '替换为线程安全的 java.time.format.DateTimeFormatter（或按线程隔离 ThreadLocal）。',
        verifyCmd: 'grep -rn "SimpleDateFormat" src/main/java',
        relatedTopicId: 'threadpool',
      });
    }

    // Rule 5: empty catch block swallowing exceptions
    const catchRe = /\bcatch\s*\([^)]+\)\s*\{\s*\}/g;
    let ctm: RegExpExecArray | null;
    while ((ctm = catchRe.exec(cleaned)) !== null) {
      findings.push({
        nodeId: 'java',
        ruleId: 'java-empty-catch',
        severity: 'warn',
        group: '异常处理与观测',
        location: loc(lineNumberAt(cleaned, ctm.index)),
        title: '存在空 catch 块静默吞掉异常',
        evidence: 'catch (...) { }',
        why: '吞异常会隐匿网络抖动、脏数据或中断信号，使线上故障失去根因日志并引发难以排查的静默错乱。',
        remediation: '至少记录上下文告警日志或按业务语义重新抛出；若确实预期忽略，请添加明确注释与原因。',
        verifyCmd: 'grep -rnE "catch\\s*\\([^)]+\\)\\s*\\{\\s*\\}" src/main/java',
        relatedTopicId: 'obs',
      });
    }

    // Rule 6: @Async + @Transactional on same method
    const asyncTxRe = /@(?:Async|Transactional)(?:\s*\([^)]*\))?\s+@(?:Async|Transactional)(?:\s*\([^)]*\))?/g;
    let am: RegExpExecArray | null;
    while ((am = asyncTxRe.exec(cleaned)) !== null) {
      if (am[0].includes('@Async') && am[0].includes('@Transactional')) {
        findings.push({
          nodeId: 'java',
          ruleId: 'java-async-transactional',
          severity: 'warn',
          group: 'Spring 代理与事务',
          location: loc(lineNumberAt(cleaned, am.index)),
          title: '@Async 与 @Transactional 叠加在同一方法上',
          evidence: '@Async + @Transactional',
          why: '异步线程不会继承调用方事务上下文，且代理顺序不当或异常被异步执行器吞掉时容易出现部分提交与状态不一致。',
          remediation: '将事务逻辑收敛在被异步方法调用的独立同步 Service 中，并在事务提交后通过 @TransactionalEventListener(AFTER_COMMIT) 触发异步任务。',
          verifyCmd: 'grep -rnE -A2 "@Async" src/main/java | grep "@Transactional"',
          relatedTopicId: 'spring',
        });
      }
    }

    // Rule 7: System.out / printStackTrace
    const sysOutRe = /\bSystem\s*\.\s*(?:out|err)\s*\.\s*print(?:ln|f)?\s*\(|\.printStackTrace\s*\(\s*\)/g;
    let som: RegExpExecArray | null;
    let sysOutHit = 0;
    while ((som = sysOutRe.exec(cleaned)) !== null) {
      sysOutHit++;
      if (sysOutHit === 1) {
        findings.push({
          nodeId: 'java',
          ruleId: 'java-system-out-printStackTrace',
          severity: 'info',
          group: '异常处理与观测',
          location: loc(lineNumberAt(cleaned, som.index)),
          title: '生产代码中存在 System.out/err 或 printStackTrace()',
          evidence: som[0].trim(),
          why: '绕过 SLF4J/Logback 日志框架会丢失 TraceId、日志级别与异步刷盘保护，且同步锁可能拖慢高并发请求。',
          remediation: '统一替换为 SLF4J Logger（如 log.error("...", ex)）以便接入结构化日志检索与告警。',
          verifyCmd: 'grep -rnE "System\\.(out|err)\\.print|\\.printStackTrace\\(" src/main/java',
          relatedTopicId: 'obs',
        });
      }
    }

    // Rule 8: parallelStream combined with blocking I/O hints
    const psMatch = cleaned.match(/\.parallelStream\s*\(/);
    if (psMatch && /(?:Repository|RestTemplate|WebClient|JdbcTemplate|Thread\.sleep|Mapper\.)/.test(cleaned)) {
      findings.push({
        nodeId: 'java',
        ruleId: 'java-parallel-stream-io',
        severity: 'warn',
        group: '并发与线程池',
        location: loc(lineNumberAt(cleaned, psMatch.index ?? 0)),
        title: 'parallelStream() 所在类同时存在阻塞 I/O 或睡眠调用',
        evidence: '.parallelStream() + I/O/DB 引用',
        why: 'parallelStream 共用全局 ForkJoinPool.commonPool()，在其中执行阻塞 DB/HTTP 调用会拖垮全进程并行任务。',
        remediation: '将阻塞 I/O 提交到独立有界业务线程池或虚拟线程执行器，仅在纯 CPU 密集且无共享状态时使用 parallelStream。',
        verifyCmd: 'grep -rn "parallelStream" src/main/java',
        relatedTopicId: 'threadpool',
      });
    }
  }

  const counts = {
    critical: findings.filter((f) => f.severity === 'critical').length,
    warn: findings.filter((f) => f.severity === 'warn').length,
    info: findings.filter((f) => f.severity === 'info').length,
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;

  return {
    fileCount: chunks.length,
    lineCount: totalLines,
    findings,
    counts,
    passedRuleCount: Math.max(0, JAVA_TOTAL_RULES - triggered),
    totalRuleCount: JAVA_TOTAL_RULES,
    facts: {
      fileCount: chunks.length,
      txSelfCallCount,
      restTemplateNoTimeoutCount,
      unboundedPoolCount,
      unsafeDateFormatCount,
    },
    notices: [],
  };
}

export function buildJavaNodeSummary(res: JavaAnalysisResult): NodeReportSummary {
  const hasError = res.notices.some((n) => n.level === 'error');
  const status =
    res.fileCount === 0 && !hasError
      ? 'idle'
      : hasError
        ? 'error'
        : res.counts.critical > 0 || res.counts.warn > 0
          ? 'risk'
          : 'pass';

  return {
    nodeId: 'java',
    status,
    counts: res.counts,
    passedRuleCount: res.passedRuleCount,
    totalRuleCount: res.totalRuleCount,
    headline:
      status === 'idle'
        ? '待载入 Java 源码'
        : hasError
          ? res.notices[0]?.message ?? 'Java 解析失败'
          : `${res.fileCount} 文件 · ${res.lineCount} 行 · 无超时 ${res.facts?.restTemplateNoTimeoutCount ?? 0} · 无界池 ${res.facts?.unboundedPoolCount ?? 0}`,
    findings: res.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.location,
      title: f.title,
    })),
    hasError,
  };
}

export function buildJavaMarkdownReport(res: JavaAnalysisResult): string {
  const lines = [
    '# Dancing Java · Java 源码静态体检报告',
    '',
    `- 扫描文件：${res.fileCount} 个（${res.lineCount} 行）`,
    `- 风险合计：严重 ${res.counts.critical} · 高危 ${res.counts.warn} · 建议 ${res.counts.info}`,
    `- 规则通过：${res.passedRuleCount}/${res.totalRuleCount}`,
    '',
    '> 诚实声明：本引擎为纯前端词法/结构启发式扫描，不替代完整 javac 类型解析或 SpotBugs / ErrorProne / PMD 数据流分析。',
    '',
  ];
  if (res.findings.length === 0) {
    lines.push('未命中风险规则。');
  } else {
    for (const f of res.findings) {
      const sev = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
      lines.push(
        `### [${sev}] ${f.title}`,
        `- 规则：\`${f.ruleId}\` · 位置：${f.location}`,
        `- 证据：\`${f.evidence}\``,
        `- 原因：${f.why}`,
        `- 建议：${f.remediation}`,
        `- 核验：\`${f.verifyCmd}\``,
        ''
      );
    }
  }
  return lines.join('\n');
}
