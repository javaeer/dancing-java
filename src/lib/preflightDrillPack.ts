/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DDL_PRESETS } from './ddlAnalyzer';
import { EXPLAIN_PRESETS } from './explainAnalyzer';
import { GC_PRESETS } from './gcLogAnalyzer';
import { JSTACK_PRESETS } from './jstackAnalyzer';
import { DIAGNOSTIC_PRESETS } from './k8sPresets';
import { SPRING_PRESETS } from './springConfigAnalyzer';
import { TIMEOUT_PRESETS, type TimeoutChainInput } from './timeoutBudgetAnalyzer';

export interface JointDrillPack {
  springYaml: string;
  k8sYaml: string;
  timeoutInput: TimeoutChainInput;
  gcLog: string;
  ddlSql: string;
  explainText: string;
  jstackText: string;
}

/**
 * Returns a coordinated synthetic drill pack that intentionally triggers real
 * cross-node conflicts (Spring 45s vs K8s 20s, retry storm vs small HikariCP,
 * GC Full GC vs tight container headroom, and DDL locking + EXPLAIN full scan).
 */
export function getJointDrillPack(): JointDrillPack {
  return {
    springYaml: SPRING_PRESETS.find((p) => p.id === 'grace-mismatch')!.input,
    k8sYaml: DIAGNOSTIC_PRESETS.find((p) => p.id === 'oom-137')!.yaml,
    timeoutInput: { ...TIMEOUT_PRESETS.find((p) => p.id === 'retry-storm')!.input },
    gcLog: GC_PRESETS.find((p) => p.id === 'g1-unified-stress')!.input,
    ddlSql: DDL_PRESETS.find((p) => p.id === 'risky-migration')!.input,
    explainText: EXPLAIN_PRESETS.find((p) => p.id === 'order-filesort')!.input,
    jstackText: JSTACK_PRESETS.find((p) => p.id === 'tomcat-lock-pileup')!.input,
  };
}
