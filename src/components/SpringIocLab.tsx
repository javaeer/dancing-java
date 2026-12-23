import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronLeft, ChevronRight, RotateCcw, XCircle } from 'lucide-react';

interface CacheStep {
  title: string;
  action: string;
  detail: string;
  l1: string[];
  l2: string[];
  l3: string[];
  aopNote: string;
  errorState?: boolean;
}

function getCircularSteps(aopEnabled: boolean, constructorMode: boolean): CacheStep[] {
  if (constructorMode) {
    return [
      {
        title: '1. 开始构造 A(B b)',
        action: 'createBeanInstance(A) → 发现需要参数 B',
        detail: '构造器参数必须在 A 实例化完成前就传入，此时连原始空对象都还不存在，无法放入三级缓存！',
        l1: [],
        l2: [],
        l3: [],
        aopNote: '未进入属性填充阶段，三级缓存完全帮不上忙。',
      },
      {
        title: '2. 递归构造 B(A a)',
        action: 'createBeanInstance(B) → 发现需要参数 A',
        detail: 'Spring 将 A 和 B 标记为“正在创建中（singletonsCurrentlyInCreation）”，准备回找 A。',
        l1: [],
        l2: [],
        l3: [],
        aopNote: '一/二/三级缓存全空。',
      },
      {
        title: '3. 抛出 BeanCurrentlyInCreationException',
        action: '检测到不可解构造器环路 A → B → A',
        detail: '因为构造器注入必须在对象诞生前解决依赖，Spring 无法提前暴露早期引用，直接启动失败！解决：改用 setter/字段注入或加 @Lazy。',
        l1: [],
        l2: [],
        l3: [],
        aopNote: '经典面试考点：为什么三级缓存救不了构造器循环依赖？',
        errorState: true,
      },
    ];
  }

  return [
    {
      title: '1. 实例化 A 并暴露工厂',
      action: 'doCreateBean(A) → 反射 new A() → addSingletonFactory(A)',
      detail: 'A 已分配内存（半成品，属性 b=null）。Spring 把获取 A 的 lambda ObjectFactory 放进三级缓存 singletonFactories。',
      l1: [],
      l2: [],
      l3: ['A → () -> getEarlyBeanReference(A)'],
      aopNote: aopEnabled
        ? '注意：此时尚未生成代理！AOP 代理正常应在初始化后创建，工厂只负责兜底。'
        : '无 AOP 增强，ObjectFactory 到真正被调用时直接返回原始 A。',
    },
    {
      title: '2. A 填充属性发现依赖 B',
      action: 'populateBean(A) → getBean("b")',
      detail: 'A 在赋值字段 b 时触发递归，转去创建并实例化 B，同样将 B 的 ObjectFactory 写入三级缓存。',
      l1: [],
      l2: [],
      l3: ['A → ObjectFactory(A)', 'B → ObjectFactory(B)'],
      aopNote: aopEnabled
        ? 'A 和 B 的半成品工厂都在三级缓存就位。'
        : '三级缓存同时托管 A 与 B 的延迟引用工厂。',
    },
    {
      title: '3. B 填充属性反向依赖 A（命中三级缓存）',
      action: 'getSingleton("a") → 调用 L3 工厂 → 升级到 L2',
      detail: aopEnabled
        ? '关键一跳！调用 ObjectFactory(A) 提前执行 SmartInstantiationAwareBeanPostProcessor，生成 Proxy(A)，放入二级缓存 earlySingletonObjects 并从三级移除。'
        : '调用 ObjectFactory(A) 返回原始 A 引用，升级存入二级缓存 earlySingletonObjects，同时从三级移除。',
      l1: [],
      l2: [aopEnabled ? 'Proxy(A)（早期代理）' : 'A（半成品）'],
      l3: ['B → ObjectFactory(B)'],
      aopNote: aopEnabled
        ? '这正是需要三级缓存的原因：避免破坏正常 Bean 生命周期，仅在真发生循环依赖时才提前创建代理！'
        : '若再出现第三个 Bean C 依赖 A，直接从二级缓存拿同一对象，确保单例唯一性。',
    },
    {
      title: '4. B 拿到 A 引用并完成初始化',
      action: 'B.a = ' + (aopEnabled ? 'Proxy(A)' : 'A') + ' → initializeBean(B) → 移入 L1',
      detail: 'B 顺利完成属性注入与初始化回调，晋升至一级缓存 singletonObjects（成品池），同时清理 B 在 L3 的工厂。',
      l1: ['B（成品）'],
      l2: [aopEnabled ? 'Proxy(A)（早期代理）' : 'A（半成品）'],
      l3: [],
      aopNote: 'B 内部持有的已经是最终对外暴露的 A 引用（不会出现代理不一致）。',
    },
    {
      title: '5. A 完成初始化并晋升成品池',
      action: 'A.b = B → initializeBean(A) → 移入 L1',
      detail: aopEnabled
        ? 'A 完成初始化时检测到已在 L2 提前生成了 Proxy(A)，直接使用该代理对象存入 L1，清空 L2，防止重复创建两个不同代理！'
        : 'A 完成初始化，正式移入一级缓存 singletonObjects，清空二级缓存 earlySingletonObjects。',
      l1: ['B（成品）', aopEnabled ? 'Proxy(A)（唯一成品）' : 'A（成品）'],
      l2: [],
      l3: [],
      aopNote: '循环依赖安全闭环！容器中 A、B 均为完整单例。',
    },
  ];
}

export function SpringIocLab() {
  const [aopEnabled, setAopEnabled] = useState(true);
  const [constructorMode, setConstructorMode] = useState(false);
  const [stepIdx, setStepIdx] = useState(2);

  // Boot 3 Auto-Configuration Toggles
  const [hasHikariClass, setHasHikariClass] = useState(true);
  const [hasCustomDsBean, setHasCustomDsBean] = useState(false);

  const steps = getCircularSteps(aopEnabled, constructorMode);
  const clampedIdx = Math.min(stepIdx, steps.length - 1);
  const step = steps[clampedIdx];

  const autoConfigResult = !hasHikariClass
    ? { status: 'skip' as const, reason: '类路径缺失 HikariDataSource.class → @ConditionalOnClass 不满足，直接跳过装配。' }
    : hasCustomDsBean
      ? { status: 'override' as const, reason: '容器已存在用户自定义 DataSource Bean → @ConditionalOnMissingBean 让位，避免覆盖用户配置。' }
      : { status: 'active' as const, reason: '满足全部条件 → 自动向 IoC 容器注册默认 HikariDataSource Bean。' };

  return (
    <div id="spring-cache" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      {/* Hero */}
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v2 第一波 · Spring Framework & Spring Boot 3 核心机制（补齐 0% 生态盲区）
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          IoC 三级缓存解循环依赖与 Boot 3 自动装配
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          真实 Java 后端 JD 几乎 100% 要求 Spring Boot。本实验直观拆解两个最高频原理追问：
          <strong>为什么解决循环依赖非得要三级缓存（而不是二级）？</strong>
          以及 <strong>Spring Boot 3 自动装配的条件过滤链路是怎么跑起来的？</strong>
        </p>
      </section>

      {/* Lab 1: 3-Level Cache Visualizer */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · DefaultSingletonBeanRegistry</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              三级缓存解环步进器（Bean A ⇄ Bean B）
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setConstructorMode((c) => !c);
                setStepIdx(0);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded border cursor-pointer transition-colors ${
                constructorMode
                  ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
                  : 'border-[#E2E6EC] bg-white text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {constructorMode ? '模式：构造器注入（会报错）' : '模式：Setter/字段注入'}
            </button>

            <button
              type="button"
              onClick={() => setAopEnabled((a) => !a)}
              disabled={constructorMode}
              className={`px-3 py-1.5 text-xs font-semibold rounded border cursor-pointer transition-colors disabled:opacity-40 ${
                aopEnabled && !constructorMode
                  ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                  : 'border-[#E2E6EC] bg-white text-[#475569]'
              }`}
            >
              AOP 代理：{aopEnabled ? '开启' : '关闭'}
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

        <div className="p-6 space-y-6 canvas-grid">
          {/* 3 Cache Pools */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white border-2 border-[#0F766E]/40 rounded-lg p-4 space-y-3 min-h-[150px]">
              <div>
                <div className="text-[11px] font-mono text-[#0F766E] font-semibold">L1 一级缓存</div>
                <div className="text-xs font-mono font-bold text-[#0F172A]">singletonObjects</div>
                <div className="text-[11px] text-[#64748B]">完整初始化的单例成品池</div>
              </div>
              <div className="space-y-1.5">
                {step.l1.length === 0 ? (
                  <div className="text-xs font-mono text-[#94A3B8]">（空）</div>
                ) : (
                  step.l1.map((item) => (
                    <div key={item} className="px-2.5 py-1.5 rounded bg-[#F0FDFA] border border-[#99F6E4] text-xs font-mono font-semibold text-[#0F766E]">
                      {item}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border-2 border-[#1D4ED8]/40 rounded-lg p-4 space-y-3 min-h-[150px]">
              <div>
                <div className="text-[11px] font-mono text-[#1D4ED8] font-semibold">L2 二级缓存</div>
                <div className="text-xs font-mono font-bold text-[#0F172A]">earlySingletonObjects</div>
                <div className="text-[11px] text-[#64748B]">早期半成品 / 提前暴露的代理</div>
              </div>
              <div className="space-y-1.5">
                {step.l2.length === 0 ? (
                  <div className="text-xs font-mono text-[#94A3B8]">（空）</div>
                ) : (
                  step.l2.map((item) => (
                    <div key={item} className="px-2.5 py-1.5 rounded bg-[#EFF6FF] border border-[#BFDBFE] text-xs font-mono font-semibold text-[#1D4ED8]">
                      {item}
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border-2 border-[#B45309]/40 rounded-lg p-4 space-y-3 min-h-[150px]">
              <div>
                <div className="text-[11px] font-mono text-[#B45309] font-semibold">L3 三级缓存</div>
                <div className="text-xs font-mono font-bold text-[#0F172A]">singletonFactories</div>
                <div className="text-[11px] text-[#64748B]">ObjectFactory 延迟代理工厂</div>
              </div>
              <div className="space-y-1.5">
                {step.l3.length === 0 ? (
                  <div className="text-xs font-mono text-[#94A3B8]">（空）</div>
                ) : (
                  step.l3.map((item) => (
                    <div key={item} className="px-2.5 py-1.5 rounded bg-[#FFFBEB] border border-[#FDE68A] text-xs font-mono font-semibold text-[#B45309]">
                      {item}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Step Narrative */}
          <div
            className={`p-5 rounded-lg border space-y-2 ${
              step.errorState
                ? 'bg-[#FEF2F2] border-[#FECACA]'
                : 'bg-white border-[#E2E6EC]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className={`text-sm font-bold flex items-center gap-2 ${step.errorState ? 'text-[#B91C1C]' : 'text-[#0F172A]'}`}>
                {step.errorState && <AlertTriangle className="w-4 h-4" />}
                {step.title}
              </div>
              <span className="text-xs font-mono text-[#1D4ED8]">{step.action}</span>
            </div>
            <p className="text-xs leading-relaxed text-[#334155]">{step.detail}</p>
            <div className="pt-2 border-t border-[#E2E6EC]/80 text-xs text-[#64748B]">
              <span className="font-semibold text-[#0F172A]">面试追问点：</span>
              {step.aopNote}
            </div>
          </div>

          {/* 3-line essence summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
              <div className="font-semibold text-[#0F172A]">为什么不能砍掉三级缓存只留两级？</div>
              <p className="text-[#475569] leading-relaxed">
                如果只留两级缓存，Spring 就必须在刚实例化后<strong>不管有没有循环依赖</strong>都立即提前创建 AOP 代理，这违背了 Spring「在 Bean 初始化完成后才生成代理」的生命周期设计规范。
              </p>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-md p-4 space-y-1">
              <div className="font-semibold text-[#0F172A]">什么情况三级缓存也救不了？</div>
              <p className="text-[#475569] leading-relaxed">
                ① <strong>构造器注入</strong>的循环依赖（实例化前就要参数）；② <strong>@Scope("prototype")</strong> 多例循环依赖（不进缓存）；③ 部分 <strong>@Async</strong> 代理后置处理引发的不一致问题。
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: Spring Boot 3 Auto-Configuration Pipeline */}
      <section id="spring-boot3" className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · Spring Boot 3.x 条件过滤链路</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              自动装配流水线（以 DataSourceAutoConfiguration 为例）
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none px-3 py-1.5 rounded border border-[#E2E6EC] bg-white">
              <input
                type="checkbox"
                checked={hasHikariClass}
                onChange={(e) => setHasHikariClass(e.target.checked)}
                className="accent-[#1D4ED8]"
              />
              <span>类路径存在 HikariCP</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer select-none px-3 py-1.5 rounded border border-[#E2E6EC] bg-white">
              <input
                type="checkbox"
                checked={hasCustomDsBean}
                onChange={(e) => setHasCustomDsBean(e.target.checked)}
                className="accent-[#1D4ED8]"
              />
              <span>用户自定义 @Bean DataSource</span>
            </label>
          </div>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="p-4 rounded-lg border border-[#E2E6EC] bg-[#F8FAFC] space-y-1.5">
              <div className="text-[11px] font-mono text-[#1D4ED8] font-semibold">STEP 01</div>
              <div className="text-xs font-mono font-bold text-[#0F172A]">@SpringBootApplication</div>
              <p className="text-[11px] text-[#475569] leading-relaxed">
                组合注解激活 @EnableAutoConfiguration，引入 AutoConfigurationImportSelector。
              </p>
            </div>

            <div className="p-4 rounded-lg border border-[#E2E6EC] bg-[#F8FAFC] space-y-1.5">
              <div className="text-[11px] font-mono text-[#1D4ED8] font-semibold">STEP 02</div>
              <div className="text-xs font-mono font-bold text-[#0F172A]">AutoConfiguration.imports</div>
              <p className="text-[11px] text-[#475569] leading-relaxed">
                <strong>Boot 3 关键变化：</strong>从 META-INF/spring/*.AutoConfiguration.imports 读取候选类，替代旧版 spring.factories。
              </p>
            </div>

            <div className={`p-4 rounded-lg border space-y-1.5 ${hasHikariClass ? 'border-[#0F766E] bg-[#F0FDFA]' : 'border-[#FECACA] bg-[#FEF2F2]'}`}>
              <div className="text-[11px] font-mono font-semibold text-[#0F172A]">STEP 03 · 依赖检查</div>
              <div className="text-xs font-mono font-bold text-[#0F172A]">@ConditionalOnClass</div>
              <p className="text-[11px] text-[#334155]">
                {hasHikariClass ? '✓ 检测到 HikariDataSource.class，放行进入下一步。' : '✗ 未检测到 HikariDataSource.class，提前过滤剔除。'}
              </p>
            </div>

            <div
              className={`p-4 rounded-lg border space-y-1.5 ${
                !hasHikariClass
                  ? 'border-[#E2E6EC] bg-[#F8FAFC] opacity-50'
                  : hasCustomDsBean
                    ? 'border-[#FDE68A] bg-[#FFFBEB]'
                    : 'border-[#0F766E] bg-[#F0FDFA]'
              }`}
            >
              <div className="text-[11px] font-mono font-semibold text-[#0F172A]">STEP 04 · 覆盖让位</div>
              <div className="text-xs font-mono font-bold text-[#0F172A]">@ConditionalOnMissingBean</div>
              <p className="text-[11px] text-[#334155]">
                {!hasHikariClass
                  ? '未到达本步'
                  : hasCustomDsBean
                    ? '⊘ 发现用户自定义 Bean，默认配置主动让位。'
                    : '✓ 容器无同名/同类型 Bean，注册默认 DataSource。'}
              </p>
            </div>
          </div>

          <div
            className={`p-4 rounded-md border flex items-center gap-3 text-xs font-semibold ${
              autoConfigResult.status === 'active'
                ? 'bg-[#F0FDFA] border-[#99F6E4] text-[#0F766E]'
                : autoConfigResult.status === 'override'
                  ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#B45309]'
                  : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
            }`}
          >
            {autoConfigResult.status === 'active' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{autoConfigResult.reason}</span>
          </div>
        </div>
      </section>
    </div>
  );
}
