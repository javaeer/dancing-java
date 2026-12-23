import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

interface PitfallItem {
  id: string;
  title: string;
  reason: string;
  symptom: string;
  badCode: string;
  fix: string;
}

const TX_PITFALLS: PitfallItem[] = [
  {
    id: 'self_call',
    title: '1. 同类内部自调用（this.inner()）',
    reason: '绕过 Spring AOP 动态代理对象，直接调原始目标实例。',
    symptom: '外层无事务、内层有 @Transactional，内层抛异常完全不回滚！',
    badCode: `public void outer() {\n  this.inner(); // 绕过代理!\n}\n@Transactional\npublic void inner() { ... }`,
    fix: '拆分到独立 Service Bean 调用，或使用 AopContext.currentProxy() / TransactionTemplate 编程式事务。',
  },
  {
    id: 'checked_ex',
    title: '2. 抛出受检异常（IOException）',
    reason: '默认 rollbackFor 仅回滚 RuntimeException 与 Error。',
    symptom: '捕获或上抛 IOException / SQLException 后前半段写入照样提交！',
    badCode: `@Transactional\npublic void upload() throws IOException {\n  repo.save(meta);\n  throw new IOException("disk full"); // 不回滚!\n}`,
    fix: '显式声明 @Transactional(rollbackFor = Exception.class)。',
  },
  {
    id: 'swallow',
    title: '3. try-catch 吞掉异常未重抛',
    reason: 'AOP 切面根本不知道方法内部报错了。',
    symptom: '打了一条 error 日志就正常 return，数据库提交了半成品脏数据。',
    badCode: `@Transactional\npublic void pay() {\n  try { updateBalance(); }\n  catch (Exception e) { log.error(e); } // 吞异常!\n}`,
    fix: '重新抛出运行时异常，或手动调用 TransactionAspectSupport.currentTransactionStatus().setRollbackOnly()。',
  },
  {
    id: 'private_final',
    title: '4. 标在 private / final / static 方法上',
    reason: 'JDK 动态代理无法拦截非接口方法，CGLIB 无法重写 private/final/static。',
    symptom: '没有任何编译报错，但事务切面根本没有生效。',
    badCode: `@Transactional\nprivate void deduct() { ... } // 静默失效!`,
    fix: '事务入口方法必须是 public 非 final 非 static 实例方法。',
  },
  {
    id: 'wrong_prop',
    title: '5. Propagation 配置错误（SUPPORTS / NOT_SUPPORTED）',
    reason: '没有外层事务时 SUPPORTS 直接以无事务模式运行。',
    symptom: '测试时有人包了外层事务正常，独立入口调用时异常不回滚。',
    badCode: `@Transactional(propagation = Propagation.SUPPORTS)\npublic void createOrder() { ... }`,
    fix: '写操作保持默认 REQUIRED；独立审计日志用 REQUIRES_NEW（警惕长事务互锁）。',
  },
  {
    id: 'async_thread',
    title: '6. 方法内新开子线程写库',
    reason: 'Spring 事务上下文（ConnectionHolder）绑定在当前 ThreadLocal 上。',
    symptom: '主线程与异步线程各自用不同数据库连接，彼此看不到对方也无法一起回滚。',
    badCode: `@Transactional\npublic void handle() {\n  orderRepo.save(o);\n  executor.submit(() -> logRepo.save(l)); // 独立事务!\n}`,
    fix: '将事务范围收敛在单线程内，跨线程通知改用 TransactionSynchronizationManager.afterCommit() 发事件或 MQ。',
  },
  {
    id: 'remote_io',
    title: '7. 事务里夹杂 HTTP / RPC 远程调用',
    reason: '严格来说不是“不回滚”，而是生产头号雪崩陷阱！',
    symptom: '下游抖动 3 秒 = 数据库连接池被死死占住 3 秒，全站接口瞬间超时。',
    badCode: `@Transactional\npublic void order() {\n  db.insert(o);\n  rpc.callThirdParty(); // 致命：长事务占连接!\n}`,
    fix: '把 RPC 移到事务之外，使用「TransactionTemplate 编程式小事务」精准包裹纯粹的 DB 写操作。',
  },
];

export function SpringPitfallsLab() {
  const [selectedId, setSelectedId] = useState(TX_PITFALLS[0].id);
  const [cpuCores, setCpuCores] = useState(8);
  const [spindles, setSpindles] = useState(2);

  const item = TX_PITFALLS.find((p) => p.id === selectedId) ?? TX_PITFALLS[0];
  // Official HikariCP PostgreSQL/MySQL sizing rule of thumb: (core_count * 2) + effective_spindle_count
  const recommendedPool = cpuCores * 2 + spindles;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="tx-pitfalls"
        eyebrow="v4 市场硬缺口补齐 · Spring 生产高频踩坑实录"
        title="@Transactional 7 大失效场景与 HikariCP 连接池反直觉调优"
        description={
          <>
            比起背诵 Spring 源码类图，真实面试与线上事故更常考：为什么你的 <span className="font-mono text-[#B91C1C]">@Transactional</span> 没回滚？
            为什么把数据库连接池从 20 调到 200 之后系统反而变慢了一倍？
          </>
        }
      />

      {/* Lab 1: 7 Tx Pitfalls */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#B91C1C] font-medium">实验 01 · AOP 事务代理失效排查板</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            点击任意高频坑位查看反例代码、根因与正确修复方式
          </h2>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-1.5">
            {TX_PITFALLS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedId(p.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  selectedId === p.id
                    ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'border-[#E2E6EC] bg-white text-[#334155] hover:bg-[#F8FAFC]'
                }`}
              >
                {p.title}
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 space-y-4">
            <CodeSnippet
              title={`反例：${item.title}`}
              lang="Java"
              code={item.badCode}
              note={`事故现象：${item.symptom}`}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-4 rounded-lg bg-[#FEF2F2] border border-[#FECACA] space-y-1">
                <div className="font-bold text-[#B91C1C]">底层根因</div>
                <p className="text-[#7F1D1D] leading-relaxed">{item.reason}</p>
              </div>
              <div className="p-4 rounded-lg bg-[#F0FDFA] border border-[#99F6E4] space-y-1">
                <div className="font-bold text-[#0F766E]">推荐修复</div>
                <p className="text-[#115E59] leading-relaxed">{item.fix}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: HikariCP Sizing */}
      <section id="hikari-pool" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · HikariCP 官方连接池估算公式</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            connections = (CPU_core × 2) + effective_spindle_count（别再盲配 200！）
          </h2>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-center text-xs">
          <label className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-4 space-y-2 block">
            <div className="flex justify-between">
              <span className="font-semibold text-[#0F172A]">数据库服务器 CPU 核数</span>
              <span className="font-mono font-bold text-[#1D4ED8]">{cpuCores}C</span>
            </div>
            <input type="range" min={2} max={32} step={2} value={cpuCores} onChange={(e) => setCpuCores(Number(e.target.value))} className="w-full accent-[#1D4ED8]" />
          </label>
          <label className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-4 space-y-2 block">
            <div className="flex justify-between">
              <span className="font-semibold text-[#0F172A]">有效磁盘并发度</span>
              <span className="font-mono font-bold text-[#0F766E]">{spindles}</span>
            </div>
            <input type="range" min={1} max={8} step={1} value={spindles} onChange={(e) => setSpindles(Number(e.target.value))} className="w-full accent-[#0F766E]" />
          </label>
          <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-lg p-4 text-center">
            <div className="text-[#1E40AF]">整个 DB 集群最佳总连接数</div>
            <div className="mt-1 text-3xl font-bold font-mono tabular-nums text-[#1D4ED8]">
              ~{recommendedPool}
            </div>
            <div className="text-[10px] text-[#64748B] mt-0.5">需平摊到多个应用 Pod 实例</div>
          </div>
        </div>
        <div className="px-4 sm:px-6 pb-5 text-xs text-[#475569] leading-relaxed">
          反直觉真相：数据库真正同时高效执行的线程受限于自身 CPU 与磁盘通道；过多连接只会制造剧烈的上下文切换、锁竞争与缓冲池争抢。
          线上强烈建议开启 <span className="font-mono text-[#0F172A]">leak-detection-threshold: 5000</span>（5 秒未归还打印调用栈抓连接泄漏）。
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '大项目里为什么越来越多团队建议用 TransactionTemplate 替代 @Transactional？',
            intent: '考察工程稳定性意识',
            answer:
              '注解式事务粒度太粗，容易把方法里的 RPC、缓存更新、文件 IO 全包进长事务，且有 7 种静默失效陷阱；TransactionTemplate 作用域肉眼可见、绝不因自调用失效，能把锁和数据库连接持有时间压到最短。',
          },
          {
            q: 'Spring 的 open-in-view (OSIV) 默认开着为什么被称为生产杀手？',
            intent: '考察 Spring Boot/JPA 常见隐患',
            answer:
              'OSIV 会把数据库 Session/Connection 一直保留到 Controller 视图渲染/JSON 序列化结束！如果接口里发生慢网络写入客户端或第三方调用，会全程霸占数据库连接池。生产环境应显式配置 spring.jpa.open-in-view=false。',
          },
        ]}
      />
    </div>
  );
}
