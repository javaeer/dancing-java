/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface PatchFixOption {
  id: string;
  label: string;
  description: string;
  apply: (raw: string) => string;
}

export interface GeneratedPatch {
  fileLabel: string;
  appliedIds: string[];
  patchedText: string;
  unifiedDiff: string;
  changedLines: number;
}

/**
 * Generates a compact, readable Unified Diff between before and after text using LCS.
 * Pure client-side with zero external dependencies.
 */
export function buildUnifiedDiff(before: string, after: string, fileLabel: string): {
  diff: string;
  changedLines: number;
} {
  if (before === after) {
    return { diff: '', changedLines: 0 };
  }
  const a = before.replace(/\r\n/g, '\n').split('\n');
  const b = after.replace(/\r\n/g, '\n').split('\n');
  const m = a.length;
  const n = b.length;

  // Guard for very large files: fall back to full hunk diff
  if (m * n > 40000) {
    const lines = [
      `--- a/${fileLabel}`,
      `+++ b/${fileLabel}`,
      `@@ -1,${m} +1,${n} @@`,
      ...a.map((l) => `-${l}`),
      ...b.map((l) => `+${l}`),
    ];
    return { diff: lines.join('\n'), changedLines: m + n };
  }

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const ops: Array<{ type: 'eq' | 'del' | 'add'; line: string }> = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      ops.push({ type: 'eq', line: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: 'del', line: a[i] });
      i++;
    } else {
      ops.push({ type: 'add', line: b[j] });
      j++;
    }
  }
  while (i < m) ops.push({ type: 'del', line: a[i++] });
  while (j < n) ops.push({ type: 'add', line: b[j++] });

  const changedLines = ops.filter((o) => o.type !== 'eq').length;
  const out = [`--- a/${fileLabel}`, `+++ b/${fileLabel}`, `@@ -1,${m} +1,${n} @@`];
  for (const op of ops) {
    const prefix = op.type === 'eq' ? ' ' : op.type === 'del' ? '-' : '+';
    out.push(`${prefix}${op.line}`);
  }
  return { diff: out.join('\n'), changedLines };
}

export function applyPatchOptions(
  raw: string,
  fileLabel: string,
  options: PatchFixOption[],
  selectedIds: string[]
): GeneratedPatch {
  const selected = new Set(selectedIds);
  let patched = raw;
  const appliedIds: string[] = [];

  for (const opt of options) {
    if (!selected.has(opt.id)) continue;
    const next = opt.apply(patched);
    if (next !== patched) {
      patched = next;
      appliedIds.push(opt.id);
    }
  }

  const { diff, changedLines } = buildUnifiedDiff(raw, patched, fileLabel);
  return {
    fileLabel,
    appliedIds,
    patchedText: patched,
    unifiedDiff: diff,
    changedLines,
  };
}

export const DOCKER_PATCH_OPTIONS: PatchFixOption[] = [
  {
    id: 'docker-exec-entrypoint',
    label: 'shell ENTRYPOINT → exec JSON 数组',
    description: '确保 java 成为 PID 1 直接接收 SIGTERM',
    apply: (raw) =>
      raw.replace(/^ENTRYPOINT\s+([^\n\r]+)$/im, (full, cmd: string) => {
        const trimmed = cmd.trim();
        if (trimmed.startsWith('[')) return full;
        const parts = trimmed.split(/\s+/).map((p) => `"${p.replace(/"/g, '\\"')}"`);
        return `ENTRYPOINT [${parts.join(', ')}]`;
      }),
  },
  {
    id: 'docker-non-root-user',
    label: '补充非 root 运行用户（USER app）',
    description: '在 ENTRYPOINT/CMD 前创建低权限系统用户',
    apply: (raw) => {
      if (/^USER\s+(?!root\b|0\b)/im.test(raw)) return raw;
      const snippet = 'RUN groupadd --system app && useradd --system --gid app app\nUSER app\n';
      if (/^(ENTRYPOINT|CMD)\s+/im.test(raw)) {
        return raw.replace(/^(ENTRYPOINT|CMD)\s+/im, `${snippet}$1 `);
      }
      return `${raw.trimEnd()}\n${snippet}`;
    },
  },
  {
    id: 'docker-apt-cleanup',
    label: 'apt-get 补充清理缓存与精简安装',
    description: '添加 --no-install-recommends 与 rm -rf /var/lib/apt/lists/*',
    apply: (raw) =>
      raw.replace(/^(RUN\s+[^\n]*apt-get\s+install\b[^\n]*)$/gim, (line) => {
        let next = line;
        if (!/--no-install-recommends/.test(next)) {
          next = next.replace(/apt-get\s+install\s+-y/i, 'apt-get install -y --no-install-recommends');
        }
        if (!/rm\s+-rf\s+\/var\/lib\/apt\/lists/.test(next)) {
          next = `${next} && rm -rf /var/lib/apt/lists/*`;
        }
        return next;
      }),
  },
];

export const SPRING_PATCH_OPTIONS: PatchFixOption[] = [
  {
    id: 'spring-enable-graceful',
    label: '开启 server.shutdown: graceful',
    description: '配合 25s phase 停机窗口减少发布 502',
    apply: (raw) => {
      if (/shutdown\s*[:=]\s*graceful/i.test(raw)) return raw;
      if (/^server:\s*$/m.test(raw)) {
        return raw.replace(/^server:\s*$/m, 'server:\n  shutdown: graceful');
      }
      return `${raw.trimEnd()}\n\nserver:\n  shutdown: graceful\nspring:\n  lifecycle:\n    timeout-per-shutdown-phase: 25s\n`;
    },
  },
  {
    id: 'spring-disable-osiv',
    label: '关闭 JPA open-in-view',
    description: '避免视图渲染期占用 HikariCP 数据库连接',
    apply: (raw) => {
      if (/open-in-view\s*[:=]\s*true/i.test(raw)) {
        return raw.replace(/(open-in-view\s*[:=]\s*)true/gi, '$1false');
      }
      return raw;
    },
  },
  {
    id: 'spring-restrict-actuator',
    label: '收紧 Actuator 暴露端点',
    description: '将 "*" 收紧为 health,info,prometheus',
    apply: (raw) =>
      raw
        .replace(/(include\s*:\s*)["']?\*["']?/gi, '$1"health,info,prometheus"')
        .replace(/(include\s*=\s*)\*/gi, '$1health,info,prometheus'),
  },
];

export const JVM_PATCH_OPTIONS: PatchFixOption[] = [
  {
    id: 'jvm-remove-deprecated',
    label: '清理已移除参数与 JDWP',
    description: '移除 CMS/ParNew/PermSize/AggressiveOpts 与远程调试端口',
    apply: (raw) =>
      raw
        .replace(/\s*-XX:\+UseConcMarkSweepGC/g, '')
        .replace(/\s*-XX:\+UseParNewGC/g, '')
        .replace(/\s*-XX:(?:Max)?PermSize=\S+/g, '')
        .replace(/\s*-XX:\+AggressiveOpts/g, '')
        .replace(/\s*-agentlib:jdwp=\S+/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim(),
  },
  {
    id: 'jvm-add-oom-forensics',
    label: '补充 OOM 取证与自动退出',
    description: '加入 HeapDumpOnOutOfMemoryError 与 ExitOnOutOfMemoryError',
    apply: (raw) => {
      const additions: string[] = [];
      if (!/-XX:\+HeapDumpOnOutOfMemoryError/.test(raw)) {
        additions.push('-XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/dumps/heap.hprof');
      }
      if (!/-XX:\+ExitOnOutOfMemoryError/.test(raw)) {
        additions.push('-XX:+ExitOnOutOfMemoryError');
      }
      if (additions.length === 0) return raw;
      if (/\s-jar\b/.test(raw)) {
        return raw.replace(/\s-jar\b/, ` ${additions.join(' ')} -jar`);
      }
      return raw.endsWith('"')
        ? `${raw.slice(0, -1)} ${additions.join(' ')}"`
        : `${raw.trim()} ${additions.join(' ')}`;
    },
  },
  {
    id: 'jvm-ensure-g1',
    label: '统一切换为 G1 回收器',
    description: '去除冲突回收器并显式声明 -XX:+UseG1GC',
    apply: (raw) => {
      const stripped = raw
        .replace(/\s*-XX:\+UseZGC/g, '')
        .replace(/\s*-XX:\+UseConcMarkSweepGC/g, '')
        .replace(/\s*-XX:\+UseParallelGC/g, '')
        .replace(/\s{2,}/g, ' ');
      if (/-XX:\+UseG1GC/.test(stripped)) return stripped.trim();
      if (/\s-jar\b/.test(stripped)) return stripped.replace(/\s-jar\b/, ' -XX:+UseG1GC -jar');
      return stripped.endsWith('"')
        ? `${stripped.slice(0, -1)} -XX:+UseG1GC"`
        : `${stripped.trim()} -XX:+UseG1GC`;
    },
  },
];

export const MQ_PATCH_OPTIONS: PatchFixOption[] = [
  {
    id: 'mq-kafka-acks-all',
    label: 'Kafka 提升 acks=all 并关闭自动提交',
    description: '将 acks 0/1 改为 all，enable-auto-commit 改为 false',
    apply: (raw) =>
      raw
        .replace(/(acks\s*[:=]\s*)["']?[01]["']?/gi, '$1all')
        .replace(/(enable[-.]auto[-.]commit\s*[:=]\s*)true/gi, '$1false'),
  },
  {
    id: 'mq-rabbit-safe-prefetch',
    label: 'RabbitMQ 启用 confirm 并收紧 prefetch',
    description: 'publisher-confirm-type=correlated，prefetch 设为 20',
    apply: (raw) =>
      raw
        .replace(/(publisher-confirm-type\s*:\s*)none/gi, '$1correlated')
        .replace(/(publisher-returns\s*:\s*)false/gi, '$1true')
        .replace(/(acknowledge-mode\s*:\s*)(?:auto|none)/gi, '$1manual')
        .replace(/(prefetch\s*:\s*)0\b/gi, '$120'),
  },
];
