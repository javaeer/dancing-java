/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface DiagnosticPreset {
  id: string;
  label: string;
  summary: string;
  yaml: string;
}

export const DIAGNOSTIC_PRESETS: DiagnosticPreset[] = [
  {
    id: 'rolling-502',
    label: '发布期 502 与强杀',
    summary: '无 preStop、shell 吞 SIGTERM、探针混用',
    yaml: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: order-service
  namespace: prod
spec:
  replicas: 2
  selector:
    matchLabels:
      app: order-service
  template:
    metadata:
      labels:
        app: order-service
    spec:
      terminationGracePeriodSeconds: 20
      containers:
        - name: app
          image: registry.example.com/backend/order-service:latest
          command: ["sh", "-c", "java $JAVA_OPTS -jar /app/app.jar"]
          env:
            - name: JAVA_TOOL_OPTIONS
              value: "-XX:MaxRAMPercentage=70.0"
          resources:
            requests:
              cpu: 500m
              memory: 1Gi
            limits:
              cpu: "2"
              memory: 2Gi
          readinessProbe:
            httpGet:
              path: /actuator/health
              port: 8080
            initialDelaySeconds: 10
          livenessProbe:
            httpGet:
              path: /actuator/health
              port: 8080
            initialDelaySeconds: 15`,
  },
  {
    id: 'oom-137',
    label: 'Exit 137 堆外 OOM',
    summary: '固定 -Xmx 占满容器上限 + 无 DNS TTL',
    yaml: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: payment-gateway
  namespace: prod
spec:
  replicas: 3
  selector:
    matchLabels:
      app: payment-gateway
  template:
    metadata:
      labels:
        app: payment-gateway
    spec:
      terminationGracePeriodSeconds: 60
      securityContext:
        runAsNonRoot: true
        runAsUser: 10001
      containers:
        - name: app
          image: registry.example.com/backend/payment-gateway:2.4.1
          env:
            - name: JAVA_OPTS
              value: "-Xms1800m -Xmx1800m -XX:MetaspaceSize=256m"
          resources:
            requests:
              memory: 2Gi
            limits:
              memory: 2Gi
          lifecycle:
            preStop:
              exec:
                command: ["sh", "-c", "sleep 15"]
          startupProbe:
            httpGet:
              path: /actuator/health/liveness
              port: 8080
            failureThreshold: 30
            periodSeconds: 2
          readinessProbe:
            httpGet:
              path: /actuator/health/readiness
              port: 8080
          livenessProbe:
            httpGet:
              path: /actuator/health/liveness
              port: 8080`,
  },
  {
    id: 'subpath-secret',
    label: 'ConfigMap 不更新与明文凭证',
    summary: 'subPath 挂载、明文 PASSWORD 与单副本',
    yaml: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: billing-worker
  namespace: prod
spec:
  replicas: 1
  selector:
    matchLabels:
      app: billing-worker
  template:
    metadata:
      labels:
        app: billing-worker
    spec:
      terminationGracePeriodSeconds: 60
      containers:
        - name: app
          image: registry.example.com/backend/billing-worker:1.8.0
          env:
            - name: DB_PASSWORD
              value: "demo-plain-value-replace-me"
            - name: JAVA_TOOL_OPTIONS
              value: "-XX:MaxRAMPercentage=65.0 -Dsun.net.inetaddr.ttl=30"
          volumeMounts:
            - name: app-config
              mountPath: /config/application.yml
              subPath: application.yml
          resources:
            requests:
              memory: 1Gi
            limits:
              memory: 2Gi
          lifecycle:
            preStop:
              exec:
                command: ["sh", "-c", "sleep 10"]
          readinessProbe:
            httpGet:
              path: /actuator/health/readiness
              port: 8080
      volumes:
        - name: app-config
          configMap:
            name: billing-config`,
  },
  {
    id: 'root-no-limit',
    label: '裸奔容器（无配额/Root）',
    summary: '缺少 limits、runAsUser: 0 与无 PDB',
    yaml: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: report-api
  namespace: prod
spec:
  replicas: 2
  selector:
    matchLabels:
      app: report-api
  template:
    metadata:
      labels:
        app: report-api
    spec:
      securityContext:
        runAsUser: 0
      containers:
        - name: app
          image: registry.example.com/backend/report-api
          ports:
            - containerPort: 8080`,
  },
  {
    id: 'statefulset-db',
    label: 'StatefulSet 单副本与无 PDB',
    summary: '有序下线缺 preStop、缺 PDB 与镜像未锁版',
    yaml: `apiVersion: apps/v1
kind: StatefulSet
metadata:
  name: search-node
  namespace: prod
spec:
  serviceName: search-node-headless
  replicas: 1
  selector:
    matchLabels:
      app: search-node
  template:
    metadata:
      labels:
        app: search-node
    spec:
      terminationGracePeriodSeconds: 30
      containers:
        - name: app
          image: registry.example.com/middleware/search-node:latest
          env:
            - name: JAVA_TOOL_OPTIONS
              value: "-Xmx1800m -Xms1800m"
          resources:
            requests:
              memory: 2Gi
            limits:
              memory: 2Gi
          readinessProbe:
            httpGet:
              path: /health
              port: 8080`,
  },
  {
    id: 'scg-gateway',
    label: 'Spring Cloud Gateway',
    summary: '缺 DNS TTL、缺启动探针、无节点打散',
    yaml: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: api-gateway
  namespace: prod
spec:
  replicas: 2
  selector:
    matchLabels:
      app: api-gateway
  template:
    metadata:
      labels:
        app: api-gateway
    spec:
      terminationGracePeriodSeconds: 40
      securityContext:
        runAsNonRoot: true
        runAsUser: 10001
      containers:
        - name: gateway
          image: registry.example.com/backend/api-gateway:3.1.0
          env:
            - name: JAVA_TOOL_OPTIONS
              value: "-XX:MaxRAMPercentage=65.0"
          resources:
            requests:
              memory: 1Gi
            limits:
              memory: 1Gi
          lifecycle:
            preStop:
              exec:
                command: ["sh", "-c", "sleep 15"]
          readinessProbe:
            httpGet:
              path: /actuator/health
              port: 8080
          livenessProbe:
            httpGet:
              path: /actuator/health
              port: 8080`,
  },
  {
    id: 'otel-collector',
    label: 'OTel Collector 网关',
    summary: '明文 ES_API_KEY、root 运行与缺内存上限',
    yaml: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: otel-gateway
  namespace: observability
spec:
  replicas: 2
  selector:
    matchLabels:
      app: otel-gateway
  template:
    metadata:
      labels:
        app: otel-gateway
    spec:
      containers:
        - name: collector
          image: registry.example.com/obs/otel-collector:latest
          env:
            - name: ES_API_KEY
              value: "demo-replace-with-secret-ref"
          volumeMounts:
            - name: otel-cfg
              mountPath: /etc/otel/config.yaml
              subPath: config.yaml
      volumes:
        - name: otel-cfg
          configMap:
            name: otel-gateway-config`,
  },
  {
    id: 'clean-baseline',
    label: '健康生产基线',
    summary: '全部严重与高危项清零的多文档参考',
    yaml: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: order-service
  namespace: prod
spec:
  replicas: 3
  selector:
    matchLabels:
      app: order-service
  template:
    metadata:
      labels:
        app: order-service
    spec:
      terminationGracePeriodSeconds: 70
      securityContext:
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
      containers:
        - name: app
          image: registry.example.com/backend/order-service:3.2.4
          env:
            - name: JAVA_TOOL_OPTIONS
              value: "-XX:MaxRAMPercentage=65.0 -XX:InitialRAMPercentage=65.0 -Dsun.net.inetaddr.ttl=30 -Dsun.net.inetaddr.negative.ttl=10"
            - name: DB_PASSWORD
              valueFrom:
                secretKeyRef:
                  name: order-db-secret
                  key: password
          resources:
            requests:
              cpu: 500m
              memory: 2Gi
            limits:
              cpu: "2"
              memory: 2Gi
          lifecycle:
            preStop:
              exec:
                command: ["sh", "-c", "sleep 15"]
          startupProbe:
            httpGet:
              path: /actuator/health/liveness
              port: 8080
            periodSeconds: 3
            failureThreshold: 30
          readinessProbe:
            httpGet:
              path: /actuator/health/readiness
              port: 8080
            periodSeconds: 5
          livenessProbe:
            httpGet:
              path: /actuator/health/liveness
              port: 8080
            periodSeconds: 10
          volumeMounts:
            - name: app-config
              mountPath: /config
              readOnly: true
      volumes:
        - name: app-config
          configMap:
            name: order-config
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: order-service-pdb
  namespace: prod
spec:
  minAvailable: 2
  selector:
    matchLabels:
      app: order-service`,
  },
];
