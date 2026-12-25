/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import type { TopicId } from '../data/topics';
import {
  JVM_PRESETS,
  MAX_JVM_BYTES,
  analyzeJvmFlags,
  buildJvmMarkdownReport,
  buildJvmNodeSummary,
} from '../lib/jvmFlagsAnalyzer';
import { JVM_PATCH_OPTIONS } from '../lib/configPatchers';
import type { JvmFacts, NodeReportSummary } from '../lib/preflightTypes';
import { NodeDiagnosticWorkbench } from './NodeDiagnosticWorkbench';

interface JvmFlagsWorkbenchProps {
  onSelectTopic: (topicId: TopicId) => void;
  value?: string;
  onChange?: (val: string) => void;
  onReport?: (summary: NodeReportSummary, facts: JvmFacts | null) => void;
}

export function JvmFlagsWorkbench({
  onSelectTopic,
  value,
  onChange,
  onReport,
}: JvmFlagsWorkbenchProps) {
  const [localInput, setLocalInput] = useState(JVM_PRESETS[0].input);
  const input = value !== undefined ? value : localInput;
  const setInput = (next: string) => {
    if (onChange) onChange(next);
    else setLocalInput(next);
  };

  const result = useMemo(() => analyzeJvmFlags(input), [input]);

  useEffect(() => {
    if (onReport) onReport(buildJvmNodeSummary(result), result.facts);
  }, [result, onReport]);

  return (
    <NodeDiagnosticWorkbench
      title="JVM 启动参数体检"
      subtitle="粘贴 JAVA_OPTS、JAVA_TOOL_OPTIONS 或 java -jar 启动命令 · 检出双 GC 冲突、JDK 17/21 移除参数、JDWP/JMX 暴露、容器内存过满与 GC 日志滚动缺失"
      placeholder="例如：JAVA_OPTS=&quot;-XX:+UseContainerSupport -XX:MaxRAMPercentage=70.0 -XX:+UseG1GC ...&quot;"
      inputLabel="JAVA_OPTS / 启动命令"
      fileAccept=".txt,.sh,.env,.conf,text/plain"
      maxBytes={MAX_JVM_BYTES}
      exportFilename="dancing-java-jvm-flags-report.md"
      presets={JVM_PRESETS}
      input={input}
      onInputChange={setInput}
      findings={result.findings}
      counts={result.counts}
      passedRuleCount={result.passedRuleCount}
      totalRuleCount={result.totalRuleCount}
      notices={result.notices}
      emptyHeadline="粘贴 JVM 启动参数即可识别升级兼容与容器风险"
      emptyHint="参数仅在本地解析，并将回收器、堆上限与 HeapDump 状态联动至 Dockerfile、K8s 与 GC 日志节点。"
      metricsStrip={
        result.facts && (
          <>
            <span>参数个数：{result.flagCount}</span>
            <span>·</span>
            <span>回收器：{result.detectedCollector}</span>
            <span>·</span>
            <span>
              堆设定：
              {result.facts.maxRamPercentage != null
                ? `MaxRAM ${result.facts.maxRamPercentage}%`
                : result.facts.xmxMi != null
                  ? `Xmx ${result.facts.xmxMi}Mi`
                  : '未显式指定'}
            </span>
            <span>·</span>
            <span>HeapDump：{result.facts.hasHeapDump ? '已开启' : '未开启'}</span>
          </>
        )
      }
      patchConfig={{ fileLabel: 'java-opts.env', options: JVM_PATCH_OPTIONS }}
      buildMarkdown={() => buildJvmMarkdownReport(result)}
      onSelectTopic={onSelectTopic}
    />
  );
}
