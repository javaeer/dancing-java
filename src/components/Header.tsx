export type TopicId =
  | 'roadmap'
  | 'hashmap'
  | 'concurrent'
  | 'linked'
  | 'threadpool'
  | 'aqs'
  | 'sync'
  | 'volatile'
  | 'threadlocal'
  | 'mysql'
  | 'redis'
  | 'jvm'
  | 'treemap'
  | 'classloader';

interface NavLinkItem {
  href: string;
  label: string;
}

const TOPIC_NAV_LINKS: Record<TopicId, NavLinkItem[]> = {
  roadmap: [
    { href: '#roadmap', label: '面试地图' },
  ],
  hashmap: [
    { href: '#structure', label: '底层结构' },
    { href: '#perturbation', label: '扰动函数' },
    { href: '#resize', label: '扩容机制' },
    { href: '#power-of-two', label: '幂次论证' },
    { href: '#equality', label: '判等契约' },
  ],
  concurrent: [
    { href: '#chm-race', label: '并发事故' },
    { href: '#chm-locks', label: '锁粒度演进' },
    { href: '#chm-transfer', label: '协同扩容' },
  ],
  linked: [
    { href: '#lhm-structure', label: '双重结构' },
    { href: '#lhm-compare', label: '选型对比' },
  ],
  threadpool: [
    { href: '#tp-flow', label: '调度流水线' },
    { href: '#tp-states', label: 'ctl 状态机' },
  ],
  aqs: [
    { href: '#aqs-queue', label: 'CLH 同步队列' },
  ],
  sync: [
    { href: '#sync-upgrade', label: 'Mark Word 升级' },
  ],
  volatile: [
    { href: '#volatile-vis', label: 'JMM 可见性' },
    { href: '#volatile-atomic', label: '非原子性' },
  ],
  threadlocal: [
    { href: '#tl-leak', label: '引用链与泄漏' },
  ],
  mysql: [
    { href: '#mysql-io', label: '磁盘 I/O 对比' },
    { href: '#mysql-bplus', label: '查询与回表' },
  ],
  redis: [
    { href: '#redis-skiplist', label: '跳表搜索' },
    { href: '#redis-rehash', label: '渐进式 rehash' },
  ],
  jvm: [
    { href: '#gc-tricolor', label: '三色标记与漏标' },
  ],
  treemap: [
    { href: '#treemap-rbtree', label: '旋转与变色' },
  ],
  classloader: [
    { href: '#jvm-classloader', label: '双亲委派' },
  ],
};

interface HeaderProps {
  activeTopic: TopicId;
  onStartDemo: () => void;
}

export function Header({ activeTopic, onStartDemo }: HeaderProps) {
  const links = TOPIC_NAV_LINKS[activeTopic];

  return (
    <header className="sticky top-0 z-40 bg-[#F7F8FA]/95 backdrop-blur-sm border-b border-[#E2E6EC]">
      <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <a
          href="#top"
          className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
        >
          Dancing Java
        </a>

        <nav
          aria-label="章节导航"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]"
        >
          {links.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <button
          type="button"
          onClick={onStartDemo}
          className="px-4 py-2 text-xs font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] active:scale-[0.98] rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
        >
          开始演示
        </button>
      </div>
    </header>
  );
}
