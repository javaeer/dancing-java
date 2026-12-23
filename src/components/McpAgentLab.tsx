import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero, StepController, useAutoStep } from './lab/LabKit';

const MCP_STEPS = [
  { who: 'Host App → MCP Client', title: '1. 连接发现与能力握手（initialize / tools/list）', payload: '{"jsonrpc":"2.0","method":"tools/list","id":1}', desc: 'Spring AI 应用启动时通过 Streamable HTTP / stdio 向 MCP Server 拉取可用工具的 JSON Schema 描述（含参数类型与用途说明）。', activeNode: 'host' },
  { who: 'User Prompt → LLM', title: '2. 规划与注入工具 Schema', payload: 'messages: [system, user("查订单 9021 物流")] + tools: [get_order_shipping]', desc: 'LLM 并不直接连你的数据库！它只根据语义判断“我需要调用 get_order_shipping(orderId=9021)”。', activeNode: 'plan' },
  { who: 'LLM → Host Auth Guard', title: '3. 权限护栏校验与参数消毒', payload: '{"tool":"get_order_shipping","args":{"orderId":"9021"}}', desc: '模型输出结构化 tool_call；Host 必须校验租户隔离、白名单、参数类型与写操作人工审批（绝不盲信模型入参！）。', activeNode: 'guard' },
  { who: 'MCP Client → MCP Server', title: '4. 安全执行 RPC / 超时重试', payload: '{"jsonrpc":"2.0","method":"tools/call","params":{"name":"get_order_shipping"}}', desc: 'MCP Server 携带真实登录态校验“9021 是否属于当前用户”，执行只读查询并返回精简 JSON 结果（带幂等超时重试）。', activeNode: 'tool' },
  { who: 'Host → LLM → SSE Stream', title: '5. 回填结果、流式输出与中断信号', payload: 'role: "tool", content: "{status: 派送中, eta: 今日 18:00}"', desc: '模型消费真实事实数据，通过 SSE 逐 Token 流式输出；前端点击“停止生成”时向下游透传 Cancellation。', activeNode: 'sse' },
];

export function McpAgentLab() {
  const pager = useAutoStep(MCP_STEPS.length, 2100);
  const st = MCP_STEPS[pager.step];
  const [simulateError, setSimulateError] = useState(false);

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
        eyebrow="v5 深化图解 · 2025–2026 AI 后端前沿"
        title="MCP Agent 执行环路 SVG、权限护栏/中断与 Token 预算控制"
        description={
          <>
            纯 RAG 只能“查文档”，现代 Java 企业后端正全面演进到 <strong className="text-[#0F172A]">Spring AI + MCP（Model Context Protocol）</strong> 编排工具调用与 Agent 工作流。
            逐步拆解 Plan → Guard → Tool Call → Retry/Cancel 闭环，并实时模拟上下文窗口膨胀。
          </>
        }
      />

      {/* Lab 1: Animated Agent Execution Loop SVG */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · MCP JSON-RPC Agent 执行闭环与异常重试</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{st.title}</h2>
          </div>
          <button
            type="button"
            onClick={() => setSimulateError((v) => !v)}
            className={`px-3 py-1.5 rounded border text-xs font-semibold cursor-pointer ${
              simulateError ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]' : 'border-[#CBD5E1] bg-white text-[#475569]'
            }`}
          >
            {simulateError ? '恢复正常调用分支' : '模拟：工具超时 / 错误回灌'}
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="overflow-x-auto subtle-scroll">
            <svg viewBox="0 0 760 198" className="w-full min-w-[580px] block" role="img" aria-label="MCP Agent 执行环路图">
              <defs>
                <marker id="mcpBlue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#1D4ED8" />
                </marker>
                <marker id="mcpRed" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#B91C1C" />
                </marker>
                <marker id="mcpTeal" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#0F766E" />
                </marker>
              </defs>

              {[
                { id: 'host', x: 16, y: 24, w: 128, h: 64, title: '1. Host / Client', sub: 'tools/list 握手' },
                { id: 'plan', x: 168, y: 24, w: 128, h: 64, title: '2. LLM Plan', sub: '选择 tool_call' },
                { id: 'guard', x: 320, y: 24, w: 128, h: 64, title: '3. Auth Guard', sub: '租户/审批/消毒' },
                { id: 'tool', x: 472, y: 24, w: 128, h: 64, title: '4. MCP Server', sub: '只读 RPC 执行' },
                { id: 'sse', x: 624, y: 24, w: 120, h: 64, title: '5. SSE Stream', sub: '输出 + Cancel' },
              ].map((n, idx) => {
                const active = st.activeNode === n.id;
                return (
                  <g key={n.id} onClick={() => pager.setStep(idx)} className="cursor-pointer">
                    <rect
                      x={n.x}
                      y={n.y}
                      width={n.w}
                      height={n.h}
                      rx="8"
                      fill={active ? '#EFF6FF' : '#FFFFFF'}
                      stroke={active ? '#1D4ED8' : '#CBD5E1'}
                      strokeWidth={active ? 2.2 : 1.2}
                    />
                    <text x={n.x + n.w / 2} y={n.y + 28} textAnchor="middle" fontSize="11.5" fontWeight="700" fill={active ? '#1D4ED8' : '#0F172A'}>
                      {n.title}
                    </text>
                    <text x={n.x + n.w / 2} y={n.y + 47} textAnchor="middle" fontSize="10" fill="#475569">
                      {n.sub}
                    </text>
                    {idx < 4 && (
                      <line x1={n.x + n.w} y1="56" x2={n.x + n.w + 20} y2="56" stroke="#1D4ED8" strokeWidth="1.8" markerEnd="url(#mcpBlue)" />
                    )}
                  </g>
                );
              })}

              {/* Feedback loop: retry/error */}
              <path
                d="M 536 88 L 536 138 L 232 138 L 232 92"
                fill="none"
                stroke={simulateError ? '#B91C1C' : '#0F766E'}
                strokeWidth={simulateError ? 2.4 : 1.6}
                strokeDasharray={simulateError ? '6 4' : undefined}
                markerEnd={simulateError ? 'url(#mcpRed)' : 'url(#mcpTeal)'}
              />
              <rect x="278" y="122" width="212" height="30" rx="6" fill={simulateError ? '#FEF2F2' : '#F0FDFA'} stroke={simulateError ? '#B91C1C' : '#0F766E'} />
              <text x="384" y="141" textAnchor="middle" fontSize="10" fontWeight="600" fill={simulateError ? '#B91C1C' : '#0F766E'}>
                {simulateError ? '⚠ Timeout/5xx → 结构化错误回灌 LLM 重试 (≤2次)' : 'Tool Result 回填上下文继续推理'}
              </text>

              {/* SSE Cancel rail */}
              <path d="M 684 88 L 684 172 L 80 172 L 80 92" fill="none" stroke="#64748B" strokeWidth="1.3" strokeDasharray="4 4" markerEnd="url(#mcpBlue)" />
              <rect x="268" y="159" width="232" height="22" rx="4" fill="#F8FAFC" stroke="#CBD5E1" />
              <text x="384" y="174" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#475569">
                用户点击停止 → AbortController / Cancellation 透传
              </text>
            </svg>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-2 text-xs">
            <div className="font-mono font-semibold text-[#1D4ED8]">{st.who}</div>
            <pre className="p-3 rounded bg-[#F8FAFC] border border-[#E2E6EC] font-mono text-[11px] text-[#0F172A] overflow-x-auto subtle-scroll">
              {simulateError
                ? '{"jsonrpc":"2.0","error":{"code":-32001,"message":"shipping-rpc timeout after 1500ms, retryable=true"}}'
                : st.payload}
            </pre>
            <p className="text-[#334155] leading-relaxed">
              {simulateError
                ? '生产中工具失败不能直接抛出 500 炸毁对话，也不能无限重试烧干 Token：应返回结构化 isError=true 提示模型降级回复或携带退避上限（maxIterations=5）终止。'
                : st.desc}
            </p>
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
