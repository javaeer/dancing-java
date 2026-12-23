import { useState } from 'react';
import { Binary, CheckCircle2, ShieldAlert } from 'lucide-react';
import { encodeProtobufField } from '../lib/encoders';
import { FollowUpPanel } from './lab/LabKit';

export function RpcProtobufLab() {
  const [fieldNumber, setFieldNumber] = useState(1);
  const [value, setValue] = useState(150);
  const [signedZigZag, setSignedZigZag] = useState(false);

  const safeVal = signedZigZag ? Math.max(-2147483648, Math.min(2147483647, Math.trunc(value))) : Math.max(0, Math.min(2147483647, Math.trunc(value)));
  const encoded = encodeProtobufField(fieldNumber, safeVal, signedZigZag);
  const jsonBytes = new TextEncoder().encode(`{"f${fieldNumber}":${safeVal}}`).length;
  const savedPct = Math.max(0, Math.round(((jsonBytes - encoded.totalBytes.length) / jsonBytes) * 100));

  const compatRules = [
    { action: '新增可选字段（新 tag 编号）', ok: true, desc: '老消费端遇到未知 tag 会安全跳过；新消费端读不到时使用类型默认值。' },
    { action: '修改字段编号（如 2 → 3）', ok: false, desc: '灾难事故！Protobuf 报文里没有字段名，只传 tag 编号，改号等价于删旧建新导致数据错乱。' },
    { action: '删除字段但未 reserved 编号', ok: false, desc: '未来新同学复用旧编号时，历史缓存/MQ 里的老字节流会被按新类型错误反序列化！' },
    { action: '将 int32 改为 int64', ok: true, desc: '二者均为 Varint (wire type 0) 编码，字节格式完全兼容（注意数值截断范围）。' },
  ];

  return (
    <div id="pb-varint" className="max-w-[1320px] mx-auto px-6 py-12 space-y-12">
      <section className="max-w-4xl">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          v7 真实生产 · 高性能 RPC 协议与向后兼容演化
        </div>
        <h1 className="text-[clamp(1.9rem,3.4vw,2.8rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
          Protobuf 字节级编码（Tag / Varint / ZigZag）与 gRPC / Dubbo Triple 兼容
        </h1>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[68ch]">
          为什么内部微服务 RPC 纷纷从 JSON 转向 gRPC / Dubbo Triple + Protobuf？
          动手输入一个整数，实时观察 <strong>Tag 压缩、Base-128 Varint 变长编码、ZigZag 有符号映射</strong> 如何把报文字节数砍掉一半以上。
        </p>
      </section>

      {/* Lab 1: Real Byte-Level Encoder */}
      <section className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 01 · 实时 Protobuf Wire Format 编码器</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">对照官方规则逐字节拆解 Tag（field_number &lt;&lt; 3 | wire_type）与 Payload</h2>
          </div>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
            <button
              type="button"
              onClick={() => {
                setSignedZigZag(false);
                if (value < 0) setValue(150);
              }}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                !signedZigZag ? 'bg-white text-[#1D4ED8] shadow-xs' : 'text-[#475569]'
              }`}
            >
              uint32 / int32（正数优化）
            </button>
            <button
              type="button"
              onClick={() => {
                setSignedZigZag(true);
                setValue(-1);
              }}
              className={`px-3 py-1.5 rounded font-semibold cursor-pointer ${
                signedZigZag ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'
              }`}
            >
              sint32（ZigZag 负数优化）
            </button>
          </div>
        </div>

        <div className="p-6 space-y-6 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-white border border-[#E2E6EC] rounded-lg p-4 text-xs">
            <label className="space-y-1.5">
              <div className="font-semibold text-[#0F172A]">字段编号 field_number (1~2047)</div>
              <input
                type="number"
                min={1}
                max={2047}
                value={fieldNumber}
                onChange={(e) => setFieldNumber(Math.max(1, Math.min(2047, Number(e.target.value) || 1)))}
                className="w-full px-3 py-1.5 rounded border border-[#CBD5E1] font-mono text-[#0F172A]"
              />
            </label>
            <label className="space-y-1.5">
              <div className="font-semibold text-[#0F172A]">
                输入整数值 ({signedZigZag ? '支持负数' : '非负整数'})
              </div>
              <input
                type="number"
                value={safeVal}
                onChange={(e) => setValue(Number(e.target.value) || 0)}
                className="w-full px-3 py-1.5 rounded border border-[#CBD5E1] font-mono text-[#0F172A]"
              />
            </label>
            <div className="flex flex-col justify-center gap-1.5">
              <div className="text-[#64748B]">快捷经典样例</div>
              <div className="flex flex-wrap gap-1.5">
                {[1, 150, 300, 100000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setSignedZigZag(false);
                      setValue(preset);
                    }}
                    className="px-2 py-1 rounded border border-[#CBD5E1] bg-[#F8FAFC] font-mono hover:border-[#1D4ED8] cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
                {[-1, -2].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setSignedZigZag(true);
                      setValue(preset);
                    }}
                    className="px-2 py-1 rounded border border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E] font-mono cursor-pointer"
                  >
                    {preset} (ZigZag)
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Visual Byte Strip */}
          <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#0F172A] flex items-center gap-1.5">
                <Binary className="w-4 h-4 text-[#1D4ED8]" />
                生成的线格式字节流（共 {encoded.totalBytes.length} Bytes vs JSON {jsonBytes} Bytes，节省 {savedPct}%）
              </span>
              <span className="font-mono text-[#64748B]">
                MSB 最高位 = <strong className="text-[#B45309]">1</strong> 表示还有后续字节，= <strong className="text-[#0F766E]">0</strong> 表示结束
              </span>
            </div>

            <div className="flex flex-wrap gap-3">
              {encoded.totalBytes.map((_, idx) => {
                const isTag = idx < encoded.tagBytes.length;
                const bin = encoded.binary[idx];
                const msb = bin[0];
                const payloadBits = bin.slice(1);
                return (
                  <div
                    key={idx}
                    className={`rounded-lg border px-4 py-3 text-center min-w-[126px] ${
                      isTag ? 'bg-[#EFF6FF] border-[#93C5FD]' : 'bg-[#F0FDFA] border-[#99F6E4]'
                    }`}
                  >
                    <div className={`text-[10px] font-bold uppercase ${isTag ? 'text-[#1D4ED8]' : 'text-[#0F766E]'}`}>
                      {isTag ? `Tag Byte #${idx}` : `Varint Byte #${idx - encoded.tagBytes.length}`}
                    </div>
                    <div className="mt-1 font-mono text-xl font-bold text-[#0F172A]">0x{encoded.hex[idx]}</div>
                    <div className="mt-1 font-mono text-[11px] tracking-wider">
                      <span className={msb === '1' ? 'text-[#B45309] font-bold' : 'text-[#0F766E] font-bold'}>{msb}</span>
                      <span className="text-[#334155]"> {payloadBits}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
              <div className="p-3 rounded bg-[#F8FAFC] border border-[#E2E6EC] text-[#334155]">
                Tag 计算：(<span className="text-[#1D4ED8] font-bold">{fieldNumber}</span> &lt;&lt; 3) | 0 = <strong className="text-[#0F172A]">{encoded.tag}</strong>（wire_type=0 表示 Varint）
              </div>
              <div className="p-3 rounded bg-[#F8FAFC] border border-[#E2E6EC] text-[#334155]">
                {signedZigZag
                  ? `ZigZag 映射：(${safeVal} << 1) ^ (${safeVal} >> 31) = ${encoded.encodedPayloadValue}（小负数仅占 1 字节！）`
                  : `直接 Varint 编码数值：${encoded.encodedPayloadValue}（普通 int32 遇负数会按补码占满 10 字节！）`}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lab 2: Compatibility Matrix & gRPC vs Dubbo Triple */}
      <section id="pb-compat" className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">实验 02 · Schema 演进红线检查表</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">哪些 .proto 改动允许上线，哪些会引发线上反序列化事故？</h2>
          </div>
          <div className="space-y-2.5 text-xs">
            {compatRules.map((r) => (
              <div
                key={r.action}
                className={`p-3.5 rounded-md border flex items-start gap-2.5 ${
                  r.ok ? 'bg-[#F0FDFA] border-[#99F6E4]' : 'bg-[#FEF2F2] border-[#FECACA]'
                }`}
              >
                {r.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                )}
                <div>
                  <div className={`font-bold ${r.ok ? 'text-[#0F766E]' : 'text-[#991B1B]'}`}>{r.action}</div>
                  <p className="text-[#334155] mt-0.5 leading-relaxed">{r.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg p-6 space-y-4 text-xs">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">协议选型对比 · HTTP/2 多路复用时代</div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">gRPC vs Dubbo 3 Triple vs HTTP/JSON</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-[#F8FAFC] text-[#64748B] border-b border-[#E2E6EC]">
                  <th className="py-2 px-2 text-left">维度</th>
                  <th className="py-2 px-2 text-left">gRPC</th>
                  <th className="py-2 px-2 text-left">Dubbo 3 Triple</th>
                  <th className="py-2 px-2 text-left">REST / JSON</th>
                </tr>
              </thead>
              <tbody className="text-[#334155]">
                <tr className="border-b border-[#F1F5F9]">
                  <td className="py-2.5 px-2 font-semibold text-[#0F172A]">传输层</td>
                  <td className="py-2.5 px-2">HTTP/2</td>
                  <td className="py-2.5 px-2">HTTP/2 + HTTP/3</td>
                  <td className="py-2.5 px-2">HTTP/1.1 或 2</td>
                </tr>
                <tr className="border-b border-[#F1F5F9]">
                  <td className="py-2.5 px-2 font-semibold text-[#0F172A]">序列化</td>
                  <td className="py-2.5 px-2">Protobuf</td>
                  <td className="py-2.5 px-2">Protobuf / Hessian2</td>
                  <td className="py-2.5 px-2">JSON 文本</td>
                </tr>
                <tr className="border-b border-[#F1F5F9]">
                  <td className="py-2.5 px-2 font-semibold text-[#0F172A]">流式通信</td>
                  <td className="py-2.5 px-2">双向 Stream</td>
                  <td className="py-2.5 px-2">完全兼容 gRPC</td>
                  <td className="py-2.5 px-2">SSE 单向为主</td>
                </tr>
                <tr>
                  <td className="py-2.5 px-2 font-semibold text-[#0F172A]">网关穿透</td>
                  <td className="py-2.5 px-2">需转码/Envoy</td>
                  <td className="py-2.5 px-2">原生支持 curl JSON</td>
                  <td className="py-2.5 px-2">浏览器直连最友好</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="p-3.5 rounded bg-[#EFF6FF] border border-[#93C5FD] text-[#1E3A8A] leading-relaxed">
            <strong>生产常见组合：</strong> 对外/前端走 <strong>HTTP/JSON + OpenAPI</strong>；集群内部高频微服务、跨语言（Java ↔ Go ↔ Python AI 服务）走 <strong>gRPC / Dubbo Triple + Protobuf</strong>。
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: 'Protobuf 为什么对负数推荐用 sint32 而不是 int32？',
            intent: '考察 Varint 与 ZigZag 编码细节',
            answer:
              '负数在计算机里用 64 位二进制补码表示，最高位全是 1。若直接用 int32 的 Varint 编码，哪怕是 -1 也要占满整整 10 个字节！sint32 先做 ZigZag 映射（0→0, -1→1, 1→2, -2→3），让小绝对值负数也能压到 1 字节。',
          },
          {
            q: 'gRPC 使用 HTTP/2 单连接多路复用，在 K8s 里会遇到什么经典负载均衡坑？',
            intent: '考察 L4 vs L7 负载均衡理解',
            answer:
              'K8s 默认 Service（kube-proxy）是 L4 TCP 级别负载均衡！因为 HTTP/2 把所有 RPC 请求复用到同一条长连接上，扩容出新 Pod 后老客户端根本不会重连，导致所有流量一直砸死在旧 Pod 上。解法：使用客户端负载均衡（xDS / Nacos）、Headless Service 或 Envoy/Istio 做 L7 gRPC 代理。',
          },
        ]}
      />
    </div>
  );
}
