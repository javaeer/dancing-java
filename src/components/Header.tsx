/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Menu,
  Search,
  X,
} from 'lucide-react';
import {
  CORE_LAB_TOPICS,
  REFERENCE_TOPICS,
  TOPICS,
  TOPIC_MAP,
  type TopicId,
} from '../data/topics';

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

type DrawerSection = 'core' | 'reference' | 'overview';

export function Header({
  activeTopic,
  onSelectTopic,
  onOpenSearch,
  completed,
  bookmarks,
}: HeaderProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerSection, setDrawerSection] = useState<DrawerSection>('core');

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [drawerOpen]);

  const activeMeta = TOPIC_MAP[activeTopic];
  const isHome = activeTopic === 'home';
  const isCoreLab = CORE_LAB_TOPICS.some((t) => t.id === activeTopic);
  const isRef = REFERENCE_TOPICS.some((t) => t.id === activeTopic);
  const isOverviewSub =
    activeMeta?.domain === 'overview' && activeTopic !== 'home';

  const drawerItems =
    drawerSection === 'core'
      ? CORE_LAB_TOPICS
      : drawerSection === 'reference'
        ? REFERENCE_TOPICS
        : TOPICS.filter((t) => t.domain === 'overview');

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#F7F8FA]/95 backdrop-blur-md border-b border-[#E2E6EC]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element brand wordmark */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="打开全站导航菜单"
              className="md:hidden p-2 -ml-2 rounded-md text-[#334155] hover:bg-[#E2E6EC]/60 cursor-pointer transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => onSelectTopic('home')}
              className="inline-flex items-center gap-2 text-base sm:text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
            >
              <img
                src={`${import.meta.env.BASE_URL}brand-icon.png`}
                alt=""
                width={28}
                height={28}
                className="w-7 h-7 rounded-lg shrink-0 object-contain"
              />
              <span>Dancing Java</span>
            </button>
          </div>

          {/* Zone 2: 4 concise single-line text nav links */}
          <nav
            aria-label="主导航"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            <button
              type="button"
              onClick={() => onSelectTopic('home', 'diagnostic-workbench')}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isHome
                  ? 'text-[#0F172A] font-semibold underline underline-offset-8 decoration-2 decoration-[#1D4ED8]'
                  : 'text-[#475569] hover:text-[#0F172A] hover:underline underline-offset-8 decoration-[#CBD5E1]'
              }`}
            >
              配置体检
            </button>
            <button
              type="button"
              onClick={() => onSelectTopic('home', 'hub-core-labs')}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isCoreLab
                  ? 'text-[#0F172A] font-semibold underline underline-offset-8 decoration-2 decoration-[#1D4ED8]'
                  : 'text-[#475569] hover:text-[#0F172A] hover:underline underline-offset-8 decoration-[#CBD5E1]'
              }`}
            >
              原理实验
            </button>
            <button
              type="button"
              onClick={() => onSelectTopic('home', 'hub-reference')}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isRef
                  ? 'text-[#0F172A] font-semibold underline underline-offset-8 decoration-2 decoration-[#1D4ED8]'
                  : 'text-[#475569] hover:text-[#0F172A] hover:underline underline-offset-8 decoration-[#CBD5E1]'
              }`}
            >
              速查手册
            </button>
            <button
              type="button"
              onClick={() => onSelectTopic('roadmap')}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isOverviewSub
                  ? 'text-[#0F172A] font-semibold underline underline-offset-8 decoration-2 decoration-[#1D4ED8]'
                  : 'text-[#475569] hover:text-[#0F172A] hover:underline underline-offset-8 decoration-[#CBD5E1]'
              }`}
            >
              路线与审计
            </button>
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-[#0F172A] hover:bg-[#1E293B] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Search className="w-3.5 h-3.5" />
              <span>检索</span>
              <span className="hidden sm:inline font-mono text-[10px] text-[#CBD5E1]">⌘K</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="移动端全站目录"
        >
          <div
            className="fixed inset-0 bg-[#0F172A]/40"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 w-[86vw] max-w-[360px] h-full bg-white shadow-2xl flex flex-col">
            <div className="px-4 h-14 border-b border-[#E2E6EC] flex items-center justify-between shrink-0">
              <span className="inline-flex items-center gap-2 text-base font-bold text-[#0F172A]">
                <img
                  src={`${import.meta.env.BASE_URL}brand-icon.png`}
                  alt=""
                  width={24}
                  height={24}
                  className="w-6 h-6 rounded-md shrink-0 object-contain"
                />
                <span>Dancing Java</span>
              </span>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="关闭导航菜单"
                className="p-1.5 rounded hover:bg-[#F1F5F9] text-[#475569] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="px-3 py-2.5 border-b border-[#E2E6EC] flex gap-1 shrink-0">
              {(
                [
                  { id: 'core', label: `原理实验 (${CORE_LAB_TOPICS.length})` },
                  { id: 'reference', label: `速查手册 (${REFERENCE_TOPICS.length})` },
                  { id: 'overview', label: '路线与工具' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDrawerSection(tab.id)}
                  className={`flex-1 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap cursor-pointer transition-colors ${
                    drawerSection === tab.id
                      ? 'bg-[#0F172A] text-white'
                      : 'text-[#475569] bg-[#F8FAFC]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto subtle-scroll divide-y divide-[#F1F5F9]">
              {drawerItems.map((topic) => {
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
                    <span className="text-[10px] font-mono tabular-nums text-[#94A3B8] shrink-0 pt-0.5">
                      {topic.readMinutes}m
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
