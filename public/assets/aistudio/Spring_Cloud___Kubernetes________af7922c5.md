# Spring Cloud 上 Kubernetes 生产落地教程

## 从高频词到深水区：一套可交付的知识体系

---

## 阅读指南

本教程按**认知递进**组织，共六层。每一层都建立在前一层之上，建议顺序阅读，不要跳层。

| 层级   | 主题           | 回答的问题                   | 读者预期产出               |
| ------ | -------------- | ---------------------------- | -------------------------- |
| 第一层 | K8s 语言体系   | K8s 有哪些核心概念？         | 能看懂集群里发生了什么     |
| 第二层 | 高可用的本质   | 为什么"扔上去"不等于高可用？ | 能识别高可用的真实缺口     |
| 第三层 | 生产级落地方案 | 业内公认的架构分工是什么？   | 能做出选型决策             |
| 第四层 | 可交付场景     | 真实项目怎么拆解交付？       | 能排期、能验收、能回退     |
| 第五层 | 公开案例拆解   | 别人踩过的坑长什么样？       | 能复用配置与验收口径       |
| 第六层 | 深水区         | 哪些错配会绕过前面所有配置？ | 能排查"配置都对但故障仍在" |

**贯穿全教程的一条主线**：K8s 提供的是**基础设施语义**（调度、探针、端点、生命周期），Spring Cloud 提供的是**应用语义**（注册、配置、熔断、降级）。生产故障的绝大多数根源，是这两套语义**没有对齐**。每一层都在回答"如何对齐"。

---

# 第一层：K8s 语言体系——先能看懂集群在做什么

## 1.1 为什么先学词汇

K8s 的高频词不是名词表，而是**运行机制的入口**。不理解 apiserver 是唯一入口，就无法理解为什么 RBAC 和 Admission 能拦截一切；不理解 etcd 是唯一真相来源，就无法理解为什么控制面必须跨 AZ 冗余。词汇是后面所有决策的语言基础。

## 1.2 控制平面与节点组件（架构层）

| 组件                        | 职责                                 | 生产关键点                           |
| --------------------------- | ------------------------------------ | ------------------------------------ |
| **kube-apiserver**          | 集群唯一入口，所有请求经此           | 无状态，可水平扩展，前置 LB          |
| **etcd**                    | 集群状态唯一真相来源                 | 必须 3 或 5 节点 Raft，SSD，定期备份 |
| **kube-scheduler**          | 决定 Pod 调度到哪个节点              | 通过 leader-election 选主            |
| **kube-controller-manager** | 运行控制器，使实际状态收敛到期望状态 | 通过 leader-election 选主            |
| **kubelet**                 | 节点上的"代理人"，管理 Pod 生命周期  | 探针由它执行                         |
| **kube-proxy**              | 维护 Service 网络规则                | 高并发优先 IPVS 模式                 |
| **容器运行时**              | 实际运行容器                         | 优先 containerd，与 CRI 对齐         |

**记忆锚点**：apiserver 是门，etcd 是账本，scheduler 是调度员，controller-manager 是纠偏器，kubelet 是节点管家，kube-proxy 是网络规则维护者。

## 1.3 核心资源对象（编排层）

**工作负载**：
- **Pod**：最小调度单元，生命周期短暂，可随时被重建——这是后面所有高可用设计的出发点。
- **Deployment**：管理无状态 Pod 的副本与滚动升级。
- **StatefulSet**：为有状态服务提供稳定网络标识与存储，Pod 启停有序。
- **DaemonSet**：每节点运行一个 Pod，用于日志采集、监控 Agent、CNI 插件。
- **Job / CronJob**：批处理任务。

**网络与入口**：
- **Service**：四种类型——ClusterIP（集群内默认）、NodePort（临时对外）、LoadBalancer（云上对接 LB）、ExternalName（DNS 别名）。
- **Ingress**：七层入口规则，常用 Controller 为 NGINX、Traefik、HAProxy。

**配置与存储**：
- **ConfigMap / Secret**：非敏感与敏感配置，实现配置与镜像解耦。
- **PV / PVC**：存储与 Pod 解耦的抽象。
- **StorageClass**：动态供给模板。
- **CSI**：容器存储接口。

**运维与治理**：
- **Liveness / Readiness / Startup Probe**：存活、就绪、启动探针。
- **requests / limits**：资源申请与上限。
- **亲和性 / 反亲和性 / TopologySpreadConstraints**：调度约束，用于打散副本。
- **RBAC**：Role / ClusterRole 与 Binding，最小权限控制。
- **Admission Controller**：准入控制，在创建阶段拦截危险配置。
- **PDB（PodDisruptionBudget）**：自愿中断时的最小可用保障。

## 1.4 网络、存储与运维高频词

**网络侧**：CNI（网络插件接口）、CIDR（Pod/Service 网段规划）、NetworkPolicy（Pod 间流量隔离）。

**存储侧**：PV/PVC、StorageClass、CSI。

**运维侧**：HPA（水平自动伸缩）、VPA（垂直自动伸缩）、ResourceQuota（命名空间资源配额）、LimitRange（默认资源约束）。

## 1.5 第一层小结

这一层只要求"能看懂"。**关键认知**：Pod 是短暂的，Service 是稳定的，etcd 是唯一的真相，探针是 K8s 感知应用状态的唯一手段。下一层将说明：正因为 Pod 短暂，Spring Cloud 的传统假设在 K8s 上会失效。

---

# 第二层：高可用的本质——为什么"扔上去"不等于高可用

## 2.1 核心命题

**高可用不是部署动作自动带来的属性，而是由探针、优雅停机、反亲和性、职责边界划分等一整套配置与架构决策共同保障的结果。**

K8s 默认机制与 Spring Cloud 运行习惯之间存在结构性摩擦。弹性伸缩导致实例频繁创建和销毁，Spring Cloud 默认的服务注册与发现机制对此"并没有那么简单"，如果缺少完备方案就直接用于生产，很容易踩坑。

## 2.2 四个结构性缺口

### 缺口一：启动探针缺失导致"误杀"

Spring Cloud 服务启动通常较慢。如果没有配置 `startupProbe`，`livenessProbe` 会在应用尚未就绪时将其判定为故障并重启，形成"启动—被杀—再启动"的死循环。

**这是生产中最常见的低级故障之一。**

### 缺口二：优雅停机未配置导致请求截断

K8s 停止 Pod 时，先将其从 Service 端点摘除，再发送 SIGTERM。如果应用没有配置 `server.shutdown: graceful` 和 `preStop` 钩子，正在处理的请求会被直接切断，用户看到的是 502 或数据写入中断。

**关键时序**：Endpoint 摘除同步到 kube-proxy 和上游缓存需要 10–15 秒，而 SIGTERM 是立即发送的。`preStop sleep` 的作用就是填平这个时间差。

### 缺口三：反亲和性缺失导致"假高可用"

多个副本如果被调度到同一节点甚至同一可用区，该节点宕机时所有副本同时失效，副本数再多也形同虚设。

**反亲和性是高可用的"生死线"。**

### 缺口四：注册中心与 K8s 服务发现"双轨冲突"

如果保留 Eureka/Nacos 且未正确处理与 K8s Service 的关系，会出现"Pod 在 K8s 中健康但注册中心摘除不及时"或"注册中心已有实例但 K8s 尚未就绪"的状态不一致窗口，流量被导向不可用实例。

## 2.3 高可用的故障域模型

理解高可用，本质是理解**故障域**以及每一层用什么手段覆盖它：

| 故障域         | 覆盖手段                      |
| -------------- | ----------------------------- |
| 进程崩溃       | livenessProbe + 重启策略      |
| 节点宕机       | 反亲和性 / 拓扑打散 + 多副本  |
| 可用区故障     | 跨 AZ 调度 + PDB + 容量预留   |
| 发布/缩容中断  | preStop + 优雅停机 + 滚动策略 |
| 下游抖动       | 超时 + 熔断 + 降级（应用层）  |
| 配置错误       | 准入控制 + GitOps 审计 + 回滚 |
| 注册状态不一致 | 明确服务发现职责边界          |

**核心认知**：每一个故障域都必须被显式设计过。缺一项，高可用就有一个对应的缺口。

## 2.4 第二层小结

这一层回答了"为什么"。**关键认知**：K8s 的默认行为是"假设应用是理想的无状态进程"，而 Spring Cloud 应用有启动慢、有状态连接、有注册中心依赖等现实特征。高可用改造的本质，就是**把应用的真实行为告诉 K8s**——通过探针、生命周期钩子、调度约束和职责划分。

---

# 第三层：生产级落地方案——业内公认的架构分工

## 3.1 核心原则

**让 K8s 做基础设施层擅长的事，让 Spring Cloud 做业务语义层擅长的事**，而不是试图用一方完全替代另一方。

分工的判断依据是：**这件事 K8s 理解吗？** K8s 理解副本数、资源、端点、调度，但不理解"什么降级对业务是可接受的"。前者交给 K8s，后者留在应用层。

## 3.2 六个维度的分工决策

### 维度一：服务发现——K8s Service 优先，跨集群才保留注册中心

- **纯 K8s 单集群**：K8s Service + CoreDNS 已提供稳定 DNS 名称和负载均衡，Eureka/Nacos 的服务发现层变成冗余，可以退场。
- **跨集群、跨机房、混合云**：保留 Nacos/Eureka 作为应用层注册中心。
- **渐进迁移**：先在 K8s 中部署 Nacos 集群，让服务逐步切换，不要一刀切。

**分水岭**：是否跨集群。

### 维度二：配置管理——按"变更频率与责任归属"分层

- **基础设施配置**（数据库地址、MQ 地址）：随环境变化且与部署拓扑强相关 → **K8s ConfigMap/Secret**。
- **业务配置**（功能开关、限流阈值、降级规则）：频繁变更且需要版本追溯 → **Nacos**。

两者不是替代关系，而是分工。

### 维度三：弹性与韧性——K8s 管副本，应用层管语义

- **K8s HPA**：资源级弹性，CPU/内存驱动扩缩 Pod 数量。
- **Resilience4j / Sentinel**：业务语义级弹性——下游变慢时是快速失败还是返回缓存降级，这种决策 K8s 无法替代。

两者叠加，才是完整的弹性体系。

### 维度四：网关——双层结构

- **外层 K8s Ingress**：TLS 终止、域名路由、全局限流。
- **内层 Spring Cloud Gateway**：业务路由、认证鉴权、请求转换。

既利用 K8s 的高性能入口，又保留 Spring Cloud 在业务逻辑层的灵活性。

### 维度五：可观测性——三支柱 + OpenTelemetry

- **指标**：Prometheus（pull 模型，事实标准）。
- **日志**：Loki（成本低，与 Grafana 生态集成）。
- **链路**：Tempo 或 Jaeger。
- **统一采集标准**：OpenTelemetry，避免被单一后端锁定。

**务实原则**：日志必须结构化（JSON），且每行携带 Trace ID，否则链路与日志无法有效关联。

### 维度六：安全——逐层收紧

- **RBAC**：最小权限，按命名空间划分权限域。
- **NetworkPolicy**：默认拒绝、按需放行（需 CNI 支持）。
- **准入控制器**：拦截特权容器、危险挂载。
- **镜像**：私有仓库 + 漏洞扫描，高危 CVE 不得进入生产。

## 3.3 两个配套的基础设施选型

### CNI 选型：决定网络性能与策略能力上限

| 方案       | 适用场景                        | 关键约束               |
| ---------- | ------------------------------- | ---------------------- |
| Flannel    | 测试、轻量场景                  | 缺乏原生 NetworkPolicy |
| **Calico** | 生产最常用，BGP 模式可 Pod 直连 | 网络策略成熟           |
| **Cilium** | 性能、可观测性、策略粒度最优    | 需要 eBPF 认知门槛     |

**关键约束**：CNI 插件创建后通常无法切换，必须在集群初始化阶段做出正确选择。CIDR 规划需提前完成，Pod/Service/Node 三段地址不能重叠。

### 存储：有状态应用的"活下来"比"跑得快"更重要

- 网络块存储（Ceph RBD 或云盘 CSI）是数据库等有状态负载的主流选择。
- 自建 Ceph 可用 **Rook Operator** 自动化部署管理，Ceph-CSI 负责动态供给。
- **生产关键配置**：StorageClass 的 `reclaimPolicy` 对有状态数据应设为 `Retain`（而非 Delete）；`volumeBindingMode` 设为 `WaitForFirstConsumer`，避免 Pod 调度后才发现存储不在同一 AZ。

## 3.4 发布与交付：GitOps 正在成为生产标准

传统 `kubectl apply` 手工发布难以审计和回滚。**GitOps 将 Git 仓库作为期望状态的唯一来源**，Argo CD 或 Flux 持续同步集群状态。

**生产流水线的合理分层**：CI 负责构建镜像并推入仓库，CD 层通过 GitOps 将制品"晋级"到测试/预发/生产环境，发布操作有审批、有记录、可回溯。

## 3.5 最小可行方案与完整方案

**全量单集群、无跨集群需求的最小可行方案**：
K8s Service 做服务发现 + ConfigMap 管基础设施配置 + Nacos 保留动态配置 + HPA + Resilience4j + 三类探针 + 优雅停机 + 反亲和性。Eureka 可逐步退场，Nacos 的配置中心和 Sentinel 的熔断能力仍有不可替代的价值。

**存在跨集群、混合云或统一多环境治理需求**：
保留 Nacos/Eureka 作为应用层注册中心，K8s Service 作为集群内通信基础，两者共存而非互斥。

## 3.6 第三层小结

这一层回答了"选什么、放弃什么"。**关键认知**：选型的最终依据始终是**团队运维能力、业务连续性要求与合规边界三者的交集**，而不是组件本身的优劣。托管或自建、Calico 或 Cilium、是否引入 Istio，都不是绝对的"最佳"，而是在给定约束下的取舍。

---

# 第四层：可交付场景——真实项目怎么拆解交付

> **本层的使用方式**：每个场景按"背景—拓扑—关键落地点—交付物—验收指标—风险"展开，可直接用于排期与验收。

## 场景一：Spring Cloud 订单中心迁入单 K8s 集群（3 AZ），保留 Nacos 配置中心

**背景**：订单中心由 Gateway、Auth、Order、Inventory、Query 等服务组成，原跑在虚机 + Eureka + Nacos。目标是迁入生产 K8s 集群，要求滚动发布不中断、节点故障不整体不可用。

**拓扑**：
- K8s：3 Master + 6 Worker，跨 3 个可用区；CNI 用 Calico；Ingress 用 NGINX；GitOps 用 Argo CD。
- 服务发现：集群内服务间调用改为 K8s Service DNS，Eureka 退场；Nacos 仅保留配置中心，3 节点部署。
- 数据层：MySQL 用云 RDS 主备，Redis 主从，不放进 K8s。
- 网关：外层 Ingress 做 TLS/域名，内层 Spring Cloud Gateway 做鉴权与业务路由。

**关键落地点**：
- 每个 Deployment 配 `startupProbe`（给 Spring Boot 60–120s 启动窗口）、`readinessProbe`、`livenessProbe`；`server.shutdown=graceful` + `preStop sleep 10–15s` + `terminationGracePeriodSeconds: 60`。
- 副本数 ≥3，`podAntiAffinity` 按 `kubernetes.io/hostname` 强制打散，按 `topology.kubernetes.io/zone` 尽量打散；配 `PodDisruptionBudget minAvailable: 2`。
- Feign/RestTemplate 调用改为 Service 名；关闭 Eureka 客户端；Nacos 配置命名空间按环境隔离。
- 配 `requests/limits`、HPA（CPU 70%）、NetworkPolicy（只放行网关和必要下游）、Sentinel/Resilience4j 超时与降级。
- 可观测：Actuator + Micrometer → Prometheus；日志 JSON + Trace ID → Loki；链路 → Tempo/OTel。

**交付物**：Helm/Kustomize Chart、Argo CD Application、CI 流水线、探针与优雅停机模板、反亲和/PDB/HPA/NetworkPolicy 清单、Grafana 看板与告警规则、发布与回滚 Runbook、故障演练报告。

**验收指标**：
- 滚动发布期间业务 5xx 为 0；缩容时无请求截断。
- `kubectl drain` 一个 Worker，订单服务可用副本 ≥2，接口成功率不下降。
- 杀掉一个可用区节点，服务不整体不可用。
- 下游超时注入后，熔断/降级在约定阈值内生效。
- HPA 在压测下 3 分钟内完成扩容。

**风险**：副本数只有 2 时，跨 AZ 强制反亲和会导致容量不足 Pending；跨 AZ 用 preferred，主机级用 required 更稳。

---

## 场景二：跨区域双集群容灾，只对无状态读服务多活

**背景**：要求单区域机房级故障时，查询类服务可切换，写服务允许短时降级。

**拓扑**：
- 区域 A/B 各一套 K8s 集群，各自部署 Gateway、Query、Order 等服务。
- 集群内仍用 K8s Service；跨集群保留 Nacos 作为应用层注册中心，或每区域独立 Nacos + 全局网关路由，避免跨区注册中心强依赖。
- 全局流量用 DNS/GSLB 或全局网关切换；数据层 RDS 跨区复制，写服务主备，读服务本地只读副本。
- 配置用 GitOps 分集群 overlay，Nacos 配置按区域隔离。

**关键落地点**：
- 只承诺"无状态读服务多活"，写服务和支付链路明确 RTO/RPO，不做虚假全局多活。
- 双集群 GitOps 仓库，Argo CD 分别同步；镜像与配置版本一致。
- 跨区调用设置超时、重试上限、熔断；避免跨区重试风暴。
- 定期做区域切换演练：DNS 切换、网关切流、只读副本提升、回切。

**交付物**：双集群部署清单、Nacos 部署与同步方案、全局流量切换 Runbook、数据复制与备份恢复方案、切换演练报告、RTO/RPO 验收表。

**验收指标**：
- 模拟区域 A 故障，查询服务在约定 RTO 内由区域 B 承接。
- 写服务降级策略明确，不出现双写冲突。
- 切换与回切各完成一次演练，告警与日志可追溯。

**风险**：跨区 Nacos 和数据库复制是难点；如果数据层不能多活，应用层多活只能解决"读"和"入口"，不能承诺整体零丢失。

---

## 场景三：高频发布团队的灰度发布与自动回滚

**背景**：订单服务每周多次发布，要求按用户/流量灰度，指标异常自动回滚。

**拓扑**：单 K8s 集群 + Argo Rollouts + Spring Cloud Gateway + Prometheus。Ingress 稳定入口，Gateway 按 header/cookie 做灰度路由；Rollouts 控制 5%→25%→100%。

**关键落地点**：
- Argo Rollouts 金丝雀，分析模板接 Prometheus 错误率、P99、业务成功率。
- Gateway 灰度规则与 Rollouts 流量权重联动；灰度期间新旧版本并存，反亲和与 PDB 仍生效。
- 数据库变更必须向前兼容，灰度版本不破坏旧版本读写。
- 回滚一键触发，镜像与配置版本可追溯。

**交付物**：Rollout 清单、分析模板、Gateway 灰度规则、发布审批流、回滚 Runbook、发布看板。

**验收指标**：灰度 5% 阶段错误率超阈值自动回滚；回滚 5 分钟内完成；灰度期间无全量故障；发布记录可审计。

**风险**：Spring Cloud Gateway 自建灰度路由需要维护元数据；不想自研就用 Istio/Linkerd，但团队要承担网格复杂度。

## 4.4 第四层小结

**"可交付"的核心不是组件堆叠，而是每个场景都有：部署清单、配置模板、监控告警、演练报告、回退方案和验收指标。** 没有验收和演练的高可用，只是配置看起来像高可用。

---

# 第五层：公开案例拆解——别人踩过的坑长什么样

## 案例一：华为云 CCE 零停机高可用基座

**问题**：滚动更新或缩容时出现 5xx，副本看似够多，节点故障时却整体不可用。

**逐步落地**：

**第一步：副本拓扑打散**。用 `topologySpreadConstraints` 约束同一应用跨 zone 分布，`maxSkew: 1`、`whenUnsatisfiable: ScheduleAnyway`，避免硬反亲和导致容量不足 Pending。

**第二步：三类探针分权**。`startupProbe` 保护启动阶段，与 `livenessProbe` 解耦；`readinessProbe` 决定是否接入流量；`livenessProbe` 只检本进程死锁，**绝不在存活探针里检查 RDS/Redis**，否则下游短暂抖动会触发全集群级联重启。

**第三步：优雅停机链路对齐**。`preStop` 先 sleep 让 kube-proxy 和上游 LB 摘流，再发 SIGTERM；应用层 `server.shutdown=graceful`；`terminationGracePeriodSeconds` 给足窗口。

关键配置片段：
```yaml
startupProbe:
  httpGet: { path: /actuator/health/liveness, port: 8080 }
  failureThreshold: 30
  periodSeconds: 10
livenessProbe:
  httpGet: { path: /actuator/health/liveness, port: 8080 }
  periodSeconds: 20
readinessProbe:
  httpGet: { path: /actuator/health/readiness, port: 8080 }
  initialDelaySeconds: 10
  periodSeconds: 5
lifecycle:
  preStop:
    exec: { command: ["/bin/sh","-c","sleep 5"] }
terminationGracePeriodSeconds: 30
```

**验收**：`kubectl drain` 一个节点，可用副本始终 ≥2；滚动更新期间 5xx 为 0。

---

## 案例二：火山引擎 EKS 故障复盘——反亲和缺失 + preStop 时序错配

**问题**：一次 15 秒业务中断，四层配置共同失效：两个网关副本落在同一节点；ASG 缩容选中了核心网关节点；Endpoint 摘除同步到 kube-proxy 和上游缓存需要 10–15 秒，但 preStop 未 sleep，SIGTERM 直接关进程。

**逐步落地**：

**第一步：反亲和强制打散**。对网关、核心无状态服务配置 `requiredDuringSchedulingIgnoredDuringExecution` 的 `podAntiAffinity`，`topologyKey: kubernetes.io/hostname`。

**第二步：preStop 留足摘流窗口**。先让 readiness 返回失败触发快速摘流，再 `sleep 15`，这个时间必须大于"kube-proxy 规则同步 + 上游客户端缓存刷新"的最大延迟。

**第三步：开启 Spring Boot 优雅停机**。`server.shutdown=graceful` + `spring.lifecycle.timeout-per-shutdown-phase=20s`。

**第四步：修正 PDB 与缩容策略**。PDB 保持 `minAvailable: 1`；缩容策略用 `least-waste` 优先缩容空节点。

**验收**：模拟节点缩容，网关无 503；`kubectl get endpoints` 确认旧 Pod 在 `preStop` 结束前已摘除。

**风险**：`preStop sleep` 过长拖慢发布，过短摘流不彻底；需根据集群规模和上游 LB 刷新延迟实测确定。

---

## 案例三：腾讯云配置分工实战——Nacos 与 ConfigMap/Secret 的"四层身份"验收法

**问题**：Pod 正常、Nacos 实例健康、配置也能看到，但没人说得清某个值到底从哪来、何时更新。

**核心认知**：K8s Namespace 管部署作用域，Nacos 发现 namespace 管服务注册，Nacos 配置 namespace/Group/DataId 管业务配置，三者**独立作用域，同名不会自动关联**。

**逐步落地**：

**第一步：建立名称映射清单**。把 Deployment 名、应用注册名、Nacos 发现 namespace、配置 DataId、Pod IP 的对应关系写成交付物，不把 Pod IP 写死进其他服务配置。

**第二步：按"敏感性 + 责任人 + 更新方式"划分归属**。数据库地址进 ConfigMap/Secret；功能开关、限流阈值进 Nacos。

**第三步：分别验收四条链路**。启动输入（环境变量/Secret 挂载）→ 配置导入（DataId 是否正确）→ 注册发现（Nacos 实例健康且服务名匹配）→ 更新生命周期（修改后运行中的服务是否重新读取）。每条链路有独立检查点和失败判据。

**验收**：任取一个配置值，能在 30 秒内回答"来自哪个资源、哪个 namespace、哪个 DataId、何时生效"。

---

## 案例四：GitHub PetClinic——IaC + GitOps + HPA + Karpenter 的端到端平台

**问题**：需要一套可复制、可销毁的 Spring Cloud on EKS 参考实现。

**拓扑**：Terraform 管 VPC（2 AZ）、EKS、ECR、IAM；`scripts/addons.sh` 按依赖顺序安装 AWS Load Balancer Controller、metrics-server、Karpenter、Argo CD。CI 用 GitHub Actions OIDC 推镜像到 ECR 并更新 Helm chart 镜像 tag；Argo CD 从 Git 同步到集群。应用层：ALB Ingress → api-gateway → 各微服务，HPA 扩 Pod，Karpenter 扩节点，Zipkin 链路，Prometheus + Grafana 指标。

**逐步落地**：

**第一步：基础设施即代码**。VPC 跨 2 AZ，EKS 托管节点组 + IRSA，ECR 每服务一仓库并开启推送扫描。

**第二步：GitOps 交付闭环**。CI 只做"构建镜像 + 更新 Git 中的镜像 tag"，不直接操作集群；Argo CD 负责同步，发布记录即 Git commit 历史。

**第三步：双层弹性**。HPA 根据 CPU/内存扩 Pod；Karpenter 根据 Pod pending 扩节点，解决"Pod 想扩但节点没资源"的问题。

**第四步：可观测性接入**。应用暴露 Micrometer 指标到 Prometheus，Grafana 看板；链路到 Zipkin。

**验收**：`git revert` 一个镜像 tag commit，Argo CD 自动回滚；压测下 HPA 扩 Pod、Karpenter 补节点；集群可 `terraform destroy` 后重建。

**风险**：Karpenter 与 EKS 版本和 IAM 权限耦合；GitOps 仓库权限即生产权限，必须开启分支保护和审批。

---

## 案例五：Spring Boot 3 + Argo Rollouts 自动化灰度

**问题**：很多团队把灰度理解成"按比例切流量"，但没有版本维度的指标拆分和自动回滚，出问题时只能全量回滚。

**核心认知**：把灰度拆成**控制面、数据面、观测面**三个平面。

**逐步落地**：

**第一步：Rollout 替代 Deployment**。`strategy.canary.steps` 定义 `setWeight → pause → analysis`，`autoPromotionEnabled: false`。

**第二步：AnalysisTemplate 接 Prometheus**。定义错误率阈值（如 5xx rate < 0.5%）和 P99 阈值，AnalysisRun 失败时 Argo 自动把权重调回 0 并回滚。

**第三步：网关层灰度联动**。Spring Cloud Gateway 按 header/cookie 做用户级灰度，与 Rollouts 流量权重协同；数据库变更必须向前兼容。

**第四步：可观测性按版本打标**。指标、日志、链路都带 `version` 标签，否则无法判断"是新版本坏了还是整体抖动"。

**验收**：注入 5xx 或延迟劣化，AnalysisRun 在约定窗口内失败，自动回滚在分钟级完成；回滚后旧版本可正常读写。

**风险**：Argo Rollouts 与 Gateway 的双层灰度需要维护两套规则，容易不一致。

---

## 案例六：Spring Cloud 迁移 Istio——用基础设施承接服务治理

**问题**：团队决定废弃 Eureka/Ribbon/Hystrix，把服务发现、负载均衡、熔断、mTLS 下沉到基础设施。

**逐步落地**：

**第一步：关闭应用层服务发现**。`eureka.client.register-with-eureka=false`、`fetch-registry=false`，废弃 Eureka Server；服务间调用改为 K8s Service DNS 或 Istio 服务发现。

**第二步：按能力表逐项替换**。服务发现、负载均衡 → Istio/K8s；熔断、超时、重试 → Istio DestinationRule/VirtualService；Hystrix Dashboard 的指标由 Istio 遥测承接。不需要改业务代码，只需调整 `application.yml` 和部署清单。

**第三步：配置与业务降级不强行下沉**。Nacos 配置中心和 Sentinel 的业务降级规则如果涉及业务语义，不强行迁入 Istio；Istio 管"通信层韧性"，Sentinel/Resilience4j 管"业务可接受的降级"。

**第四步：渐进切流**。从边缘服务开始注入 Sidecar，用 VirtualService 逐步把流量从旧调用路径切到网格路径。

**验收**：关闭 Eureka 后服务间调用正常；Istio 层面配置的超时/熔断在故障注入时生效；Sidecar 资源开销在可接受范围内；回滚路径明确。

**风险**：Sidecar 带来额外延迟和资源开销，JVM 应用需同时调优堆外内存，否则容器内存限制下容易 OOMKilled；Istio 控制面本身成为新的高可用关注点。

## 5.7 第五层小结

**这些案例的共同点不是"用了某个组件"，而是每个环节都有可检查的配置、可量化的验收、可执行的回退。** 缺少验收和回退的"最佳实践"，在真实故障面前只是看起来像高可用。

---

# 第六层：深水区——运行时错配与隐蔽陷阱

> **本层的特征**：前面所有配置都"看起来正确"，但故障仍然发生。原因是 Spring Cloud 应用运行时行为与 K8s 基础设施语义之间的错配，会绕过探针、反亲和、优雅停机等所有保护。

## 6.1 JVM 内存：堆不是容器的全部，`MaxRAMPercentage` 设高了会"假死"

**现象**：K8s 显示 Pod OOMKilled，但 JVM 堆监控一切正常。

**根因**：JVM 堆之外还有元空间、线程栈、直接内存和 JIT 缓存，这些同样计入容器 `limits.memory`。`MaxRAMPercentage` 设到 80% 甚至 90%，堆外内存稍有波动就触发 cgroup OOMKill（Exit Code 137），表现为 Pod 频繁重启但堆日志无异常。

**生产基线**：
- `-XX:MaxRAMPercentage` 不应超过 **60%–70%**。2Gi 容器推荐从 **55%** 起步。
- 用 `MaxRAMPercentage` 而非 `-Xmx`，调整 `limits.memory` 时无需重建镜像。
- `/dev/shm` 默认只有 64Mi，使用 Netty 或某些本地缓存框架时需显式挂载 `emptyDir` 的 `medium: Memory` 并设置 `sizeLimit`。

## 6.2 ConfigMap 热更新：改了配置，Pod "看起来"感知了，实际没生效

三个叠加陷阱：

**陷阱一：RBAC 缺权限，EVENT 模式静默失效**。`spring.cloud.kubernetes.reload.mode=EVENT` 需要 Pod 能 `watch` ConfigMap 变更事件。如果 ClusterRole 只给了 `services` 权限而遗漏 `configmaps` 的 `get/watch/list`，Pod 根本收不到变更通知，配置刷新"静默失效"，没有任何报错。修复后需要 `rollout restart` 让 Pod 加载新权限。

**陷阱二：`subPath` 挂载的 ConfigMap 永远不会热更新**。K8s 对 `subPath` 挂载的卷不做同步更新。

**陷阱三：普通 `Properties` Bean 不在刷新链路上**。手动注册的 `Properties` Bean 没有纳入 `RefreshScope` 管理。改用 `@ConfigurationProperties` 标准配置类，或显式加 `@RefreshScope`。**不需要暴露 Actuator Web 端点**，刷新能力和健康检查是解耦的。

**判断线**：如果配置变更频率低于每周一次，不要为热更新付出复杂度，直接把"改配置 = 触发滚动更新"写入流程。

## 6.3 DNS 缓存：流量"排空"了，但请求还在打向旧 Pod

**现象**：优雅停机做对了，但流量仍打到已终止的 Pod。

**根因**：JVM/Netty 的 DNS 缓存是绕过 K8s 摘流的第四条路径。JVM 默认 DNS 缓存 TTL 远长于 K8s CoreDNS 的默认 TTL（通常 30s）。旧 Pod IP 残留在本地缓存中，即使 Endpoint 已摘除、Pod 已排空，请求仍然打向已不存在的地址。

**必须显式设置**：`-Dsun.net.inetaddr.ttl=30` 与 CoreDNS TTL 对齐。

**Spring Cloud Gateway 的额外陷阱**：Reactor Netty 默认长期缓存 DNS 解析结果，与 JDK 原生 `RestTemplate` 每次实时解析的行为不同。网关上游超时，排查到最后往往是 Netty DNS 缓存指向了已终止的 Pod IP，且报错表现为"上游超时"而非"域名不存在"，极具迷惑性。需要将 Netty DNS 缓存 TTL 对齐到 CoreDNS 的 30s 量级。

## 6.4 线程池与连接池：K8s 环境下的"容器感知"调优

**连接池不是越大越好**。Pod 间网络延迟降低，连接池过大反而造成资源浪费和数据库连接数压力。有实践将 HikariCP 最大连接数从 20 下调至 10。经验公式：连接池大小 ≈ 核心线程数 × 单连接支撑的并发倍数，同时压测时盯住对端数据库的 CPU 和连接数。

**Tomcat 线程池要与 CPU limit 联动**。1 核 CPU 下线程数过多，上下文切换开销反而拉低吞吐。参考公式：`线程数 = (QPS × 平均响应时间) + 缓冲值`，IO 密集型服务在 2 核下 8–10 个线程可能已经足够。

**HTTP 长连接导致流量粘滞**。客户端 Keep-Alive 复用连接会绕过 Service 的负载均衡，造成 Pod 之间负载不均。需要缩短 Tomcat Keep-Alive 复用时长或限制单连接处理请求数。

## 6.5 镜像与安全上下文：非 root 是生产准入门槛

**多阶段构建 + 非 root 运行**是两条必须同时满足的基线。builder 阶段用 JDK 编译，最终镜像只保留 JRE；同时通过 `securityContext.runAsNonRoot: true` 禁止容器以 root 运行。

**常见的自伤式优化**：为了减小镜像体积选用极简 alpine，结果缺失 CA 证书、时区数据、信号传递所需的 shell，导致 TLS 校验失败、时间错乱、SIGTERM 无法正确传递给 JVM 进程。非 root 运行还需要确保应用写入的目录有正确的 `fsGroup` 或预先设置权限。

## 6.6 优雅停机的"三层超时收敛"

之前讨论了 preStop + `server.shutdown=graceful`，但完整的收敛链条还有一层常被忽略：**自定义线程池和定时任务**。

`spring.lifecycle.timeout-per-shutdown-phase` 只管 Spring 上下文关闭阶段。如果应用中有自定义 `ThreadPoolExecutor` 做异步处理，或 `@Scheduled` 任务正在执行，这些线程不受 Spring 优雅停机默认逻辑管辖。需要显式配置线程池的 `awaitTermination` 逻辑，`spring.task.execution.shutdown.await-termination=true` 配合合理的 `await-termination-period`。

**收敛关系**：`terminationGracePeriodSeconds` ≥ `preStop sleep` + Spring 停机等待 + 线程池/定时任务排空时间。三者是串联关系，不是取最大值。

## 6.7 第六层小结与优先级

如果前面五层的拓扑打散、探针、反亲和、preStop 已经到位，**下一步投入产出比最高的依次是**：

1. **JVM `MaxRAMPercentage` 下探到 60% 左右**——一次配置避免一类 OOMKill。
2. **DNS TTL 对齐 CoreDNS**——一次参数消除一类"排空后仍有流量"的幽灵故障。
3. **镜像非 root + 基础组件补齐**——合规与安全基线。

**ConfigMap 热更新和线程池精细调优**，按配置变更频率和压测暴露的实际瓶颈决定是否投入，不要为低频变更引入不必要的刷新复杂度。

---

# 附录：贯穿全教程的检查清单与优先级

## A. 最小生产级落地检查清单

| 类别     | 检查项                                                       | 所属层级       |
| -------- | ------------------------------------------------------------ | -------------- |
| 调度     | 副本 ≥3，主机级反亲和 required，AZ 级 preferred 或 topologySpread | 第二、五层     |
| 探针     | startup / readiness / liveness 三类分离；liveness 不查外部依赖 | 第二、五层     |
| 生命周期 | preStop sleep ≥ 摘流延迟；server.shutdown=graceful；terminationGracePeriod 收敛 | 第二、五、六层 |
| 服务发现 | 单集群用 K8s Service；跨集群保留 Nacos/Eureka，边界明确      | 第三层         |
| 配置     | ConfigMap/Secret 管环境配置，Nacos 管动态业务配置；四层身份可追溯 | 第三、五层     |
| 弹性     | HPA 管副本，Resilience4j/Sentinel 管业务语义降级             | 第三层         |
| 网关     | 外层 Ingress + 内层 SCG 双层结构                             | 第三层         |
| 可观测   | Prometheus + Loki + Tempo/OTel；日志 JSON + Trace ID；指标带 version | 第三、五层     |
| 发布     | GitOps + Argo Rollouts；数据库变更向前兼容                   | 第三、五层     |
| 安全     | 非 root、多阶段构建、私有仓库 + 漏洞扫描、RBAC 最小权限、NetworkPolicy | 第三、六层     |
| 运行时   | MaxRAMPercentage ≤ 60–70%；DNS TTL=30s 对齐；连接池按后端容量调优 | 第六层         |

## B. 选型判断线速查

| 问题                                     | 判断                                                         |
| ---------------------------------------- | ------------------------------------------------------------ |
| 要不要保留 Eureka/Nacos 服务发现？       | 单集群全量 → 可退场；跨集群/混合云 → 保留                    |
| 要不要引入 Istio？                       | 需要统一通信治理且团队能承担 Sidecar 开销 → 引入；否则先做探针+反亲和+优雅停机 |
| 要不要做 ConfigMap 热更新？              | 配置变更频率低于每周 → 不做，改配置=滚动更新                 |
| 要不要做多集群？                         | 单集群故障域无法满足 RTO/RPO → 做；否则不引入                |
| 灰度用 Argo Rollouts 还是 Ingress 注解？ | 需要指标判决 + 自动回滚 → Rollouts；否则 Ingress + 告警人工回滚 |
| 副本跨 AZ 用 required 还是 preferred？   | 副本数 ≥3 且容量有预留 → required；否则 preferred + PDB      |

## C. 全教程核心认知回顾

1. **第一层**：Pod 是短暂的，Service 是稳定的，etcd 是唯一真相，探针是 K8s 感知应用的唯一手段。
2. **第二层**：高可用是每个故障域被显式设计过的结果，不是部署动作的副产品。
3. **第三层**：让 K8s 做基础设施语义，让 Spring Cloud 做业务语义；选型依据是团队能力、业务连续性、合规边界的交集。
4. **第四层**：可交付的核心是每个场景都有清单、模板、监控、演练、回退和验收。
5. **第五层**：案例的价值在于可检查的配置、可量化的验收、可执行的回退。
6. **第六层**：运行时错配会绕过所有基础设施保护——JVM 堆外内存、DNS 缓存、线程池排空是三个最隐蔽的缺口。

---

**全文主线回顾**：K8s 提供基础设施语义，Spring Cloud 提供应用语义。从词汇到架构分工，从场景交付到案例拆解，从表层配置到运行时错配，每一层都在回答同一个问题——**如何让这两套语义对齐**。对齐的检验标准不是配置看起来像高可用，而是每个故障域都有可执行的演练和可量化的验收。