/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import { FollowUpPanel, LabHero } from './lab/LabKit';

export function ObjectStorageLab() {
  const [mode, setMode] = useState<'proxy' | 'presign'>('presign');

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        eyebrow="数据库与中间件 · 非结构化文件链路"
        title="对象存储：预签名直传、分片续传、私有读与孤儿清理"
        description={
          <>
            对象存储不是“挂个上传按钮就完事”。大文件经业务服务中转会迅速打满带宽与内存；
            真正的工程链路关注<strong className="text-[#0F172A]">直传签名安全、内容真实性校验、私有鉴权读与生命周期清理</strong>。
          </>
        }
      />

      <section
        id="obj-path"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 01 · 上传路径与资源暴露面对比
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              切换“后端中转”与“预签名直传”，观察带宽压力与密钥安全边界
            </h2>
          </div>
          <div className="flex gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
            <button
              type="button"
              onClick={() => setMode('proxy')}
              className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                mode === 'proxy' ? 'bg-white text-[#B45309] shadow-xs' : 'text-[#475569]'
              }`}
            >
              应用服务中转
            </button>
            <button
              type="button"
              onClick={() => setMode('presign')}
              className={`px-3 py-1 rounded font-semibold cursor-pointer ${
                mode === 'presign' ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'
              }`}
            >
              预签名直传 (推荐)
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="p-4 rounded-lg bg-white border border-[#E2E6EC] space-y-1">
              <div className="font-mono text-[#64748B]">① 请求链路</div>
              <div className="font-bold text-[#0F172A]">
                {mode === 'proxy'
                  ? '客户端 → 网关 → Java 服务 → OSS/MinIO'
                  : '客户端 → 后端拿短时签名 → 直传 OSS/MinIO'}
              </div>
            </div>
            <div className="p-4 rounded-lg bg-white border border-[#E2E6EC] space-y-1">
              <div className="font-mono text-[#64748B]">② 带宽与内存风险</div>
              <div className={`font-bold ${mode === 'proxy' ? 'text-[#B91C1C]' : 'text-[#0F766E]'}`}>
                {mode === 'proxy'
                  ? '高：双份公网/内网流量 + 堆外/临时盘堆积'
                  : '低：后端仅处理 KB 级元数据与权限签发'}
              </div>
            </div>
            <div className="p-4 rounded-lg bg-white border border-[#E2E6EC] space-y-1">
              <div className="font-mono text-[#64748B]">③ 安全校验要点</div>
              <div className="font-semibold text-[#334155]">
                {mode === 'proxy'
                  ? '可即时流式扫描魔数与病毒，但须严控单机限流'
                  : '签名限定 key、大小、Content-Type 与短过期，上传后回调校验魔数'}
              </div>
            </div>
          </div>

          <div
            className={`p-3.5 rounded-lg border text-xs flex items-start gap-2 ${
              mode === 'proxy'
                ? 'bg-[#FFFBEB] border-[#FDE68A] text-[#78350F]'
                : 'bg-[#F0FDFA] border-[#99F6E4] text-[#115E59]'
            }`}
          >
            {mode === 'proxy' ? (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#B45309]" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#0F766E]" />
            )}
            <span>
              {mode === 'proxy'
                ? '适用小文件或强制内网安检场景；对百 MB 以上视频/归档文件，中转架构会迅速放大网络成本并挤压正常 API 吞吐。'
                : '长期 AK/SK 永远留在后端，前端仅拿到针对单个随机 objectKey 的几分钟有效 PUT 预签名地址，杜绝篡改覆盖他人文件。'}
            </span>
          </div>
        </div>
      </section>

      <section
        id="obj-lifecycle"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">
            实验 02 · 分片断点续传、孤儿清理与私有化选型
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            上传一半放弃、业务删除失败，空间怎么不偷偷爆满？
          </h2>
        </div>

        <div className="p-4 sm:p-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1.5">
            <div className="font-mono font-bold text-[#1D4ED8]">分片与断点续传</div>
            <p className="text-[#334155] leading-relaxed">
              Initiate → 并发上传 Part(带 ETag) → Complete 合并；为 Bucket 开启生命周期规则自动回收超过 N 天未合并的 AbortMultipartUpload 碎片。
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1.5">
            <div className="font-mono font-bold text-[#0F766E]">内容去重与孤儿清理</div>
            <p className="text-[#334155] leading-relaxed">
              上传先置 TEMP 状态，绑定业务记录后置 ACTIVE；定时扫描超期未绑定 TEMP 对象并异步删除，删业务记录时严禁同事务同步调 OSS。
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F8FAFC] border border-[#E2E6EC] space-y-1.5">
            <div className="font-mono font-bold text-[#B45309]">私有化 MinIO vs 云 OSS</div>
            <p className="text-[#334155] leading-relaxed">
              内网合规或数据不出域选兼容 S3 协议的 MinIO；高弹性公网分发优先云 OSS + CDN，两者均应通过抽象接口屏蔽厂商 SDK 差异。
            </p>
          </div>
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '直传对象存储后，如何确保用户不会把恶意脚本伪装成 .jpg 上传？',
            intent: '考察内容安全校验意识。',
            answer:
              '绝不信任扩展名与前端 MIME。上传完成回调或异步审核任务读取文件头魔数校验真实格式；下载/预览域使用独立静态域名与 Content-Disposition: attachment、nosniff，防止 XSS 同源执行。',
          },
          {
            q: '如何避免用户 A 把下载链接转发给未授权用户 B 后长期泄漏？',
            intent: '考察私有桶读权限设计。',
            answer:
              'Bucket 必须设私有读写，业务接口先校验当前用户/租户访问权限，再生成短时效（如数分钟）GET 预签名 URL；对极高敏文档可叠加水印与下载审计日志。',
          },
        ]}
      />
    </div>
  );
}
