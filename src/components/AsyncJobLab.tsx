/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

type JobState = 'PENDING' | 'RUNNING' | 'RETRYING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED';

export function AsyncJobLab() {
  const [state, setState] = useState<JobState>('PENDING');
  const [attempts, setAttempts] = useState(0);
  const maxAttempts = 3;

  const backoffSec = attempts > 0 ? Math.pow(2, attempts) * 5 : 0;

  const triggerStep = (action: 'dispatch' | 'fail500' | 'ok' | 'cancel' | 'reset') => {
    if (action === 'reset') {
      setState('PENDING');
      setAttempts(0);
      return;
    }
    if (action === 'cancel' && (state === 'PENDING' || state === 'RETRYING')) {
      setState('CANCELLED');
      return;
    }
    if (action === 'dispatch' && (state === 'PENDING' || state === 'RETRYING')) {
      setState('RUNNING');
      setAttempts((a) => a + 1);
      return;
    }
    if (action === 'fail500' && state === 'RUNNING') {
      setState(attempts >= maxAttempts ? 'FAILED' : 'RETRYING');
      return;
    }
    if (action === 'ok' && state === 'RUNNING') {
      setState('SUCCEEDED');
    }
  };

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        eyebrow="云原生 & AI · 耗时业务编排"
        title="异步长任务状态机：幂等提交、退避重试与回调安全"
        description={
          <>
            转码、文档解析、大报表导出、生成式任务动辄耗时数十秒甚至数分钟，绝不能阻塞 HTTP 线程。
            正确的抽象是一台<strong className="text-[#0F172A]">持久化、可恢复、可幂等取消的状态机</strong>。
          </>
        }
      />

      <section
        id="aj-fsm"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 01 · 任务状态机与指数退避演示
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              当前状态：<span className="font-mono text-[#1D4ED8]">{state}</span> · 尝试 {attempts}/{maxAttempts}
              {state === 'RETRYING' && ` · 下次退避 ${backoffSec}s`}
            </h2>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            <button type="button" onClick={() => triggerStep('dispatch')} disabled={state !== 'PENDING' && state !== 'RETRYING'} className="px-3 py-1.5 rounded bg-[#1D4ED8] text-white font-semibold disabled:opacity-40 cursor-pointer">派发执行</button>
            <button type="button" onClick={() => triggerStep('fail500')} disabled={state !== 'RUNNING'} className="px-3 py-1.5 rounded bg-[#B91C1C] text-white font-semibold disabled:opacity-40 cursor-pointer">下游 500</button>
            <button type="button" onClick={() => triggerStep('ok')} disabled={state !== 'RUNNING'} className="px-3 py-1.5 rounded bg-[#0F766E] text-white font-semibold disabled:opacity-40 cursor-pointer">执行成功</button>
            <button type="button" onClick={() => triggerStep('cancel')} disabled={state !== 'PENDING' && state !== 'RETRYING'} className="px-3 py-1.5 rounded border border-[#E2E6EC] bg-white text-[#475569] font-semibold disabled:opacity-40 cursor-pointer">取消</button>
            <button type="button" onClick={() => triggerStep('reset')} className="p-1.5 rounded border border-[#E2E6EC] bg-white text-[#64748B] cursor-pointer" aria-label="重置"><RotateCcw className="w-3.5 h-3.5" /></button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs font-mono">
            {(['PENDING', 'RUNNING', 'RETRYING', 'SUCCEEDED', 'FAILED', 'CANCELLED'] as JobState[]).map((s) => (
              <div
                key={s}
                className={`p-3 rounded-lg border text-center font-bold transition-colors ${
                  state === s
                    ? s === 'FAILED'
                      ? 'bg-[#FEF2F2] border-[#B91C1C] text-[#B91C1C]'
                      : s === 'SUCCEEDED'
                      ? 'bg-[#F0FDFA] border-[#0F766E] text-[#0F766E]'
                      : 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                    : 'bg-white border-[#E2E6EC] text-[#94A3B8]'
                }`}
              >
                {s}
              </div>
            ))}
          </div>

          <CodeSnippet
            title="防僵尸任务与幂等提交的最小任务表结构"
            lang="sql"
            code={`CREATE TABLE async_jobs (
  id              BIGINT PRIMARY KEY,
  idempotency_key VARCHAR(64) NOT NULL UNIQUE,  -- 防用户连点/重试重复建单
  status          VARCHAR(16) NOT NULL,         -- PENDING/RUNNING/RETRYING/SUCCEEDED/FAILED/CANCELLED
  attempt_count   INT NOT NULL DEFAULT 0,
  next_run_at     TIMESTAMP NOT NULL,           -- 退避调度时间
  lease_until     TIMESTAMP NULL,               -- Worker 租约，超期未续期视为僵尸任务可回收
  result_key      VARCHAR(255) NULL             -- 存对象存储 Key 而非大字段/永久直链
);`}
          />
        </div>
      </section>

      <section
        id="aj-cb"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">
            实验 02 · 轮询 vs Webhook 回调安全
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            两者都必须面对“重复到达”和“恶意伪造”
          </h2>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-2">
            <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#1D4ED8]" /> 轮询（Polling）
            </div>
            <p className="text-[#475569] leading-relaxed">
              实现简单、可穿内网防火墙，但必须配合前端指数退避（2s→4s→8s）、状态短缓存与合理上限，避免海量客户端把查询库打满。
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-2">
            <div className="font-bold text-[#0F172A] flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#0F766E]" /> 回调（Webhook）
            </div>
            <p className="text-[#475569] leading-relaxed">
              延迟低且无无效空查，但接收端必须校验 HMAC 签名、限制时间戳偏差防重放、校验回调 URL 白名单防 SSRF，并按事件 ID 幂等处理。
            </p>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'Worker 执行一半突然宕机，任务永远卡在 RUNNING 怎么恢复？',
            intent: '考察租约超时回收与幂等性配合。',
            answer:
              '引入 lease_until 租约字段，Worker 定期心跳续租；巡检定时任务扫描 status=RUNNING 且 lease_until 已过期的记录，原子抢占并重置为 RETRYING（超过最大次数则转 FAILED 并告警）。',
          },
          {
            q: '异步任务生成的大文件结果，应该直接返回永久 URL 还是存对象键？',
            intent: '考察私有数据安全与存储生命周期管理。',
            answer:
              '数据库应仅保存 objectKey 与过期时间，在用户鉴权通过的查询接口中按需签发短时预签名下载链接，既防越权传播也方便生命周期自动清理过期文件。',
          },
        ]}
      />
    </div>
  );
}
