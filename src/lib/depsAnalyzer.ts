/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type {
  DepsFacts,
  NodeReportSummary,
  PreflightSeverity,
  UnifiedFinding,
} from './preflightTypes';

export const MAX_DEPS_BYTES = 512 * 1024;
export const DEPS_TOTAL_RULES = 9;

export interface ParsedDependency {
  groupId: string;
  artifactId: string;
  version: string;
}

export interface DepsAnalysisResult {
  format: 'maven-pom' | 'gradle' | 'version-catalog' | 'dependency-tree' | 'unknown';
  dependencyCount: number;
  dependencies: ParsedDependency[];
  findings: UnifiedFinding[];
  counts: { critical: number; warn: number; info: number };
  passedRuleCount: number;
  totalRuleCount: number;
  facts: DepsFacts | null;
  notices: Array<{ level: 'error' | 'warn'; message: string }>;
}

export interface DepsPreset {
  id: string;
  label: string;
  description: string;
  input: string;
}

export const DEPS_PRESETS: DepsPreset[] = [
  {
    id: 'legacy-cve-pom',
    label: '典型反例（Log4j + Fastjson + SLF4J 冲突）',
    description: '涵盖静态高危基线版本、SLF4J 多实现冲突、旧版 MySQL 驱动与 SNAPSHOT 依赖',
    input: `<project>
  <parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>2.5.4</version>
  </parent>
  <dependencies>
    <dependency>
      <groupId>org.apache.logging.log4j</groupId>
      <artifactId>log4j-core</artifactId>
      <version>2.14.1</version>
    </dependency>
    <dependency>
      <groupId>com.alibaba</groupId>
      <artifactId>fastjson</artifactId>
      <version>1.2.78</version>
    </dependency>
    <dependency>
      <groupId>ch.qos.logback</groupId>
      <artifactId>logback-classic</artifactId>
      <version>1.2.3</version>
    </dependency>
    <dependency>
      <groupId>org.slf4j</groupId>
      <artifactId>slf4j-log4j12</artifactId>
      <version>1.7.30</version>
    </dependency>
    <dependency>
      <groupId>mysql</groupId>
      <artifactId>mysql-connector-java</artifactId>
      <version>8.0.25</version>
    </dependency>
    <dependency>
      <groupId>com.example</groupId>
      <artifactId>internal-sdk</artifactId>
      <version>1.2.0-SNAPSHOT</version>
    </dependency>
  </dependencies>
</project>`,
  },
  {
    id: 'boot3-javax-mix',
    label: 'Spring Boot 3 混用 javax 与旧库',
    description: '升级 Boot 3.x 后仍残留 javax.servlet 与 commons-text 旧版本',
    input: `plugins {
  id 'org.springframework.boot' version '3.2.5'
}
dependencies {
  implementation 'javax.servlet:javax.servlet-api:4.0.1'
  implementation 'org.apache.commons:commons-text:1.9'
  implementation 'com.fasterxml.jackson.core:jackson-databind:2.13.3'
  implementation 'com.fasterxml.jackson.core:jackson-core:2.16.1'
}`,
  },
  {
    id: 'clean-boot3-pom',
    label: '干净的 Spring Boot 3.3 依赖',
    description: '单一日志实现、新版 MySQL 坐标、固定版本无高危静态基线命中',
    input: `<project>
  <parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.3.4</version>
  </parent>
  <dependencies>
    <dependency>
      <groupId>org.springframework.boot</groupId>
      <artifactId>spring-boot-starter-web</artifactId>
    </dependency>
    <dependency>
      <groupId>com.mysql</groupId>
      <artifactId>mysql-connector-j</artifactId>
      <version>8.4.0</version>
    </dependency>
    <dependency>
      <groupId>com.alibaba.fastjson2</groupId>
      <artifactId>fastjson2</artifactId>
      <version>2.0.53</version>
    </dependency>
    <dependency>
      <groupId>org.apache.commons</groupId>
      <artifactId>commons-text</artifactId>
      <version>1.12.0</version>
    </dependency>
  </dependencies>
</project>`,
  },
];

function parseVersionNums(ver: string): number[] | null {
  const m = ver.match(/^(\d+)\.(\d+)(?:\.(\d+))?/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)];
}

function versionLessThan(ver: string, target: [number, number, number]): boolean {
  const nums = parseVersionNums(ver);
  if (!nums) return false;
  for (let i = 0; i < 3; i++) {
    if (nums[i] !== target[i]) return nums[i] < target[i];
  }
  return false;
}

function detectFormatAndParse(raw: string): {
  format: DepsAnalysisResult['format'];
  deps: ParsedDependency[];
} {
  const deps: ParsedDependency[] = [];
  if (/<project[\s>]|<dependency[\s>]|<parent[\s>]/i.test(raw)) {
    // Parse <properties> for simple ${var} resolution
    const props = new Map<string, string>();
    const propBlockMatch = raw.match(/<properties>([\s\S]*?)<\/properties>/i);
    if (propBlockMatch) {
      const propRe = /<([A-Za-z0-9._-]+)>([^<]+)<\/\1>/g;
      let pm: RegExpExecArray | null;
      while ((pm = propRe.exec(propBlockMatch[1])) !== null) {
        props.set(pm[1].trim(), pm[2].trim());
      }
    }

    const resolveVer = (v: string) => {
      const m = v.match(/^\$\{([^}]+)\}$/);
      return m ? props.get(m[1]) ?? v : v;
    };

    const blockRe = /<(dependency|parent)>([\s\S]*?)<\/\1>/gi;
    let bm: RegExpExecArray | null;
    while ((bm = blockRe.exec(raw)) !== null) {
      const body = bm[2];
      const g = body.match(/<groupId>([^<]+)<\/groupId>/i)?.[1]?.trim() ?? '';
      const a = body.match(/<artifactId>([^<]+)<\/artifactId>/i)?.[1]?.trim() ?? '';
      const vRaw = body.match(/<version>([^<]+)<\/version>/i)?.[1]?.trim() ?? '';
      if (g && a) deps.push({ groupId: g, artifactId: a, version: resolveVer(vRaw) });
    }
    return { format: 'maven-pom', deps };
  }

  // Gradle build.gradle / build.gradle.kts
  if (/\b(?:implementation|api|compileOnly|runtimeOnly|testImplementation|id)\s*[('"]/.test(raw)) {
    const bootPlugin = raw.match(/org\.springframework\.boot['"]?\s*\)?\s*version\s*['"]([^'"]+)['"]/i);
    if (bootPlugin) {
      deps.push({
        groupId: 'org.springframework.boot',
        artifactId: 'spring-boot-starter-parent',
        version: bootPlugin[1],
      });
    }
    const coordRe = /['"]([a-zA-Z0-9._-]+):([a-zA-Z0-9._-]+):([a-zA-Z0-9._+-]+)['"]/g;
    let cm: RegExpExecArray | null;
    while ((cm = coordRe.exec(raw)) !== null) {
      deps.push({ groupId: cm[1], artifactId: cm[2], version: cm[3] });
    }
    return { format: 'gradle', deps };
  }

  // Gradle Version Catalog (libs.versions.toml)
  if (/^\s*\[(?:versions|libraries|plugins)\]/m.test(raw)) {
    const versions = new Map<string, string>();
    let section = '';
    for (const rawLine of raw.split(/\r?\n/)) {
      const line = rawLine.replace(/#.*$/, '').trim();
      if (!line) continue;
      const secMatch = line.match(/^\[([a-zA-Z0-9_-]+)\]$/);
      if (secMatch) {
        section = secMatch[1].toLowerCase();
        continue;
      }
      if (section === 'versions') {
        const vm = line.match(/^([A-Za-z0-9._-]+)\s*=\s*["']([^"']+)["']/);
        if (vm) versions.set(vm[1], vm[2]);
      } else if (section === 'plugins') {
        if (/org\.springframework\.boot/i.test(line)) {
          const ref = line.match(/version\.ref\s*=\s*["']([^"']+)["']/)?.[1];
          const lit = line.match(/version\s*=\s*["']([^"']+)["']/)?.[1];
          const ver = (ref ? versions.get(ref) : lit) ?? '';
          if (ver) {
            deps.push({
              groupId: 'org.springframework.boot',
              artifactId: 'spring-boot-starter-parent',
              version: ver,
            });
          }
        }
      } else if (section === 'libraries') {
        const modMatch = line.match(/module\s*=\s*["']([^"':]+):([^"':]+)["']/);
        const grpMatch = line.match(/group\s*=\s*["']([^"']+)["']/);
        const nameMatch = line.match(/name\s*=\s*["']([^"']+)["']/);
        const refMatch = line.match(/version\.ref\s*=\s*["']([^"']+)["']/);
        const litVerMatch = line.match(/(?<![.])version\s*=\s*["']([^"']+)["']/);
        const shorthandMatch = line.match(/=\s*["']([a-zA-Z0-9._-]+):([a-zA-Z0-9._-]+):([a-zA-Z0-9._+-]+)["']/);
        if (shorthandMatch) {
          deps.push({ groupId: shorthandMatch[1], artifactId: shorthandMatch[2], version: shorthandMatch[3] });
        } else if (modMatch) {
          const v = (refMatch ? versions.get(refMatch[1]) : litVerMatch?.[1]) ?? '';
          deps.push({ groupId: modMatch[1], artifactId: modMatch[2], version: v });
        } else if (grpMatch && nameMatch) {
          const v = (refMatch ? versions.get(refMatch[1]) : litVerMatch?.[1]) ?? '';
          deps.push({ groupId: grpMatch[1], artifactId: nameMatch[1], version: v });
        }
      }
    }
    return { format: 'version-catalog', deps };
  }

  // mvn dependency:tree output
  if (/[+|\\-]-\s*[a-zA-Z0-9._-]+:[a-zA-Z0-9._-]+:/.test(raw)) {
    const treeRe = /([a-zA-Z0-9._-]+):([a-zA-Z0-9._-]+):(?:jar|war|pom):([a-zA-Z0-9._+-]+)/g;
    let tm: RegExpExecArray | null;
    while ((tm = treeRe.exec(raw)) !== null) {
      deps.push({ groupId: tm[1], artifactId: tm[2], version: tm[3] });
    }
    return { format: 'dependency-tree', deps };
  }

  return { format: 'unknown', deps };
}

export function analyzeDependencies(raw: string): DepsAnalysisResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      format: 'unknown',
      dependencyCount: 0,
      dependencies: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      facts: null,
      notices: [],
    };
  }
  if (trimmed.length > MAX_DEPS_BYTES) {
    return {
      format: 'unknown',
      dependencyCount: 0,
      dependencies: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      facts: null,
      notices: [{ level: 'error', message: `依赖清单超过 ${Math.round(MAX_DEPS_BYTES / 1024)}KB 上限。` }],
    };
  }

  const { format, deps } = detectFormatAndParse(trimmed);
  if (format === 'unknown' || deps.length === 0) {
    return {
      format,
      dependencyCount: 0,
      dependencies: [],
      findings: [],
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      facts: null,
      notices: [{ level: 'error', message: '未识别到 Maven pom.xml、Gradle 或 mvn dependency:tree 依赖坐标。' }],
    };
  }

  const findings: UnifiedFinding[] = [];
  let springBootMajor: number | null = null;
  let criticalBaselineCount = 0;

  const findAll = (pred: (d: ParsedDependency) => boolean) => deps.filter(pred);

  // Detect Spring Boot major
  const bootEntries = findAll(
    (d) =>
      d.groupId === 'org.springframework.boot' &&
      (d.artifactId === 'spring-boot-starter-parent' ||
        d.artifactId === 'spring-boot-dependencies' ||
        d.artifactId === 'spring-boot') &&
      Boolean(d.version)
  );
  if (bootEntries.length > 0) {
    const nums = parseVersionNums(bootEntries[0].version);
    if (nums) springBootMajor = nums[0];
  }

  // Rule 1: Log4j 2.x RCE/DoS baseline & Log4j 1.x EOL
  const badLog4j2 = findAll(
    (d) =>
      d.groupId === 'org.apache.logging.log4j' &&
      d.artifactId === 'log4j-core' &&
      Boolean(d.version) &&
      versionLessThan(d.version, [2, 17, 1]) &&
      (parseVersionNums(d.version)?.[0] === 2)
  );
  const badLog4j1 = findAll(
    (d) => d.groupId === 'log4j' && d.artifactId === 'log4j' && d.version.startsWith('1.')
  );
  if (badLog4j2.length > 0 || badLog4j1.length > 0) {
    criticalBaselineCount++;
    findings.push({
      nodeId: 'deps',
      ruleId: 'deps-log4j-baseline',
      severity: 'critical',
      group: '已知高危基线',
      location: 'log4j',
      title: '命中 Log4j 历史高危/EOL 版本线（静态基线提示）',
      evidence: [...badLog4j2, ...badLog4j1].map((d) => `${d.groupId}:${d.artifactId}:${d.version}`).join(', '),
      why: 'Log4j 2.0–2.17.0 曾暴露 JNDI/RCE/DoS 漏洞（静态基线），Log4j 1.x 已停止安全维护；完整 CVE 列表仍需 CI 侧 Trivy/OWASP 复核。',
      remediation: '升级至 log4j-core 2.23+ 或统一使用 Spring Boot 管理版本的 Logback。',
      verifyCmd: 'mvn dependency:tree -Dincludes=org.apache.logging.log4j,log4j',
      relatedTopicId: 'security',
    });
  }

  // Rule 2: Fastjson 1.x < 1.2.83 baseline
  const badFastjson = findAll(
    (d) =>
      d.groupId === 'com.alibaba' &&
      d.artifactId === 'fastjson' &&
      Boolean(d.version) &&
      versionLessThan(d.version, [1, 2, 83])
  );
  if (badFastjson.length > 0) {
    criticalBaselineCount++;
    findings.push({
      nodeId: 'deps',
      ruleId: 'deps-fastjson1-baseline',
      severity: 'critical',
      group: '已知高危基线',
      location: 'com.alibaba:fastjson',
      title: '命中 Fastjson 1.x < 1.2.83 高危反序列化基线',
      evidence: badFastjson.map((d) => `${d.artifactId}:${d.version}`).join(', '),
      why: 'Fastjson 1.x 低于 1.2.83 存在已知 autoType 绕过风险，且 1.x 已不再演进新特性。',
      remediation: '短期至少升级至 1.2.83 并开启 safeMode，中长期迁移至 Jackson 或 fastjson2 2.0.50+。',
      verifyCmd: 'mvn dependency:tree -Dincludes=com.alibaba:fastjson',
      relatedTopicId: 'security',
    });
  }

  // Rule 3: commons-text < 1.10.0 / commons-collections 3.x
  const badCommons = findAll(
    (d) =>
      (d.groupId === 'org.apache.commons' && d.artifactId === 'commons-text' && versionLessThan(d.version, [1, 10, 0])) ||
      (d.groupId === 'commons-collections' && d.artifactId === 'commons-collections' && d.version.startsWith('3.'))
  );
  if (badCommons.length > 0) {
    criticalBaselineCount++;
    findings.push({
      nodeId: 'deps',
      ruleId: 'deps-commons-baseline',
      severity: 'critical',
      group: '已知高危基线',
      location: 'Apache Commons',
      title: '命中 commons-text < 1.10.0 或 commons-collections 3.x 基线',
      evidence: badCommons.map((d) => `${d.groupId}:${d.artifactId}:${d.version}`).join(', '),
      why: 'commons-text 1.5–1.9 存在插值执行风险（静态基线）；commons-collections 3.x 长期作为反序列化利用链组件。',
      remediation: '升级至 commons-text 1.12+，并迁移至 commons-collections4。',
      verifyCmd: 'mvn dependency:tree -Dincludes=org.apache.commons:commons-text,commons-collections',
      relatedTopicId: 'security',
    });
  }

  // Rule 4: Spring Boot 2.x EOL / Spring4Shell baseline
  const oldSpring = findAll(
    (d) =>
      d.groupId === 'org.springframework' &&
      (d.artifactId === 'spring-beans' || d.artifactId === 'spring-core' || d.artifactId === 'spring-web') &&
      Boolean(d.version) &&
      versionLessThan(d.version, [5, 3, 18]) &&
      parseVersionNums(d.version)?.[0] === 5
  );
  if (oldSpring.length > 0 || (springBootMajor !== null && springBootMajor <= 2)) {
    findings.push({
      nodeId: 'deps',
      ruleId: 'deps-spring-eol',
      severity: oldSpring.length > 0 ? 'critical' : 'warn',
      group: '生命周期与兼容',
      location: 'Spring 生态',
      title: oldSpring.length > 0
        ? 'Spring Framework 5.x < 5.3.18（命中已知绑定漏洞基线）'
        : `Spring Boot ${bootEntries[0]?.version}（2.x 开源维护期已结束）`,
      evidence: oldSpring.length > 0
        ? oldSpring.map((d) => `${d.artifactId}:${d.version}`).join(', ')
        : `spring-boot=${bootEntries[0]?.version}`,
      why: '老旧 Spring 2.x/5.x 不再获得免费社区安全修复，后续升级 JDK 17/21 与虚拟线程也需基于 Spring Boot 3.x。',
      remediation: '规划升迁至 Spring Boot 3.3+（JDK 17/21 基线）；无法立即大升级时至少修补至 5.3.39+。',
      verifyCmd: 'mvn versions:display-parent-updates',
      relatedTopicId: 'spring',
    });
  }

  // Rule 5: SLF4J multiple logging bindings conflict
  const loggingBindingIds = new Set<string>();
  for (const d of deps) {
    if (d.artifactId === 'logback-classic') loggingBindingIds.add('logback-classic');
    if (d.artifactId === 'log4j-slf4j-impl' || d.artifactId === 'log4j-slf4j2-impl') loggingBindingIds.add(d.artifactId);
    if (d.artifactId === 'slf4j-log4j12' || d.artifactId === 'slf4j-reload4j') loggingBindingIds.add(d.artifactId);
    if (d.artifactId === 'slf4j-simple') loggingBindingIds.add('slf4j-simple');
  }
  const loggingBindings = Array.from(loggingBindingIds);
  if (loggingBindings.length > 1) {
    findings.push({
      nodeId: 'deps',
      ruleId: 'deps-slf4j-multi-binding',
      severity: 'warn',
      group: '依赖冲突',
      location: 'SLF4J 绑定',
      title: `检测到多个 SLF4J 日志实现绑定（${loggingBindings.length} 个）`,
      evidence: loggingBindings.join(' + '),
      why: '多个绑定共存会触发 Class path contains multiple SLF4J bindings，实际生效的日志框架取决于 JAR 加载顺序，导致脱敏规则或采集路径失效。',
      remediation: '仅保留一个日志实现（Spring Boot 默认 logback-classic），用 <exclusions> 剔除多余绑定。',
      verifyCmd: 'mvn dependency:tree -Dincludes=ch.qos.logback,org.slf4j,org.apache.logging.log4j',
      relatedTopicId: 'springpitfalls',
    });
  }

  // Rule 6: javax.* vs jakarta.* namespace mixing on Spring Boot 3
  const javaxDeps = findAll((d) =>
    ['javax.servlet', 'javax.validation', 'javax.persistence', 'javax.annotation'].includes(d.groupId)
  );
  const hasJavaxJakartaMix = springBootMajor !== null && springBootMajor >= 3 && javaxDeps.length > 0;
  if (hasJavaxJakartaMix) {
    findings.push({
      nodeId: 'deps',
      ruleId: 'deps-javax-jakarta-mix',
      severity: 'critical',
      group: '命名空间冲突',
      location: 'Spring Boot 3.x',
      title: 'Spring Boot 3.x 项目仍直接引入了 javax.* 坐标',
      evidence: javaxDeps.map((d) => `${d.groupId}:${d.artifactId}`).join(', '),
      why: 'Spring Boot 3 / Tomcat 10 已全面切换至 jakarta.*，混入旧 javax.* API 会引发 NoClassDefFoundError 或过滤器/校验注解静默失效。',
      remediation: '将对应依赖与源码导入迁移至 jakarta.servlet / jakarta.validation / jakarta.persistence。',
      verifyCmd: 'mvn dependency:tree -Dincludes=javax.servlet,javax.validation,javax.persistence',
      relatedTopicId: 'javamodern',
    });
  }

  // Rule 7: Jackson version skew
  const jacksonVers = new Map<string, string[]>();
  for (const d of deps) {
    if (d.groupId === 'com.fasterxml.jackson.core' && d.version && !d.version.startsWith('$')) {
      const list = jacksonVers.get(d.version) ?? [];
      list.push(d.artifactId);
      jacksonVers.set(d.version, list);
    }
  }
  if (jacksonVers.size > 1) {
    findings.push({
      nodeId: 'deps',
      ruleId: 'deps-jackson-skew',
      severity: 'warn',
      group: '版本漂移',
      location: 'com.fasterxml.jackson.core',
      title: `Jackson 同组组件存在多个不同版本（${jacksonVers.size} 个）`,
      evidence: Array.from(jacksonVers.entries()).map(([v, arts]) => `${v}(${arts.join('/')})`).join(' vs '),
      why: 'jackson-core、jackson-databind 与 jackson-annotations 跨小版本混用极易在运行时抛出 NoSuchMethodError。',
      remediation: '通过 jackson-bom 或 Spring Boot BOM 统一管理版本，删除零散写死的版本号。',
      verifyCmd: 'mvn dependency:tree -Dincludes=com.fasterxml.jackson.core',
      relatedTopicId: 'springpitfalls',
    });
  }

  // Rule 8: Legacy MySQL connector coordinate
  const oldMysql = findAll((d) => d.groupId === 'mysql' && d.artifactId === 'mysql-connector-java');
  if (oldMysql.length > 0) {
    findings.push({
      nodeId: 'deps',
      ruleId: 'deps-legacy-mysql-coord',
      severity: 'info',
      group: '依赖坐标规范',
      location: 'mysql:mysql-connector-java',
      title: '使用了已迁移的旧 MySQL 驱动坐标',
      evidence: oldMysql.map((d) => `${d.groupId}:${d.artifactId}:${d.version || 'managed'}`).join(', '),
      why: '8.0.31 起官方已将 Maven 坐标迁至 com.mysql:mysql-connector-j，继续引用旧坐标可能同时拉入两份驱动或错过补丁更新。',
      remediation: '切换为 com.mysql:mysql-connector-j 并与数据库主版本核对兼容矩阵。',
      verifyCmd: 'mvn dependency:tree -Dincludes=mysql,com.mysql',
      relatedTopicId: 'mysql',
    });
  }

  // Rule 9: Dynamic / SNAPSHOT versions breaking reproducibility
  const dynamicDeps = findAll(
    (d) =>
      Boolean(d.version) &&
      (/SNAPSHOT|LATEST|RELEASE/i.test(d.version) || /\.\+$/.test(d.version) || /[[\]()]/.test(d.version))
  );
  const hasDynamicVersion = dynamicDeps.length > 0;
  if (hasDynamicVersion) {
    findings.push({
      nodeId: 'deps',
      ruleId: 'deps-dynamic-snapshot',
      severity: 'warn',
      group: '可复现构建',
      location: '版本范围/SNAPSHOT',
      title: `存在 SNAPSHOT 或动态范围依赖（${dynamicDeps.length} 项）`,
      evidence: dynamicDeps.slice(0, 5).map((d) => `${d.artifactId}:${d.version}`).join(', '),
      why: '发布构建包含 SNAPSHOT / LATEST / 动态区间会导致每次构建产物不可复现，回滚时也可能拉取到不同字节码。',
      remediation: '在发版门禁中禁止 SNAPSHOT 与动态版本，锁定确切 release 版本。',
      verifyCmd: 'mvn enforcer:enforce -Drules=requireReleaseDeps',
      relatedTopicId: 'cicd',
    });
  }

  const order: Record<PreflightSeverity, number> = { critical: 0, warn: 1, info: 2 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);

  const counts = {
    critical: findings.filter((f) => f.severity === 'critical').length,
    warn: findings.filter((f) => f.severity === 'warn').length,
    info: findings.filter((f) => f.severity === 'info').length,
  };
  const triggered = new Set(findings.map((f) => f.ruleId)).size;

  return {
    format,
    dependencyCount: deps.length,
    dependencies: deps,
    findings,
    counts,
    passedRuleCount: Math.max(0, DEPS_TOTAL_RULES - triggered),
    totalRuleCount: DEPS_TOTAL_RULES,
    facts: {
      springBootMajor,
      dependencyCount: deps.length,
      criticalBaselineCount,
      loggingBindings,
      hasJavaxJakartaMix,
      hasDynamicVersion,
    },
    notices: [],
  };
}

export function buildDepsNodeSummary(result: DepsAnalysisResult): NodeReportSummary {
  const hasError = result.notices.some((n) => n.level === 'error');
  if (result.dependencyCount === 0 && !hasError) {
    return {
      nodeId: 'deps',
      status: 'idle',
      counts: { critical: 0, warn: 0, info: 0 },
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      headline: '待载入 pom.xml / build.gradle',
      findings: [],
      hasError: false,
    };
  }
  if (hasError) {
    return {
      nodeId: 'deps',
      status: 'error',
      counts: result.counts,
      passedRuleCount: 0,
      totalRuleCount: DEPS_TOTAL_RULES,
      headline: result.notices[0]?.message ?? '依赖清单解析失败',
      findings: [],
      hasError: true,
    };
  }
  const boot = result.facts?.springBootMajor ? `Boot ${result.facts.springBootMajor}.x` : 'Boot 未识别';
  return {
    nodeId: 'deps',
    status: result.counts.critical > 0 || result.counts.warn > 0 ? 'risk' : 'pass',
    counts: result.counts,
    passedRuleCount: result.passedRuleCount,
    totalRuleCount: result.totalRuleCount,
    headline: `${result.dependencyCount} 依赖 · ${boot} · 日志绑定 ${result.facts?.loggingBindings.length ?? 0}`,
    findings: result.findings.map((f) => ({
      ruleId: f.ruleId,
      severity: f.severity,
      group: f.group,
      location: f.location,
      title: f.title,
    })),
    hasError: false,
  };
}

export function buildDepsMarkdownReport(result: DepsAnalysisResult): string {
  const lines = [
    '# Dancing Java · 依赖安全与升级静态基线报告',
    '',
    `> 说明：本工具在浏览器本地做静态规则筛查，不替代 CI 中的 Trivy / OWASP Dependency-Check 全量 CVE 库扫描。`,
    '',
    `- 格式：${result.format} · 依赖条目：${result.dependencyCount} · 风险合计：严重 ${result.counts.critical} · 高危 ${result.counts.warn} · 建议 ${result.counts.info}`,
    '',
  ];
  if (result.findings.length === 0) {
    lines.push('> 未命中静态基线风险。');
  } else {
    for (const f of result.findings) {
      const sev = f.severity === 'critical' ? '严重' : f.severity === 'warn' ? '高危' : '建议';
      lines.push(`## [${sev}] ${f.title}`, `- 规则：\`${f.ruleId}\` · 证据：\`${f.evidence}\``, `- 建议：${f.remediation}`, '');
    }
  }
  return lines.join('\n');
}
