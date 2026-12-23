import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero, StepController, useAutoStep } from './lab/LabKit';

const MCP_STEPS = [
  { who: 'Host App → MCP Client', title: '1. 连接发现与能力握手（initialize / tools/list）', payload: '{"jsonrpc":"2.0","method":"tools/list","id":1}', desc: 'Spring AI 应用启动时通过 Streamable HTTP / stdio 向 MCP Server 拉取可用工具的 JSON Schema 描述（含参数类型与用途说明）。' },
  { who: 'User Prompt → LLM', title: '2. 注入工具 Schema 与系统约束', payload: 'messages: [system, user("查订单 9021 物流")] + tools: [get_order_shipping]', desc: 'LLM 并不直接连你的数据库！它只根据语义判断“我需要调用 get_order_shipping(orderId=9021)”。' },
  { who: 'LLM → Host App', title: '3. 输出结构化 tool_call 指令（暂停生成）', payload: '{"tool":"get_order_shipping","args":{"orderId":"9021"}}', desc: '模型停止吐字，返回结构化调用请求；此时必须在 Host 侧校验权限、租户隔离与参数合法性（绝不能盲信模型入参！）。' },
  { who: 'MCP Client → MCP Server', title: '4. 安全执行业务 RPC / 只读 SQL 查询', payload: '{"jsonrpc":"2.0","method":"tools/call","params":{"name":"get_order_shipping"}}', desc: 'MCP Server 携带真实登录态校验“9021 是否属于当前用户”，执行只读查询并返回精简 JSON 结果（避免把 50KB 脏字段塞爆上下文）。' },
  { who: 'Host → LLM → SSE Stream', title: '5. 回填工具结果并流式输出最终答案', payload: 'role: "tool", content: "{status: 派送中, eta: 今日 18:00}"', desc: '模型消费真实事实数据，通过 SSE 逐 Token 流畅返回给前端用户，附带引用来源与取消中断信号（Cancellation）。' },
];

export function McpAgentLab() {
  const pager = useAutoStep(MCP_STEPS.length, 2100);
  const st = MCP_STEPS[pager.step];

  const [systemTokens, setSystemTokens] = useState(800);
  const [toolSchemaTokens, setToolSchemaTokens] = useState(1800);
  const [historyTokens, setHistoryTokens] = useState(2400);
  const [ragTokens, setRagTokens] = useState(2200);
  const budget = 8192;
  const used = systemTokens + toolSchemaTokens + historyTokens + ragTokens;
  const overflow = used > budget;

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="mcp-flow"
        eyebrow="v4 市场硬缺口补齐 · 2025–2026 AI 后端前沿"
        title="MCP 协议交互时序、Tool Calling 护栏与 Token 预算控制"
        description={
          <>
            纯 RAG 只能“查文档”，现代 Java 企业后端正全面演进到 <strong className="text-[#0F172A]">Spring AI + MCP（Model Context Protocol）</strong> 编排工具调用与 Agent 工作流。
            逐步拆解协议交互闭环，并实时监控上下文窗口膨胀与成本失控风险。
          </>
        }
      />

      {/* Lab 1: MCP Sequence */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · MCP JSON-RPC 工具调用闭环</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{st.title}</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-center">
            {[
              { name: 'LLM 模型服务', sub: '决策调用工具 & 汇总答案', active: pager.step === 1 || pager.step === 2 || pager.step === 4 },
              { name: 'Spring AI Host + Client', sub: '鉴权 · 预算 · 编排 · SSE', active: pager.step === 0 || pager.step === 2 || pager.step === 4 },
              { name: 'MCP Server (业务工具)', sub: '标准化 Schema + 租户校验', active: pager.step === 0 || pager.step === 3 },
            ].map((node) => (
              <div
                key={node.name}
                className={`p-4 rounded-lg border-2 transition-colors ${
                  node.active ? 'bg-[#EFF6FF] border-[#1D4ED8]' : 'bg-white border-[#E2E6EC]'
                }`}
              >
                <div className="font-bold text-[#0F172A]">{node.name}</div>
                <div className="text-[11px] font-mono text-[#64748B] mt-0.5">{node.sub}</div>
              </div>
            ))}
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-2 text-xs">
            <div className="font-mono font-semibold text-[#1D4ED8]">{st.who}</div>
            <pre className="p-3 rounded bg-[#F8FAFC] border border-[#E2E6EC] font-mono text-[11px] text-[#0F172A] overflow-x-auto subtle-scroll">
              {st.payload}
            </pre>
            <p className="text-[#334155] leading-relaxed">{st.desc}</p>
          </div>
        </div>

        <StepController
          step={pager.step}
          total={MCP_STEPS.length}
          label={st.title}
          isPlaying={pager.isPlaying}
          onPrev={pager.prev}
          onNext={pager.next}
          onTogglePlay={pager.togglePlay}
          onReset={pager.reset}
        />
      </section>

      {/* Lab 2: Context Token Budget */}
      <section id="mcp-budget" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · 上下文窗口预算与成本压缩</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              挂了 40 个 MCP 工具时，光是 Schema 就可能吃掉一半 Token！
            </h2>
          </div>
          <span className={`font-mono text-xs font-bold tabular-nums ${overflow ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
            {used.toLocaleString()} / {budget.toLocaleString()} tokens {overflow ? '（超限截断！）' : ''}
          </span>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {/* Stacked bar */}
          <div className="h-5 w-full bg-[#F1F5F9] rounded-full overflow-hidden flex">
            <div style={{ width: `${Math.min(100, (systemTokens / budget) * 100)}%` }} className="bg-[#475569] h-full" title="System" />
            <div style={{ width: `${Math.min(100, (toolSchemaTokens / budget) * 100)}%` }} className="bg-[#B45309] h-full" title="Tool Schemas" />
            <div style={{ width: `${Math.min(100, (historyTokens / budget) * 100)}%` }} className="bg-[#1D4ED8] h-full" title="History" />
            <div style={{ width: `${Math.min(100, (ragTokens / budget) * 100)}%` }} className="bg-[#0F766E] h-full" title="RAG / Tool Result" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {[
              { label: 'System Prompt', val: systemTokens, max: 2000, set: setSystemTokens, color: '#475569' },
              { label: 'MCP Tool Schemas', val: toolSchemaTokens, max: 4500, set: setToolSchemaTokens, color: '#B45309' },
              { label: '多轮对话历史', val: historyTokens, max: 5000, set: setHistoryTokens, color: '#1D4ED8' },
              { label: 'RAG / 工具返回', val: ragTokens, max: 4500, set: setRagTokens, color: '#0F766E' },
            ].map((s) => (
              <label key={s.label} className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg p-3 space-y-1.5 block">
                <div className="flex justify-between">
                  <span className="font-semibold text-[#0F172A]">{s.label}</span>
                  <span className="font-mono font-bold" style={{ color: s.color }}>{s.val}</span>
                </div>
                <input
                  type="range"
                  min={200}
                  max={s.max}
                  step={200}
                  value={s.val}
                  onChange={(e) => s.set(Number(e.target.value))}
                  className="w-full accent-[#1D4ED8]"
                />
              </label>
            ))}
          </div>
          <p className="text-xs text-[#475569] leading-relaxed">
            生产优化三招：① <strong>工具动态检索挂载</strong>（先按意图召回 Top-5 工具而非全量 40 个）；② <strong>多轮历史滚动摘要</strong>（旧轮次压缩成 150 字要点）；③ <strong>工具返回裁剪字段</strong>（只返回模型决策需要的 5 个字段）。
          </p>
        </div>
      </section>

      <CodeSnippet
        title="Spring AI MCP Server 暴露只读受控工具示例"
        lang="Java"
        code={`@Tool(description = "按订单号查询当前用户的物流状态（仅支持只读查询）")
public ShippingDto getOrderShipping(@ToolParam(description = "订单号") String orderId) {
    // 强制从安全上下文读取租户/用户，绝不让 LLM 传 userId 防止 Prompt 注入越权！
    Long currentUserId = SecurityCtx.requireUserId();
    return orderQueryService.findShippingOwnedBy(orderId, currentUserId);
}`}
        note="安全底线：任何写操作（退款/删单/发邮件）必须加「人工确认（Human-in-the-loop）」与最大调用轮次上限（maxIterations=5），防止死循环烧干 Token。"
      />

      <FollowUpPanel
        items={[
          {
            q: 'MCP 和传统直接写 Function Calling 有什么本质区别？',
            intent: '考察协议标准化理解',
            answer:
              'Function Calling 耦合在各家模型厂商 SDK 的请求体里；MCP 相当于 AI 时代的“USB-C 接口”：业务工具只需实现一次 MCP Server，就能同时被 Spring AI、桌面端助手、其他 Agent 平台即插即用复用，且天然解耦权限审计与连接生命周期。',
          },
          {
            q: '流式 SSE 输出 AI 回答时，用户点了“停止生成”后端怎么做？',
            intent: '考察后端资源与成本治理',
            answer:
              '客户端断开 HTTP 连接后，WebFlux/Reactor 会触发 cancel 信号，必须将 Cancellation 向下游模型 HTTP 请求透传立即中断生成，避免后台继续白烧昂贵的 Output Token 并占用工作线程。',
          },
        ]}
      />
    </div>
  );
}
