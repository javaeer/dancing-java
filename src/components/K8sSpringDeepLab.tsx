import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  GitBranch,
  Layers,
  Network,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

type DnsProfileId = 'default_jvm' | 'tuned_ttl' | 'netty_default';

const DNS_PROFILES: Array<{
  id: DnsProfileId;
  label: string;
  coreDnsTtl: number;
  clientCacheDesc: string;
  status: 'danger' | 'ok';
  timeline: Array<{ sec: string; event: string; tone: 'info' | 'warn' | 'err' | 'ok' }>;
  summary: string;
}> = [
  {
    id: 'default_jvm',
    label: '默认 JVM（无 SecurityManager 时常见为长缓存/无限缓存）',
    coreDnsTtl: 30,
    clientCacheDesc: 'InetAddress 缓存默认不主动过期或远超 CoreDNS 30s',
    status: 'danger',
    timeline: [
      { sec: '0s', event: '解析 order-svc.prod.svc.cluster.local → 10.244.1.12（Pod A）', tone: 'info' },
      { sec: '30s', event: 'CoreDNS TTL 到期，且 Pod A 因发布已销毁，新 Pod B 为 10.244.2.38', tone: 'warn' },
      { sec: '45s', event: 'JVM 仍命中本地 DNS 缓存，继续向 10.244.1.12 发起建连', tone: 'err' },
      { sec: '180s+', event: '持续出现 ConnectTimeoutException / NoRouteToHost，直到重启 Pod 才恢复', tone: 'err' },
    ],
    summary:
      'Headless Service 或基于域名直连场景下，CoreDNS 记录 TTL 通常只有 30s；JVM 默认缓存策略会导致扩缩容或滚动发布后流量持续打向已销毁的幽灵 Pod IP。',
  },
  {
    id: 'netty_default',
    label: 'Spring Cloud Gateway / Reactor Netty 默认解析器',
    coreDnsTtl: 30,
    clientCacheDesc: 'Netty DnsAddressResolverGroup 受 JVM/系统 TTL 上限影响',
    status: 'danger',
    timeline: [
      { sec: '0s', event: 'WebClient / Gateway 解析后端 Headless 域名缓存老地址', tone: 'info' },
      { sec: '30s', event: '后端 Pod 滚动替换完成，Service EndpointSlice 已摘除旧 IP', tone: 'warn' },
      { sec: '60s', event: 'Reactor Netty 连接池复用旧连接或使用陈旧解析结果，抛出 502 / 504', tone: 'err' },
      { sec: '120s', event: '若未配置连接空闲回收 maxIdleTime 与 DNS 刷新间隔，长连接持续粘在缩容前老节点', tone: 'err' },
    ],
    summary:
      '响应式网关除了 DNS TTL，还必须同时约束连接池 maxIdleTime / maxLifeTime，避免扩容后新 Pod 长期吃不到流量、老 Pod 承受热点。',
  },
  {
    id: 'tuned_ttl',
    label: '显式对齐：-Dsun.net.inetaddr.ttl=30 + Netty 刷新策略',
    coreDnsTtl: 30,
    clientCacheDesc: '正向缓存 30s、负向缓存 10s，与 CoreDNS 语义一致',
    status: 'ok',
    timeline: [
      { sec: '0s', event: '解析得到 Pod A（10.244.1.12），缓存 TTL 严格限制为 30s', tone: 'info' },
      { sec: '30s', event: 'Pod A 替换期间 CoreDNS 返回新地址 Pod B（10.244.2.38）', tone: 'ok' },
      { sec: '31s', event: '缓存过期触发重新解析，流量平滑切换至健康新实例', tone: 'ok' },
      { sec: '持续', event: '配合负向 TTL 10s，瞬时解析抖动也不会被长期缓存成永久失败', tone: 'ok' },
    ],
    summary:
      '生产基线应显式配置正/负 DNS TTL，并在 Spring Cloud Gateway / WebClient 上搭配合理的连接池存活上限与失败快速摘除。',
  },
];

interface ConfigTrap {
  id: 'rbac' | 'subpath' | 'refresh';
  title: string;
  symptom: string;
  cause: string;
  fix: string;
}

const CONFIG_TRAPS: ConfigTrap[] = [
  {
    id: 'rbac',
    title: '陷阱 1：ServiceAccount 缺少 configmaps watch 权限',
    symptom: '修改 ConfigMap 后应用日志静默无变化，或启动即报 403 Forbidden。',
    cause: 'Spring Cloud Kubernetes 通过 API Server 长连接监听 ConfigMap 变更；默认 SA 仅具最小权限，缺少 get / list / watch。',
    fix: '通过 Role + RoleBinding 显式授予目标 Namespace 内 configmaps/secrets 的 get、list、watch 权限（按最小权限收窄 resourceNames）。',
  },
  {
    id: 'subpath',
    title: '陷阱 2：挂载 ConfigMap 使用了 subPath',
    symptom: '文件在集群侧已更新，但容器内对应路径永远停留在 Pod 启动时的旧内容。',
    cause: 'Kubelet 依赖原子符号链接切换来刷新挂载卷；subPath 挂载的是单文件 bind mount，内核层面不会接收原子更新事件。',
    fix: '改为目录级挂载（例如 mountPath: /config），让 Spring Boot 通过 spring.config.additional-location=file:/config/ 读取。',
  },
  {
    id: 'refresh',
    title: '陷阱 3：普通 @ConfigurationProperties Bean 未配合热刷新',
    symptom: 'Environment 已看到新键值，但业务对象成员变量依然拿着旧超时或旧开关。',
    cause: '普通单例 Bean 仅在初始化阶段完成属性绑定，不会自动重建；未标记 @RefreshScope 或未开启刷新重绑策略就会出现“半更新”。',
    fix: '仅对真正需要动态切换的参数显式标注 @RefreshScope 或启用 @ConfigurationPropertiesRebinder，切忌无差别给连接池/数据源热刷新。',
  },
];

const ALIGN_ROWS = [
  {
    concern: '服务发现与负载均衡',
    k8s: 'Service DNS / EndpointSlice / kube-proxy 或 Cilium eBPF',
    spring: 'Nacos / Consul 客户端发现 + Spring Cloud LoadBalancer',
    rule: '单集群同域优先 K8s Service（零额外组件）；跨集群/多语言混合或需细粒度权重灰度时再保留 Nacos。',
  },
  {
    concern: '命名空间隔离',
    k8s: 'K8s Namespace（资源配额、RBAC、NetworkPolicy 边界）',
    spring: 'Nacos Namespace + Config Group（逻辑隔离配置与注册表）',
    rule: '三套概念（K8s NS / Nacos NS / 应用 Profile）相互独立，务必建立显式 1:1 映射清单，防止跨环境误注册。',
  },
  {
    concern: '入口流量网关',
    k8s: 'Ingress / Gateway API（TLS 卸载、南北向基础路由）',
    spring: 'Spring Cloud Gateway（业务鉴权、租户限流、协议聚合）',
    rule: '基础设施路由与业务治理分层；避免同一项限流或重试在 Ingress 与 SCG 双重叠加放大超时与重试风暴。',
  },
  {
    concern: '调度高可用与变更',
    k8s: 'podAntiAffinity / topologySpreadConstraints / PDB',
    spring: '客户端重试、健康检查（Actuator readiness/liveness）',
    rule: '无状态服务至少 2 副本 + 跨节点/可用区打散 + minAvailable PDB，避免节点维护瞬间全量摘流中断。',
  },
  {
    concern: '网络与持久化基线',
    k8s: 'CNI（Flannel / Calico / Cilium）与 StorageClass（Retain + WaitForFirstConsumer）',
    spring: '应用应尽量无状态，持久化交由托管 DB / 对象存储',
    rule: '生产需要 NetworkPolicy 至少用 Calico 或 Cilium；有状态卷开启 Retain 与延迟绑定，严禁容器内以 root 运行（runAsNonRoot: true）。',
  },
  {
    concern: '发布与渐进交付',
    k8s: 'GitOps（Argo CD）+ Argo Rollouts 金丝雀/蓝绿指标门禁',
    spring: '版本兼容 DTO、功能开关（Feature Flag）与优雅下线',
    rule: '用声明式 Git 仓库作为唯一真相源，镜像不可变晋升，配合 Prometheus 指标异常自动回滚。',
  },
];

export function K8sSpringDeepLab() {
  const [dnsProfile, setDnsProfile] = useState<DnsProfileId>('default_jvm');
  const [preStopSec, setPreStopSec] = useState(15);
  const [springGraceSec, setSpringGraceSec] = useState(25);
  const [poolAwaitSec, setPoolAwaitSec] = useState(15);
  const [gracePeriodSec, setGracePeriodSec] = useState(45);
  const [enabledTraps, setEnabledTraps] = useState<Record<string, boolean>>({
    rbac: true,
    subpath: false,
    refresh: false,
  });

  const activeDns = DNS_PROFILES.find((p) => p.id === dnsProfile) ?? DNS_PROFILES[0];
  const serialTotalSec = preStopSec + springGraceSec + poolAwaitSec;
  const bufferSec = gracePeriodSec - serialTotalSec;
  const willSigkill = bufferSec < 0;

  const toggleTrap = (id: string) => {
    setEnabledTraps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const activeTrapCount = Object.values(enabledTraps).filter(Boolean).length;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-10">
      <LabHero
        id="k8sspring-hero"
        eyebrow="CLOUD NATIVE × SPRING CLOUD · 语义对齐与生产陷阱"
        title="Spring Cloud 上 K8s：消除两套基础设施的语义冲突"
        description={
          <>
            把传统 Spring Cloud 微服务迁入 Kubernetes 后，大多数线上事故并不来自代码 Bug，而是来自
            <strong>两套控制面对 DNS 缓存、停机时序、配置热更新、服务发现与网关职责的重复或错位</strong>。
            下面通过四个交互实验把关键参数对齐成可验证的生产基线。
          </>
        }
      />

      {/* Section 1: DNS TTL Mismatch */}
      <section id="k8sspring-dns" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Network className="w-4 h-4 text-[#1D4ED8]" />
            <h2 className="text-base font-bold text-[#0F172A]">1. JVM / Reactor Netty DNS TTL 错位仿真</h2>
          </div>
          <span className="text-[11px] font-mono text-[#64748B]">CoreDNS 默认记录 TTL ≈ 30s</span>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {DNS_PROFILES.map((prof) => {
              const selected = prof.id === dnsProfile;
              return (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => setDnsProfile(prof.id)}
                  className={`text-left p-3.5 rounded-lg border cursor-pointer transition-colors ${
                    selected
                      ? prof.status === 'ok'
                        ? 'border-[#0F766E] bg-[#F0FDFA]'
                        : 'border-[#B91C1C] bg-[#FEF2F2]'
                      : 'border-[#E2E6EC] bg-white hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="text-xs font-bold text-[#0F172A] leading-snug">{prof.label}</div>
                  <div className="mt-1 text-[11px] text-[#64748B] leading-relaxed">
                    {prof.clientCacheDesc}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5">
            {activeDns.timeline.map((step) => {
              const toneClass =
                step.tone === 'err'
                  ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                  : step.tone === 'warn'
                    ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                    : step.tone === 'ok'
                      ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#115E59]'
                      : 'border-[#E2E6EC] bg-[#F8FAFC] text-[#334155]';
              return (
                <div
                  key={step.sec}
                  className={`flex flex-col sm:flex-row sm:items-center gap-2 px-3.5 py-2.5 rounded-md border text-xs ${toneClass}`}
                >
                  <span className="font-mono font-bold shrink-0 w-16">{step.sec}</span>
                  <span className="leading-relaxed">{step.event}</span>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
            <div className="p-4 rounded-md bg-[#F8FAFC] border border-[#E2E6EC] text-xs text-[#334155] leading-relaxed space-y-2">
              <div className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                {activeDns.status === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E]" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-[#B91C1C]" />
                )}
                排查结论
              </div>
              <p>{activeDns.summary}</p>
            </div>

            <CodeSnippet
              title="容器 JVM 与 Reactor Netty DNS 对齐基线"
              lang="Shell / YAML"
              code={`# 显式限制 JVM 正向/负向 DNS 缓存，与 CoreDNS 30s 对齐
JAVA_TOOL_OPTIONS="-Dsun.net.inetaddr.ttl=30 -Dsun.net.inetaddr.negative.ttl=10"

# Spring Cloud Gateway / WebClient 同时约束连接池生命周期
spring:
  cloud:
    gateway:
      httpclient:
        pool:
          max-idle-time: 30s
          max-life-time: 120s`}
            />
          </div>
        </div>
      </section>

      {/* Section 2: 3-Layer Serial Shutdown */}
      <section id="k8sspring-shutdown" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#B45309]" />
            <h2 className="text-base font-bold text-[#0F172A]">2. 三层串行优雅停机时间预算计算器</h2>
          </div>
          <span
            className={`text-xs font-mono font-semibold px-2.5 py-0.5 rounded border ${
              willSigkill
                ? 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                : 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
            }`}
          >
            {willSigkill ? `超支 ${Math.abs(bufferSec)}s · 触发 SIGKILL` : `安全余量 +${bufferSec}s`}
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          <p className="text-xs sm:text-[13px] text-[#475569] leading-relaxed">
            K8s 停机是严格串行预算：<strong>preStop sleep → SIGTERM → Spring Web 优雅停机 → 自定义 ThreadPoolExecutor / @Scheduled 收尾</strong>。
            任何一层之和超过 <code className="font-mono text-[#0F172A]">terminationGracePeriodSeconds</code>，在途请求与异步任务都会被内核 Exit 137 强杀。
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-semibold text-[#0F172A]">
                <span>preStop 等待摘流</span>
                <span className="font-mono text-[#1D4ED8]">{preStopSec}s</span>
              </div>
              <input
                type="range"
                min={5}
                max={30}
                value={preStopSec}
                onChange={(e) => setPreStopSec(Number(e.target.value))}
                className="w-full accent-[#1D4ED8]"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-semibold text-[#0F172A]">
                <span>Spring Graceful Phase</span>
                <span className="font-mono text-[#0F766E]">{springGraceSec}s</span>
              </div>
              <input
                type="range"
                min={5}
                max={60}
                value={springGraceSec}
                onChange={(e) => setSpringGraceSec(Number(e.target.value))}
                className="w-full accent-[#0F766E]"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-semibold text-[#0F172A]">
                <span>业务线程池 awaitTermination</span>
                <span className="font-mono text-[#B45309]">{poolAwaitSec}s</span>
              </div>
              <input
                type="range"
                min={0}
                max={40}
                value={poolAwaitSec}
                onChange={(e) => setPoolAwaitSec(Number(e.target.value))}
                className="w-full accent-[#B45309]"
              />
            </label>

            <label className="space-y-1.5 text-xs">
              <div className="flex justify-between font-semibold text-[#0F172A]">
                <span>terminationGracePeriod</span>
                <span className="font-mono text-[#0F172A]">{gracePeriodSec}s</span>
              </div>
              <input
                type="range"
                min={20}
                max={120}
                value={gracePeriodSec}
                onChange={(e) => setGracePeriodSec(Number(e.target.value))}
                className="w-full accent-[#0F172A]"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-[11px] font-mono text-[#64748B]">
              <span>串行总需求：{serialTotalSec}s</span>
              <span>Pod 宽限期上限：{gracePeriodSec}s</span>
            </div>
            <div className="h-8 rounded-md bg-[#F1F5F9] border border-[#E2E6EC] overflow-hidden flex">
              <div
                style={{ width: `${(preStopSec / Math.max(serialTotalSec, gracePeriodSec)) * 100}%` }}
                className="bg-[#1D4ED8] text-white text-[10px] font-mono flex items-center justify-center whitespace-nowrap overflow-hidden"
                title={`preStop ${preStopSec}s`}
              >
                preStop {preStopSec}s
              </div>
              <div
                style={{ width: `${(springGraceSec / Math.max(serialTotalSec, gracePeriodSec)) * 100}%` }}
                className="bg-[#0F766E] text-white text-[10px] font-mono flex items-center justify-center whitespace-nowrap overflow-hidden"
                title={`Spring ${springGraceSec}s`}
              >
                Spring {springGraceSec}s
              </div>
              {poolAwaitSec > 0 && (
                <div
                  style={{ width: `${(poolAwaitSec / Math.max(serialTotalSec, gracePeriodSec)) * 100}%` }}
                  className="bg-[#B45309] text-white text-[10px] font-mono flex items-center justify-center whitespace-nowrap overflow-hidden"
                  title={`Pool ${poolAwaitSec}s`}
                >
                  Pool {poolAwaitSec}s
                </div>
              )}
            </div>
            <div
              className={`p-3 rounded-md border text-xs leading-relaxed ${
                willSigkill
                  ? 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
                  : 'border-[#99F6E4] bg-[#F0FDFA] text-[#115E59]'
              }`}
            >
              {willSigkill
                ? `当前配置存在强杀风险：建议将 terminationGracePeriodSeconds 调至至少 ${serialTotalSec + 10}s（留出 10s JVM 退出与镜像文件系统同步缓冲），并避免 @Scheduled 与消费线程跳过 SmartLifecycle / DisposableBean 的 awaitTermination 收尾。`
                : `时间预算闭合：在最坏情况下仍保留 ${bufferSec}s 缓冲余量。建议额外确保容器 CMD 使用 exec 或 JSON array 形式，避免 /bin/sh 吞掉 SIGTERM。`}
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: ConfigMap Hot Reload 3 Traps */}
      <section id="k8sspring-config" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <RefreshCw className="w-4 h-4 text-[#0F766E]" />
            <h2 className="text-base font-bold text-[#0F172A]">3. ConfigMap 热更新三大经典陷阱自检</h2>
          </div>
          <span className="text-[11px] font-mono text-[#64748B]">
            已勾选模拟缺陷：{activeTrapCount} / {CONFIG_TRAPS.length}
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div className="p-3.5 rounded-md border border-[#BFDBFE] bg-[#EFF6FF] text-xs text-[#1E3A8A] leading-relaxed">
            <strong>经验判据：</strong>如果配置变更频率低于「每周一次」，优先采用
            <strong>修改 ConfigMap → 触发受控滚动重启</strong>（如 Reloader 或 GitOps hash 注解），
            比在业务代码里维护复杂的动态热刷新更可控、更易回滚。
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
            {CONFIG_TRAPS.map((trap) => {
              const broken = Boolean(enabledTraps[trap.id]);
              return (
                <div
                  key={trap.id}
                  className={`p-4 rounded-lg border space-y-2.5 transition-colors ${
                    broken ? 'border-[#FECACA] bg-[#FEF2F2]/60' : 'border-[#E2E6EC] bg-white'
                  }`}
                >
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={broken}
                      onChange={() => toggleTrap(trap.id)}
                      className="mt-0.5 accent-[#B91C1C]"
                    />
                    <span className="text-xs font-bold text-[#0F172A] leading-snug">{trap.title}</span>
                  </label>
                  <div className="text-[11px] text-[#B91C1C] leading-relaxed">
                    <strong>现象：</strong>{trap.symptom}
                  </div>
                  <div className="text-[11px] text-[#475569] leading-relaxed">
                    <strong>根因：</strong>{trap.cause}
                  </div>
                  <div className="text-[11px] text-[#0F766E] leading-relaxed pt-1 border-t border-[#E2E6EC]">
                    <strong>修复：</strong>{trap.fix}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Section 4: Semantic Split & Baseline */}
      <section id="k8sspring-align" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#1D4ED8]" />
            <h2 className="text-base font-bold text-[#0F172A]">4. Kubernetes 与 Spring Cloud 语义分工与安全基线</h2>
          </div>
          <span className="text-[11px] font-mono text-[#64748B] inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#0F766E]" />
            runAsNonRoot: true
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          <div className="overflow-x-auto subtle-scroll border border-[#E2E6EC] rounded-md">
            <table className="w-full text-left text-xs min-w-[760px]">
              <thead className="bg-[#F8FAFC] border-b border-[#E2E6EC] text-[#475569]">
                <tr>
                  <th className="py-2.5 px-4 font-semibold">关注点</th>
                  <th className="py-2.5 px-4 font-semibold">Kubernetes 原生层</th>
                  <th className="py-2.5 px-4 font-semibold">Spring Cloud 应用层</th>
                  <th className="py-2.5 px-4 font-semibold">通用对齐建议</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC]">
                {ALIGN_ROWS.map((row) => (
                  <tr key={row.concern} className="align-top hover:bg-[#F8FAFC]/60">
                    <td className="py-3 px-4 font-semibold text-[#0F172A] whitespace-nowrap">{row.concern}</td>
                    <td className="py-3 px-4 text-[#334155] leading-relaxed">{row.k8s}</td>
                    <td className="py-3 px-4 text-[#334155] leading-relaxed">{row.spring}</td>
                    <td className="py-3 px-4 text-[#0F766E] leading-relaxed">{row.rule}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <CodeSnippet
            title="生产 Pod 最小安全与高可用基线片段"
            lang="YAML"
            code={`securityContext:
  runAsNonRoot: true
  runAsUser: 10001
  fsGroup: 10001
  seccompProfile:
    type: RuntimeDefault
topologySpreadConstraints:
  - maxSkew: 1
    topologyKey: kubernetes.io/hostname
    whenUnsatisfiable: DoNotSchedule
    labelSelector:
      matchLabels:
        app: order-service
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: order-service-pdb
spec:
  minAvailable: "50%"
  selector:
    matchLabels:
      app: order-service`}
            note="配套基础设施建议：需要 NetworkPolicy 隔离时选择 Calico 或 Cilium（Flannel 不支持策略）；数据库/有状态卷使用 reclaimPolicy: Retain 与 volumeBindingMode: WaitForFirstConsumer 避免跨可用区锁死。"
          />

          <div className="flex flex-wrap items-center gap-2 text-xs text-[#475569]">
            <GitBranch className="w-3.5 h-3.5 text-[#1D4ED8]" />
            <span>
              渐进式交付推荐配合 <strong>GitOps（Argo CD）+ Argo Rollouts</strong>，将金丝雀流量切换与 Prometheus 错误率/P99 指标回滚门禁固化在仓库中。
            </span>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '都已经用了 Kubernetes Service，还需要保留 Nacos 做服务发现吗？',
            intent: '考察避免双套治理组件叠加的架构取舍',
            answer:
              '单集群纯 HTTP/gRPC 服务通常优先只用 K8s Service + EndpointSlice，减少运维组件与状态不一致面。只有在跨 K8s 集群互调、混合部署（虚拟机 + 容器）或强依赖自定义权重/元数据灰度路由时，才建议保留 Nacos 注册中心，并明确禁用冗余心跳探测。',
          },
          {
            q: '为什么设置了 Spring graceful shutdown，滚动发布时定时任务或异步邮件还是经常被中断？',
            intent: '考察三层串行停机边界',
            answer:
              'Spring Boot 的 server.shutdown=graceful 主要托管嵌入式 Web 容器的在途 HTTP 请求，并不会自动等待自定义 ThreadPoolExecutor 或后台 @Scheduled 任务无限期跑完。必须通过 ThreadPoolTaskExecutor.setWaitForTasksToCompleteOnShutdown(true) 并配合足够长的 terminationGracePeriodSeconds 才能闭环。',
          },
          {
            q: 'ConfigMap 热更新和修改 Hash 触发滚动重启，生产怎么选？',
            intent: '考察稳定性与工程复杂度权衡',
            answer:
              '高频开关（如动态降级阈值、限流比例）适合热更新或配置中心动态推送；涉及连接池、线程池、证书或启动参数的低频配置，修改 ConfigMap 后触发受控滚动重启（利用不可变快照 + Pod 渐进替换）反而更安全，避免部分节点生效、部分节点半更新。',
          },
        ]}
      />
    </div>
  );
}
