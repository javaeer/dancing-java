# Dancing Java · Java 经典 + 真实 JD 面试原理图解

基于 **JDK 8 / JDK 17 / JDK 21** 现代 Java 生态构建的交互式动画与可视化教学平台。现已上线 **32 大交互专题 + 路线图 + JD 缺口审计页**，通过 **6 大能力域双层导航**（路线图 & JD / Java 内功 / 中间件内核 / 分布式与治理 / 高并发与高可用 / 云原生 & AI）系统化呈现：
- **v1 经典基础版**：13 大交互模块 / 15 项高频内功题（集合哈希、并发编程、JVM 运行时、B+ 树与 Redis 内核）
- **JD 缺口审计页**：结合 **Stack Overflow Developer Survey 2025**、**New Relic State of the Java Ecosystem 2024** 与国内大厂公开 JD 趋势做的缺口审计与大厂画像对照
- **v2 真实 JD 缺口扩展版**：9 大工程与架构交互模块（MySQL MVCC/间隙锁、Redis 缓存灾难与双写一致性、Spring IoC 三级缓存与 Boot 3 自动装配、Kafka/RocketMQ 可靠性与零拷贝、Seata/TCC/事务消息、Nacos/Sentinel 治理、K8s 探针与优雅停机、Netty Reactor 与 Java 21 虚拟线程、Spring AI & RAG 检索增强流水线）
- **v3 专家架构版**：10 大中间件内核、高并发高可用与可扩展/可观测专题（Elasticsearch 倒排与 NRT、Redisson/ZK/Etcd 分布式锁、MySQL 2PC 与缓冲池 LRU、ShardingSphere 基因法分片、百万秒杀全链路、异地多活单元化、舱壁与 BBR 自适应过载保护、SPI 扩展点与 Dubbo 一致性哈希、OpenTelemetry Trace 瀑布图排障、Little 法则容量评估计算器）

> 仓库地址：[javaeer/dancing-java](https://github.com/javaeer/dancing-java)

---

## 核心功能与交互模块

### 01. 底层结构与写入流程动画（`数组 + 单向链表 + 红黑树`）
- **实时桶数组沙盒**：内置严格兼容 Java 标准的 `String.hashCode()`（31 进制多项式哈希）与扰动函数 `h ^ (h >>> 16)`，真实计算每一个输入键的 32 位哈希值与桶下标 `(n - 1) & hash`。
- **分步写入动画**：支持「上一步 / 播放 / 暂停 / 下一步 / 跳至结果」回放每次 `put(key, value)` 的完整阶段：
  1. 计算 `key.hashCode()`
  2. 执行扰动函数 `h ^ (h >>> 16)`
  3. 按位与寻址 `(n - 1) & hash`
  4. 定位桶槽 `table[i]`
  5. 插入空桶 / 覆盖旧值 / 尾插冲突链表
  6. 触发 `resize()` 扩容或树化阈值检查
- **一键场景演示**：
  - 自动寻找与当前最拥挤桶发生真实哈希冲突的字符串键；
  - 自动补齐至临界阈值并触发 `resize()`；
  - 切换 **红黑树形态示意**（模拟 `cap = 64`、单桶 8 节点 `TreeNode` 平衡红黑树渲染，显式标注 `R / B` 节点颜色与 `TREEIFY_THRESHOLD = 8`、`MIN_TREEIFY_CAPACITY = 64`、`UNTREEIFY_THRESHOLD = 6` 的设计权衡）；
  - 一键将当前实时数据导入第 03 章的扩容迁徙动画中。
- **参数调节**：支持切换初始容量（`4` / `8` / `16`）与动态拖动负载因子滑块（`0.50` – `1.00`，默认 `0.75`），实时刷新扩容阈值与装载率。
- **节点检视**：点击任意链表或红黑树节点，查看其完整 32 位二进制原始 `hashCode` 与扰动后 `hash`。

### 02. 扰动函数与 32 位寻址流水线
- 并列对齐展示 `h = key.hashCode()`、`h >>> 16`、`hash = h ^ (h >>> 16)` 的全部 32 位二进制比特，高亮高 16 位右移特征、有效寻址低位以及异或翻转位。
- 支持 **任意字符串输入** 与 **高位不同 · 低位撞车对照** 双模式，并可自由切换容量 `8 / 16 / 32 / 64`，直观比较「未扰动」与「扰动后」的桶下标差异。

### 03. 扩容机制与高低位拆分动画（`resize()`）
- 交互式 4 阶段迁移演示（`扩容判定` → `检测新增高位 e.hash & oldCap` → `高低位双链表分流` → `完成迁移`），使用平滑 SVG 贝塞尔轨迹分别标识：
  - **低位链表 `lo`（`(e.hash & oldCap) == 0`）**：保持原下标 `newTab[j]`
  - **高位链表 `hi`（`(e.hash & oldCap) != 0`）**：平移至 `newTab[j + oldCap]`
- 支持点击旧桶单独追踪其所有节点的分流路径，并支持在「内置演示数据 (8 → 16)」与「第 01 章当前数据」之间切换。
- 内置 **Java 8 尾插法（保序）vs Java 7 头插法（逆序 / 并发成环隐患）** 链表顺序对比。

### 04. 为什么容量一定是 2 的幂？（4 项交互验证）
1. **位运算替代取模**：滑块测试任意 `hash` 与 `n`，验证仅当 $n = 2^k$ 时 `hash & (n - 1)` 恒等于 `hash % n`。
2. **避免致命的桶浪费**：对 256 个真实测试键绘制实时命中直方图，切换 `10 / 12 / 14 / 15 / 16` 直观看到非 2 的幂（如 `n = 15`、掩码 `0b1110`）导致的永久 0 命中死桶。
3. **翻倍扩容仅差 1 个比特**：对齐比较 `oldMask = n - 1` 与 `newMask = 2n - 1`，说明无需重算 `hashCode()` 即可确定新桶下标的原理。
4. **`tableSizeFor(cap)` 位涂抹取整**：输入任意正整数（`1` – `65536`），逐步展示 `n = cap - 1` 及 5 次右移按位或（`1, 2, 4, 8, 16`）后加 1 得到最小 2 的幂的全过程。

### 05. `==`、`equals` 与 `hashCode` 契约
- **实验 A · 内存视角对比**：交互式栈帧 → 堆对象 SVG 示意图，对比基本类型 `int`、`String` 常量池 vs `new String`、`Integer` 缓存池（`100` vs `200`）以及自定义对象 `User` 三种重写策略（未重写 / 仅重写 `equals` / 同时重写）。
- **实验 B · HashMap 事故复现动画**：逐步演示 `map.put(u1, "VIP")` 后执行 `map.get(u2)` 在「仅重写 `equals`」下因哈希不同落入空桶 `[5]` 而错过 `[4]` 返回 `null`，并支持一键模拟 `put(u2)` 制造逻辑重复 Key（`size = 2`）。
- **核心逻辑契约速查与模板**：4 行充分/必要条件推导表，附标准 `Objects.equals` + `Objects.hash` 正确实现模板与不可变字段提醒。

### 附录 · JDK 8 核心源码对照
提供选项卡式源码速查，对照动画各阶段关键实现：`hash()`、`resize()`、`tableSizeFor()`、`putVal()` 与 `getNode()` 判等短路链路。

---

## 专题二：`ConcurrentHashMap` 并发机制图解
- **为什么 `HashMap` 并发不安全**：分步动画复现 JDK 7 头插法并发扩容形成 `A ⇄ B` 环形链表死循环，以及 JDK 8 并发 `put` 写同一空桶导致的覆盖丢数据。
- **并发锁粒度演进对比**：交互式切换 **Hashtable 整表锁** / **JDK 7 分段锁 `Segment`** / **JDK 8 桶头 `CAS + synchronized`**，对比写入不同桶、冲突写入同一桶与空桶 CAS 快路径下的锁波及范围与并发度。
- **多线程协同扩容（`helpTransfer`）**：分步动画演示按步长（`stride`）认领迁移区间、写入 `ForwardingNode (hash = -1)` 实现读操作无锁转发与写操作协同迁移；并阐明 **禁止 `null` 键/值** 与 **`baseCount + CounterCell[]` 分段计数** 原理。
- **JDK 8 源码对照**：`putVal()` CAS + `synchronized`、`get()` 无锁 `volatile` 读、`addCount()` 分段求和。

---

## 专题三：`LinkedHashMap` 与 LRU 缓存
- **双层结构联动视图**：同时展示物理层（底层 `HashMap` 哈希桶 `table[0..7]`）与逻辑层（`head ⇄ ... ⇄ tail` 双向链表）。
- **实时 `LRU` 缓存模拟器**：自由切换 `accessOrder = true`（访问顺序 / LRU）与 `false`（插入顺序 / FIFO），点击任意节点触发 `get(key)` 观看 `afterNodeAccess()` 移至 `tail`，配置容量上限（`3 / 4 / 5`）体验 `removeEldestEntry()` 自动淘汰 `head`，并实时统计命中数、淘汰数与命中率。
- **Map 三部曲横向选型表**：一表对比 `HashMap`、`LinkedHashMap`、`ConcurrentHashMap` 与 `TreeMap`。

---

## 核心参数与机制速查（JDK 8）

| 参数 / 机制 | 默认值 / 公式 | 作用说明 |
| :--- | :--- | :--- |
| 默认初始容量 | `16` (`1 << 4`) | 保证为 2 的幂，首次 `put` 时懒加载分配 |
| 最大容量 | `1 << 30` | int 范围内最大的 2 的幂 |
| 默认负载因子 `loadFactor` | `0.75` | 空间与时间成本的折中（泊松分布 $\lambda \approx 0.5$） |
| 扩容阈值 `threshold` | `capacity * loadFactor` | 当 `size > threshold` 时触发 2 倍扩容 |
| 链表树化阈值 `TREEIFY_THRESHOLD` | `8` | 单桶节点数达到 8 且容量 ≥ 64 时转为红黑树 |
| 树退化阈值 `UNTREEIFY_THRESHOLD` | `6` | 单桶节点数降至 6 时退回链表，预留缓冲防止抖动 |
| 最小树化容量 `MIN_TREEIFY_CAPACITY` | `64` | 容量小于 64 时优先执行扩容而非树化 |
| 桶下标计算 | `(n - 1) & hash` | 等价于 `hash % n`（前提：$n = 2^k$） |
| 扩容位置判定 | `(e.hash & oldCap) == 0` | `0` 留原位 `j`，非 `0` 移至 `j + oldCap` |

---

## 技术栈

- **框架与构建**：React 19、TypeScript、Vite 8
- **样式系统**：Tailwind CSS v4（`@tailwindcss/vite`）
- **图标库**：`lucide-react`
- **字体**：`Plus Jakarta Sans`、`Noto Sans SC`、`IBM Plex Mono`（配合 `tabular-nums` 等宽数字对齐）

---

## 项目结构

```text
.
├── index.html                        # 页面入口与字体/元数据配置
├── metadata.json                     # 应用基础信息
├── package.json                      # 依赖与脚本配置
├── tsconfig.json                     # TypeScript 编译配置
├── vite.config.ts                    # Vite 构建配置
└── src/
    ├── main.tsx                      # React 渲染入口
    ├── index.css                     # Tailwind v4 样式、网格背景与过渡动画
    ├── App.tsx                       # 主应用编排与跨章节状态联动
    ├── lib/
    │   └── hashmapSim.ts             # HashMap 核心仿真引擎（哈希、扰动、put/resize 轨迹、分布分析、红黑树布局）
    └── components/
        ├── Header.tsx                # 顶部导航栏
        ├── HashMapStage.tsx          # 第 01 章：底层结构沙盒、写入动画与红黑树示例
        ├── PerturbationLab.tsx       # 第 02 章：32 位扰动函数矩阵实验
        ├── ResizeAnimator.tsx        # 第 03 章：2 倍扩容高低位拆分动画与 JDK 7/8 对比
        ├── PowerOfTwoProof.tsx       # 专题一 / 第 04 章：2 的幂次 4 项交互式数学验证
        ├── EqualityContractLab.tsx   # 专题一 / 第 05 章：==、equals 与 hashCode 内存及 HashMap 事故动画
        ├── SourceReference.tsx       # 专题一 / 附录：JDK 8 HashMap 核心源码对照面板
        ├── ConcurrentHashMapLab.tsx  # 专题二：并发事故、锁粒度演进、协同扩容与 CHM 源码对照
        ├── LinkedHashMapLab.tsx      # 专题三：双层结构、LRU 缓存模拟与 Map 横向选型表
        ├── ThreadPoolLab.tsx         # 专题四：线程池四步调度、拒绝策略、ctl 32 位状态机
        ├── AqsLockLab.tsx            # 专题五：AQS volatile state、CLH 队列与公平/非公平插队
        ├── SynchronizedLab.tsx       # 专题六：64 位 Mark Word 锁升级与 ObjectMonitor 队列
        ├── VolatileJmmLab.tsx        # 专题七：JMM 可见性、count++ 非原子性与 DCL 重排序
        ├── ThreadLocalLab.tsx        # 专题八：强弱引用链、内存泄漏与 try-finally remove
        ├── MysqlBPlusLab.tsx         # 专题九：16KB 磁盘 I/O 对比、B+ 树范围扫描与回表
        ├── RedisInternalsLab.tsx     # 专题十：ZSet 跳表搜索与 dict 渐进式 rehash
        ├── JvmGcTriColorLab.tsx      # 专题十一：并发三色标记、漏标两条件与 SATB/增量更新
        ├── TreeMapRBTreeLab.tsx      # 专题十二：红黑树变色、LL 右旋、LR 双旋与 5 条不变量
        ├── ClassLoaderLab.tsx        # 专题十三：类加载双亲委派与 JDBC/Tomcat 打破场景
        ├── JdInsightsLab.tsx         # JD 缺口审计：全球调研基准、国内大厂画像与覆盖率雷达
        ├── MysqlMvccLab.tsx          # v2 专题十四：MySQL MVCC ReadView 版本链与间隙锁防幻读
        ├── RedisCacheLab.tsx         # v2 专题十五：Redis 缓存穿透/击穿/雪崩与双写一致性
        ├── SpringIocLab.tsx          # v2 专题十六：Spring IoC 三级缓存与 Boot 3 自动装配
        ├── MqReliabilityLab.tsx      # v2 专题十七：Kafka/RocketMQ 可靠性四连击与零拷贝
        ├── DistributedTxLab.tsx      # v2 专题十八：Seata AT、TCC 与 RocketMQ 半消息事务回查
        ├── MicroserviceGovLab.tsx    # v2 专题十九：Nacos CP/AP 长轮询与 Sentinel 滑动窗口
        ├── K8sGracefulLab.tsx        # v2 专题二十：K8s 探针分工、滚动发布与优雅停机防 502
        ├── NettyVirtualThreadLab.tsx # v2 专题二十一：Netty Reactor 粘包拆包与 Java 21 虚拟线程
        ├── SpringAiRagLab.tsx        # v2 专题二十二：Spring AI / LangChain4j 与 RAG 全链路
        ├── EsInternalsLab.tsx        # v3 专题二十三：Elasticsearch 倒排索引、NRT 与深分页
        ├── DistributedLockLab.tsx    # v3 专题二十四：Redisson 看门狗/Redlock 与 ZK/Etcd 锁对比
        ├── MysqlEngineLab.tsx        # v3 专题二十五：MySQL Redo/Binlog 两阶段提交与 Buffer Pool LRU
        ├── ShardingLab.tsx           # v3 专题二十六：ShardingSphere 基因法路由、雪花时钟回拨与迁移
        ├── SeckillArchLab.tsx        # v3 专题二十七：百万 QPS 秒杀 6 层漏斗与分段库存
        ├── MultiRegionArchLab.tsx    # v3 专题二十八：异地多活单元化 Cell 路由与秒级切流
        ├── ResilienceLab.tsx         # v3 专题二十九：舱壁隔离与 BBR 自适应过载保护
        ├── ExtensibilityLab.tsx      # v3 专题三十：SPI 扩展点、订单状态机与 Dubbo 一致性哈希
        ├── ObservabilityLab.tsx      # v3 专题三十一：OpenTelemetry Trace 瀑布图排障（慢 SQL/Full GC/锁）
        ├── CapacityPlannerLab.tsx    # v3 专题三十二：Little 法则容量评估计算器
        └── InterviewRoadmap.tsx      # 双轨面试路线图：v1 经典 + v2 JD 缺口一键跳转
```

---

## 经典面试题扩展路线图（100% 满贯达成）

### 阶段 01：集合框架与哈希底层
- [x] `HashMap` 底层结构、扰动函数与 2 倍扩容机制（P0）
- [x] 为什么 `HashMap` 容量一定是 2 的幂？（P0）
- [x] `==`、`equals` 与 `hashCode` 契约及失踪事故（P0）
- [x] `ConcurrentHashMap` 并发机制与禁止 `null`（P0）
- [x] `LinkedHashMap` 与 `O(1)` 手写 LRU 缓存（P1）
- [x] `TreeMap` 红黑树自平衡（左旋 / 右旋 / 变色）（P2）

### 阶段 02：并发编程与线程池
- [x] `ThreadPoolExecutor` 调度顺序、拒绝策略与 `ctl` 状态机（P0）
- [x] `AQS` 与 `ReentrantLock` 公平/非公平插队与可重入（P0）
- [x] `synchronized` 锁升级全过程（Mark Word 演变）（P0）
- [x] `volatile` 可见性、有序性与非原子性 JMM 演示（P1）
- [x] `ThreadLocal` 弱引用 Key 内存泄漏机制（P1）

### 阶段 03 & 04：JVM / 存储索引（v1）
- [x] MySQL InnoDB 为什么选 B+ 树？（P0）
- [x] Redis 跳表与渐进式 rehash（P1）
- [x] JVM 分代与 G1 / ZGC 三色标记算法（P1）
- [x] 类加载双亲委派模型及打破场景（P1）

### 阶段 05 – 08：真实 JD 缺口攻坚路线（v2 · 9 / 9 已全部上线）
- [x] MySQL MVCC ReadView 版本链与间隙锁防幻读（P0）
- [x] Redis 缓存穿透/击穿/雪崩与双写一致性（P0）
- [x] Spring IoC 三级缓存解循环依赖与 Boot 3 自动装配（P0）
- [x] Nacos 注册发现（CP/AP）与 Sentinel 滑动窗口限流（P1）
- [x] Kafka / RocketMQ 防丢、幂等、顺序、积压与零拷贝（P0）
- [x] Seata AT / TCC 与 RocketMQ 半消息事务回查（P1）
- [x] Kubernetes 探针分工、滚动发布与优雅停机防 502（P1）
- [x] Netty Reactor 粘包拆包与 Java 21 虚拟线程 Loom（P2）
- [x] Java AI 工程化：Spring AI / LangChain4j 与 RAG 全链路（P2）

### 阶段 09 – 11：v3 专家架构路线（中间件内核 / 高并发高可用 / 可扩展可观测 · 10 / 10 已上线）
- [x] Elasticsearch 倒排索引、NRT Refresh/Flush 与 `search_after` 深分页
- [x] Redisson 看门狗续期、Redlock 与 ZooKeeper / Etcd 分布式锁对比
- [x] MySQL Redo/Binlog 两阶段提交（2PC）与 Buffer Pool 冷热 LRU
- [x] ShardingSphere 基因法分片、Snowflake 时钟回拨与平滑迁移
- [x] 百万 QPS 秒杀 6 层流量漏斗与分段库存打散行锁
- [x] 异地多活单元化（Cell）路由与机房光纤中断秒级切流
- [x] 舱壁隔离与 BBR 自适应过载保护防级联雪崩
- [x] 可扩展架构：SPI 扩展点、订单状态机与 Dubbo 一致性哈希虚拟节点
- [x] 可观测性排障：OpenTelemetry `traceId` 瀑布图定位慢 SQL / Full GC STW / 锁竞争
- [x] 容量评估计算器：基于 Little 法则（`L = λ × W`）估算 Pod / 线程 / 分库分表 / Kafka 分区

---

## 本地运行与构建

确保本地已安装 Node.js（建议 18+）及 npm / bun。

```bash
# 1. 克隆仓库
git clone https://github.com/javaeer/dancing-java.git
cd dancing-java

# 2. 安装依赖
npm install

# 3. 启动开发服务器（默认监听 http://localhost:3000）
npm run dev

# 4. 类型检查
npm run lint

# 5. 构建生产产物
npm run build

# 6. 本地预览生产构建
npm run preview
```

---

## 说明

- 本项目为纯前端交互式教学可视化，所有哈希计算、冲突演示、扩容分流与分布统计均在浏览器本地实时运行，无需后端服务或 API Key。
- 仿真引擎严格复刻 JDK 8 关键规则（`hashCode`、扰动异或、掩码寻址、高低位拆分、`tableSizeFor`、`MIN_TREEIFY_CAPACITY` 延迟树化）；红黑树视图用于展示树化后的平衡着色结构与节点层级关系。
- Apache-2.0 License
