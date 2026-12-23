import { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Menu,
  Search,
  X,
} from 'lucide-react';
import {
  DOMAINS,
  STUDY_TOPICS,
  TOPICS,
  TOPIC_MAP,
  type DomainId,
  type TopicId,
} from '../data/topics';
import { PWAInstallButton } from './PWAControls';

export type { TopicId } from '../data/topics';

interface HeaderProps {
  activeTopic: TopicId;
  onSelectTopic: (topic: TopicId, anchor?: string) => void;
  onOpenSearch: () => void;
  completed: TopicId[];
  bookmarks: TopicId[];
  isBookmarked: boolean;
  onToggleBookmark: () => void;
}

export function Header({
  activeTopic,
  onSelectTopic,
  onOpenSearch,
  completed,
  bookmarks,
  isBookmarked,
  onToggleBookmark,
}: HeaderProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerDomain, setDrawerDomain] = useState<DomainId>(
    TOPIC_MAP[activeTopic]?.domain ?? 'overview'
  );

  useEffect(() => {
    setDrawerDomain(TOPIC_MAP[activeTopic]?.domain ?? 'overview');
  }, [activeTopic]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [drawerOpen]);

  const activeMeta = TOPIC_MAP[activeTopic];
  const activeDomain = activeMeta?.domain ?? 'overview';
  const doneCount = completed.filter((id) => STUDY_TOPICS.some((t) => t.id === id)).length;
  const totalStudy = STUDY_TOPICS.length;

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#F7F8FA]/95 backdrop-blur-md border-b border-[#E2E6EC]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-6">
          {/* Left: Mobile Drawer Button + Brand */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="打开全站导航菜单"
              className="lg:hidden p-2 -ml-2 rounded-md text-[#334155] hover:bg-[#E2E6EC]/60 cursor-pointer transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onSelectTopic('home')}
              className="text-base sm:text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
            >
              Dancing Java
            </button>
          </div>

          {/* Center: Domain Tabs (Desktop) */}
          <nav
            aria-label="能力域主导航"
            className="hidden lg:flex items-center gap-1 min-w-0"
          >
            {DOMAINS.map((dom) => {
              const isActive = activeDomain === dom.id;
              return (
                <button
                  key={dom.id}
                  type="button"
                  onClick={() => {
                    const first = TOPICS.find((t) => t.domain === dom.id);
                    if (first) onSelectTopic(first.id);
                  }}
                  className={`px-3 py-1.5 text-[13px] font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                    isActive
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] hover:text-[#0F172A] hover:bg-[#E2E6EC]/50'
                  }`}
                >
                  {dom.shortLabel}
                </button>
              );
            })}
          </nav>

          {/* Right: Progress + Search + Bookmark */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden xl:inline-flex items-center gap-1.5 text-xs font-mono tabular-nums text-[#64748B] mr-1">
              已学 <strong className="text-[#0F766E]">{doneCount}</strong>/{totalStudy}
            </span>

            <PWAInstallButton />

            {activeMeta && activeMeta.domain !== 'overview' && (
              <button
                type="button"
                onClick={onToggleBookmark}
                aria-label={isBookmarked ? '取消收藏本专题' : '收藏本专题'}
                title={isBookmarked ? '已收藏' : '收藏'}
                className={`p-2 rounded-md border cursor-pointer transition-colors ${
                  isBookmarked
                    ? 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]'
                    : 'border-[#E2E6EC] bg-white text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                <Bookmark className="w-4 h-4" fill={isBookmarked ? 'currentColor' : 'none'} />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-md border border-[#E2E6EC] bg-white hover:border-[#CBD5E1] text-xs text-[#475569] hover:text-[#0F172A] cursor-pointer transition-colors"
            >
              <Search className="w-3.5 h-3.5 text-[#64748B]" />
              <span className="hidden sm:inline">搜索专题</span>
              <kbd className="hidden md:inline font-mono text-[10px] text-[#94A3B8] border border-[#E2E6EC] rounded px-1 py-0.5">
                ⌘K
              </kbd>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="移动端全站目录"
        >
          <div
            className="fixed inset-0 bg-[#0F172A]/40 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 w-[86vw] max-w-[360px] h-full bg-white shadow-2xl flex flex-col">
            <div className="px-4 h-14 border-b border-[#E2E6EC] flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-base font-bold text-[#0F172A]">Dancing Java</span>
                <span className="text-[11px] font-mono text-[#0F766E] tabular-nums">
                  {doneCount}/{totalStudy}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="关闭导航菜单"
                className="p-1.5 rounded hover:bg-[#F1F5F9] text-[#475569] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Domain horizontal strip inside drawer */}
            <div className="px-3 py-2.5 border-b border-[#E2E6EC] flex gap-1 overflow-x-auto subtle-scroll shrink-0">
              {DOMAINS.map((dom) => {
                const selected = drawerDomain === dom.id;
                return (
                  <button
                    key={dom.id}
                    type="button"
                    onClick={() => setDrawerDomain(dom.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#0F172A] text-white'
                        : 'text-[#475569] bg-[#F8FAFC] hover:bg-[#E2E6EC]/60'
                    }`}
                  >
                    {dom.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Topics inside selected drawer domain */}
            <div className="flex-1 overflow-y-auto subtle-scroll divide-y divide-[#F1F5F9]">
              {TOPICS.filter((t) => t.domain === drawerDomain).map((topic) => {
                const isActive = activeTopic === topic.id;
                const isDone = completed.includes(topic.id);
                const isSaved = bookmarks.includes(topic.id);
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => {
                      onSelectTopic(topic.id);
                      setDrawerOpen(false);
                    }}
                    className={`w-full text-left px-4 py-3.5 flex items-start justify-between gap-3 cursor-pointer transition-colors ${
                      isActive ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`text-sm font-semibold truncate ${
                            isActive ? 'text-[#1D4ED8]' : 'text-[#0F172A]'
                          }`}
                        >
                          {topic.label}
                        </span>
                        {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" />}
                        {isSaved && (
                          <Bookmark
                            className="w-3 h-3 text-[#B45309] shrink-0"
                            fill="currentColor"
                          />
                        )}
                      </div>
                      <div className="text-[11px] text-[#64748B] leading-snug line-clamp-2">
                        {topic.subtitle}
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-[#94A3B8] shrink-0 pt-0.5">
                      {topic.readMinutes}m
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="p-3 border-t border-[#E2E6EC] bg-[#F8FAFC] shrink-0">
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onOpenSearch();
                }}
                className="w-full py-2.5 rounded-md border border-[#E2E6EC] bg-white text-xs font-semibold text-[#334155] flex items-center justify-center gap-2 cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
                搜索全部 {TOPICS.length} 个页面
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
