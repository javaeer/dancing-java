import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { bucketIndex, javaHashCode, perturbHash } from '../lib/hashmapSim';

interface LruEntry {
  key: string;
  value: string;
  bucket: number;
  rawHash: number;
  lastAction: 'insert' | 'hit' | 'update';
}

const INITIAL_ENTRIES: Array<[string, string]> = [
  ['cfg', 'v1'],
  ['user', 'alice'],
  ['tok', '9a2f'],
];

function buildInitial(cap: number): LruEntry[] {
  return INITIAL_ENTRIES.slice(0, cap).map(([key, value]) => {
    const raw = javaHashCode(key);
    return {
      key,
      value,
      rawHash: raw,
      bucket: bucketIndex(perturbHash(raw), 8),
      lastAction: 'insert',
    };
  });
}

export function LinkedHashMapLab() {
  const [capacity, setCapacity] = useState(4);
  const [accessOrder, setAccessOrder] = useState(true);
  const [entries, setEntries] = useState<LruEntry[]>(() => buildInitial(4));
  const [keyInput, setKeyInput] = useState('item');
  const [valInput, setValInput] = useState('42');
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [evictions, setEvictions] = useState(0);
  const [lastMessage, setLastMessage] = useState(
    '初始写入 3 个节点：head（最久未用）在左侧，tail（最新访问/插入）在右侧。点击任意节点模拟 get(key)！'
  );

  const buckets = useMemo(() => {
    const arr: LruEntry[][] = Array.from({ length: 8 }, () => []);
    entries.forEach((e) => {
      arr[e.bucket].push(e);
    });
    return arr;
  }, [entries]);

  const handleGet = (key: string) => {
    const idx = entries.findIndex((e) => e.key === key);
    if (idx === -1) {
      setMisses((m) => m + 1);
      setLastMessage(`get("${key}") 未命中（返回 null）。`);
      return;
    }
    setHits((h) => h + 1);
    const target = entries[idx];
    if (accessOrder) {
      const next = [
        ...entries.slice(0, idx),
        ...entries.slice(idx + 1),
        { ...target, lastAction: 'hit' as const },
      ];
      setEntries(next);
      setLastMessage(
        `get("${key}") 命中！accessOrder = true 触发 afterNodeAccess()，将 "${key}" 从双向链表中摘除并移至 tail（最新端）。`
      );
    } else {
      setEntries(
        entries.map((e) => (e.key === key ? { ...e, lastAction: 'hit' } : e))
      );
      setLastMessage(
        `get("${key}") 命中！但 accessOrder = false（插入顺序），双向链表顺序保持不变。`
      );
    }
  };

  const performPut = (rawKey: string, rawVal: string) => {
    const key = rawKey.trim();
    const val = rawVal.trim() || 'v';
    if (!key) return;

    const existingIdx = entries.findIndex((e) => e.key === key);
    if (existingIdx !== -1) {
      const target = { ...entries[existingIdx], value: val, lastAction: 'update' as const };
      if (accessOrder) {
        setEntries([
          ...entries.slice(0, existingIdx),
          ...entries.slice(existingIdx + 1),
          target,
        ]);
        setLastMessage(`put("${key}", "${val}") 更新已有键，并移至 tail（最新访问端）。`);
      } else {
        setEntries(entries.map((e, i) => (i === existingIdx ? target : e)));
        setLastMessage(`put("${key}", "${val}") 原地更新已有键，插入顺序不变。`);
      }
      return;
    }

    const raw = javaHashCode(key);
    const nextEntry: LruEntry = {
      key,
      value: val,
      rawHash: raw,
      bucket: bucketIndex(perturbHash(raw), 8),
      lastAction: 'insert',
    };

    const appended = [...entries, nextEntry];
    if (appended.length > capacity) {
      const evicted = appended[0];
      setEntries(appended.slice(1));
      setEvictions((e) => e + 1);
      setLastMessage(
        `put("${key}", "${val}") 导致 size > ${capacity}，触发 removeEldestEntry() 自动淘汰 head 节点 "${evicted.key}"！`
      );
    } else {
      setEntries(appended);
      setLastMessage(
        `put("${key}", "${val}") 写入哈希桶 [${nextEntry.bucket}]，同时追加至双向链表 tail。`
      );
    }
  };

  const handlePutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    performPut(keyInput, valInput);
  };

  const handlePresetEvict = () => {
    let seq = 1;
    let candidate = `k${seq}`;
    while (entries.some((e) => e.key === candidate)) {
      seq += 1;
      candidate = `k${seq}`;
    }
    performPut(candidate, String(100 + seq));
  };

  const handleReset = (nextCap = capacity) => {
    setCapacity(nextCap);
    setEntries(buildInitial(nextCap));
    setHits(0);
    setMisses(0);
    setEvictions(0);
    setLastMessage(`已重置为容量 ${nextCap}，点击任意节点体验 get() 与 LRU 淘汰。`);
  };

  const hitRate = hits + misses > 0 ? Math.round((hits / (hits + misses)) * 100) : 0;

  return (
    <div className="max-w-[1320px] mx-auto px-6">
      {/* Section 01: Hero + Dual-Layer Visualization */}
      <section id="lhm-structure" className="pt-10 pb-16 border-b border-[#E2E6EC]">
        <div className="max-w-3xl mb-8">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            01. 双重结构：哈希桶 + 双向链表
          </div>
          <h1 className="text-[clamp(1.9rem,3.4vw,2.9rem)] font-bold tracking-tight leading-[1.15] text-[#0F172A] [text-wrap:balance]">
            LinkedHashMap 与 O(1) 手写 LRU 缓存
          </h1>
          <p className="mt-3 text-[15px] leading-[1.7] text-[#475569] max-w-[65ch]">
            LinkedHashMap 直接继承自 <span className="font-mono text-[#0F172A]">HashMap</span>，只多给每个节点增加了{' '}
            <span className="font-mono text-[#0F172A]">before / after</span> 两个指针，将所有节点串成一条双向链表，
            即可同时拥有 <strong>O(1) 哈希查找</strong> 与 <strong>严格有序迭代 / LRU 淘汰</strong>。
          </p>
        </div>

        {/* Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-6 py-4 px-5 mb-6 bg-white border border-[#E2E6EC] rounded-lg">
          <div>
            <div className="text-xs text-[#64748B]">当前节点数 / 上限</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F172A]">
              {entries.length} / {capacity}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">缓存命中 hits</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F766E]">
              {hits}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">淘汰次数 evicted</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#B91C1C]">
              {evictions}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">命中率</div>
            <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#1D4ED8]">
              {hitRate}%
            </div>
          </div>
          <div>
            <div className="text-xs text-[#64748B]">排序模式</div>
            <div className="mt-1 text-sm font-semibold font-mono text-[#0F172A]">
              {accessOrder ? '访问顺序 (LRU)' : '插入顺序 (FIFO)'}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Stage */}
          <div className="lg:col-span-8 space-y-5">
            {/* Doubly Linked List Stage */}
            <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
              <div className="px-5 py-3.5 bg-[#F8FAFC] border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs font-semibold text-[#0F172A]">
                  逻辑层：双向链表（before ⇄ after）· 点击节点模拟 get(key)
                </div>
                <div className="flex items-center gap-1 p-1 bg-[#E2E6EC]/70 rounded-md">
                  <button
                    type="button"
                    onClick={() => setAccessOrder(true)}
                    className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                      accessOrder ? 'bg-white text-[#0F766E] shadow-xs' : 'text-[#475569]'
                    }`}
                  >
                    访问顺序 (accessOrder=true)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccessOrder(false)}
                    className={`px-2.5 py-1 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                      !accessOrder ? 'bg-white text-[#0F172A] shadow-xs' : 'text-[#475569]'
                    }`}
                  >
                    插入顺序 (false)
                  </button>
                </div>
              </div>

              <div className="p-6 canvas-grid overflow-x-auto subtle-scroll">
                <div className="flex items-center gap-2 min-w-[540px]">
                  <div className="shrink-0 text-[11px] font-mono text-[#B91C1C] font-semibold pr-2">
                    head (LRU 最旧)
                  </div>

                  {entries.length === 0 ? (
                    <div className="text-xs font-mono text-[#94A3B8]">empty</div>
                  ) : (
                    entries.map((entry, idx) => (
                      <div key={entry.key} className="flex items-center gap-2 animate-node-enter">
                        <button
                          type="button"
                          onClick={() => handleGet(entry.key)}
                          className={`group px-3.5 py-2.5 rounded-md border text-left cursor-pointer transition-all min-w-[104px] ${
                            idx === 0 && entries.length >= capacity
                              ? 'bg-[#FEF2F2] border-[#FCA5A5] hover:border-[#B91C1C]'
                              : entry.lastAction === 'hit'
                                ? 'bg-[#F0FDFA] border-[#0F766E]'
                                : entry.lastAction === 'insert'
                                  ? 'bg-[#EFF6FF] border-[#3B82F6]'
                                  : 'bg-white border-[#CBD5E1] hover:border-[#1D4ED8]'
                          }`}
                        >
                          <div className="font-mono text-xs font-semibold text-[#0F172A]">
                            {entry.key} → {entry.value}
                          </div>
                          <div className="font-mono text-[10px] text-[#64748B] mt-0.5 tabular-nums">
                            桶 [{entry.bucket}] · {idx === 0 ? '待淘汰' : idx === entries.length - 1 ? '最新' : '点击访问'}
                          </div>
                        </button>
                        {idx < entries.length - 1 && (
                          <span className="font-mono text-xs text-[#94A3B8] select-none">⇄</span>
                        )}
                      </div>
                    ))
                  )}

                  <div className="shrink-0 text-[11px] font-mono text-[#0F766E] font-semibold pl-2">
                    tail (MRU 最新)
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-[#E2E6EC] text-xs text-[#334155] leading-relaxed">
                  {lastMessage}
                </div>
              </div>
            </div>

            {/* Underlying HashMap Buckets Layer */}
            <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
              <div className="px-5 py-3 bg-[#F8FAFC] border-b border-[#E2E6EC] text-xs font-semibold text-[#0F172A]">
                物理层：底层 HashMap 哈希桶（table[0..7]）· 同一组 Entry 实例复用存储
              </div>
              <div className="p-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {buckets.map((list, idx) => (
                  <div
                    key={idx}
                    className={`rounded border p-2.5 min-h-[64px] text-xs font-mono ${
                      list.length > 0 ? 'bg-white border-[#94A3B8]' : 'bg-[#F8FAFC] border-dashed border-[#CBD5E1]'
                    }`}
                  >
                    <div className="text-[10.5px] text-[#64748B] mb-1">table[{idx}]</div>
                    {list.length === 0 ? (
                      <span className="text-[#94A3B8]">null</span>
                    ) : (
                      <div className="flex flex-wrap items-center gap-1 text-[#1D4ED8] font-semibold">
                        {list.map((e, i) => (
                          <span key={e.key} className="inline-flex items-center gap-1">
                            <span>{e.key}</span>
                            {i < list.length - 1 && <ArrowRight className="w-3 h-3 text-[#94A3B8]" />}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Control Deck */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-white border border-[#E2E6EC] rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[#0F172A]">LRU 缓存操作台</h2>
                <button
                  type="button"
                  onClick={() => handleReset(capacity)}
                  className="text-xs text-[#64748B] hover:text-[#0F172A] flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  重置
                </button>
              </div>

              <form onSubmit={handlePutSubmit} className="space-y-3">
                <div className="grid grid-cols-5 gap-2">
                  <div className="col-span-3">
                    <label htmlFor="lru-key" className="block text-[11px] text-[#64748B] mb-1">
                      键 Key
                    </label>
                    <input
                      id="lru-key"
                      type="text"
                      value={keyInput}
                      onChange={(e) => setKeyInput(e.target.value)}
                      className="w-full h-9 px-3 rounded border border-[#CBD5E1] font-mono text-sm text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                  <div className="col-span-2">
                    <label htmlFor="lru-val" className="block text-[11px] text-[#64748B] mb-1">
                      值 Value
                    </label>
                    <input
                      id="lru-val"
                      type="text"
                      value={valInput}
                      onChange={(e) => setValInput(e.target.value)}
                      className="w-full h-9 px-3 rounded border border-[#CBD5E1] font-mono text-sm text-[#0F172A] focus:outline-none focus:border-[#1D4ED8]"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full h-9 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  执行 put(key, value)
                </button>
              </form>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => entries[0] && handleGet(entries[0].key)}
                  className="px-2.5 py-2 rounded border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-medium text-[#0F766E] cursor-pointer text-left"
                >
                  访问最旧键提升
                </button>
                <button
                  type="button"
                  onClick={handlePresetEvict}
                  className="px-2.5 py-2 rounded border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-xs font-medium text-[#B91C1C] cursor-pointer text-left flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  插入新键触发淘汰
                </button>
              </div>

              <div className="pt-3 border-t border-[#E2E6EC]">
                <div className="text-[11px] text-[#64748B] mb-2">LRU 容量上限（removeEldestEntry）</div>
                <div className="grid grid-cols-3 gap-2">
                  {[3, 4, 5].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleReset(c)}
                      className={`py-1.5 rounded border text-xs font-mono font-semibold cursor-pointer ${
                        capacity === c
                          ? 'bg-[#0F172A] border-[#0F172A] text-white'
                          : 'bg-white border-[#CBD5E1] text-[#334155]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Minimal Java LRU code template */}
            <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
              <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E6EC] text-xs font-semibold text-[#0F172A]">
                10 行手写生产级 LRU 缓存
              </div>
              <pre className="p-4 bg-[#0F172A] text-[#E2E8F0] font-mono text-[11.5px] leading-[1.6] overflow-x-auto subtle-scroll">
                <code>{`class LRUCache<K, V> extends LinkedHashMap<K, V> {
    private final int cap;
    LRUCache(int cap) {
        // accessOrder = true 开启访问顺序
        super(cap, 0.75f, true);
        this.cap = cap;
    }
    @Override
    protected boolean removeEldestEntry(Map.Entry<K, V> e) {
        return size() > cap; // 超过上限淘汰 head
    }
}`}</code>
              </pre>
            </div>
          </div>
        </div>
      </section>

      {/* Section 02: Java Map Family Comparison Matrix */}
      <section id="lhm-compare" className="py-14">
        <div className="max-w-2xl mb-6">
          <div className="text-xs font-medium text-[#64748B] mb-2">
            02. Java Map 三部曲横向选型对比
          </div>
          <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
            一张表决定生产环境该选哪个 Map 实现
          </h2>
        </div>

        <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-[#64748B]">
                  <th className="py-3 px-4 font-medium">实现类</th>
                  <th className="py-3 px-4 font-medium">底层结构</th>
                  <th className="py-3 px-4 font-medium">遍历顺序</th>
                  <th className="py-3 px-4 font-medium">允许 null 键/值</th>
                  <th className="py-3 px-4 font-medium">线程安全策略</th>
                  <th className="py-3 px-4 font-medium">典型场景</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E6EC] text-[#334155]">
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#0F172A]">HashMap</td>
                  <td className="py-3 px-4">数组 + 链表 + 红黑树</td>
                  <td className="py-3 px-4">无序</td>
                  <td className="py-3 px-4 text-[#0F766E]">允许（1 个 null 键）</td>
                  <td className="py-3 px-4 text-[#B91C1C]">非线程安全</td>
                  <td className="py-3 px-4">单线程通用键值映射</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#1D4ED8]">LinkedHashMap</td>
                  <td className="py-3 px-4">HashMap + 双向链表</td>
                  <td className="py-3 px-4">插入顺序 / 访问顺序</td>
                  <td className="py-3 px-4 text-[#0F766E]">允许</td>
                  <td className="py-3 px-4 text-[#B91C1C]">非线程安全</td>
                  <td className="py-3 px-4">有序输出、LRU 本地缓存</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#0F766E]">ConcurrentHashMap</td>
                  <td className="py-3 px-4">数组 + 链表 + 红黑树</td>
                  <td className="py-3 px-4">无序（弱一致迭代）</td>
                  <td className="py-3 px-4 text-[#B91C1C]">严格禁止</td>
                  <td className="py-3 px-4 text-[#0F766E]">CAS + 桶头 synchronized</td>
                  <td className="py-3 px-4">高并发读写共享内存表</td>
                </tr>
                <tr>
                  <td className="py-3 px-4 font-mono font-semibold text-[#475569]">TreeMap</td>
                  <td className="py-3 px-4">纯红黑树（O(log n)）</td>
                  <td className="py-3 px-4">键自然序 / Comparator</td>
                  <td className="py-3 px-4 text-[#B45309]">禁止 null 键</td>
                  <td className="py-3 px-4 text-[#B91C1C]">非线程安全</td>
                  <td className="py-3 px-4">范围查询、有序排行榜</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
