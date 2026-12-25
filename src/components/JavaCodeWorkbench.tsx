/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo } from 'react';
import type { TopicId } from '../data/topics';
import {
  JAVA_MAX_BYTES,
  JAVA_PRESETS,
  analyzeJavaCode,
  buildJavaMarkdownReport,
  buildJavaNodeSummary,
} from '../lib/javaCodeAnalyzer';
import type { JavaCodeFacts, NodeReportSummary } from '../lib/preflightTypes';
import { NodeDiagnosticWorkbench } from './NodeDiagnosticWorkbench';

interface JavaCodeWorkbenchProps {
  input: string;
  onInputChange: (val: string) => void;
  onReportUpdate: (summary: NodeReportSummary, facts: JavaCodeFacts | null) => void;
  onSelectTopic: (topicId: TopicId) => void;
}

export function JavaCodeWorkbench({
  input,
  onInputChange,
  onReportUpdate,
  onSelectTopic,
}: JavaCodeWorkbenchProps) {
  const result = useMemo(() => analyzeJavaCode(input), [input]);

  useEffect(() => {
    onReportUpdate(buildJavaNodeSummary(result), result.facts);
  }, [result, onReportUpdate]);

  return (
    <NodeDiagnosticWorkbench
      title="Java 源码静态体检"
      subtitle="纯前端词法/结构启发式扫描：检出 @Transactional 自调用/private、RestTemplate 无超时、Executors 无界池/队列、static SimpleDateFormat 与空 catch。不替代完整 javac 或 SpotBugs / ErrorProne。"
      placeholder={`// 支持粘贴单个或多个 Java 类（多文件可用 // === FooService.java === 分隔）\n@Service\npublic class OrderService {\n  ...\n}`}
      inputLabel="Java 源码（*.java）"
      fileAccept=".java,.txt"
      maxBytes={JAVA_MAX_BYTES}
      exportFilename="dancing-java-code-report.md"
      presets={JAVA_PRESETS.map((p) => ({
        id: p.id,
        label: p.label,
        description: p.summary,
        input: p.input,
      }))}
      input={input}
      onInputChange={onInputChange}
      findings={result.findings}
      counts={result.counts}
      passedRuleCount={result.passedRuleCount}
      totalRuleCount={result.totalRuleCount}
      notices={result.notices}
      emptyHeadline="粘贴 Java 源码或拖入 .java 文件"
      emptyHint="本地剥离注释与字符串字面量后进行 8 项高频生产隐患扫描；也可在「发布总览」点击「选择本地项目目录」自动聚合最多 25 个 Java 文件。"
      metricsStrip={
        <>
          <span>文件数 <strong className="font-mono text-[#0F172A]">{result.fileCount}</strong></span>
          <span>总行数 <strong className="font-mono text-[#0F172A]">{result.lineCount}</strong></span>
          <span>事务代理疑似失效 <strong className="font-mono text-[#0F172A]">{result.facts?.txSelfCallCount ?? 0}</strong></span>
          <span>无超时 RestTemplate <strong className="font-mono text-[#0F172A]">{result.facts?.restTemplateNoTimeoutCount ?? 0}</strong></span>
          <span>无界线程池/队列 <strong className="font-mono text-[#0F172A]">{result.facts?.unboundedPoolCount ?? 0}</strong></span>
          <span className="text-[#64748B]">启发式静态扫描 · 复杂数据流请以 SpotBugs/ErrorProne 复核</span>
        </>
      }
      buildMarkdown={() => buildJavaMarkdownReport(result)}
      onSelectTopic={onSelectTopic}
    />
  );
}
