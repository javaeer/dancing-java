export const TREEIFY_THRESHOLD = 8;
export const UNTREEIFY_THRESHOLD = 6;
export const MIN_TREEIFY_CAPACITY = 64;

export interface HashNode {
  id: string;
  key: string;
  value: string;
  rawHash: number; // 32-bit signed int
  perturbedHash: number; // h ^ (h >>> 16)
  insertedAt: number;
  bucketIndex: number;
}

export interface Bucket {
  index: number;
  nodes: HashNode[];
  isTree: boolean;
}

export interface HashMapState {
  capacity: number;
  loadFactor: number;
  size: number;
  threshold: number;
  buckets: Bucket[];
  resizeCount: number;
}

export interface PutStep {
  phase:
    | 'hashCode'
    | 'perturb'
    | 'index'
    | 'locate'
    | 'insert'
    | 'update'
    | 'treeify_deferred'
    | 'treeify'
    | 'resize_check';
  title: string;
  detail: string;
  key: string;
  value: string;
  rawHash: number;
  perturbedHash: number;
  bucketIndex: number;
  capacity: number;
  collisionCount: number;
  willResize: boolean;
  willTreeify: boolean;
  deferredTreeify: boolean;
  snapshot: HashMapState;
}

export interface ResizeMigrationItem {
  node: HashNode;
  oldBucket: number;
  orderInOldBucket: number;
  bitValue: 0 | 1;
  newBucket: number;
  orderInNewBucket: number;
  branch: 'lo' | 'hi';
}

export interface TableSizeStep {
  label: string;
  expression: string;
  before: number;
  after: number;
  shift: number;
}

/**
 * Exact Java String.hashCode() implementation using 32-bit signed arithmetic.
 */
export function javaHashCode(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) {
    h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
  }
  return h;
}

/**
 * Exact Java 8 HashMap.hash(Object key) perturbation function.
 */
export function perturbHash(rawHash: number): number {
  return (rawHash ^ (rawHash >>> 16)) | 0;
}

/**
 * Compute bucket index: (capacity - 1) & hash.
 */
export function bucketIndex(perturbedHash: number, capacity: number): number {
  return (capacity - 1) & perturbedHash;
}

/**
 * Convert a 32-bit integer to an unsigned 32-character binary string.
 */
export function toBinary32(num: number): string {
  return (num >>> 0).toString(2).padStart(32, '0');
}

/**
 * Convert a number to a fixed-width binary string (for masks / indices).
 */
export function toBinaryN(num: number, width: number): string {
  return (num >>> 0).toString(2).padStart(width, '0').slice(-width);
}

/**
 * Format 32-bit binary as 4-bit groups for crisp legibility.
 */
export function formatBinary32(num: number): string {
  return toBinary32(num).replace(/(.{4})(?=.)/g, '$1 ');
}

/**
 * Format hex representation of a 32-bit signed integer.
 */
export function toHex32(num: number): string {
  return '0x' + (num >>> 0).toString(16).toUpperCase().padStart(8, '0');
}

/**
 * Java 8 HashMap.tableSizeFor(int cap) with full step trace.
 */
export function traceTableSizeFor(cap: number): { result: number; steps: TableSizeStep[] } {
  const MAX_CAP = 1 << 30;
  const safeCap = Math.max(1, Math.min(Math.floor(cap), MAX_CAP));
  let n = (safeCap - 1) | 0;
  const steps: TableSizeStep[] = [
    {
      label: '初值减 1',
      expression: `n = cap - 1 = ${safeCap} - 1`,
      before: safeCap,
      after: n,
      shift: 0,
    },
  ];

  const shifts = [1, 2, 4, 8, 16];
  for (const s of shifts) {
    const before = n;
    n = (n | (n >>> s)) | 0;
    steps.push({
      label: `右移 ${s} 位按位或`,
      expression: `n |= n >>> ${s}`,
      before,
      after: n,
      shift: s,
    });
  }

  const result = n < 0 ? 1 : n >= MAX_CAP ? MAX_CAP : n + 1;
  steps.push({
    label: '加 1 得最小 2 的幂',
    expression: `return n + 1`,
    before: n,
    after: result,
    shift: -1,
  });

  return { result, steps };
}

export function createEmptyMap(capacity = 8, loadFactor = 0.75): HashMapState {
  const buckets: Bucket[] = Array.from({ length: capacity }, (_, index) => ({
    index,
    nodes: [],
    isTree: false,
  }));
  return {
    capacity,
    loadFactor,
    size: 0,
    threshold: Math.floor(capacity * loadFactor),
    buckets,
    resizeCount: 0,
  };
}

export function cloneMapState(state: HashMapState): HashMapState {
  return {
    capacity: state.capacity,
    loadFactor: state.loadFactor,
    size: state.size,
    threshold: state.threshold,
    resizeCount: state.resizeCount,
    buckets: state.buckets.map((b) => ({
      index: b.index,
      isTree: b.isTree,
      nodes: b.nodes.map((n) => ({ ...n })),
    })),
  };
}

/**
 * Pure resize implementation matching Java 8 lo/hi bit-split logic.
 */
export function resizeMapState(state: HashMapState): {
  nextState: HashMapState;
  migrations: ResizeMigrationItem[];
} {
  const oldCap = state.capacity;
  const newCap = oldCap << 1;
  const nextState = createEmptyMap(newCap, state.loadFactor);
  nextState.resizeCount = state.resizeCount + 1;
  const migrations: ResizeMigrationItem[] = [];

  for (const oldBucket of state.buckets) {
    const loNodes: HashNode[] = [];
    const hiNodes: HashNode[] = [];

    oldBucket.nodes.forEach((node, idx) => {
      const bit = (node.perturbedHash & oldCap) === 0 ? 0 : 1;
      const newBucketIdx = bit === 0 ? oldBucket.index : oldBucket.index + oldCap;
      const moved: HashNode = { ...node, bucketIndex: newBucketIdx };
      if (bit === 0) {
        migrations.push({
          node: moved,
          oldBucket: oldBucket.index,
          orderInOldBucket: idx,
          bitValue: 0,
          newBucket: newBucketIdx,
          orderInNewBucket: loNodes.length,
          branch: 'lo',
        });
        loNodes.push(moved);
      } else {
        migrations.push({
          node: moved,
          oldBucket: oldBucket.index,
          orderInOldBucket: idx,
          bitValue: 1,
          newBucket: newBucketIdx,
          orderInNewBucket: hiNodes.length,
          branch: 'hi',
        });
        hiNodes.push(moved);
      }
    });

    if (loNodes.length > 0) {
      nextState.buckets[oldBucket.index].nodes = loNodes;
      nextState.buckets[oldBucket.index].isTree = loNodes.length >= TREEIFY_THRESHOLD && newCap >= MIN_TREEIFY_CAPACITY;
    }
    if (hiNodes.length > 0) {
      nextState.buckets[oldBucket.index + oldCap].nodes = hiNodes;
      nextState.buckets[oldBucket.index + oldCap].isTree =
        hiNodes.length >= TREEIFY_THRESHOLD && newCap >= MIN_TREEIFY_CAPACITY;
    }
  }

  nextState.size = state.size;
  return { nextState, migrations };
}

/**
 * Insert a key-value pair silently and return updated state.
 */
export function putImmediate(
  state: HashMapState,
  key: string,
  value: string,
  seqId: number,
  options?: { allowAutoResize?: boolean }
): HashMapState {
  const next = cloneMapState(state);
  const raw = javaHashCode(key);
  const pHash = perturbHash(raw);
  const idx = bucketIndex(pHash, next.capacity);
  const bucket = next.buckets[idx];
  const existing = bucket.nodes.find((n) => n.key === key);

  if (existing) {
    existing.value = value;
    return next;
  }

  bucket.nodes.push({
    id: `${key}-${seqId}-${idx}`,
    key,
    value,
    rawHash: raw,
    perturbedHash: pHash,
    insertedAt: seqId,
    bucketIndex: idx,
  });
  next.size += 1;

  if (bucket.nodes.length >= TREEIFY_THRESHOLD) {
    if (next.capacity >= MIN_TREEIFY_CAPACITY) {
      bucket.isTree = true;
    } else if (options?.allowAutoResize !== false) {
      return resizeMapState(next).nextState;
    }
  }

  if (options?.allowAutoResize !== false && next.size > next.threshold) {
    return resizeMapState(next).nextState;
  }

  return next;
}

/**
 * Build a complete step-by-step animated trace for put(key, value).
 */
export function buildPutTrace(
  state: HashMapState,
  key: string,
  value: string,
  seqId: number
): { steps: PutStep[]; finalState: HashMapState } {
  const raw = javaHashCode(key);
  const pHash = perturbHash(raw);
  const idx = bucketIndex(pHash, state.capacity);
  const beforeSnapshot = cloneMapState(state);
  const existingBucket = beforeSnapshot.buckets[idx];
  const existingNode = existingBucket.nodes.find((n) => n.key === key);

  const steps: PutStep[] = [
    {
      phase: 'hashCode',
      title: '1. 计算 key.hashCode()',
      detail: `对键 "${key}" 执行 31 进制多项式哈希，得到 32 位整数 ${raw}（${toHex32(raw)}）。`,
      key,
      value,
      rawHash: raw,
      perturbedHash: pHash,
      bucketIndex: idx,
      capacity: state.capacity,
      collisionCount: existingBucket.nodes.length,
      willResize: false,
      willTreeify: false,
      deferredTreeify: false,
      snapshot: beforeSnapshot,
    },
    {
      phase: 'perturb',
      title: '2. 扰动函数 h ^ (h >>> 16)',
      detail: `无符号右移 16 位后与原值异或，把高 16 位特征混入低 16 位，大幅降低小容量下的哈希冲突概率。`,
      key,
      value,
      rawHash: raw,
      perturbedHash: pHash,
      bucketIndex: idx,
      capacity: state.capacity,
      collisionCount: existingBucket.nodes.length,
      willResize: false,
      willTreeify: false,
      deferredTreeify: false,
      snapshot: beforeSnapshot,
    },
    {
      phase: 'index',
      title: '3. 按位与寻址 (n - 1) & hash',
      detail: `容量 n = ${state.capacity}（掩码 ${state.capacity - 1} = 0b${toBinaryN(state.capacity - 1, Math.max(4, Math.log2(state.capacity)))}），按位与直接得出目标桶下标 ${idx}。`,
      key,
      value,
      rawHash: raw,
      perturbedHash: pHash,
      bucketIndex: idx,
      capacity: state.capacity,
      collisionCount: existingBucket.nodes.length,
      willResize: false,
      willTreeify: false,
      deferredTreeify: false,
      snapshot: beforeSnapshot,
    },
    {
      phase: 'locate',
      title: `4. 定位桶 table[${idx}]`,
      detail: existingNode
        ? `桶 ${idx} 已存在键 "${key}"，准备原地覆盖旧值 "${existingNode.value}"。`
        : existingBucket.nodes.length === 0
          ? `桶 ${idx} 当前为空槽，可直接写入新节点。`
          : `桶 ${idx} 已有 ${existingBucket.nodes.length} 个节点，发生哈希冲突，需沿${existingBucket.isTree ? '红黑树' : '链表'}遍历比对键相等性。`,
      key,
      value,
      rawHash: raw,
      perturbedHash: pHash,
      bucketIndex: idx,
      capacity: state.capacity,
      collisionCount: existingBucket.nodes.length,
      willResize: false,
      willTreeify: false,
      deferredTreeify: false,
      snapshot: beforeSnapshot,
    },
  ];

  // Apply mutation
  const afterInsert = cloneMapState(state);
  const targetBucket = afterInsert.buckets[idx];
  const nodeMatch = targetBucket.nodes.find((n) => n.key === key);

  if (nodeMatch) {
    nodeMatch.value = value;
    steps.push({
      phase: 'update',
      title: `5. 覆盖键 "${key}" 的值`,
      detail: `eq(key) 命中已有节点，将 value 更新为 "${value}"，元素总数 size 仍为 ${afterInsert.size}，无需扩容。`,
      key,
      value,
      rawHash: raw,
      perturbedHash: pHash,
      bucketIndex: idx,
      capacity: afterInsert.capacity,
      collisionCount: targetBucket.nodes.length,
      willResize: false,
      willTreeify: false,
      deferredTreeify: false,
      snapshot: afterInsert,
    });
    return { steps, finalState: afterInsert };
  }

  targetBucket.nodes.push({
    id: `${key}-${seqId}-${idx}`,
    key,
    value,
    rawHash: raw,
    perturbedHash: pHash,
    insertedAt: seqId,
    bucketIndex: idx,
  });
  afterInsert.size += 1;

  steps.push({
    phase: 'insert',
    title:
      targetBucket.nodes.length === 1
        ? `5. 写入空桶 table[${idx}]`
        : `5. 尾插至桶 ${idx} ${targetBucket.isTree ? '红黑树' : '链表'}`,
    detail:
      targetBucket.nodes.length === 1
        ? `新节点 ("${key}" → "${value}") 放入 table[${idx}]，当前 size = ${afterInsert.size} / 阈值 ${afterInsert.threshold}。`
        : `Java 8 采用尾插法将新节点追加至末尾，当前桶节点数 = ${targetBucket.nodes.length}，size = ${afterInsert.size} / 阈值 ${afterInsert.threshold}。`,
    key,
    value,
    rawHash: raw,
    perturbedHash: pHash,
    bucketIndex: idx,
    capacity: afterInsert.capacity,
    collisionCount: targetBucket.nodes.length,
    willResize: afterInsert.size > afterInsert.threshold,
    willTreeify: targetBucket.nodes.length >= TREEIFY_THRESHOLD && afterInsert.capacity >= MIN_TREEIFY_CAPACITY,
    deferredTreeify: targetBucket.nodes.length >= TREEIFY_THRESHOLD && afterInsert.capacity < MIN_TREEIFY_CAPACITY,
    snapshot: cloneMapState(afterInsert),
  });

  // Check treeify condition
  if (targetBucket.nodes.length >= TREEIFY_THRESHOLD && !targetBucket.isTree) {
    if (afterInsert.capacity < MIN_TREEIFY_CAPACITY) {
      const resized = resizeMapState(afterInsert).nextState;
      steps.push({
        phase: 'treeify_deferred',
        title: `6. 触发扩容而非树化（cap ${afterInsert.capacity} < 64）`,
        detail: `桶 ${idx} 链表长度已达 ${TREEIFY_THRESHOLD}，但当前数组容量 ${afterInsert.capacity} < MIN_TREEIFY_CAPACITY (64)，Java 8 优先执行 2 倍扩容至 ${resized.capacity} 来打散冲突，而非直接转为红黑树。`,
        key,
        value,
        rawHash: raw,
        perturbedHash: pHash,
        bucketIndex: idx,
        capacity: resized.capacity,
        collisionCount: targetBucket.nodes.length,
        willResize: true,
        willTreeify: false,
        deferredTreeify: true,
        snapshot: resized,
      });
      return { steps, finalState: resized };
    } else {
      targetBucket.isTree = true;
      steps.push({
        phase: 'treeify',
        title: `6. 链表树化为红黑树`,
        detail: `桶 ${idx} 长度达到 ${TREEIFY_THRESHOLD} 且容量 ${afterInsert.capacity} ≥ 64，调用 treeifyBin() 将单向链表转换为红黑树，最坏查找复杂度从 O(n) 降至 O(log n)。`,
        key,
        value,
        rawHash: raw,
        perturbedHash: pHash,
        bucketIndex: idx,
        capacity: afterInsert.capacity,
        collisionCount: targetBucket.nodes.length,
        willResize: false,
        willTreeify: true,
        deferredTreeify: false,
        snapshot: cloneMapState(afterInsert),
      });
    }
  }

  // Check load factor resize condition
  if (afterInsert.size > afterInsert.threshold) {
    const resized = resizeMapState(afterInsert).nextState;
    steps.push({
      phase: 'resize_check',
      title: `6. 触发扩容 ${afterInsert.capacity} → ${resized.capacity}`,
      detail: `size (${afterInsert.size}) > threshold (${afterInsert.threshold})，数组容量翻倍至 ${resized.capacity}，新阈值 ${resized.threshold}。各节点仅需检查 hash & ${afterInsert.capacity} 即可原地拆分为 lo / hi 两条链表。`,
      key,
      value,
      rawHash: raw,
      perturbedHash: pHash,
      bucketIndex: idx,
      capacity: resized.capacity,
      collisionCount: targetBucket.nodes.length,
      willResize: true,
      willTreeify: false,
      deferredTreeify: false,
      snapshot: resized,
    });
    return { steps, finalState: resized };
  }

  return { steps, finalState: afterInsert };
}

/**
 * Deterministically find real string keys that hash into a specific bucket for a given capacity.
 */
export function findKeysForBucket(
  targetBucket: number,
  capacity: number,
  count: number,
  excludeKeys: Set<string> = new Set(),
  prefix = 'k'
): string[] {
  const result: string[] = [];
  let candidate = 1;
  while (result.length < count && candidate < 10000) {
    const key = `${prefix}${candidate}`;
    candidate += 1;
    if (excludeKeys.has(key)) continue;
    const h = perturbHash(javaHashCode(key));
    if (bucketIndex(h, capacity) === targetBucket) {
      result.push(key);
    }
  }
  return result;
}

/**
 * Build initial demo map with an interesting mix of empty slots, single nodes, and one 3-node collision chain.
 */
export function createStarterMap(): HashMapState {
  let state = createEmptyMap(8, 0.75);
  const used = new Set<string>();
  const chainKeys = findKeysForBucket(2, 8, 3, used, 'node');
  chainKeys.forEach((k) => used.add(k));
  const pairs: Array<[string, string]> = [
    [chainKeys[0], '甲'],
    [chainKeys[1], '乙'],
    [chainKeys[2], '丙'],
  ];
  const singleKeys = [
    findKeysForBucket(5, 8, 1, used, 'app')[0],
    findKeysForBucket(7, 8, 1, used, 'db')[0],
  ];
  pairs.push([singleKeys[0], '服务']);
  pairs.push([singleKeys[1], '存储']);

  pairs.forEach(([k, v], i) => {
    state = putImmediate(state, k, v, i + 1, { allowAutoResize: false });
  });
  return state;
}

/**
 * Create a rich 8-bucket state specifically showcasing resize splitting (both bit=0 and bit=1 in same bucket!).
 */
export function createResizeShowcaseMap(): HashMapState {
  const state = createEmptyMap(8, 0.75);
  const b2Lo: string[] = [];
  const b2Hi: string[] = [];
  const b5Lo: string[] = [];
  const b5Hi: string[] = [];
  const b0Hi: string[] = [];
  const b7Lo: string[] = [];

  for (let i = 1; i < 4000; i++) {
    const k = `item${i}`;
    const h = perturbHash(javaHashCode(k));
    const idx = h & 7;
    const bit8 = (h & 8) === 0 ? 0 : 1;
    if (idx === 2 && bit8 === 0 && b2Lo.length < 2) b2Lo.push(k);
    else if (idx === 2 && bit8 === 1 && b2Hi.length < 2) b2Hi.push(k);
    else if (idx === 5 && bit8 === 0 && b5Lo.length < 1) b5Lo.push(k);
    else if (idx === 5 && bit8 === 1 && b5Hi.length < 2) b5Hi.push(k);
    else if (idx === 0 && bit8 === 1 && b0Hi.length < 1) b0Hi.push(k);
    else if (idx === 7 && bit8 === 0 && b7Lo.length < 1) b7Lo.push(k);
  }

  let seq = 1;
  const inserts: Array<[string, string]> = [
    [b2Lo[0], 'v1'],
    [b2Hi[0], 'v2'],
    [b2Lo[1], 'v3'],
    [b2Hi[1], 'v4'],
    [b5Lo[0], 'a1'],
    [b5Hi[0], 'a2'],
    [b5Hi[1], 'a3'],
    [b0Hi[0], 'z0'],
    [b7Lo[0], 'q7'],
  ];

  let next = state;
  for (const [k, v] of inserts) {
    if (!k) continue;
    next = putImmediate(next, k, v, seq++, { allowAutoResize: false });
  }
  return next;
}

/**
 * Create a treeified demonstration bucket (showing cap=64 logical zoom with 8 nodes in Red-Black Tree form).
 */
export function createTreeifiedBucketNodes(targetBucket = 1, count = 8): HashNode[] {
  const keys = findKeysForBucket(targetBucket, 64, count, new Set(), 'tr');
  return keys.map((k, i) => {
    const raw = javaHashCode(k);
    const pHash = perturbHash(raw);
    return {
      id: `tree-${k}-${i}`,
      key: k,
      value: String(i + 1),
      rawHash: raw,
      perturbedHash: pHash,
      insertedAt: i + 1,
      bucketIndex: targetBucket,
    };
  });
}

/**
 * Build a balanced Red-Black tree layout (array sorted by perturbedHash -> balanced BST with RB coloring).
 */
export interface RBLayoutNode {
  node: HashNode;
  color: 'red' | 'black';
  x: number;
  y: number;
  left?: RBLayoutNode;
  right?: RBLayoutNode;
}

export function buildRBTreeLayout(nodes: HashNode[]): RBLayoutNode | null {
  if (nodes.length === 0) return null;
  const sorted = [...nodes].sort((a, b) => a.perturbedHash - b.perturbedHash || a.key.localeCompare(b.key));

  function build(arr: HashNode[], depth: number, minX: number, maxX: number): RBLayoutNode | undefined {
    if (arr.length === 0) return undefined;
    const mid = Math.floor(arr.length / 2);
    const x = (minX + maxX) / 2;
    const y = depth * 56 + 26;
    const left = build(arr.slice(0, mid), depth + 1, minX, x);
    const right = build(arr.slice(mid + 1), depth + 1, x, maxX);
    // Classic valid RB coloring by height/depth from root (root black, alternating red/black with leaf rules)
    const color: 'red' | 'black' = depth === 0 ? 'black' : depth % 2 === 1 ? 'red' : 'black';
    return { node: arr[mid], color, x, y, left, right };
  }

  return build(sorted, 0, 12, 348) ?? null;
}

/**
 * Analyze bucket distribution under hash & (n - 1) for ANY capacity n (power-of-2 or NOT).
 */
export interface DistributionReport {
  capacity: number;
  mask: number;
  maskBinary: string;
  counts: number[];
  deadBuckets: number[];
  maxHit: number;
  usedBuckets: number;
  isPowerOfTwo: boolean;
  zeroBitPositions: number[];
}

export function analyzeDistribution(capacity: number, sampleSize = 256): DistributionReport {
  const mask = capacity - 1;
  const bitWidth = Math.max(4, Math.ceil(Math.log2(Math.max(capacity, 2))));
  const maskBinary = toBinaryN(mask, bitWidth);
  const counts = new Array(capacity).fill(0);

  for (let i = 0; i < sampleSize; i++) {
    const k = `user_${i * 7 + 13}_idx_${i}`;
    const h = perturbHash(javaHashCode(k));
    const idx = h & mask;
    if (idx < capacity) {
      counts[idx] += 1;
    }
  }

  const deadBuckets: number[] = [];
  let maxHit = 0;
  let usedBuckets = 0;
  for (let i = 0; i < capacity; i++) {
    if (counts[i] === 0) {
      deadBuckets.push(i);
    } else {
      usedBuckets += 1;
      if (counts[i] > maxHit) maxHit = counts[i];
    }
  }

  const zeroBitPositions: number[] = [];
  const relevantBits = Math.ceil(Math.log2(capacity));
  for (let b = 0; b < relevantBits; b++) {
    if (((mask >>> b) & 1) === 0) {
      zeroBitPositions.push(b);
    }
  }

  return {
    capacity,
    mask,
    maskBinary,
    counts,
    deadBuckets,
    maxHit,
    usedBuckets,
    isPowerOfTwo: (capacity & (capacity - 1)) === 0,
    zeroBitPositions,
  };
}

/**
 * Curated high-bit collision pairs that share identical low 16 bits!
 * Demonstrates vividly why h ^ (h >>> 16) is essential.
 */
export interface HighBitPair {
  label: string;
  keyA: string;
  keyB: string;
  rawA: number;
  rawB: number;
  note: string;
}

export const HIGH_BIT_DEMO_PAIRS: HighBitPair[] = [
  {
    label: '高位不同、低位完全相同（模拟冲突）',
    keyA: 'AaAa',
    keyB: 'BBBB',
    rawA: javaHashCode('AaAa'),
    rawB: javaHashCode('BBBB'),
    note: '注：这两个字符串原 hashCode 相同，我们也可切换下方自定义整数高位哈希对比。',
  },
  {
    label: '高 16 位剧烈变化（自定义 32 位哈希）',
    keyA: '1101 0010 ... 0000 0101',
    keyB: '0010 1101 ... 0000 0101',
    rawA: 0xd24a0005 | 0,
    rawB: 0x2db50005 | 0,
    note: '二者低 16 位完全一致，未经扰动必碰撞；经 h ^ (h >>> 16) 后低位彻底打散。',
  },
  {
    label: '常见业务前缀键对照',
    keyA: 'order_2026_1001',
    keyB: 'order_2026_1002',
    rawA: javaHashCode('order_2026_1001'),
    rawB: javaHashCode('order_2026_1002'),
    note: '真实业务字符串经过扰动后，高位的差异也会参与桶索引计算。',
  },
];
