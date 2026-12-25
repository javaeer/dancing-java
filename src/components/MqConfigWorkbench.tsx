/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useState } from 'react';
import type { TopicId } from '../data/topics';
import {
  MAX_MQ_BYTES,
  MQ_PRESETS,
  analyzeMqConfig,
  buildMqMarkdownReport,
  buildMqNodeSummary,
} from '../lib/mqConfigAnalyzer';
import { MQ_PATCH_OPTIONS } from '../lib/configPatchers';
import type { MqFacts, NodeReportSummary } from '../lib/preflightTypes';
import { NodeDiagnosticWorkbench } from './NodeDiagnosticWorkbench';

interface MqConfigWorkbenchProps {
  onSelectTopic: (topicId: TopicId) => void;
  value?: string;
  onChange?: (val: string) => void;
  onReport?: (summary: NodeReportSummary, facts: MqFacts | null) => void;
}

export function MqConfigWorkbench({
  onSelectTopic,
  value,
  onChange,
  onReport,
}: MqConfigWorkbenchProps) {
  const [localInput, setLocalInput] = useState(MQ_PRESETS[0].input);
  const input = value !== undefined ? value : localInput;
  const setInput = (next: string) => {
    if (onChange) onChange(next);
    else setLocalInput(next);
  };

  const result = useMemo(() => analyzeMqConfig(input), [input]);

  useEffect(() => {
    if (onReport) onReport(buildMqNodeSummary(result), result.facts);
  }, [result, onReport]);

  return (
    <NodeDiagnosticWorkbench
      title="MQ 消费与可靠性配置体检（Kafka / RabbitMQ）"
      subtitle="支持 Spring YAML 与 .properties · 检出弱 acks、自动提交位点、心跳/拉取超时失衡、RabbitMQ 无界 prefetch 与缺失发布确认，并联动超时预算与 Spring 停机"
      placeholder="在此粘贴 spring.kafka.* / spring.rabbitmq.* 配置片段或 consumer.properties…"
      inputLabel="MQ 配置输入（YAML / Properties）"
      fileAccept=".yml,.yaml,.properties,.txt,text/plain"
      maxBytes={MAX_MQ_BYTES}
      exportFilename="dancing-java-mq-report.md"
      presets={MQ_PRESETS}
      input={input}
      onInputChange={setInput}
      findings={result.findings}
      counts={result.counts}
      passedRuleCount={result.passedRuleCount}
      totalRuleCount={result.totalRuleCount}
      notices={result.notices}
      emptyHeadline="粘贴 Kafka 或 RabbitMQ 生产配置检查丢消息与 Rebalance 风险"
      emptyHint="所有配置仅驻留内存；消费批次与 poll 周期将自动联动「超时预算」与 Spring 优雅停机进行跨节点校验。"
      metricsStrip={
        result.facts && (
          <>
            <span>Broker：{result.broker}</span>
            <span>·</span>
            <span>配置项：{result.keyCount}</span>
            {result.facts.maxPollRecords != null && (
              <>
                <span>·</span>
                <span>max.poll.records：{result.facts.maxPollRecords}</span>
              </>
            )}
            {result.facts.prefetch != null && (
              <>
                <span>·</span>
                <span>prefetch：{result.facts.prefetch}</span>
              </>
            )}
          </>
        )
      }
      patchConfig={{ fileLabel: 'mq-config.yml', options: MQ_PATCH_OPTIONS }}
      buildMarkdown={() => buildMqMarkdownReport(result)}
      onSelectTopic={onSelectTopic}
    />
  );
}
