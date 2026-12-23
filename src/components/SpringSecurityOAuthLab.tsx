import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero, StepController, useAutoStep } from './lab/LabKit';

const PKCE_STEPS = [
  { actor: 'Client → 授权服务器', title: '1. 生成 code_verifier 与 SHA-256 摘要', detail: '浏览器/App 随机生成高熵密钥 code_verifier，计算 code_challenge = BASE64URL(SHA256(verifier))，跳往 /authorize 并附带 challenge（绝不传明文 verifier！）。' },
  { actor: '用户登录 → 授权码返回', title: '2. 颁发一次性短效 Authorization Code', detail: '用户完成登录并同意授权，授权服务器记录 (code → code_challenge)，通过 302 回调把一次性 code 返回前端。' },
  { actor: 'Client → /token 端点', title: '3. 持 code + 明文 code_verifier 换票', detail: '前端/BFF 将 code 与当初保存的明文 code_verifier 一起 POST 给 /token 端点，授权服务器重新做 SHA-256 校验是否匹配。' },
  { actor: '防劫持验证通过', title: '4. 签发短效 Access Token + 可轮换 Refresh Token', detail: '即便恶意软件中途截获了 URL 中的 code，因为没有原始 code_verifier 也绝无可能换到 Token！这就是 OAuth 2.1 强制推行 PKCE 的原因。' },
];

const FILTER_CHAIN = [
  { name: 'CORS / Headers', role: '跨域与安全响应头', detail: '放行受信任 Origin，注入 CSP / HSTS / X-Frame-Options。' },
  { name: 'BearerTokenAuth', role: '提取并验签 JWT', detail: '从 Authorization Header 解析 JWT，用 JWKS 公钥校验签名与 exp。' },
  { name: 'ExceptionTranslation', role: '401 / 403 统一拦截', detail: '未登录返回 401 WWW-Authenticate；权限不足返回 403 Forbidden。' },
  { name: 'AuthorizationFilter', role: 'RBAC / Scope 鉴权', detail: '按 URL 与 @PreAuthorize 校验角色，随后仍需 SQL 层防越权！' },
  { name: 'Controller + SQL', role: '业务数据归属校验', detail: '强制 WHERE id = ? AND tenant_id = ? AND user_id = ? 防 BOLA 越权。' },
];

export function SpringSecurityOAuthLab() {
  const pager = useAutoStep(PKCE_STEPS.length, 2100);
  const st = PKCE_STEPS[pager.step];
  const [replayAttack, setReplayAttack] = useState(false);
  const [mitmPkce, setMitmPkce] = useState(true);
  const [activeFilter, setActiveFilter] = useState(1);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="sec-pkce"
        eyebrow="v5 深化图解 · 安全与身份鉴权"
        title="Spring Security 过滤链 SVG、OAuth 2.1 + PKCE 防劫持与 JWT 轮换"
        description={
          <>
            业务研发面试高频考察但最容易答虚的模块：逐步走通 <strong className="text-[#0F172A]">SecurityFilterChain</strong> 流水线，
            亲手切换 <strong className="text-[#B91C1C]">MITM 截获授权码演练</strong> 直观看到 PKCE 的防御价值，以及双 Token 轮换重放检测。
          </>
        }
      />

      {/* Interactive FilterChain Pipeline SVG */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">FilterChain 全景 · 点击任意节点查看拦截职责</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">HTTP 请求如何穿越 Spring Security 6+ 过滤链？</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-4">
          <div className="overflow-x-auto subtle-scroll">
            <svg viewBox="0 0 780 96" className="w-full min-w-[600px] block" role="img" aria-label="Spring Security FilterChain 过滤流水线">
              <defs>
                <marker id="secArr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#1D4ED8" />
                </marker>
              </defs>
              {FILTER_CHAIN.map((f, idx) => {
                const x = 14 + idx * 154;
                const active = idx === activeFilter;
                return (
                  <g key={f.name} onClick={() => setActiveFilter(idx)} className="cursor-pointer">
                    <rect
                      x={x}
                      y="18"
                      width="134"
                      height="58"
                      rx="8"
                      fill={active ? '#EFF6FF' : '#FFFFFF'}
                      stroke={active ? '#1D4ED8' : '#CBD5E1'}
                      strokeWidth={active ? 2 : 1.2}
                    />
                    <text x={x + 67} y="38" textAnchor="middle" fontSize="10" fontFamily="monospace" fill={active ? '#1D4ED8' : '#64748B'} fontWeight="700">
                      0{idx + 1}
                    </text>
                    <text x={x + 67} y="53" textAnchor="middle" fontSize="11" fontWeight="700" fill="#0F172A">
                      {f.name}
                    </text>
                    <text x={x + 67} y="67" textAnchor="middle" fontSize="9.5" fill="#475569">
                      {f.role}
                    </text>
                    {idx < FILTER_CHAIN.length - 1 && (
                      <line x1={x + 134} y1="47" x2={x + 150} y2="47" stroke="#1D4ED8" strokeWidth="1.8" markerEnd="url(#secArr)" />
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg px-4 py-3 text-xs sm:text-[13px] text-[#334155]">
            <strong className="text-[#1D4ED8] font-mono mr-2">{FILTER_CHAIN[activeFilter].name}:</strong>
            {FILTER_CHAIN[activeFilter].detail}
          </div>
        </div>
      </section>

      {/* Lab 1: OAuth 2.1 PKCE Sequence + MITM Toggle */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · OAuth 2.1 PKCE 交互时序与授权码劫持攻防</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{st.title}</h2>
          </div>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md">
            <button
              type="button"
              onClick={() => setMitmPkce(true)}
              className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${mitmPkce ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'}`}
            >
              开启 PKCE（OAuth 2.1）
            </button>
            <button
              type="button"
              onClick={() => setMitmPkce(false)}
              className={`px-2.5 py-1 text-xs font-semibold rounded cursor-pointer ${!mitmPkce ? 'bg-white text-[#B91C1C] shadow-xs' : 'text-[#475569]'}`}
            >
              关闭 PKCE（攻击演练）
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="overflow-x-auto subtle-scroll">
            <svg viewBox="0 0 680 185" className="w-full min-w-[520px] max-w-[780px] mx-auto block" role="img" aria-label="PKCE 防中间人截获授权码示意图">
              <defs>
                <marker id="pkceOk" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#0F766E" />
                </marker>
                <marker id="pkceBlue" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#1D4ED8" />
                </marker>
                <marker id="pkceBad" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#B91C1C" />
                </marker>
              </defs>

              {/* 3 Actors */}
              <rect x="24" y="16" width="150" height="44" rx="8" fill={pager.step === 0 || pager.step === 2 ? '#EFF6FF' : '#FFFFFF'} stroke={pager.step === 0 || pager.step === 2 ? '#1D4ED8' : '#CBD5E1'} strokeWidth="1.8" />
              <text x="99" y="36" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F172A">SPA / Mobile Client</text>
              <text x="99" y="50" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#64748B">{mitmPkce ? '持有 code_verifier' : '无 verifier 校验'}</text>

              <rect x="265" y="16" width="150" height="44" rx="8" fill={pager.step === 1 || pager.step === 3 ? '#EFF6FF' : '#FFFFFF'} stroke={pager.step === 1 || pager.step === 3 ? '#1D4ED8' : '#CBD5E1'} strokeWidth="1.8" />
              <text x="340" y="36" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F172A">Auth Server</text>
              <text x="340" y="50" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#64748B">{mitmPkce ? '存 code_challenge' : '仅校验 code'}</text>

              <rect x="506" y="16" width="150" height="44" rx="8" fill={pager.step === 3 ? '#F0FDFA' : '#FFFFFF'} stroke={pager.step === 3 ? '#0F766E' : '#CBD5E1'} strokeWidth="1.8" />
              <text x="581" y="36" textAnchor="middle" fontSize="11.5" fontWeight="700" fill="#0F172A">Resource API</text>
              <text x="581" y="50" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill="#64748B">验证 JWT 公钥签名</text>

              {/* Normal flow arrows */}
              <line x1="174" y1="32" x2="261" y2="32" stroke="#1D4ED8" strokeWidth="1.8" markerEnd="url(#pkceBlue)" />
              <text x="218" y="26" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#1D4ED8">{mitmPkce ? 'SHA256(v)' : 'authorize'}</text>

              <line x1="265" y1="48" x2="178" y2="48" stroke="#0F766E" strokeWidth="1.8" markerEnd="url(#pkceOk)" />
              <text x="218" y="61" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#0F766E">302 ?code=abc</text>

              <line x1="415" y1="38" x2="502" y2="38" stroke="#0F766E" strokeWidth="1.8" markerEnd="url(#pkceOk)" strokeDasharray={pager.step === 3 ? undefined : '4 3'} />
              <text x="459" y="31" textAnchor="middle" fontSize="9" fontFamily="monospace" fill="#0F766E">JWT 访问</text>

              {/* Attacker MITM box below */}
              <rect x="200" y="102" width="280" height="66" rx="8" fill={mitmPkce ? '#F0FDFA' : '#FEF2F2'} stroke={mitmPkce ? '#0F766E' : '#B91C1C'} strokeWidth="1.6" strokeDasharray="5 3" />
              <text x="340" y="122" textAnchor="middle" fontSize="11.5" fontWeight="700" fill={mitmPkce ? '#0F766E' : '#B91C1C'}>
                {mitmPkce ? '✓ 恶意应用截获了 code，但无法伪造 verifier' : '⚠ 恶意应用截获了 302 回调中的 code=abc！'}
              </text>
              <text x="340" y="140" textAnchor="middle" fontSize="10" fill="#334155">
                {mitmPkce
                  ? '攻击者向 /token 提交 code=abc → 缺少原始 code_verifier → 400 invalid_grant 拒票！'
                  : '无 PKCE 保护 → 攻击者直接拿 code=abc 换走受害者的 Access Token（账号被接管！）'}
              </text>
              <text x="340" y="156" textAnchor="middle" fontSize="9.5" fontFamily="monospace" fill={mitmPkce ? '#0F766E' : '#B91C1C'}>
                {mitmPkce ? 'SHA256(attacker_input) != code_challenge' : 'POST /token { code: "abc" } → 200 OK (危险!)'}
              </text>
              <line x1="218" y1="64" x2="275" y2="100" stroke="#B91C1C" strokeWidth="1.5" strokeDasharray="4 3" markerEnd="url(#pkceBad)" />
              <line x1="395" y1="100" x2="365" y2="64" stroke={mitmPkce ? '#64748B' : '#B91C1C'} strokeWidth="1.5" markerEnd={mitmPkce ? undefined : 'url(#pkceBad)'} />
            </svg>
          </div>

          <div className="bg-white border border-[#E2E6EC] rounded-lg p-4 space-y-1.5 text-xs sm:text-[13px] leading-relaxed">
            <div className="font-mono text-[#1D4ED8] font-semibold">{st.actor}</div>
            <p className="text-[#334155]">{st.detail}</p>
          </div>
        </div>

        <StepController
          step={pager.step}
          total={PKCE_STEPS.length}
          label={st.title}
          isPlaying={pager.isPlaying}
          onPrev={pager.prev}
          onNext={pager.next}
          onTogglePlay={pager.togglePlay}
          onReset={pager.reset}
        />
      </section>

      {/* Lab 2: JWT Rotation & Security Pitfalls */}
      <section id="sec-jwt" className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#0F172A]">实验 02 · Refresh Token 轮换与盗用重放检测</h2>
          <button
            type="button"
            onClick={() => setReplayAttack((v) => !v)}
            className={`px-3.5 py-1.5 rounded border text-xs font-semibold cursor-pointer ${
              replayAttack ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]' : 'border-[#0F766E] bg-[#F0FDFA] text-[#0F766E]'
            }`}
          >
            {replayAttack ? '演练中：攻击者重放旧 Refresh Token' : '模拟：旧 Refresh Token 被盗重放'}
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-lg border border-[#E2E6EC] bg-[#F8FAFC] space-y-1.5">
              <div className="font-bold text-[#0F172A]">双 Token 黄金配比</div>
              <p className="text-[#475569] leading-relaxed">
                • <strong>Access Token (JWT)</strong>：短 TTL（10–15 分钟），放内存或 Authorization 头，网关无状态校验公钥签名。<br />
                • <strong>Refresh Token</strong>：长 TTL（7–30 天），放 <span className="font-mono">HttpOnly + Secure + SameSite</span> Cookie，每次刷新时作废旧值并颁发新值（Rotation）。
              </p>
            </div>
            <div className={`p-4 rounded-lg border space-y-1.5 ${replayAttack ? 'bg-[#FEF2F2] border-[#FECACA]' : 'bg-[#F0FDFA] border-[#99F6E4]'}`}>
              <div className={`font-bold ${replayAttack ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                {replayAttack ? '⚠ 检测到 Refresh Token 重放攻击！' : '✓ 正常刷新链（Family ID 一致）'}
              </div>
              <p className="text-[#334155] leading-relaxed">
                {replayAttack
                  ? '合法用户已将 RT#1 轮换为 RT#2；此时攻击者再提交 RT#1，服务端立刻判定整条 Token Family 已泄露，立即吊销 RT#2 并强制用户重新登录！'
                  : '每次提交有效 RT#N 刷新后，服务端原子将 RT#N 标记为已使用并签发 RT#(N+1)，实现“可审计 + 可实时吊销”。'}
              </p>
            </div>
          </div>
        </div>
      </section>

      <CodeSnippet
        title="Spring Security 6+ 标准无状态 FilterChain 配置"
        lang="Java"
        code={`@Bean
SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
  return http
    .csrf(AbstractHttpConfigurer::disable) // 仅纯 Bearer API 可关；Cookie 认证必须开！
    .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
    .authorizeHttpRequests(auth -> auth
      .requestMatchers("/api/public/**", "/actuator/health").permitAll()
      .requestMatchers("/api/admin/**").hasRole("ADMIN")
      .anyRequest().authenticated())
    .oauth2ResourceServer(oauth -> oauth.jwt(Customizer.withDefaults()))
    .build();
}`}
        note="防越权铁律（OWASP BOLA）：仅仅验证 JWT 合法远远不够！查询 /api/orders/{id} 时必须在 SQL 中强制校验 WHERE id = ? AND user_id = currentUserId。"
      />

      <FollowUpPanel
        items={[
          {
            q: 'JWT 无状态很爽，但用户改密码/被封号后，已签发的 JWT 怎么立即失效？',
            intent: '考察生产折中能力',
            answer:
              '常用三件套：① Access Token TTL 压短到 10 分钟，缩短暴露窗口；② 配合 Redis 黑名单/版本号（仅存被强制下线或改密的 userId + tokenIssuedAt 门槛，内存开销极小）；③ 每次续期 Refresh Token 时查库校验账号状态。',
          },
          {
            q: '支付/下单接口怎么防止被抓包后重放请求（Replay Attack）？',
            intent: '考察 API 安全设计',
            answer:
              '要求客户端携带「timestamp + 随机 nonce + HMAC 签名」：① 校验 timestamp 与服务器时间差 ≤ 60 秒；② 使用 Redis SETNX nonce TTL=120s 拦截重复 nonce；③ 验签防止参数篡改，并全程走 HTTPS/TLS。',
          },
        ]}
      />
    </div>
  );
}
