/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import type { TopicId } from '../data/topics';
import {
  DOCKER_PRESETS,
  MAX_DOCKER_BYTES,
  analyzeDockerfile,
  buildDockerMarkdownReport,
  buildDockerNodeSummary,
} from '../lib/dockerAnalyzer';
import { DOCKER_PATCH_OPTIONS } from '../lib/configPatchers';
import type { DockerFacts, NodeReportSummary } from '../lib/preflightTypes';
import { NodeDiagnosticWorkbench } from './NodeDiagnosticWorkbench';

interface DockerDiagnosticWorkbenchProps {
  onSelectTopic: (topicId: TopicId) => void;
  value?: string;
  onChange?: (val: string) => void;
  onReport?: (summary: NodeReportSummary, facts: DockerFacts | null) => void;
}

export function DockerDiagnosticWorkbench({
  onSelectTopic,
  value,
  onChange,
  onReport,
}: DockerDiagnosticWorkbenchProps) {
  const [localInput, setLocalInput] = useState(DOCKER_PRESETS[0].input);
  const input = value !== undefined ? value : localInput;
  const setInput = (next: string) => {
    if (onChange) onChange(next);
    else setLocalInput(next);
  };

  const result = useMemo(() => analyzeDockerfile(input), [input]);

  useEffect(() => {
    if (onReport) onReport(buildDockerNodeSummary(result), result.facts);
  }, [result, onReport]);

  return (
    <NodeDiagnosticWorkbench
      title="Dockerfile 镜像构建体检"
      subtitle="纯浏览器静态审查 Java Dockerfile · 检出 shell ENTRYPOINT 吞 SIGTERM、root 用户、浮动标签、硬编码凭据与 Alpine 原生库风险，并联动 K8s/Spring/JVM 节点"
      placeholder="在此粘贴或拖入 Dockerfile…"
      inputLabel="Dockerfile 输入"
      fileAccept=".dockerfile,Dockerfile,text/plain"
      maxBytes={MAX_DOCKER_BYTES}
      exportFilename="dancing-java-dockerfile-report.md"
      presets={DOCKER_PRESETS}
      input={input}
      onInputChange={setInput}
      findings={result.findings}
      counts={result.counts}
      passedRuleCount={result.passedRuleCount}
      totalRuleCount={result.totalRuleCount}
      notices={result.notices}
      emptyHeadline="粘贴或拖入 Java Dockerfile 开始镜像构建体检"
      emptyHint="所有内容仅驻留浏览器内存解析；检测结果会同步 JDK 主版本与入口形式至「发布总览」与 JVM/K8s 跨节点联动。"
      metricsStrip={
        result.facts && (
          <>
            <span>构建阶段：{result.stageCount}</span>
            <span>·</span>
            <span>JDK 推断：{result.facts.jdkMajorHint ?? '未知'}</span>
            <span>·</span>
            <span>入口：{result.facts.isShellEntrypoint ? 'shell（风险）' : 'exec 数组'}</span>
            <span>·</span>
            <span>运行用户：{result.facts.isRootUser ? 'root（风险）' : '非 root'}</span>
          </>
        )
      }
      patchConfig={{ fileLabel: 'Dockerfile', options: DOCKER_PATCH_OPTIONS }}
      buildMarkdown={() => buildDockerMarkdownReport(result)}
      onSelectTopic={onSelectTopic}
    />
  );
}
