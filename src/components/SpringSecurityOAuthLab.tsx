import { useState } from 'react';
import { CodeSnippet, FollowUpPanel, LabHero, StepController, useAutoStep } from './lab/LabKit';

const PKCE_STEPS = [
  { actor: 'Client → 授权服务器', title: '1. 生成 code_verifier 与 SHA-256 摘要', detail: '浏览器/App 随机生成高熵密钥 code_verifier，计算 code_challenge = BASE64URL(SHA256(verifier))，跳往 /authorize 并附带 challenge（绝不传明文 verifier！）。' },
  { actor: '用户登录 → 授权码返回', title: '2. 颁发一次性短效 Authorization Code', detail: '用户完成登录并同意授权，授权服务器记录 (code → code_challenge)，通过 302 回调把一次性 code 返回前端。' },
  { actor: 'Client → /token 端点', title: '3. 持 code + 明文 code_verifier 换票', detail: '前端/BFF 将 code 与当初保存的明文 code_verifier 一起 POST 给 /token 端点，授权服务器重新做 SHA-256 校验是否匹配。' },
  { actor: '防劫持验证通过', title: '4. 签发短效 Access Token + 可轮换 Refresh Token', detail: '即便恶意软件中途截获了 URL 中的 code，因为没有原始 code_verifier 也绝无可能换到 Token！这就是 OAuth 2.1 强制推行 PKCE 的原因。' },
];

export function SpringSecurityOAuthLab() {
  const pager = useAutoStep(PKCE_STEPS.length, 2100);
  const st = PKCE_STEPS[pager.step];
  const [replayAttack, setReplayAttack] = useState(false);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        id="sec-pkce"
        eyebrow="v4 市场硬缺口补齐 · 安全与身份鉴权"
        title="Spring Security 过滤链、OAuth 2.1 + PKCE 与 JWT 轮换"
        description={
          <>
            业务研发面试常考但以前完全空白的一块：为什么 OAuth 2.1 废弃了隐式流（Implicit Flow）？
            JWT 签发后怎么吊销？接口如何防重放与水平越权？通过时序推演与反例彻底理清。
          </>
        }
      />

      {/* Lab 1: OAuth 2.1 PKCE Sequence */}
      <section className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · OAuth 2.1 Authorization Code + PKCE 交互时序</div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">{st.title}</h2>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-center">
            {[
              { id: 'client', name: 'SPA / Mobile Client', sub: '持有 code_verifier', active: pager.step === 0 || pager.step === 2 },
              { id: 'auth', name: 'Authorization Server', sub: '校验 SHA256(verifier)', active: pager.step === 1 || pager.step === 3 },
              { id: 'api', name: 'Resource API (Spring)', sub: '验证 JWT 公钥签名', active: pager.step === 3 },
            ].map((node) => (
              <div
                key={node.id}
                className={`p-4 rounded-lg border-2 transition-colors ${
                  node.active ? 'bg-[#EFF6FF] border-[#1D4ED8]' : 'bg-white border-[#E2E6EC]'
                }`}
              >
                <div className="font-bold text-[#0F172A]">{node.name}</div>
                <div className="text-[11px] font-mono text-[#64748B] mt-0.5">{node.sub}</div>
              </div>
            ))}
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
