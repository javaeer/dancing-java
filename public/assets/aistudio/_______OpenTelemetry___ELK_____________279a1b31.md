# 云楼技术 · OpenTelemetry + ELK 可观测系统运维交付文档

| 项目     | 内容                                                         |
| -------- | ------------------------------------------------------------ |
| 文档编号 | YL-OBS-OPS-001                                               |
| 版本     | V1.0                                                         |
| 编制团队 | 云楼技术运维组                                               |
| 适用环境 | 生产 / 预发（新项目基线）                                    |
| 基线方案 | Elastic Stack 9.3+，Elastic Agent（EDOT Collector）Gateway 模式，OTel 语义接入，Elasticsearch/Kibana 作为存储与展示后端 |
| 交付日期 | 2026-12-17                                                   |
| 审批     | 运维负责人 / 安全负责人                                      |

> 本文档为云楼技术运维交付文档，所有命令和配置中的 `<...>` 为占位符，执行前必须替换。生产变更须先在预发环境验证，并按云楼技术变更流程审批。

---

## 1. 交付范围与架构

### 1.1 交付范围

- 部署 Elasticsearch、Kibana（9.3+）作为存储与可视化后端。
- 部署 Elastic Agent 9.3+ **Gateway 模式**作为统一 OTLP 摄取层，集中完成批处理、APM 丰富、采样和弹性缓冲。
- 部署边缘 Elastic Agent（按需，DaemonSet/主机 Agent）采集节点日志与主机指标，仅向 Gateway 发送 OTLP。
- 应用通过 EDOT SDK 或上游 OTel SDK 以 OTLP 接入 Gateway。
- 完成 mTLS、最小权限 API Key、Kibana 反向代理、防火墙、ILM、监控告警和交接。

### 1.2 基线架构

```text
应用 SDK / 边缘 Agent
        │  OTLP + mTLS + 入站 API Key
        ▼
Elastic Agent Gateway（OTLP 4317/4318）
        │  elasticapm processor/connector + batch + 持久化队列
        ▼
Elasticsearch（9.3+，TLS + 出站 API Key）
        ▼
Kibana（经 Nginx/OIDC，不直接公网）
```

**关键约束：**

- Gateway 不可省略。应用和边缘 Agent 不直接写 Elasticsearch `/_otlp` 或 bulk API。
- 自建环境启用 Kibana APM 服务地图和聚合指标，Gateway 必须同时配置 `elasticapm` processor 与 connector。
- 出站 API Key 与入站 API Key 必须分离，禁止使用 `elastic` 超级用户密码。
- 禁止出现 `insecure_skip_verify: true`、`tls.insecure: true` 等跳过证书校验配置。

---

## 2. 交付物清单

| 序号 | 交付物                        | 存放位置                                       | 责任人     |
| ---- | ----------------------------- | ---------------------------------------------- | ---------- |
| 1    | 部署架构图与网络端口清单      | 本文档第 1、4 节                               | 运维       |
| 2    | Gateway / 边缘 Agent 配置模板 | 配置仓库 `obs/otel-gateway/`、`obs/otel-edge/` | 运维       |
| 3    | 证书与 CA 清单                | `/opt/elk/certs`，私钥入密钥库                 | 安全       |
| 4    | API Key 签发与轮换记录        | 密钥管理平台                                   | 安全       |
| 5    | Kibana 反向代理配置           | Nginx 配置仓库                                 | 运维       |
| 6    | ILM 与数据流模板              | ES 组件模板 `@custom`                          | 运维       |
| 7    | 监控告警规则                  | Kibana Alerting / 外部监控                     | 运维       |
| 8    | 验收报告与交接签字            | 运维工单系统                                   | 运维负责人 |

---

## 3. 前置条件与安全基线

### 3.1 环境要求

- Elasticsearch / Kibana：9.3+，已启用 `xpack.security` 和 TLS。
- Elastic Agent：9.3+，Gateway 模式，建议 2 CPU / 4 GB 起步；生产至少 2 副本。
- 网络：Gateway 暴露 4317/4318 仅给应用网段和边缘 Agent 网段；ES 9200/9300 仅给 Gateway 网段；Kibana 5601 仅内网或反向代理。
- 主机：`vm.max_map_count=262144`；Gateway 持久化队列目录挂载独立卷。

### 3.2 安全基线

- 出站 API Key：仅对 `logs-*-*`、`metrics-*-*`、`traces-*-*` 具备 `auto_configure`、`create_doc`。
- 入站 API Key：仅用于 OTLP 认证，不携带 ES 索引权限。
- Gateway OTLP receiver 启用 mTLS，配置 `client_ca_file`。
- Gateway → ES 启用 TLS，配置 `ca_file`。
- Kibana 不直接暴露公网，经 Nginx 终止 HTTPS 并启用 OIDC/基础认证。
- 所有配置、证书、Key 纳入版本管理和密钥管理，禁止明文入库。

---

## 4. 部署流程

### 4.1 目录与证书准备

```bash
mkdir -p /opt/elk/certs /opt/elk/otel-gateway /opt/elk/otel-edge
cd /opt/elk/certs

# CA
openssl req -x509 -newkey rsa:4096 -keyout ca.key -out ca.crt -days 3650 \
  -subj "/CN=YL-OTel-CA" -nodes

# Gateway 服务端证书
openssl req -newkey rsa:4096 -keyout gateway.key -out gateway.csr \
  -subj "/CN=otel-gateway" -nodes
openssl x509 -req -in gateway.csr -CA ca.crt -CAkey ca.key -CAcreateserial \
  -out gateway.crt -days 825

# 边缘客户端证书（每个边缘节点可独立签发）
openssl req -newkey rsa:4096 -keyout edge.key -out edge.csr \
  -subj "/CN=otel-edge" -nodes
openssl x509 -req -in edge.csr -CA ca.crt -CAkey ca.key -CAcreateserial \
  -out edge.crt -days 825
```

**交付要求：** `ca.crt` 分发给所有校验方；`gateway.key` 仅 Gateway 节点持有；`edge.key` 按节点独立保管；私钥权限 `600`。

### 4.2 创建最小权限 API Key

在 Elasticsearch 执行：

```json
POST /_security/api_key
{
  "name": "yl-otel-gateway-outbound",
  "role_descriptors": {
    "otel_writer": {
      "cluster": ["monitor"],
      "indices": [
        {
          "names": ["logs-*-*", "metrics-*-*", "traces-*-*"],
          "privileges": ["auto_configure", "create_doc"]
        }
      ]
    }
  }
}
```

将返回的 `encoded` 写入密钥管理平台，环境变量名 `ES_API_KEY`。如 Gateway 仅连接单个已知 ES 端点，可移除 `cluster: monitor`。另创建入站 OTLP 认证 Key，变量名 `OTLP_INBOUND_KEY`，与出站 Key 分离。

### 4.3 部署 Gateway

Docker Compose 示例：

```yaml
services:
  otel-gateway:
    image: docker.elastic.co/beats/elastic-agent:9.3.0
    container_name: otel-gateway
    restart: unless-stopped
    user: root
    environment:
      - ES_API_KEY=${ES_API_KEY}
      - FLEET_ENROLL=0
    ports:
      - "4317:4317"
      - "4318:4318"
    volumes:
      - ./otel-gateway/elastic-agent.yml:/etc/elastic-agent/elastic-agent.yml:ro
      - ./certs:/etc/otel/certs:ro
      - ./otel-gateway/storage:/var/lib/otelcol/storage
    networks:
      - elk_net
```

Gateway 关键配置：

```yaml
receivers:
  otlp:
    protocols:
      grpc:
        endpoint: 0.0.0.0:4317
        tls:
          cert_file: /etc/otel/certs/gateway.crt
          key_file: /etc/otel/certs/gateway.key
          client_ca_file: /etc/otel/certs/ca.crt
      http:
        endpoint: 0.0.0.0:4318
        tls:
          cert_file: /etc/otel/certs/gateway.crt
          key_file: /etc/otel/certs/gateway.key
          client_ca_file: /etc/otel/certs/ca.crt

processors:
  memory_limiter:
    check_interval: 1s
    limit_mib: 1500
    spike_limit_mib: 300
  batch:
    timeout: 10s
    send_batch_size: 1024
  elasticapm: {}

connectors:
  elasticapm: {}

exporters:
  elasticsearch/otel:
    endpoints: ["https://elasticsearch:9200"]
    api_key: "${ES_API_KEY}"
    mapping:
      mode: otel
    tls:
      ca_file: /etc/otel/certs/ca.crt
    sending_queue:
      enabled: true
      queue_size: 5000
      storage: file_storage

extensions:
  file_storage:
    directory: /var/lib/otelcol/storage

service:
  extensions: [file_storage]
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, elasticapm, batch]
      exporters: [elasticapm, elasticsearch/otel]
    metrics/aggregated:
      receivers: [elasticapm]
      processors: [batch]
      exporters: [elasticsearch/otel]
    metrics:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [elasticsearch/otel]
    logs:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [elasticsearch/otel]
```

**检查点：** `elasticapm` 必须同时出现在 `processors` 和 `connectors`；connector 同时作为 traces exporter 和 metrics/aggregated receiver。缺少任一项会导致 APM 指标静默缺失。

### 4.4 部署边缘 Agent（按需）

仅当需要采集节点日志或主机指标时部署。边缘 Agent 只配置 OTLP exporter，不配置 `elasticapm` 和 `elasticsearch` exporter：

```yaml
receivers:
  otlp:
    protocols:
      grpc: { endpoint: 0.0.0.0:4317 }
      http: { endpoint: 0.0.0.0:4318 }
  filelog:
    include: [/var/log/pods/*/*/*.log]
    start_at: end

exporters:
  otlp/gateway:
    endpoint: otel-gateway:4317
    tls:
      ca_file: /etc/otel/certs/ca.crt
      cert_file: /etc/otel/certs/edge.crt
      key_file: /etc/otel/certs/edge.key

service:
  pipelines:
    logs:
      receivers: [filelog]
      processors: [batch]
      exporters: [otlp/gateway]
    traces:
      receivers: [otlp]
      processors: [batch]
      exporters: [otlp/gateway]
    metrics:
      receivers: [otlp]
      processors: [batch]
      exporters: [otlp/gateway]
```

### 4.5 应用接入

```bash
OTEL_EXPORTER_OTLP_ENDPOINT=https://otel-gateway:4318
OTEL_EXPORTER_OTLP_HEADERS="Authorization=ApiKey <OTLP_INBOUND_KEY>"
OTEL_SERVICE_NAME=<service-name>
```

如启用 mTLS，应用侧配置 `OTEL_EXPORTER_OTLP_CERTIFICATE` 指向 CA；客户端证书按 SDK 支持方式配置。日志与 trace 关联由 SDK 自动携带 `trace_id`、`span_id`。

---

## 5. 验证与验收标准

### 5.1 技术验证命令

```bash
# 数据流存在性
curl -u elastic:<password> \
  "https://localhost:9200/_data_stream/logs-*.otel-*,traces-*.otel-*,metrics-*.otel-*?pretty"

# 集群健康
curl -u elastic:<password> "https://localhost:9200/_cluster/health?pretty"

# ILM 状态
curl -u elastic:<password> "https://localhost:9200/_ilm/status?pretty"
```

### 5.2 验收标准

| 序号 | 验收项          | 通过标准                                                     |
| ---- | --------------- | ------------------------------------------------------------ |
| 1    | Gateway 健康    | 4317/4318 监听，无证书错误，队列无持续积压                   |
| 2    | 数据流          | `logs-*.otel-*`、`traces-*.otel-*`、`metrics-*.otel-*` 已创建并有数据 |
| 3    | APM 视图        | Kibana Observability → APM 出现目标服务，服务地图有数据      |
| 4    | 日志-trace 关联 | 从日志可跳转 trace，`trace_id` 字段存在                      |
| 5    | 安全            | 无 `insecure_skip_verify`；出站/入站 Key 分离；Kibana 非公网 |
| 6    | 持久化队列      | Gateway 重启后积压数据不丢失                                 |
| 7    | ILM             | 数据流绑定预期策略，`explain` 正常                           |
| 8    | 监控告警        | Gateway 队列失败率、内存限流、ES bulk 拒绝有告警             |

---

## 6. ILM 与保留策略

EDOT 默认使用内置 ILM 策略 `logs`、`metrics`、`traces@lifecycle`。**不要直接修改内置策略**，通过 `@custom` 组件模板覆盖：

```json
PUT _component_template/logs-otel@custom
{
  "template": {
    "settings": {
      "index.lifecycle.name": "logs",
      "index.lifecycle.rollover_alias": "logs"
    }
  }
}
```

如日志保留 30 天、traces 保留 14 天，复制内置策略后修改 `delete.min_age`，再通过对应 `@custom` 模板指向自定义策略。新项目直接使用 EDOT 默认数据流，不兼容旧索引命名。

---

## 7. 监控告警与日常运维

### 7.1 必配告警

- Gateway `sending_queue` 失败率 / 队列深度持续上升。
- `memory_limiter` 频繁触发。
- Elasticsearch bulk 拒绝率、集群状态非 green、磁盘使用率 > 80%。
- 证书到期前 30 天告警。
- ILM 执行失败或索引未按策略滚动。

### 7.2 日常巡检

| 周期 | 检查项                                                   |
| ---- | -------------------------------------------------------- |
| 每日 | Gateway 队列、ES 健康、数据流增长、告警沉默              |
| 每周 | ILM explain、磁盘趋势、证书剩余有效期                    |
| 每月 | API Key 使用审计、Gateway 配置与仓库一致性、备份恢复抽检 |

### 7.3 备份与恢复

- Elasticsearch：启用 snapshot 仓库，按保留策略执行快照。
- 配置：Gateway/边缘/Agent 配置、Nginx、ILM 模板全部入 Git。
- 证书与 Key：入密钥管理平台，备份加密保管。
- 恢复演练：每季度至少一次 Gateway 配置回滚和 ES snapshot 恢复抽检。

---

## 8. 变更、回滚与故障处理

### 8.1 变更原则

- 配置变更走 Git + 预发验证 + 生产审批。
- 镜像版本锁定，升级前确认 `elasticapm`、`elasticsearch/otel` 参数兼容。
- API Key 轮换采用“新 Key 生效 → 观察 → 旧 Key 吊销”顺序。

### 8.2 回滚步骤

1. 停止或切换新流量（边缘 Agent exporter 指向旧 Gateway / 应用环境变量回退）。
2. 回滚 Gateway 配置到上一 Git tag，重启 Gateway。
3. 回滚镜像版本（如涉及升级）。
4. 验证数据流和 APM 视图恢复。
5. 记录回滚原因和影响范围。

### 8.3 常见故障

| 现象                | 优先排查                                                     |
| ------------------- | ------------------------------------------------------------ |
| Kibana APM 服务为空 | Gateway 是否缺少 `elasticapm` connector 或 metrics/aggregated pipeline |
| 数据流未创建        | 出站 API Key 权限、ES TLS CA、endpoint 是否正确              |
| Gateway 证书错误    | `client_ca_file`、`ca_file`、证书 CN/SAN、过期时间           |
| 队列积压            | ES 压力、bulk 拒绝、Gateway 副本数、`queue_size`             |
| 日志无 trace 关联   | SDK 日志桥接是否启用、`trace_id` 是否被丢弃                  |

---

## 9. 安全加固检查表（交付前逐项签字）

- [ ] 出站 API Key 最小权限，未使用 `elastic` 超级用户。
- [ ] 入站与出站 Key 分离，入站 Key 无 ES 索引权限。
- [ ] Gateway OTLP receiver 启用 mTLS，`client_ca_file` 已配置。
- [ ] Gateway → ES 启用 TLS，无 `insecure_skip_verify`。
- [ ] Kibana 经 Nginx/OIDC，5601 不对公网开放。
- [ ] ES 9200/9300 仅 Gateway 网段可达。
- [ ] `file_storage` 持久化卷已挂载且权限受控。
- [ ] 证书、私钥、API Key 入密钥管理，未明文入库。
- [ ] 监控告警已配置并测试通知。
- [ ] 备份与回滚演练完成。

---

## 10. 交接清单

| 序号 | 交接项                     | 接收人     | 状态 |
| ---- | -------------------------- | ---------- | ---- |
| 1    | 架构图、端口清单、本文档   | 运维值班   | ☐    |
| 2    | Gateway/边缘配置仓库权限   | 运维       | ☐    |
| 3    | 密钥管理平台权限与轮换流程 | 安全       | ☐    |
| 4    | Kibana 反向代理与账号权限  | 运维       | ☐    |
| 5    | 告警规则与通知渠道         | 运维值班   | ☐    |
| 6    | 备份策略与恢复演练记录     | 运维       | ☐    |
| 7    | 验收报告签字               | 运维负责人 | ☐    |

---

**文档结束。** 本交付文档作为云楼技术 OpenTelemetry + ELK 可观测系统新项目基线，后续变更须同步更新文档编号和版本记录。