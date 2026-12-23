import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Plus,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import { javaHashCode, perturbHash, toHex32 } from '../lib/hashmapSim';

type MemoryScenario = 'primitive' | 'string' | 'integer' | 'object';
type ObjectImplMode = 'default' | 'equals_only' | 'both';
type MapDemoMode = 'broken' | 'fixed';

const DEMO_CAP = 8;
// Exact Java Objects.hash("Alice", 1) = 31 * (31 + "Alice".hashCode()) + 1
const USER_VALID_RAW_HASH = (Math.imul(31, (31 + javaHashCode('Alice')) | 0) + 1) | 0;
const USER_VALID_PERT = perturbHash(USER_VALID_RAW_HASH); // 0x750e5c6c -> & 7 === 4
const BUCKET_U1 = USER_VALID_PERT & (DEMO_CAP - 1); // 4

// Precomputed identity hash for u1 (lands in bucket 4) and u2 (lands in bucket 5)
const ADDR_U1 = '0x1A2B';
const ADDR_U2 = '0x4F8C';
const IDENTITY_HASH_U1 = 0x1a2b0014; // & 7 === 4
const IDENTITY_HASH_U2 = 0x4f8c0015; // & 7 === 5
const BUCKET_U2_BROKEN = IDENTITY_HASH_U2 & (DEMO_CAP - 1); // 5

const TRACE_STEPS = [
  {
    step: 0,
    title: '1. 执行 map.put(u1, "VIP")',
    descBroken:
      'u1 使用 Object 默认 hashCode()（基于地址 @0x1A2B）算出桶下标 [4]，成功存入 u1 → "VIP"。',
    descFixed:
      'u1 使用业务字段 ("Alice", 1) 重写的 Objects.hash 算出桶下标 [4]，成功存入 u1 → "VIP"。',
  },
  {
    step: 1,
    title: '2. 新建逻辑等价对象 u2 = new User("Alice", 1)',
    descBroken:
      'u2 位于新的堆内存地址 @0x4F8C（u1 == u2 为 false）。由于重写了 equals，u1.equals(u2) 明确返回 true。',
    descFixed:
      'u2 位于新的堆内存地址 @0x4F8C（u1 == u2 为 false），但业务字段相同，u1.equals(u2) 返回 true。',
  },
  {
    step: 2,
    title: '3. 执行 map.get(u2) 计算哈希定位桶',
    descBroken:
      '致命分叉！未重写 hashCode()，u2 根据新地址 @0x4F8C 算出完全不同的哈希值，直接寻址到空桶 [5]——与 u1 所在的桶 [4] 擦肩而过！',
    descFixed:
      '因为同时重写了 hashCode()，相同业务字段得出完全相同的哈希值，u2 精准落入 u1 所在的桶 [4]！',
  },
  {
    step: 3,
    title: '4. 比对 equals() 并返回查询结果',
    descBroken:
      'table[5] 为空，HashMap 直接返回 null（查无此人）。equals() 根本没有机会被调用！',
    descFixed:
      '桶 [4] 中命中 hash 相等且 u1.equals(u2) == true，精准返回 "VIP"！',
  },
];

export function EqualityContractLab() {
  // Part A: Stack / Heap Memory visualizer state
  const [scenario, setScenario] = useState<MemoryScenario>('object');
  const [stringNewHeap, setStringNewHeap] = useState(true);
  const [integerVal, setIntegerVal] = useState<100 | 200>(200);
  const [implMode, setImplMode] = useState<ObjectImplMode>('equals_only');

  // Part B: HashMap missing-key accident simulator state
  const [mapMode, setMapMode] = useState<MapDemoMode>('broken');
  const [phase, setPhase] = useState(2);
  const [isPlaying, setIsPlaying] = useState(false);
  const [insertedDuplicate, setInsertedDuplicate] = useState(false);

  // Auto-play timer for Part B
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setPhase((prev) => {
        if (prev >= TRACE_STEPS.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 1700);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const handleTogglePlay = () => {
    if (phase >= TRACE_STEPS.length - 1) {
      setPhase(0);
      setIsPlaying(true);
    } else {
      setIsPlaying((p) => !p);
    }
  };

  // Compute Part A values dynamically
  const memoryInfo = (() => {
    if (scenario === 'primitive') {
      return {
        labelA: 'int a',
        labelB: 'int b',
        addrA: '值: 100',
        addrB: '值: 100',
        isSameRef: true,
        isPrimitive: true,
        eqOp: true,
        eqMethod: null as boolean | null,
        hashA: null as string | null,
        hashB: null as string | null,
        hashSame: null as boolean | null,
        contractBroken: false,
        verdict: '基本类型直接存值于栈中，== 直接比较数值大小；没有 equals() 与 hashCode() 方法。',
        heapTitleA: '栈帧槽位 a',
        heapTitleB: '栈帧槽位 b',
        bodyA: '100 (int)',
        bodyB: '100 (int)',
      };
    }

    if (scenario === 'string') {
      const h = javaHashCode('java');
      const hex = toHex32(h);
      return {
        labelA: 'String s1',
        labelB: 'String s2',
        addrA: '@0x0C10',
        addrB: stringNewHeap ? '@0x3E74' : '@0x0C10',
        isSameRef: !stringNewHeap,
        isPrimitive: false,
        eqOp: !stringNewHeap,
        eqMethod: true,
        hashA: hex,
        hashB: hex,
        hashSame: true,
        contractBroken: false,
        verdict: stringNewHeap
          ? 'new String("java") 在堆中开辟新对象，s1 == s2 为 false；但 String 已重写 equals() 和 hashCode()，二者内容与哈希完全一致。'
          : '字面量复用字符串常量池同一实例，因此 ==、equals() 为 true，且 hashCode() 必然相同。',
        heapTitleA: 'String 常量池对象',
        heapTitleB: stringNewHeap ? '堆中新分配 String' : '同一常量池对象',
        bodyA: '"java"',
        bodyB: '"java"',
      };
    }

    if (scenario === 'integer') {
      const cached = integerVal === 100;
      const hex = toHex32(integerVal);
      return {
        labelA: 'Integer x',
        labelB: 'Integer y',
        addrA: cached ? '@0x0A64' : '@0x2B90',
        addrB: cached ? '@0x0A64' : '@0x6D12',
        isSameRef: cached,
        isPrimitive: false,
        eqOp: cached,
        eqMethod: true,
        hashA: hex,
        hashB: hex,
        hashSame: true,
        contractBroken: false,
        verdict: cached
          ? '100 落在 IntegerCache [-128, 127] 缓存池内，自动装箱返回同一对象，== 为 true。'
          : '200 超出 [-128, 127] 缓存池范围，每次装箱创建独立对象，== 为 false；包装类比较值务必使用 equals()！',
        heapTitleA: cached ? 'IntegerCache[100]' : '堆对象 Integer(200)',
        heapTitleB: cached ? 'IntegerCache[100]' : '堆对象 Integer(200)',
        bodyA: `value = ${integerVal}`,
        bodyB: `value = ${integerVal}`,
      };
    }

    // Custom User object
    const eqMethod = implMode !== 'default';
    const hashSame = implMode === 'both';
    const broken = implMode === 'equals_only';
    return {
      labelA: 'User u1',
      labelB: 'User u2',
      addrA: ADDR_U1,
      addrB: ADDR_U2,
      isSameRef: false,
      isPrimitive: false,
      eqOp: false,
      eqMethod,
      hashA: hashSame ? toHex32(USER_VALID_RAW_HASH) : toHex32(IDENTITY_HASH_U1),
      hashB: hashSame ? toHex32(USER_VALID_RAW_HASH) : toHex32(IDENTITY_HASH_U2),
      hashSame,
      contractBroken: broken,
      verdict:
        implMode === 'default'
          ? '默认继承 Object：equals() 内部就是 return (this == obj)，仅比较内存地址；hashCode() 通常由对象地址派生。'
          : implMode === 'equals_only'
            ? '违背契约！u1.equals(u2) 为 true，但两者 hashCode() 不同——放入 HashMap / HashSet 会直接引发“查无此人”和重复键事故。'
            : '符合契约！尽管 u1 与 u2 是堆上两个不同地址的对象（== 为 false），但 equals() 为 true 且 hashCode() 严格相等，HashMap 可精准识别为同一键。',
      heapTitleA: '堆对象 User #1',
      heapTitleB: '堆对象 User #2',
      bodyA: 'name="Alice", id=1',
      bodyB: 'name="Alice", id=1',
    };
  })();

  const activeStep = TRACE_STEPS[phase];
  const currentBucketU2 = mapMode === 'broken' ? BUCKET_U2_BROKEN : BUCKET_U1;
  const dupSize = insertedDuplicate ? (mapMode === 'broken' ? 2 : 1) : 1;

  return (
    <section
      id="equality"
      className="max-w-[1320px] mx-auto px-6 py-16 border-b border-[#E2E6EC]"
    >
      {/* Editorial Section Header */}
      <div className="max-w-3xl mb-10">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          05. ==、equals 与 hashCode 契约
        </div>
        <h2 className="text-[clamp(1.6rem,2.5vw,2.2rem)] font-bold tracking-tight text-[#0F172A] [text-wrap:balance]">
          ==、equals、hashCode 的关系，以及为什么重写 equals 必须重写 hashCode
        </h2>
        <p className="mt-3 text-[15px] leading-[1.7] text-[#475569]">
          HashMap 的 <span className="font-mono text-[#0F172A]">O(1)</span> 查找建立在一条铁律之上：
          <strong>先用 <span className="font-mono">hashCode()</span> 缩小到唯一桶，再用 <span className="font-mono">==</span> 与 <span className="font-mono">equals()</span> 精确核验</strong>。
          若只重写 <span className="font-mono">equals()</span> 而忽略 <span className="font-mono">hashCode()</span>，两个逻辑相同的对象会被分进不同桶，导致哈希表彻底失灵。
        </p>
      </div>

      {/* Experiment A: Interactive Stack & Heap Comparison */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden mb-6">
        <div className="px-5 py-4 border-b border-[#E2E6EC] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              实验 A · 内存视角对比 ==、equals() 与 hashCode()
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              切换不同数据类型或重写策略，观察栈引用、堆对象地址与三个判等指标的变化
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/70 rounded-md flex-wrap">
            {(
              [
                ['object', '自定义对象 User'],
                ['string', 'String 字符串'],
                ['integer', 'Integer 缓存池'],
                ['primitive', '基本类型 int'],
              ] as Array<[MemoryScenario, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setScenario(id)}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                  scenario === id
                    ? 'bg-white text-[#0F172A] shadow-xs'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Sub-controls per scenario */}
        {scenario !== 'primitive' && (
          <div className="px-5 py-3 border-b border-[#E2E6EC] flex flex-wrap items-center gap-3 text-xs">
            {scenario === 'object' && (
              <>
                <span className="text-[#64748B]">User 类重写策略：</span>
                {(
                  [
                    ['default', '均未重写（Object 默认）'],
                    ['equals_only', '仅重写 equals（违背契约）'],
                    ['both', '同时重写 equals & hashCode'],
                  ] as Array<[ObjectImplMode, string]>
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setImplMode(m)}
                    className={`px-3 py-1 rounded border cursor-pointer font-medium transition-colors whitespace-nowrap ${
                      implMode === m
                        ? m === 'equals_only'
                          ? 'bg-[#FEF2F2] border-[#B91C1C] text-[#B91C1C]'
                          : m === 'both'
                            ? 'bg-[#F0FDFA] border-[#0F766E] text-[#0F766E]'
                            : 'bg-[#0F172A] border-[#0F172A] text-white'
                        : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </>
            )}

            {scenario === 'string' && (
              <>
                <span className="text-[#64748B]">构造方式：</span>
                <button
                  type="button"
                  onClick={() => setStringNewHeap(false)}
                  className={`px-3 py-1 rounded border font-mono cursor-pointer transition-colors ${
                    !stringNewHeap
                      ? 'bg-[#0F172A] border-[#0F172A] text-white'
                      : 'bg-white border-[#CBD5E1] text-[#334155]'
                  }`}
                >
                  s2 = "java"（复用常量池）
                </button>
                <button
                  type="button"
                  onClick={() => setStringNewHeap(true)}
                  className={`px-3 py-1 rounded border font-mono cursor-pointer transition-colors ${
                    stringNewHeap
                      ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                      : 'bg-white border-[#CBD5E1] text-[#334155]'
                  }`}
                >
                  s2 = new String("java")（新建堆对象）
                </button>
              </>
            )}

            {scenario === 'integer' && (
              <>
                <span className="text-[#64748B]">取值测试：</span>
                {([100, 200] as const).map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setIntegerVal(val)}
                    className={`px-3 py-1 rounded border font-mono cursor-pointer transition-colors ${
                      integerVal === val
                        ? 'bg-[#0F172A] border-[#0F172A] text-white'
                        : 'bg-white border-[#CBD5E1] text-[#334155]'
                    }`}
                  >
                    Integer x = {val}, y = {val}{' '}
                    {val === 100 ? '（缓存池内）' : '（超出缓存池）'}
                  </button>
                ))}
              </>
            )}
          </div>
        )}

        {/* Stack -> Heap SVG Stage */}
        <div className="p-6 canvas-grid overflow-x-auto subtle-scroll">
          <div className="min-w-[680px] flex justify-center">
            <svg
              width="740"
              height="196"
              viewBox="0 0 740 196"
              role="img"
              aria-label="栈帧引用指向堆内存对象的对比图"
            >
              {/* Zone labels */}
              <text
                x="110"
                y="20"
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#475569"
              >
                {memoryInfo.isPrimitive ? 'JVM 栈帧（直接存储值）' : 'JVM 栈帧（存储引用地址）'}
              </text>
              <text
                x="490"
                y="20"
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill="#475569"
              >
                {memoryInfo.isPrimitive ? '栈内值比较示意' : 'JVM 堆内存 / 常量池'}
              </text>

              {/* Connecting reference arrows */}
              {!memoryInfo.isPrimitive && (
                <>
                  <path
                    d={`M 205 68 C 275 68, 285 68, 342 68`}
                    fill="none"
                    stroke="#1D4ED8"
                    strokeWidth="2"
                  />
                  <polygon points="342,63 352,68 342,73" fill="#1D4ED8" />

                  <path
                    d={
                      memoryInfo.isSameRef
                        ? 'M 205 142 C 275 142, 285 78, 342 78'
                        : 'M 205 142 C 275 142, 285 142, 342 142'
                    }
                    fill="none"
                    stroke={memoryInfo.contractBroken ? '#B91C1C' : '#0F766E'}
                    strokeWidth="2"
                  />
                  <polygon
                    points={
                      memoryInfo.isSameRef
                        ? '342,73 352,78 342,83'
                        : '342,137 352,142 342,147'
                    }
                    fill={memoryInfo.contractBroken ? '#B91C1C' : '#0F766E'}
                  />
                </>
              )}

              {/* Stack variable A */}
              <rect
                x="20"
                y="40"
                width="185"
                height="56"
                rx="6"
                fill="#FFFFFF"
                stroke="#94A3B8"
              />
              <text
                x="36"
                y="63"
                fontSize="12"
                fontWeight="600"
                fontFamily="IBM Plex Mono, monospace"
                fill="#0F172A"
              >
                {memoryInfo.labelA}
              </text>
              <text
                x="36"
                y="82"
                fontSize="11.5"
                fontFamily="IBM Plex Mono, monospace"
                fill="#1D4ED8"
              >
                {memoryInfo.addrA}
              </text>

              {/* Stack variable B */}
              <rect
                x="20"
                y="114"
                width="185"
                height="56"
                rx="6"
                fill="#FFFFFF"
                stroke="#94A3B8"
              />
              <text
                x="36"
                y="137"
                fontSize="12"
                fontWeight="600"
                fontFamily="IBM Plex Mono, monospace"
                fill="#0F172A"
              >
                {memoryInfo.labelB}
              </text>
              <text
                x="36"
                y="156"
                fontSize="11.5"
                fontFamily="IBM Plex Mono, monospace"
                fill={memoryInfo.contractBroken ? '#B91C1C' : '#0F766E'}
              >
                {memoryInfo.addrB}
              </text>

              {/* Right side: Either 1 shared heap box or 2 separate heap boxes */}
              {memoryInfo.isPrimitive ? (
                <g>
                  <rect
                    x="320"
                    y="62"
                    width="350"
                    height="84"
                    rx="8"
                    fill="#F0FDFA"
                    stroke="#5EEAD4"
                  />
                  <text
                    x="495"
                    y="96"
                    textAnchor="middle"
                    fontSize="15"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#0F766E"
                  >
                    100 == 100 → true
                  </text>
                  <text
                    x="495"
                    y="120"
                    textAnchor="middle"
                    fontSize="11.5"
                    fill="#475569"
                  >
                    栈帧直接比对二进制值，无需解引用对象头
                  </text>
                </g>
              ) : memoryInfo.isSameRef ? (
                <g>
                  <rect
                    x="354"
                    y="40"
                    width="340"
                    height="120"
                    rx="8"
                    fill="#FFFFFF"
                    stroke="#1D4ED8"
                    strokeWidth="1.5"
                  />
                  <text x="374" y="66" fontSize="11" fill="#64748B">
                    {memoryInfo.heapTitleA} · 地址 {memoryInfo.addrA}
                  </text>
                  <text
                    x="374"
                    y="96"
                    fontSize="14"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#0F172A"
                  >
                    {memoryInfo.bodyA}
                  </text>
                  <text
                    x="374"
                    y="124"
                    fontSize="11.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#0F766E"
                  >
                    hashCode() = {memoryInfo.hashA}
                  </text>
                  <text x="374" y="144" fontSize="11" fill="#475569">
                    两个引用指向完全相同的内存地址
                  </text>
                </g>
              ) : (
                <>
                  {/* Heap box A */}
                  <rect
                    x="354"
                    y="38"
                    width="340"
                    height="62"
                    rx="7"
                    fill="#FFFFFF"
                    stroke="#1D4ED8"
                  />
                  <text x="370" y="57" fontSize="10.5" fill="#64748B">
                    {memoryInfo.heapTitleA} · {memoryInfo.addrA}
                  </text>
                  <text
                    x="370"
                    y="75"
                    fontSize="12.5"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#0F172A"
                  >
                    {memoryInfo.bodyA}
                  </text>
                  <text
                    x="370"
                    y="91"
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#1D4ED8"
                  >
                    hashCode() = {memoryInfo.hashA}
                  </text>

                  {/* Heap box B */}
                  <rect
                    x="354"
                    y="112"
                    width="340"
                    height="62"
                    rx="7"
                    fill={memoryInfo.contractBroken ? '#FEF2F2' : '#FFFFFF'}
                    stroke={memoryInfo.contractBroken ? '#B91C1C' : '#0F766E'}
                    strokeWidth={memoryInfo.contractBroken ? 1.5 : 1}
                  />
                  <text x="370" y="131" fontSize="10.5" fill="#64748B">
                    {memoryInfo.heapTitleB} · {memoryInfo.addrB}
                  </text>
                  <text
                    x="370"
                    y="149"
                    fontSize="12.5"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#0F172A"
                  >
                    {memoryInfo.bodyB}
                  </text>
                  <text
                    x="370"
                    y="165"
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fill={memoryInfo.contractBroken ? '#B91C1C' : '#0F766E'}
                  >
                    hashCode() = {memoryInfo.hashB}
                    {memoryInfo.contractBroken ? '  ≠  上方哈希!' : ''}
                  </text>
                </>
              )}
            </svg>
          </div>

          {/* Three-metric verdict readout */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#E2E6EC]">
            <div className="p-3.5 rounded bg-white border border-[#E2E6EC]">
              <div className="text-[11px] text-[#64748B] font-mono">1. == 运算符</div>
              <div className="mt-1 flex items-center gap-2">
                {memoryInfo.eqOp ? (
                  <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
                ) : (
                  <XCircle className="w-4 h-4 text-[#64748B] shrink-0" />
                )}
                <span className="font-mono text-sm font-semibold text-[#0F172A]">
                  {String(memoryInfo.eqOp)}
                </span>
              </div>
              <div className="mt-1 text-[11.5px] text-[#64748B]">
                {memoryInfo.isPrimitive ? '比较二进制数值' : '比较栈中内存地址'}
              </div>
            </div>

            <div className="p-3.5 rounded bg-white border border-[#E2E6EC]">
              <div className="text-[11px] text-[#64748B] font-mono">2. equals() 方法</div>
              <div className="mt-1 flex items-center gap-2">
                {memoryInfo.eqMethod === null ? (
                  <span className="font-mono text-sm text-[#94A3B8]">不适用</span>
                ) : memoryInfo.eqMethod ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
                    <span className="font-mono text-sm font-semibold text-[#0F766E]">true</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-[#64748B] shrink-0" />
                    <span className="font-mono text-sm font-semibold text-[#0F172A]">false</span>
                  </>
                )}
              </div>
              <div className="mt-1 text-[11.5px] text-[#64748B]">
                {scenario === 'object' && implMode === 'default'
                  ? '未重写时默认等同于 =='
                  : memoryInfo.isPrimitive
                    ? '基本类型无方法'
                    : '比较对象逻辑业务内容'}
              </div>
            </div>

            <div
              className={`p-3.5 rounded border ${
                memoryInfo.contractBroken
                  ? 'bg-[#FEF2F2] border-[#FCA5A5]'
                  : 'bg-white border-[#E2E6EC]'
              }`}
            >
              <div className="text-[11px] text-[#64748B] font-mono">3. hashCode() 一致性</div>
              <div className="mt-1 flex items-center gap-2">
                {memoryInfo.hashSame === null ? (
                  <span className="font-mono text-sm text-[#94A3B8]">不适用</span>
                ) : memoryInfo.contractBroken ? (
                  <>
                    <AlertTriangle className="w-4 h-4 text-[#B91C1C] shrink-0" />
                    <span className="font-sans text-xs font-semibold text-[#B91C1C]">
                      不等（违背契约）
                    </span>
                  </>
                ) : memoryInfo.hashSame ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" />
                    <span className="font-sans text-xs font-semibold text-[#0F766E]">
                      相等（符合契约）
                    </span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4 text-[#64748B] shrink-0" />
                    <span className="font-sans text-xs font-semibold text-[#475569]">
                      不等（equals 也为 false）
                    </span>
                  </>
                )}
              </div>
              <div className="mt-1 text-[11.5px] text-[#64748B]">
                决定对象落入 HashMap 哪个桶
              </div>
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#334155]">
            <strong className={memoryInfo.contractBroken ? 'text-[#B91C1C]' : 'text-[#0F172A]'}>
              结论：
            </strong>
            {memoryInfo.verdict}
          </p>
        </div>
      </div>

      {/* Experiment B: Live HashMap Missing-Key Accident Animator */}
      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden mb-6">
        <div className="px-5 py-4 border-b border-[#E2E6EC] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              实验 B · 事故复现：只重写 equals 时，HashMap.get(u2) 为什么返回 null？
            </h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              切换「错误示范」与「正确示范」，播放完整寻址轨迹
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/70 rounded-md">
            <button
              type="button"
              onClick={() => {
                setMapMode('broken');
                setInsertedDuplicate(false);
                setPhase(2);
                setIsPlaying(false);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                mapMode === 'broken'
                  ? 'bg-white text-[#B91C1C] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              错误示范：仅重写 equals
            </button>
            <button
              type="button"
              onClick={() => {
                setMapMode('fixed');
                setInsertedDuplicate(false);
                setPhase(2);
                setIsPlaying(false);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                mapMode === 'fixed'
                  ? 'bg-white text-[#0F766E] shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              正确示范：两者都重写
            </button>
          </div>
        </div>

        {/* Stepper Bar */}
        <div className="px-5 py-3.5 border-b border-[#E2E6EC] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="max-w-2xl">
            <div
              className={`text-sm font-semibold ${
                mapMode === 'broken' && phase >= 2 ? 'text-[#B91C1C]' : 'text-[#0F172A]'
              }`}
            >
              {activeStep.title}
            </div>
            <p className="text-xs leading-relaxed text-[#475569] mt-0.5">
              {mapMode === 'broken' ? activeStep.descBroken : activeStep.descFixed}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setPhase((p) => Math.max(0, p - 1));
              }}
              disabled={phase === 0}
              className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="上一步"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleTogglePlay}
              className="px-3 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {isPlaying ? '暂停' : phase >= TRACE_STEPS.length - 1 ? '重播动画' : '播放动画'}
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setPhase((p) => Math.min(TRACE_STEPS.length - 1, p + 1));
              }}
              disabled={phase >= TRACE_STEPS.length - 1}
              className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
              aria-label="下一步"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setPhase(0);
                setInsertedDuplicate(false);
              }}
              className="p-1.5 rounded border border-[#CBD5E1] bg-white text-[#334155] hover:bg-[#F1F5F9] cursor-pointer"
              title="重置"
              aria-label="重置"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Visual SVG Diagram: u1 / u2 -> HashMap[0..7] */}
        <div className="p-5 canvas-grid overflow-x-auto subtle-scroll">
          <div className="min-w-[760px] flex justify-center">
            <svg
              width="820"
              height="312"
              viewBox="0 0 820 312"
              role="img"
              aria-label="HashMap 写入 u1 后使用等价对象 u2 查询的桶寻址动画"
            >
              {/* Left side: u1 & u2 cards */}
              <g>
                <rect
                  x="16"
                  y="36"
                  width="230"
                  height="84"
                  rx="6"
                  fill="#FFFFFF"
                  stroke="#1D4ED8"
                  strokeWidth="1.5"
                />
                <text
                  x="32"
                  y="58"
                  fontSize="12"
                  fontWeight="600"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#1D4ED8"
                >
                  u1 = new User("Alice", 1)
                </text>
                <text
                  x="32"
                  y="78"
                  fontSize="10.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#475569"
                >
                  地址 {ADDR_U1} · hash ={' '}
                  {mapMode === 'broken'
                    ? toHex32(IDENTITY_HASH_U1)
                    : toHex32(USER_VALID_PERT)}
                </text>
                <text
                  x="32"
                  y="98"
                  fontSize="10.5"
                  fontFamily="IBM Plex Mono, monospace"
                  fill="#0F172A"
                >
                  hash &amp; 7 → 桶 [{BUCKET_U1}]
                </text>
              </g>

              {phase >= 1 && (
                <g className="animate-node-enter">
                  <rect
                    x="16"
                    y="182"
                    width="230"
                    height="84"
                    rx="6"
                    fill={mapMode === 'broken' ? '#FEF2F2' : '#F0FDFA'}
                    stroke={mapMode === 'broken' ? '#B91C1C' : '#0F766E'}
                    strokeWidth="1.5"
                  />
                  <text
                    x="32"
                    y="204"
                    fontSize="12"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                    fill={mapMode === 'broken' ? '#B91C1C' : '#0F766E'}
                  >
                    u2 = new User("Alice", 1)
                  </text>
                  <text
                    x="32"
                    y="224"
                    fontSize="10.5"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#475569"
                  >
                    地址 {ADDR_U2} · hash ={' '}
                    {mapMode === 'broken'
                      ? toHex32(IDENTITY_HASH_U2)
                      : toHex32(USER_VALID_PERT)}
                  </text>
                  <text
                    x="32"
                    y="244"
                    fontSize="10.5"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                    fill={mapMode === 'broken' ? '#B91C1C' : '#0F766E'}
                  >
                    hash &amp; 7 → 桶 [{currentBucketU2}]
                    {mapMode === 'broken' ? ' (走偏!)' : ' (命中!)'}
                  </text>
                </g>
              )}

              {/* Relationship label between u1 and u2 */}
              {phase >= 1 && (
                <g>
                  <line
                    x1="131"
                    y1="120"
                    x2="131"
                    y2="182"
                    stroke="#64748B"
                    strokeWidth="1.2"
                    strokeDasharray="4 3"
                  />
                  <rect x="64" y="138" width="134" height="24" rx="4" fill="#FFFFFF" stroke="#CBD5E1" />
                  <text
                    x="131"
                    y="154"
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fontFamily="IBM Plex Mono, monospace"
                    fill="#0F172A"
                  >
                    u1.equals(u2) == true
                  </text>
                </g>
              )}

              {/* Right side: HashMap table[0..7] */}
              <text
                x="442"
                y="18"
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fontFamily="IBM Plex Mono, monospace"
                fill="#475569"
              >
                HashMap table[0..7] (size = {dupSize})
              </text>

              {Array.from({ length: DEMO_CAP }, (_, idx) => {
                const y = 30 + idx * 34;
                const hasU1 = idx === BUCKET_U1;
                const hasDupU2 = insertedDuplicate && mapMode === 'broken' && idx === BUCKET_U2_BROKEN;
                const isU2Target = phase >= 2 && idx === currentBucketU2;

                return (
                  <g key={idx}>
                    <rect
                      x="388"
                      y={y}
                      width="52"
                      height="28"
                      rx="4"
                      fill={
                        isU2Target
                          ? mapMode === 'broken'
                            ? '#B91C1C'
                            : '#0F766E'
                          : hasU1
                            ? '#1D4ED8'
                            : '#F8FAFC'
                      }
                      stroke={
                        isU2Target
                          ? mapMode === 'broken'
                            ? '#B91C1C'
                            : '#0F766E'
                          : hasU1
                            ? '#1D4ED8'
                            : '#CBD5E1'
                      }
                    />
                    <text
                      x="414"
                      y={y + 18}
                      textAnchor="middle"
                      fontSize="11"
                      fontWeight="600"
                      fontFamily="IBM Plex Mono, monospace"
                      fill={isU2Target || hasU1 ? '#FFFFFF' : '#64748B'}
                    >
                      [{idx}]
                    </text>

                    <rect
                      x="448"
                      y={y}
                      width="344"
                      height="28"
                      rx="4"
                      fill={
                        hasU1
                          ? '#EFF6FF'
                          : hasDupU2
                            ? '#FEF2F2'
                            : isU2Target && mapMode === 'broken'
                              ? '#FEF2F2'
                              : '#FFFFFF'
                      }
                      stroke={
                        hasDupU2 || (isU2Target && mapMode === 'broken')
                          ? '#FCA5A5'
                          : hasU1
                            ? '#93C5FD'
                            : '#E2E6EC'
                      }
                    />

                    {hasU1 ? (
                      <text
                        x="460"
                        y={y + 18}
                        fontSize="10.5"
                        fontWeight="600"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#1E3A8A"
                      >
                        u1("Alice",1) → "{insertedDuplicate && mapMode === 'fixed' ? 'SVIP (已覆盖)' : 'VIP'}"
                        {phase >= 3 && mapMode === 'fixed' ? '   ✓ equals 命中!' : ''}
                      </text>
                    ) : hasDupU2 ? (
                      <text
                        x="460"
                        y={y + 18}
                        fontSize="10.5"
                        fontWeight="600"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#B91C1C"
                      >
                        u2("Alice",1) → "SVIP"   ⚠ 逻辑重复 Key!
                      </text>
                    ) : isU2Target && mapMode === 'broken' && phase >= 3 ? (
                      <text
                        x="460"
                        y={y + 18}
                        fontSize="10.5"
                        fontWeight="600"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#B91C1C"
                      >
                        null   ✕ 空桶！直接返回 null（未调用 equals）
                      </text>
                    ) : (
                      <text
                        x="460"
                        y={y + 18}
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                        fill="#94A3B8"
                      >
                        null
                      </text>
                    )}
                  </g>
                );
              })}

              {/* Put flight path for u1 -> bucket[2] */}
              <path
                d={`M 246 78 C 312 78, 326 ${30 + BUCKET_U1 * 34 + 14}, 382 ${30 + BUCKET_U1 * 34 + 14}`}
                fill="none"
                stroke="#1D4ED8"
                strokeWidth="2"
              />
              <polygon
                points={`380,${30 + BUCKET_U1 * 34 + 9} 388,${30 + BUCKET_U1 * 34 + 14} 380,${30 + BUCKET_U1 * 34 + 19}`}
                fill="#1D4ED8"
              />

              {/* Get flight path for u2 -> target bucket */}
              {phase >= 2 && (
                <>
                  <path
                    d={`M 246 224 C 314 224, 324 ${30 + currentBucketU2 * 34 + 14}, 382 ${30 + currentBucketU2 * 34 + 14}`}
                    fill="none"
                    stroke={mapMode === 'broken' ? '#B91C1C' : '#0F766E'}
                    strokeWidth="2.2"
                    className="animate-flow-line"
                  />
                  <polygon
                    points={`380,${30 + currentBucketU2 * 34 + 9} 388,${30 + currentBucketU2 * 34 + 14} 380,${30 + currentBucketU2 * 34 + 19}`}
                    fill={mapMode === 'broken' ? '#B91C1C' : '#0F766E'}
                  />
                </>
              )}

              {/* Missed arrow indicator in broken mode showing u2 never reached bucket[2] */}
              {phase >= 3 && mapMode === 'broken' && (
                <g>
                  <line
                    x1="762"
                    y1={30 + BUCKET_U2_BROKEN * 34}
                    x2="762"
                    y2={30 + BUCKET_U1 * 34 + 28}
                    stroke="#B91C1C"
                    strokeWidth="1.2"
                    strokeDasharray="3 3"
                  />
                  <rect x="646" y="170" width="136" height="24" rx="4" fill="#FEF2F2" stroke="#FCA5A5" />
                  <text
                    x="714"
                    y="186"
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="600"
                    fill="#B91C1C"
                  >
                    错过桶 [{BUCKET_U1}] 中的 u1
                  </text>
                </g>
              )}
            </svg>
          </div>
        </div>

        {/* Bottom action bar to demonstrate duplicate key corruption */}
        <div className="px-5 py-3.5 border-t border-[#E2E6EC] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-[#475569]">
            {insertedDuplicate ? (
              mapMode === 'broken' ? (
                <span className="text-[#B91C1C] font-medium">
                  已执行 map.put(u2, "SVIP")：HashMap 中同时存在两个等价键，size 错误变为 2，彻底破坏键唯一性！
                </span>
              ) : (
                <span className="text-[#0F766E] font-medium">
                  已执行 map.put(u2, "SVIP")：成功覆盖桶 [{BUCKET_U1}] 的 u1 值，size 仍严格保持为 1。
                </span>
              )
            ) : (
              <span>
                查询完 <span className="font-mono">get(u2)</span> 后，再点击右侧按钮看看继续执行{' '}
                <span className="font-mono">put(u2, "SVIP")</span> 会发生什么：
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setPhase(3);
              setInsertedDuplicate((v) => !v);
            }}
            className="px-3 py-1.5 rounded border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-medium text-[#0F172A] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            {insertedDuplicate ? '撤销 put(u2)' : '再执行 put(u2, "SVIP")'}
          </button>
        </div>
      </div>

      {/* Part C: Logical Deduction Matrix + Standard Template */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Deduction Table */}
        <div className="lg:col-span-7 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E2E6EC] bg-[#F8FAFC]">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              核心逻辑契约速查（必要条件 vs 充分条件）
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E6EC] text-[#64748B]">
                  <th className="py-2.5 px-4 font-medium">前提条件</th>
                  <th className="py-2.5 px-4 font-medium">必然结论</th>
                  <th className="py-2.5 px-4 font-medium">在 HashMap 中的含义</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC] text-[#334155]">
                <tr>
                  <td className="py-3 px-4 font-mono text-[#0F172A] whitespace-nowrap">
                    a == b 为 true
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#0F766E] whitespace-nowrap">
                    equals 必为 true，hash 必相等
                  </td>
                  <td className="py-3 px-4">
                    同一内存对象，HashMap 直接短路命中（<span className="font-mono">k == key</span>）。
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono text-[#0F172A] whitespace-nowrap">
                    a.equals(b) 为 true
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#1D4ED8] whitespace-nowrap">
                    hashCode() 必须相等
                  </td>
                  <td className="py-3 px-4">
                    Java 规范铁律。否则等价键会分入不同桶，导致 <span className="font-mono">get()</span> 返回 null、重复插入。
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono text-[#0F172A] whitespace-nowrap">
                    a.hashCode() == b.hashCode()
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#B45309] whitespace-nowrap">
                    equals 不一定为 true
                  </td>
                  <td className="py-3 px-4">
                    这就是<strong>哈希冲突</strong>（如 <span className="font-mono">"AaAa"</span> 与 <span className="font-mono">"BBBB"</span>），交由链表或红黑树逐一调用 <span className="font-mono">equals</span>。
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono text-[#0F172A] whitespace-nowrap">
                    a.hashCode() != b.hashCode()
                  </td>
                  <td className="py-3 px-4 font-semibold text-[#0F172A] whitespace-nowrap">
                    equals 一定为 false
                  </td>
                  <td className="py-3 px-4">
                    逆否命题成立！HashMap 直接跳过 <span className="font-mono">equals</span> 比对，把复杂度压到 <span className="font-mono">O(1)</span>。
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="px-5 py-3.5 border-t border-[#E2E6EC] bg-[#F8FAFC] grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11.5px] text-[#475569]">
            <div>
              <strong className="text-[#0F172A] block mb-0.5">后果 1：查找失踪</strong>
              <span className="font-mono">map.get(u2)</span> 返 null，<span className="font-mono">containsKey</span> 误判。
            </div>
            <div>
              <strong className="text-[#0F172A] block mb-0.5">后果 2：逻辑重复键</strong>
              <span className="font-mono">HashSet / HashMap</span> 存入重复数据，<span className="font-mono">size</span> 异常膨胀。
            </div>
            <div>
              <strong className="text-[#0F172A] block mb-0.5">后果 3：隐蔽内存泄漏</strong>
              <span className="font-mono">remove(u2)</span> 删不掉旧节点，长期堆积占用堆内存。
            </div>
          </div>
        </div>

        {/* Standard Java implementation template */}
        <div className="lg:col-span-5 bg-white border border-[#E2E6EC] rounded-lg overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-[#E2E6EC] bg-[#F8FAFC]">
            <h3 className="text-sm font-semibold text-[#0F172A]">
              标准正确写法模板（参与字段保持严格一致）
            </h3>
          </div>
          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <pre className="p-4 rounded-md bg-[#0F172A] text-[#E2E8F0] font-mono text-[12px] leading-[1.6] overflow-x-auto subtle-scroll">
              <code>{`class User {
    private final String name;
    private final int id;

    @Override
    public boolean equals(Object o) {
        if (this == o) return true;
        if (!(o instanceof User user)) return false;
        return id == user.id
            && Objects.equals(name, user.name);
    }

    @Override
    public int hashCode() {
        // 必须使用与 equals 相同的不可变字段
        return Objects.hash(name, id);
    }
}`}</code>
            </pre>
            <p className="text-xs leading-relaxed text-[#475569]">
              <strong className="text-[#0F172A]">额外提醒：</strong>
              作为 HashMap 的 Key，参与 <span className="font-mono">equals / hashCode</span> 的字段尽量声明为 <span className="font-mono">final</span>（不可变）。若写入后修改字段导致哈希值变化，同样会发生「查不到也删不掉」的事故。
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
