import { useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, ShieldAlert } from 'lucide-react';

type LoaderScenario = 'string' | 'custom' | 'jdbc' | 'tomcat';

const SCENARIO_DATA: Record<
  LoaderScenario,
  {
    label: string;
    className: string;
    isBroken: boolean;
    handler: string;
    summary: string;
    layers: Array<{
      name: string;
      scope: string;
      delegation: string;
      active: 'hit' | 'pass' | 'skip' | 'tccl';
    }>;
  }
> = {
  string: {
    label: '正常委派：java.lang.String',
    className: 'java.lang.String',
    isBroken: false,
    handler: 'Bootstrap ClassLoader',
    summary:
      '即使你在项目里自己写了一个假的 java.lang.String，请求依然会一路向上委派到最顶层的 Bootstrap ClassLoader 并直接返回 JDK 原生类，彻底防止核心 API 被篡改。',
    layers: [
      { name: 'Bootstrap ClassLoader', scope: 'JDK/lib/rt.jar（C++ 实现）', delegation: '命中加载 ✓', active: 'hit' },
      { name: 'Extension ClassLoader', scope: 'JDK/lib/ext/*.jar', delegation: '向上委派 ↑', active: 'pass' },
      { name: 'Application ClassLoader', scope: '项目 ClassPath', delegation: '向上委派 ↑', active: 'pass' },
    ],
  },
  custom: {
    label: '正常委派：业务类 UserService',
    className: 'com.app.UserService',
    isBroken: false,
    handler: 'Application ClassLoader',
    summary:
      '先向上询问 Bootstrap 与 Extension，两者均未找到后才逐级向下回退，最终由 Application ClassLoader 从业务 ClassPath 加载。',
    layers: [
      { name: 'Bootstrap ClassLoader', scope: 'JDK/lib/rt.jar', delegation: '未找到 ↓', active: 'pass' },
      { name: 'Extension ClassLoader', scope: 'JDK/lib/ext/*.jar', delegation: '未找到 ↓', active: 'pass' },
      { name: 'Application ClassLoader', scope: '项目 ClassPath', delegation: '回退加载成功 ✓', active: 'hit' },
    ],
  },
  jdbc: {
    label: '打破场景 1：JDBC SPI',
    className: 'com.mysql.cj.jdbc.Driver',
    isBroken: true,
    handler: 'TCCL → Application ClassLoader',
    summary:
      'DriverManager 位于 rt.jar（Bootstrap 加载），却需要动态实例化业务 ClassPath 里的 MySQL 驱动。为此借助 Thread.currentThread().getContextClassLoader()（TCCL）反向向下委派加载！',
    layers: [
      { name: 'Bootstrap (DriverManager)', scope: '发起 SPI 加载请求', delegation: '通过 TCCL 反向调用 ↓', active: 'tccl' },
      { name: 'Extension ClassLoader', scope: '跳过', delegation: '绕过', active: 'skip' },
      { name: 'Application ClassLoader', scope: 'mysql-connector-j.jar', delegation: '实际加载驱动 ✓', active: 'hit' },
    ],
  },
  tomcat: {
    label: '打破场景 2：Tomcat 多应用隔离',
    className: 'org.springframework.* (v5 vs v6)',
    isBroken: true,
    handler: '独立 WebAppClassLoader',
    summary:
      '同一个 Tomcat 需同时部署依赖 Spring 5 与 Spring 6 的两个应用。因此重写 loadClass() 优先由各自的 WebAppClassLoader 自己加载（类隔离），找不到才交给父加载器 CommonClassLoader。',
    layers: [
      { name: 'Bootstrap / Common ClassLoader', scope: 'JDK 与 Tomcat 公共类', delegation: '仅公共库委派至此', active: 'pass' },
      { name: 'WebAppClassLoader #1 (App A)', scope: 'Spring 5.x (WEB-INF/lib)', delegation: '优先自行加载 ✓', active: 'hit' },
      { name: 'WebAppClassLoader #2 (App B)', scope: 'Spring 6.x (WEB-INF/lib)', delegation: '独立空间互不冲突 ✓', active: 'tccl' },
    ],
  },
};

export function ClassLoaderLab() {
  const [scenario, setScenario] = useState<LoaderScenario>('string');
  const data = SCENARIO_DATA[scenario];

  return (
    <div className="max-w-[1320px] mx-auto px-6">
      <section id="jvm-classloader" className="pt-10 pb-16 border-b border-[#E2E6EC]">
        <div className="max-w-3xl mb-8">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            01. JVM 类加载机制：双亲委派与两大打破场景
          </div>
          <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
            类加载双亲委派模型及打破方式
          </h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
            双亲委派的核心是「<strong>先向上请示父加载器，父找不到再自己加载</strong>」。
            它避免类被重复加载，并保护 JDK 核心类库不被恶意代码替换；但在 JDBC SPI 与 Tomcat 容器隔离场景下，必须被合理打破。
          </p>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center gap-1.5">
            {(Object.keys(SCENARIO_DATA) as LoaderScenario[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setScenario(k)}
                className={`px-3 py-1.5 rounded border text-xs font-medium cursor-pointer whitespace-nowrap transition-colors ${
                  scenario === k
                    ? SCENARIO_DATA[k].isBroken
                      ? 'bg-[#FFFBEB] border-[#D97706] text-[#92400E]'
                      : 'bg-[#0F172A] border-[#0F172A] text-white'
                    : 'bg-white border-[#CBD5E1] text-[#334155]'
                }`}
              >
                {SCENARIO_DATA[k].label}
              </button>
            ))}
          </div>

          <div className="p-6 canvas-grid">
            <div className="max-w-2xl mx-auto space-y-3">
              {data.layers.map((layer, idx) => (
                <div key={layer.name}>
                  <div
                    className={`p-4 rounded-md border flex flex-wrap items-center justify-between gap-3 transition-all ${
                      layer.active === 'hit'
                        ? 'bg-[#F0FDFA] border-[#0F766E] ring-1 ring-[#5EEAD4]'
                        : layer.active === 'tccl'
                          ? 'bg-[#FFFBEB] border-[#D97706]'
                          : layer.active === 'skip'
                            ? 'bg-[#F8FAFC] border-dashed border-[#CBD5E1] opacity-60'
                            : 'bg-white border-[#CBD5E1]'
                    }`}
                  >
                    <div>
                      <div className="font-mono text-sm font-semibold text-[#0F172A]">
                        {layer.name}
                      </div>
                      <div className="text-xs text-[#64748B] mt-0.5">{layer.scope}</div>
                    </div>
                    <div
                      className={`text-xs font-mono font-semibold ${
                        layer.active === 'hit'
                          ? 'text-[#0F766E]'
                          : layer.active === 'tccl'
                            ? 'text-[#B45309]'
                            : 'text-[#475569]'
                      }`}
                    >
                      {layer.delegation}
                    </div>
                  </div>
                  {idx < data.layers.length - 1 && (
                    <div className="flex justify-center py-1 text-[#94A3B8]">
                      {data.isBroken ? (
                        <ArrowDown className="w-4 h-4 text-[#D97706]" />
                      ) : (
                        <ArrowUp className="w-4 h-4 text-[#1D4ED8]" />
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div
              className={`mt-6 p-4 rounded border text-xs leading-relaxed flex items-start gap-2.5 ${
                data.isBroken
                  ? 'bg-[#FFFBEB] border-[#FCD34D] text-[#92400E]'
                  : 'bg-[#EFF6FF]/70 border-[#93C5FD] text-[#1E3A8A]'
              }`}
            >
              {data.isBroken ? (
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E]" />
              )}
              <div>
                <div className="font-semibold mb-1">
                  加载类：<span className="font-mono">{data.className}</span>
                  <span className="mx-2 opacity-60">·</span>
                  最终执行者：<span className="font-mono">{data.handler}</span>
                </div>
                <p>{data.summary}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="py-14 grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
        <div className="p-5 rounded-lg bg-white border border-[#E2E6EC]">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-2">
            JVM 判定两个类「完全相同」的唯一条件
          </h2>
          <p className="text-[#475569] leading-relaxed">
            必须同时满足：<strong>① 全限定类名相同</strong>，且 <strong>② 由同一个 ClassLoader 实例加载</strong>。
            Tomcat 正是利用这一点实现同一 JVM 内不同版本的 Spring/Logback 和平共处（否则会抛出 <span className="font-mono">ClassCastException</span>）。
          </p>
        </div>
        <div className="p-5 rounded-lg bg-white border border-[#E2E6EC]">
          <h2 className="text-sm font-semibold text-[#0F172A] mb-2">
            如何自定义打破双亲委派？
          </h2>
          <p className="text-[#475569] leading-relaxed">
            若想<strong>遵守</strong>双亲委派，只需重写 <span className="font-mono text-[#0F172A]">findClass()</span>；
            若想<strong>打破</strong>双亲委派（如热部署/容器隔离），才需要重写 <span className="font-mono text-[#0F172A]">loadClass()</span> 改变委派顺序。
          </p>
        </div>
      </section>
    </div>
  );
}
