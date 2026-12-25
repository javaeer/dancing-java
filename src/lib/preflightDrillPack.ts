/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DDL_PRESETS } from './ddlAnalyzer';
import { DEPS_PRESETS } from './depsAnalyzer';
import { DOCKER_PRESETS } from './dockerAnalyzer';
import { EXPLAIN_PRESETS } from './explainAnalyzer';
import { GC_PRESETS } from './gcLogAnalyzer';
import { JAVA_PRESETS } from './javaCodeAnalyzer';
import { JSTACK_PRESETS } from './jstackAnalyzer';
import { JVM_PRESETS } from './jvmFlagsAnalyzer';
import { DIAGNOSTIC_PRESETS } from './k8sPresets';
import { MQ_PRESETS } from './mqConfigAnalyzer';
import { SPRING_PRESETS } from './springConfigAnalyzer';
import { TIMEOUT_PRESETS, type TimeoutChainInput } from './timeoutBudgetAnalyzer';

export interface JointDrillPack {
  springYaml: string;
  k8sYaml: string;
  dockerfile: string;
  jvmFlags: string;
  depsText: string;
  timeoutInput: TimeoutChainInput;
  mqConfig: string;
  gcLog: string;
  ddlSql: string;
  explainText: string;
  jstackText: string;
  javaSource: string;
}

/**
 * Returns a coordinated synthetic 12-node drill pack that intentionally triggers real
 * cross-node conflicts across config, container, JVM, dependencies, timeout, MQ, GC, DB, and Java source.
 */
export function getJointDrillPack(): JointDrillPack {
  return {
    springYaml: SPRING_PRESETS.find((p) => p.id === 'grace-mismatch')!.input,
    k8sYaml: DIAGNOSTIC_PRESETS.find((p) => p.id === 'oom-137')!.yaml,
    dockerfile: DOCKER_PRESETS.find((p) => p.id === 'shell-root-latest')!.input,
    jvmFlags: JVM_PRESETS.find((p) => p.id === 'legacy-jdk8-cms')!.input,
    depsText: DEPS_PRESETS.find((p) => p.id === 'legacy-cve-pom')!.input,
    timeoutInput: { ...TIMEOUT_PRESETS.find((p) => p.id === 'retry-storm')!.input },
    mqConfig: MQ_PRESETS.find((p) => p.id === 'kafka-rebalance-loss')!.input,
    gcLog: GC_PRESETS.find((p) => p.id === 'g1-unified-stress')!.input,
    ddlSql: DDL_PRESETS.find((p) => p.id === 'risky-migration')!.input,
    explainText: EXPLAIN_PRESETS.find((p) => p.id === 'order-filesort')!.input,
    jstackText: JSTACK_PRESETS.find((p) => p.id === 'tomcat-lock-pileup')!.input,
    javaSource: JAVA_PRESETS.find((p) => p.id === 'order-service-antipatterns')!.input,
  };
}
