import { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

export function K8sAdvancedLab() {
  const [containerMi, setContainerMi] = useState(4096);
  const [maxRamPct, setMaxRamPct] = useState(70);
  const [offHeapMi, setOffHeapMi] = useState(950); // Metaspace + Direct + Stacks + Native
  const [canaryPct, setCanaryPct] = useState(10);
  const [trafficQps, setTrafficQps] = useState(2400);

  const heapMi = Math.round((containerMi * maxRamPct) / 100);
  const totalRssMi = heapMi + offHeapMi;
  const oomKilled = totalRssMi > containerMi;

  const targetPods = Math.max(2, Math.min(20, Math.ceil(trafficQps / 600)));
  const canaryPods = Math.max(1, Math.round((targetPods * canaryPct) / 100));
  const stablePods = Math.max(1, targetPods - canaryPods);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="k8s-cgroup"
        eyebrow="v5 补齐市场最薄云原生域 · K8s 生产调优"
        title="cgroup 内存与 JVM OOMKilled、金丝雀切流与 HPA 弹性冷启动"
        description={
          <>
            把 Java 放进 Kubernetes 最大的三个坑：<strong className="text-[#B91C1C]">Exit Code 137（内核 OOMKilled）</strong>、
            <strong className="text-[#B45309]">发布期全量瞬切故障</strong>、以及 <strong className="text-[#0F172A]">HPA 扩容新 Pod 还在 JIT 预热就被流量打死</strong>。
          </>
        }
      />

      {/* Lab 1: cgroup vs JVM RSS */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 容器 cgroup 内存与 -XX:MaxRAMPercentage 仿真</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              为什么 4Gi 容器里配 `-Xmx3800m` 会被内核直接 `SIGKILL (137)`？
            </h2>
          </div>
          <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${oomKilled ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
            {oomKilled ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
            {oomKilled ? `OOMKilled! (${totalRssMi}Mi > ${containerMi}Mi)` : `安全余量 ${containerMi - totalRssMi}Mi`}
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <label className="bg-white border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">容器 Memory Limit</span>
                <span className="font-mono font-bold text-[#0F172A]">{containerMi} Mi</span>
              </div>
              <input type="range" min={2048} max={8192} step={1024} value={containerMi} onChange={(e) => setContainerMi(Number(e.target.value))} className="w-full accent-[#0F172A]" />
            </label>
            <label className="bg-white border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">MaxRAMPercentage</span>
                <span className={`font-mono font-bold ${maxRamPct > 75 ? 'text-[#B91C1C]' : 'text-[#1D4ED8]'}`}>{maxRamPct}% ({heapMi}Mi)</span>
              </div>
              <input type="range" min={50} max={92} step={2} value={maxRamPct} onChange={(e) => setMaxRamPct(Number(e.target.value))} className="w-full accent-[#1D4ED8]" />
            </label>
            <label className="bg-white border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">非堆开销（Meta/Direct/Stack）</span>
                <span className="font-mono font-bold text-[#B45309]">{offHeapMi} Mi</span>
              </div>
              <input type="range" min={400} max={1800} step={50} value={offHeapMi} onChange={(e) => setOffHeapMi(Number(e.target.value))} className="w-full accent-[#B45309]" />
            </label>
          </div>

          {/* Visual Stacked Memory Bar */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-2.5">
            <div className="flex justify-between text-[11px] font-mono text-[#64748B]">
              <span>实际进程 RSS = Heap ({heapMi}Mi) + 非堆 ({offHeapMi}Mi) = {totalRssMi}Mi</span>
              <span>Limit: {containerMi}Mi</span>
            </div>
            <div className="relative h-8 w-full bg-[#F1F5F9] rounded-md overflow-hidden flex">
              <div
                style={{ width: `${Math.min(100, (heapMi / Math.max(containerMi, totalRssMi)) * 100)}%` }}
                className="bg-[#1D4ED8] h-full flex items-center justify-center text-[10px] font-mono text-white font-semibold"
              >
                Heap
              </div>
              <div
                style={{ width: `${Math.min(100, (offHeapMi / Math.max(containerMi, totalRssMi)) * 100)}%` }}
                className={`${oomKilled ? 'bg-[#B91C1C]' : 'bg-[#B45309]'} h-full flex items-center justify-center text-[10px] font-mono text-white font-semibold`}
              >
                Off-Heap
              </div>
              {oomKilled && (
                <div
                  style={{ left: `${(containerMi / totalRssMi) * 100}%` }}
                  className="absolute top-0 bottom-0 w-0.5 bg-[#0F172A]"
                  title="cgroup limit"
                />
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: Canary Traffic Split & HPA */}
      <section id="k8s-canary" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · Ingress / Service Mesh 金丝雀切流与 HPA 弹性</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">拖动流量与灰度比例，直观评估副本分配与冷启动风险</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <label className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">实时总流量（QPS）</span>
                <span className="font-mono font-bold text-[#1D4ED8]">{trafficQps} QPS → {targetPods} Pods</span>
              </div>
              <input type="range" min={600} max={9000} step={300} value={trafficQps} onChange={(e) => setTrafficQps(Number(e.target.value))} className="w-full accent-[#1D4ED8]" />
            </label>
            <label className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-3.5 space-y-1.5 block">
              <div className="flex justify-between">
                <span className="font-semibold text-[#0F172A]">金丝雀 v2 切流比例</span>
                <span className="font-mono font-bold text-[#0F766E]">{canaryPct}%（{100 - canaryPct}% 留在 v1）</span>
              </div>
              <input type="range" min={0} max={100} step={5} value={canaryPct} onChange={(e) => setCanaryPct(Number(e.target.value))} className="w-full accent-[#0F766E]" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF]/60 space-y-2">
              <div className="font-bold text-[#1D4ED8]">稳定版 Deployment v1（{100 - canaryPct}% 流量）</div>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: stablePods }).map((_, i) => (
                  <span key={i} className="px-2 py-1 rounded bg-white border border-[#93C5FD] font-mono text-[10px] text-[#1D4ED8]">
                    v1-{i + 1}
                  </span>
                ))}
              </div>
            </div>
            <div className="p-4 rounded-lg border border-[#99F6E4] bg-[#F0FDFA]/60 space-y-2">
              <div className="font-bold text-[#0F766E]">金丝雀 Deployment v2（{canaryPct}% 流量）</div>
              <div className="flex flex-wrap gap-1.5">
                {canaryPct === 0 ? (
                  <span className="text-[#64748B]">0% 流量（待灰度放量）</span>
                ) : (
                  Array.from({ length: canaryPods }).map((_, i) => (
                    <span key={i} className="px-2 py-1 rounded bg-white border border-[#5EEAD4] font-mono text-[10px] text-[#0F766E]">
                      v2-{i + 1}
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>
          <p className="text-xs text-[#475569] leading-relaxed">
            实操铁律：Java 应用弹性扩容一定要把 <span className="font-mono text-[#0F172A]">requests.cpu == limits.cpu</span>（或谨慎配 CPU limit 防 CFS 限流抖动），同时通过 <span className="font-mono">StartupProbe</span> 兜底冷启动、配合预热权重（Dubbo/Envoy Warmup）让新 Pod 在 60s 内逐步承压。
          </p>
        </div>
      </section>

      <CodeSnippet
        title="推荐的容器化 JDK 17/21 启动参数模板"
        lang="YAML"
        code={`env:
  - name: JAVA_TOOL_OPTIONS
    value: >-
      -XX:MaxRAMPercentage=70.0
      -XX:InitialRAMPercentage=70.0
      -XX:MaxDirectMemorySize=512m
      -XX:MaxMetaspaceSize=256m
      -XX:+UseG1GC
      -XX:+ExitOnOutOfMemoryError`}
        note="使用 ExitOnOutOfMemoryError 让 Java 堆溢出时直接干净退出触发 K8s 重启，而不是陷入 100% CPU 的死循环假活状态。"
      />

      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">选型补充 · 边缘与中小资源集群</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            标准 Kubernetes vs 轻量发行版 K3s
          </h2>
        </div>
        <div className="p-4 sm:p-6 overflow-x-auto subtle-scroll">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E2E6EC] text-[#64748B] font-mono">
                <th className="py-2 pr-4">维度</th>
                <th className="py-2 pr-4">标准 K8s</th>
                <th className="py-2">轻量 K3s</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-[#334155]">
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#0F172A]">控制面与存储</td>
                <td className="py-2.5 pr-4">多组件分离部署 + etcd 集群</td>
                <td className="py-2.5">单二进制打包，默认 SQLite（高可用可切嵌入式 etcd / 外部库）</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#0F172A]">默认组件与资源开销</td>
                <td className="py-2.5 pr-4">需自选 CNI / Ingress / 存储驱动，控制面开销高</td>
                <td className="py-2.5">内置 Flannel、Traefik 与 local-path，适合低配单机或边缘机房</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-semibold text-[#0F172A]">主要边界与代价</td>
                <td className="py-2.5 pr-4">运维门槛与集群规模成本更高</td>
                <td className="py-2.5">local-path PVC 绑定单节点（数据库慎重），大规模多租户扩展性弱于完整 K8s</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'K8s 为什么建议 Java 应用把 InitialRAMPercentage 和 MaxRAMPercentage 设成一样？',
            intent: '考察云原生 JVM 调优经验',
            answer:
              '固定初始堆与最大堆（如均为 70%）可避免运行期动态扩容申请内存引发的额外 STW 停顿，并在启动阶段就把真实的 RSS 上限暴露出来，避免平时看起来健康、大促峰值扩容堆时突然触发 OOMKilled。',
          },
          {
            q: '金丝雀发布与蓝绿发布有什么区别，各自怎么选？',
            intent: '考察发布风险控制',
            answer:
              '蓝绿需要 2 倍资源并在新老两套环境间一键全切（适合小规模快速切换与回滚）；金丝雀只需少许额外 Pod，按 1%→5%→20%→100% 或按内部员工 Header 渐进引流，故障爆炸半径最小，是大厂核心交易标配。',
          },
        ]}
      />
    </div>
  );
}
