import { useState } from 'react';

interface CodeTab {
  id: string;
  label: string;
  signature: string;
  note: string;
  code: string;
}

const CODE_TABS: CodeTab[] = [
  {
    id: 'hash',
    label: 'hash() 扰动函数',
    signature: 'java.util.HashMap#hash(Object)',
    note: '将高 16 位无符号右移后与原 hashCode 异或，使高位熵下沉参与低位掩码计算。',
    code: `static final int hash(Object key) {
    int h;
    // null 键固定映射至桶 0
    return (key == null) ? 0 : (h = key.hashCode()) ^ (h >>> 16);
}`,
  },
  {
    id: 'resize',
    label: 'resize() 高低位拆分',
    signature: 'java.util.HashMap#resize()',
    note: '容量翻倍时无需重新哈希，利用 (e.hash & oldCap) == 0 将原链表拆分为 lo / hi 两条保序链表。',
    code: `Node<K,V> loHead = null, loTail = null;
Node<K,V> hiHead = null, hiTail = null;
Node<K,V> next;
do {
    next = e.next;
    // 仅检查新增的那 1 个高位比特
    if ((e.hash & oldCap) == 0) {
        if (loTail == null) loHead = e;
        else loTail.next = e;
        loTail = e;
    } else {
        if (hiTail == null) hiHead = e;
        else hiTail.next = e;
        hiTail = e;
    }
} while ((e = next) != null);

if (loTail != null) { loTail.next = null; newTab[j] = loHead; }
if (hiTail != null) { hiTail.next = null; newTab[j + oldCap] = hiHead; }`,
  },
  {
    id: 'tableSizeFor',
    label: 'tableSizeFor() 取整',
    signature: 'java.util.HashMap#tableSizeFor(int)',
    note: '先减 1 防止已是 2 的幂时被误翻倍，随后 5 次位或将最高位右侧全填 1，最后加 1。',
    code: `static final int tableSizeFor(int cap) {
    int n = cap - 1;
    n |= n >>> 1;
    n |= n >>> 2;
    n |= n >>> 4;
    n |= n >>> 8;
    n |= n >>> 16;
    return (n < 0) ? 1 : (n >= MAXIMUM_CAPACITY) ? MAXIMUM_CAPACITY : n + 1;
}`,
  },
  {
    id: 'putVal',
    label: 'putVal() 树化与扩容',
    signature: 'java.util.HashMap#putVal(...)',
    note: '尾插后先判断链表长度是否达到 TREEIFY_THRESHOLD(8)，再在末尾检查 ++size > threshold 决定是否扩容。',
    code: `if (p.next == null) {
    p.next = newNode(hash, key, value, null);
    // binCount 从 0 开始，>= 7 即表示当前已达第 8 个节点
    if (binCount >= TREEIFY_THRESHOLD - 1)
        treeifyBin(tab, hash); // 内部若 tab.length < 64 会优先 resize()
    break;
}
...
if (++size > threshold)
    resize();`,
  },
  {
    id: 'getNode',
    label: 'getNode() 判等链路',
    signature: 'java.util.HashMap#getNode(int, Object)',
    note: '依次执行：桶下标定位 → hash 相等短路 → == 地址快判 → equals 内容精判。任一前置失败直接跳过 equals。',
    code: `if ((tab = table) != null && (n = tab.length) > 0 &&
    (first = tab[(n - 1) & hash]) != null) {
    // 1. 先检查 hash 是否相等；2. 再用 == 快速判定同一对象；3. 最后调用 equals()
    if (first.hash == hash &&
        ((k = first.key) == key || (key != null && key.equals(k))))
        return first;
    if ((e = first.next) != null) {
        if (first instanceof TreeNode)
            return ((TreeNode<K,V>)first).getTreeNode(hash, key);
        do {
            if (e.hash == hash &&
                ((k = e.key) == key || (key != null && key.equals(k))))
                return e;
        } while ((e = e.next) != null);
    }
}
return null;`,
  },
];

export function SourceReference() {
  const [activeId, setActiveId] = useState(CODE_TABS[0].id);
  const current = CODE_TABS.find((t) => t.id === activeId) ?? CODE_TABS[0];

  return (
    <section className="max-w-[1320px] mx-auto px-6 py-14">
      <div className="max-w-2xl mb-6">
        <div className="text-xs font-medium text-[#64748B] mb-2">
          附录 · 核心源码对照（JDK 8）
        </div>
        <h2 className="text-xl font-bold tracking-tight text-[#0F172A]">
          对应动画每一步的关键实现
        </h2>
      </div>

      <div className="bg-white border border-[#E2E6EC] rounded-lg overflow-hidden">
        <div className="flex items-center gap-1 p-2 border-b border-[#E2E6EC] overflow-x-auto subtle-scroll bg-[#F8FAFC]">
          {CODE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveId(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer whitespace-nowrap transition-colors ${
                activeId === tab.id
                  ? 'bg-white text-[#0F172A] shadow-xs border border-[#E2E6EC]'
                  : 'text-[#475569] hover:text-[#0F172A] border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
            <span className="font-mono text-xs text-[#1D4ED8] font-medium">
              {current.signature}
            </span>
            <span className="text-xs text-[#475569]">{current.note}</span>
          </div>
          <pre className="p-4 rounded-md bg-[#0F172A] text-[#E2E8F0] font-mono text-[12.5px] leading-[1.65] overflow-x-auto subtle-scroll">
            <code>{current.code}</code>
          </pre>
        </div>
      </div>
    </section>
  );
}
