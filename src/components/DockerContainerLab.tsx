/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { CheckCircle2, Layers, RefreshCw } from 'lucide-react';
import { CodeSnippet, FollowUpPanel, LabHero } from './lab/LabKit';

type ChangeType = 'code' | 'config' | 'dep' | 'base';

const LAYERS = [
  { id: 'jre', label: 'Base JRE (glibc / ca-certs / tzdata)', sizeMb: 195 },
  { id: 'deps', label: 'dependencies (第三方 Jar)', sizeMb: 88 },
  { id: 'loader', label: 'spring-boot-loader', sizeMb: 0.4 },
  { id: 'snap', label: 'snapshot-dependencies', sizeMb: 4.5 },
  { id: 'app', label: 'application (业务字节码)', sizeMb: 2.1 },
] as const;

const CHANGE_META: Record<
  ChangeType,
  { label: string; desc: string; rebuiltFrom: number }
> = {
  code: { label: '仅改业务代码', desc: '仅重建最顶层 application，前 4 层全部复用缓存。', rebuiltFrom: 4 },
  config: { label: '改 application.yml', desc: '仅使顶层应用层失效；推荐配置外置以实现零重建。', rebuiltFrom: 4 },
  dep: { label: '升级 Maven 依赖', desc: 'dependencies 及其上层均需重建与重新推送。', rebuiltFrom: 1 },
  base: { label: '升级基础 JRE 安全补丁', desc: '全部 5 层均失效，需全量拉取基础镜像并重扫 CVE。', rebuiltFrom: 0 },
};

const BASE_IMAGES = [
  {
    name: 'eclipse-temurin:21-jre-jammy',
    libc: 'glibc',
    size: '~270 MB',
    pros: '兼容绝大多数 JNI、字体、加密与诊断工具',
    cons: '体积偏大，需定期更新 OS 安全补丁',
  },
  {
    name: 'eclipse-temurin:21-jre-alpine',
    libc: 'musl',
    size: '~185 MB',
    pros: '镜像轻巧、拉取快',
    cons: 'musl libc 偶发 JNI/Netty/中文渲染兼容性问题',
  },
  {
    name: 'distroless/java21-debian12',
    libc: 'glibc',
    size: '~210 MB',
    pros: '无 Shell/包管理器，最小攻击面与低 CVE',
    cons: '容器内不可直接 exec 排查，需配合 ephemeral debug container',
  },
];

export function DockerContainerLab() {
  const [change, setChange] = useState<ChangeType>('code');
  const meta = CHANGE_META[change];
  const uploadMb = LAYERS.reduce(
    (sum, layer, idx) => (idx >= meta.rebuiltFrom ? sum + layer.sizeMb : sum),
    0
  );
  const totalMb = LAYERS.reduce((sum, layer) => sum + layer.sizeMb, 0);

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-10">
      <LabHero
        eyebrow="交付与质量工程 · 容器镜像契约"
        title="Docker 分层缓存、基础镜像取舍与不可变制品交付"
        description={
          <>
            镜像不是临时压缩包，而是跨开发、预发与生产的<strong className="text-[#0F172A]">分发契约</strong>。
            合理的 Spring Boot 分层构建能让日常发版推送体积从数百 MB 降至数 MB，并规避 <code className="font-mono text-[#B91C1C]">latest</code> 可变标签与基础库不兼容风险。
          </>
        }
      />

      {/* Lab 1: Layer Cache Simulator */}
      <section
        id="docker-layers"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-mono text-[#1D4ED8] font-medium">
              实验 01 · Spring Boot layertools 分层缓存命中
            </div>
            <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
              切换一次代码改动，观察哪些镜像层命中缓存、哪些需要重新推送
            </h2>
          </div>
          <div className="flex flex-wrap gap-1 p-1 bg-[#E2E6EC]/60 rounded-md text-xs">
            {(Object.keys(CHANGE_META) as ChangeType[]).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setChange(key)}
                className={`px-3 py-1 rounded font-semibold cursor-pointer transition-colors ${
                  change === key
                    ? 'bg-white text-[#1D4ED8] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {CHANGE_META[key].label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-4 sm:p-6 space-y-5 canvas-grid">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-3.5">
              <div className="text-[#64748B]">镜像总体积（估算）</div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#0F172A]">
                {totalMb.toFixed(1)} MB
              </div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-3.5">
              <div className="text-[#64748B]">本次实际需推送增量</div>
              <div
                className={`mt-1 text-lg font-bold font-mono tabular-nums ${
                  uploadMb > 50 ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                }`}
              >
                {uploadMb.toFixed(1)} MB
              </div>
            </div>
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-3.5">
              <div className="text-[#64748B]">缓存节省比例</div>
              <div className="mt-1 text-lg font-bold font-mono tabular-nums text-[#1D4ED8]">
                {Math.round(((totalMb - uploadMb) / totalMb) * 100)}%
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {[...LAYERS].reverse().map((layer, revIdx) => {
              const idx = LAYERS.length - 1 - revIdx;
              const rebuilt = idx >= meta.rebuiltFrom;
              return (
                <div
                  key={layer.id}
                  className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-lg border text-xs transition-colors ${
                    rebuilt
                      ? 'bg-[#FEF2F2] border-[#FECACA]'
                      : 'bg-[#F0FDFA] border-[#99F6E4]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Layers
                      className={`w-4 h-4 shrink-0 ${
                        rebuilt ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                      }`}
                    />
                    <span className="font-mono font-semibold text-[#0F172A] truncate">
                      L{idx + 1} · {layer.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-[#64748B] tabular-nums">
                      {layer.sizeMb} MB
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-semibold ${
                        rebuilt ? 'text-[#B91C1C]' : 'text-[#0F766E]'
                      }`}
                    >
                      {rebuilt ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5" />
                          重建并推送
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          命中缓存
                        </>
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-[#475569]">{meta.desc}</p>
        </div>
      </section>

      {/* Lab 2: Base Image Matrix & Dockerfile */}
      <section
        id="docker-base"
        className="bg-white border border-[#E2E6EC] rounded-xl overflow-hidden scroll-mt-24"
      >
        <div className="px-4 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E6EC]">
          <div className="text-xs font-mono text-[#1D4ED8] font-medium">
            实验 02 · 基础镜像、安全加固与私服交付规范
          </div>
          <h2 className="text-base font-bold text-[#0F172A] mt-0.5">
            glibc vs musl、非 root 运行与不可变镜像标签（Harbor / Buildx）
          </h2>
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          <div className="overflow-x-auto subtle-scroll">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E2E6EC] text-[#64748B] font-mono">
                  <th className="py-2.5 pr-4">基础镜像</th>
                  <th className="py-2.5 pr-4">libc</th>
                  <th className="py-2.5 pr-4">参考体积</th>
                  <th className="py-2.5 pr-4">优势</th>
                  <th className="py-2.5">主要代价</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {BASE_IMAGES.map((img) => (
                  <tr key={img.name}>
                    <td className="py-3 pr-4 font-mono font-semibold text-[#0F172A] whitespace-nowrap">
                      {img.name}
                    </td>
                    <td className="py-3 pr-4 font-mono text-[#1D4ED8]">{img.libc}</td>
                    <td className="py-3 pr-4 font-mono text-[#475569] tabular-nums">
                      {img.size}
                    </td>
                    <td className="py-3 pr-4 text-[#334155]">{img.pros}</td>
                    <td className="py-3 text-[#64748B]">{img.cons}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <CodeSnippet
            title="生产级 Spring Boot 多阶段分层 Dockerfile（含非 root 与 exec 信号透传）"
            lang="dockerfile"
            code={`# 阶段 1：解包 Fat Jar 为四层（不把 Maven/JDK 编译链带入生产镜像）
FROM eclipse-temurin:21-jre-jammy AS builder
WORKDIR /work
COPY target/app.jar app.jar
RUN java -Djarmode=layertools -jar app.jar extract

# 阶段 2：最小运行镜像 + 非 root 用户 + 容器感知 JVM
FROM eclipse-temurin:21-jre-jammy
RUN useradd --system --uid 10001 appuser
WORKDIR /app
COPY --from=builder /work/dependencies/ ./
COPY --from=builder /work/spring-boot-loader/ ./
COPY --from=builder /work/snapshot-dependencies/ ./
COPY --from=builder /work/application/ ./
USER 10001
# 使用 exec 数组形式确保 PID 1 为 java 进程，可直接接收 SIGTERM
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=70.0", "org.springframework.boot.loader.launch.JarLauncher"]`}
            note="多架构交付使用 docker buildx build --platform linux/amd64,linux/arm64 并推送至私有 Harbor；tag 固定为语义化版本 + Git SHA（禁止使用 latest）。"
          />
        </div>
      </section>

      <FollowUpPanel
        items={[
          {
            q: '为什么不直接在生产镜像里执行 mvn package？',
            intent: '考察构建期与运行期职责分离及安全边界。',
            answer:
              '构建镜像包含源码、编译工具、Maven 缓存与私有仓库凭证，不仅体积膨胀数倍，也大幅增加 CVE 攻击面与凭证泄漏风险。多阶段构建能只把最终运行所需的字节码和 JRE 留下。',
          },
          {
            q: '为什么容器里禁用 latest 标签作为生产发布引用？',
            intent: '考察制品不可变性与回滚可追溯性。',
            answer:
              'latest 是可变指针：同一 Deployment 重启或跨节点拉取时可能得到不同摘要的镜像，导致集群版本撕裂且无法确定回滚目标。生产应固定使用版本+Git SHA 标签或直接锁定 @sha256 digest。',
          },
          {
            q: 'Alpine 镜像更小，为什么不少 Java 服务反而选用 Debian slim / Jammy？',
            intent: '考察对 glibc 与 musl libc 差异的实战判断。',
            answer:
              'Alpine 使用 musl libc，许多含原生代码的依赖（部分 Netty epoll、RocksDB、压缩库、导出 PDF 中文字体）在 musl 下可能崩溃或缺失字体。为了省几十 MB 而换来隐蔽运行时故障得不偿失。',
          },
        ]}
      />
    </div>
  );
}
