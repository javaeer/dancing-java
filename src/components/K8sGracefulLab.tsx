import { useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, RotateCcw, ShieldCheck } from 'lucide-react';

type ProbeFault = 'warmup' | 'db_down' | 'deadlock';

interface ShutdownStep {
  phase: string;
  kubeProxy: string;
  oldPod: string;
  status: 'ok' | 'warn' | 'error';
  note: string;
}

function getShutdownSteps(graceful: boolean): ShutdownStep[] {
  if (!graceful) {
    return [
      {
        phase: '1. K8s 并行发出摘流与 SIGTERM',
        kubeProxy: '正在异步刷新 iptables / Endpoint…（需 1~3 秒）',
        oldPod: '收到 SIGTERM，Spring Boot 立即关闭 Tomcat 监听端口！',
        status: 'warn',
        note: '两个操作是并行异步进行的！kube-proxy 还没来得及把旧 Pod 从 Service 后端剔除。',
      },
      {
        phase: '2. 流量仍然打向正在退出的旧 Pod',
        kubeProxy: '仍有 5%~15% 并发请求被路由到旧 Pod IP',
        oldPod: '端口已拒绝连接（Connection Refused）',
        status: 'error',
        note: '事故发生：线上网关瞬间飙出大量 HTTP 502 / 503 报错，用户下单失败！',
      },
      {
        phase: '3. 旧 Pod 强制退出',
        kubeProxy: '终于刷新完路由表（为时已晚）',
        oldPod: '在途请求被强杀，数据可能半截中断',
        status: 'error',
        note: '未配 preStop 等待窗口与 server.shutdown=graceful 是发布期抖动的头号元凶。',
      },
    ];
  }
  return [
    {
      phase: '1. 触发 preStop 钩子缓冲',
      kubeProxy: '同时收到 Endpoint 摘除事件，开始刷新路由表',
      oldPod: '先执行 preStop: sleep 10s，此时 Spring 仍正常接待在途与少量迟到流量',
      status: 'ok',
      note: '给 kube-proxy、Ingress Controller、Nacos 留出充分的摘流同步窗口。',
    },
    {
      phase: '2. 路由表刷新完成（旧 Pod 零新流量）',
      kubeProxy: '100% 新请求已切流到通过 Readiness 的新 Pod',
      oldPod: 'preStop 结束，正式收到 SIGTERM',
      status: 'ok',
      note: '此时旧 Pod 不再接收新请求，可安全进入收尾阶段。',
    },
    {
      phase: '3. Spring Graceful Shutdown 排空在途请求',
      kubeProxy: '新 Pod 稳定承接全量流量',
      oldPod: '停止接收新连接，等待已有请求执行完成（最长 timeout-per-shutdown-phase=30s）后退出',
      status: 'ok',
      note: '实现真正零报错、零中断的 RollingUpdate 滚动发布！',
    },
  ];
}

const PROBE_FAULTS: Record<
  ProbeFault,
  {
    label: string;
    readiness: string;
    liveness: string;
    action: string;
    trap: string;
  }
> = {
  warmup: {
    label: 'Pod 启动预热中',
    readiness: '失败（尚未加载完缓存/连接池）',
    liveness: 'StartupProbe 保护中（暂不检查 Liveness）',
    action: '不接入线上流量，但不重启容器，等待启动就绪。',
    trap: '如果没配 StartupProbe 且 Liveness 阈值过短，慢启动 JVM 会陷入无限 CrashLoopBackOff 死循环！',
  },
  db_down: {
    label: '下游 MySQL 闪断',
    readiness: '失败（依赖不可用）',
    liveness: '保持成功（绝不检查下游 DB！）',
    action: '只把该 Pod 临时摘出流量池，等 DB 恢复后自动重新接入，避免级联雪崩重启。',
    trap: '经典面试陷阱：千万别把 DB/Redis 连通性写进 LivenessProbe！否则 DB 一抖，全集群所有 Pod 同时集体重启。',
  },
  deadlock: {
    label: 'JVM 死锁 / 完全卡死',
    readiness: '失败（摘除流量）',
    liveness: '连续失败达 threshold → 判定僵死',
    action: '触发 Kubelet kill 并重建全新容器实例，实现故障自愈。',
    trap: 'Liveness 只应检测进程本身是否存活、关键线程是否卡死。',
  },
};

export function K8sGracefulLab() {
  const [graceful, setGraceful] = useState(true);
  const [stepIdx, setStepIdx] = useState(0);
  const [fault, setFault] = useState<ProbeFault>('db_down');

  const steps = getShutdownSteps(graceful);
  const clampedIdx = Math.min(stepIdx, steps.length - 1);
  const current = steps[clampedIdx];
  const probeSpec = PROBE_FAULTS[fault];

  return (
    <div id="k8s-graceful" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v2 第三波 · 云原生部署稳定性（全球 Docker 71.1% / K8s 28.5%）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          Kubernetes 探针机制、滚动发布与优雅停机
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          中高级 Java 后端 JD 已把「容器化与平滑发布」列为硬要求。本实验用两套状态机讲透：
          <strong>为什么滚动发布时总会闪出 502？</strong> 以及 <strong>Liveness 和 Readiness 的致命误用陷阱</strong>。
        </p>
      </section>

      {/* Lab 1: Graceful Shutdown */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · RollingUpdate 发布期 502 防护</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              preStop 摘流缓冲 + Spring 优雅停机时序对比
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setGraceful((v) => !v);
                setStepIdx(0);
              }}
              className={`px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer transition-colors ${
                graceful
                  ? 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
                  : 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
              }`}
            >
              {graceful ? '当前：已配 preStop + Graceful' : '当前：未配优雅停机（会 502）'}
            </button>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
                disabled={clampedIdx === 0}
                className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                aria-label="上一步"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-xs font-mono tabular-nums text-[#475569] px-1">
                {clampedIdx + 1} / {steps.length}
              </span>
              <button
                type="button"
                onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
                disabled={clampedIdx === steps.length - 1}
                className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer"
                aria-label="下一步"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setStepIdx(0)}
                className="p-1.5 rounded border border-[#E2E6EC] text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
                aria-label="重置"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-1.5">
              <div className="text-[11px] font-mono text-[#1D4ED8] font-semibold">kube-proxy / Ingress / Service</div>
              <div className="text-xs text-[#0F172A] leading-relaxed">{current.kubeProxy}</div>
            </div>
            <div
              className={`rounded-lg border p-5 space-y-1.5 ${
                current.status === 'error'
                  ? 'bg-[#FEF2F2] border-[#FECACA]'
                  : current.status === 'warn'
                    ? 'bg-[#FFFBEB] border-[#FDE68A]'
                    : 'bg-[#F0FDFA] border-[#99F6E4]'
              }`}
            >
              <div className="text-[11px] font-mono font-semibold text-[#0F172A]">即将下线的旧 Java Pod</div>
              <div className="text-xs text-[#0F172A] leading-relaxed">{current.oldPod}</div>
            </div>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
            <div className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
              {current.status === 'error' ? (
                <AlertTriangle className="w-4 h-4 text-[#B91C1C]" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-[#0F766E]" />
              )}
              {current.phase}
            </div>
            <p className="text-xs text-[#475569] leading-relaxed">{current.note}</p>
          </div>
        </div>
      </section>

      {/* Lab 2: Probes */}
      <section id="k8s-probes" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · 健康探针分工</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              Startup / Readiness / Liveness 故障响应决策
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            {(Object.keys(PROBE_FAULTS) as ProbeFault[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setFault(k)}
                className={`px-3 py-1.5 text-xs font-semibold rounded cursor-pointer transition-colors ${
                  fault === k ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {PROBE_FAULTS[k].label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC] space-y-1">
              <div className="font-mono font-semibold text-[#1D4ED8]">ReadinessProbe（就绪探针）</div>
              <div className="text-[#0F172A]">{probeSpec.readiness}</div>
            </div>
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC] space-y-1">
              <div className="font-mono font-semibold text-[#0F766E]">LivenessProbe（存活探针）</div>
              <div className="text-[#0F172A]">{probeSpec.liveness}</div>
            </div>
            <div className="p-4 border border-[#E2E6EC] rounded-md bg-[#F8FAFC] space-y-1">
              <div className="font-mono font-semibold text-[#0F172A]">K8s 最终动作</div>
              <div className="text-[#334155]">{probeSpec.action}</div>
            </div>
          </div>

          <div className="p-4 bg-[#FFFBEB] border border-[#FDE68A] rounded-md text-xs text-[#B45309] leading-relaxed">
            <strong>生产避坑要点：</strong>
            {probeSpec.trap}
          </div>
        </div>
      </section>
    </div>
  );
}
