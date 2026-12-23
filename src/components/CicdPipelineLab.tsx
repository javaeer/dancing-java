/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { CheckCircle2, Lock, XCircle } from 'lucide-react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

type FailStage = 'none' | 'test' | 'scan' | 'drift';

const STAGES = [
  { id: 'lint', label: 'Lint / Typecheck', note: '静态检查语法、格式与类型' },
  { id: 'test', label: 'Unit / Integration', note: '单元与 Testcontainers 测试' },
  { id: 'scan', label: 'CVE / License Gate', note: '阻断高危依赖漏洞与非法协议' },
  { id: 'build', label: 'Build Immutable Image', note: '一次构建并打版本+Git SHA 标签' },
  { id: 'staging', label: 'Promote → Staging', note: '仅注入预发配置，复用同一镜像' },
  { id: 'prod', label: 'Promote → Prod', note: '审批后晋升完全一致的镜像摘要' },
] as const;

export function CicdPipelineLab() {
  const [failMode, setFailMode] = useState<FailStage>('none');

  const blockedIdx =
    failMode === 'test' ? 1 : failMode === 'scan' ? 2 : -1;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        eyebrow="交付与质量工程 · 不可变制品流水线"
        title="CI/CD 流水线：一次构建、自动门禁、多环境晋升同一制品"
        description={
          <>
            流水线的价值不是把手动敲命令变成自动敲命令，而是消除<strong className="text-[#0F172A]">“测试测的是 A 包、上线跑的是 B 包”</strong>的真相分裂。
            所有环境差异只允许通过外置配置注入。
          </>
        }
      />

      {/* Lab 1: Pipeline DAG Gate */}
      <section
        id="cicd-dag"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 01 · CI/CD 阶段门禁 DAG 仿真
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              注入不同阶段失败，验证坏制品能否流入预发与生产
            </h2>
          </div>
          <div className="flex flex-wrap gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
            {(
              [
                ['none', '全绿通过'],
                ['test', '测试失败'],
                ['scan', '高危漏洞'],
                ['drift', '反例：每环境重打包'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFailMode(k)}
                className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                  failMode === k ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {STAGES.map((stage, idx) => {
              const isFail = idx === blockedIdx;
              const isSkipped = blockedIdx !== -1 && idx > blockedIdx;
              const isDrift = failMode === 'drift' && idx >= 4;
              return (
                <div
                  key={stage.id}
                  className={`p-4 rounded-lg border text-xs space-y-1.5 ${
                    isFail || isDrift
                      ? 'bg-[#FEF2F2] border-[#FECACA]'
                      : isSkipped
                      ? 'bg-[#F8FAFC] border-[#E2E6EC] opacity-55'
                      : 'bg-[#F0FDFA] border-[#99F6E4]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold text-[#64748B]">
                      0{idx + 1} · {stage.id.toUpperCase()}
                    </span>
                    {isFail || isDrift ? (
                      <XCircle className="w-4 h-4 text-[#B91C1C]" />
                    ) : isSkipped ? (
                      <Lock className="w-3.5 h-3.5 text-[#94A3B8]" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[#0F766E]" />
                    )}
                  </div>
                  <div className="font-bold text-[#0F172A]">{stage.label}</div>
                  <div className="text-[#475569]">
                    {isDrift
                      ? '严重反例：环境重新执行 build，依赖小版本漂移导致预发验证失效！'
                      : isSkipped
                      ? '前置门禁未通过，已阻断晋升'
                      : stage.note}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Lab 2: Artifact Promotion & Config Priority */}
      <section
        id="cicd-artifact"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">
            实验 02 · 版本追溯与配置外置优先级
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            每个部署节点必须能反查到精确的 Git SHA 与镜像摘要
          </h2>
        </div>

        <div className="p-4 sm:p-6">
          <CodeSnippet
            title="配置外置与版本标签约定（12-Factor 原则）"
            lang="yaml"
            code={`# 不可变镜像坐标：语义化版本 + 构建号 + Git 短 SHA
image: registry.example.com/backend/order-service:2.4.1-b184-g9f3a21c

# 环境配置优先级（由低到高）：
# 1. 镜像内默认 application.yml（仅存安全默认值，严禁含生产密钥）
# 2. ConfigMap / 配置中心（Nacos / Apollo）
# 3. 运行时环境变量 / Secret（数据库密码、签名密钥）
# 4. 紧急覆盖启动参数（临时排障，事后必须回写配置源）`}
            note="保留策略建议：生产已部署的历史镜像与最近 N 个发布版本禁止被私服 GC 清理，确保回滚随时可拉取。"
          />
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '为什么禁止测试环境打一次包、生产环境再重新打一次包？',
            intent: '考察对不可变制品（Immutable Artifact）的理解。',
            answer:
              '两次构建之间可能拉到不同的快照或补丁小版本依赖、构建机工具链也可能微调，最终导致“验证的不是上线的”。一次构建后跨环境晋升同一个镜像摘要（digest），才能保证环境间行为一致。',
          },
          {
            q: '如何在 CI 中把“我本地能跑”变成“流水线也能跑”？',
            intent: '考察可复现构建意识。',
            answer:
              '锁定运行时版本与依赖锁文件（package-lock.json / Maven enforcer 锁版本），全部构建与测试在干净容器内执行，禁用依赖开发机本地缓存或绝对路径的脚本，并把所有门禁检查脚本化。',
          },
        ]}
      />
    </div>
  );
}
