/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import type { TopicId } from '../data/topics';
import {
  DEPS_PRESETS,
  MAX_DEPS_BYTES,
  analyzeDependencies,
  buildDepsMarkdownReport,
  buildDepsNodeSummary,
} from '../lib/depsAnalyzer';
import type { DepsFacts, NodeReportSummary } from '../lib/preflightTypes';
import { NodeDiagnosticWorkbench } from './NodeDiagnosticWorkbench';

interface DepsDiagnosticWorkbenchProps {
  onSelectTopic: (topicId: TopicId) => void;
  value?: string;
  onChange?: (val: string) => void;
  onReport?: (summary: NodeReportSummary, facts: DepsFacts | null) => void;
}

export function DepsDiagnosticWorkbench({
  onSelectTopic,
  value,
  onChange,
  onReport,
}: DepsDiagnosticWorkbenchProps) {
  const [localInput, setLocalInput] = useState(DEPS_PRESETS[0].input);
  const input = value !== undefined ? value : localInput;
  const setInput = (next: string) => {
    if (onChange) onChange(next);
    else setLocalInput(next);
  };

  const result = useMemo(() => analyzeDependencies(input), [input]);

  useEffect(() => {
    if (onReport) onReport(buildDepsNodeSummary(result), result.facts);
  }, [result, onReport]);

  return (
    <NodeDiagnosticWorkbench
      title="Maven / Gradle 依赖与安全基线体检"
      subtitle="支持 pom.xml、build.gradle 与 mvn dependency:tree · 离线筛查旧版高危基线、SLF4J 多绑定、Jackson 版本漂移、javax/jakarta 混用与 SNAPSHOT（完整 CVE 仍需 CI 侧 Trivy/OWASP 复核）"
      placeholder="在此粘贴 pom.xml、build.gradle 或 mvn dependency:tree 输出…"
      inputLabel="依赖清单输入"
      fileAccept=".xml,.gradle,.kts,.txt,text/plain,application/xml"
      maxBytes={MAX_DEPS_BYTES}
      exportFilename="dancing-java-deps-report.md"
      presets={DEPS_PRESETS}
      input={input}
      onInputChange={setInput}
      findings={result.findings}
      counts={result.counts}
      passedRuleCount={result.passedRuleCount}
      totalRuleCount={result.totalRuleCount}
      notices={result.notices}
      emptyHeadline="粘贴 pom.xml / build.gradle / dependency:tree 开始静态依赖体检"
      emptyHint="离线仅基于确定性静态基线规则排查，不上传依赖树、不伪造实时 CVE 库状态；Spring Boot 主版本会联动校验 Dockerfile/JVM JDK 版本。"
      metricsStrip={
        result.facts && (
          <>
            <span>识别格式：{result.format}</span>
            <span>·</span>
            <span>依赖条目：{result.dependencyCount}</span>
            <span>·</span>
            <span>Spring Boot：{result.facts.springBootMajor ? `${result.facts.springBootMajor}.x` : '未识别'}</span>
            <span>·</span>
            <span>日志绑定：{result.facts.loggingBindings.length}</span>
          </>
        )
      }
      buildMarkdown={() => buildDepsMarkdownReport(result)}
      onSelectTopic={onSelectTopic}
    />
  );
}
