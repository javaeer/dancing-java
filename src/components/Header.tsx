interface HeaderProps {
  onStartDemo: () => void;
}

export function Header({ onStartDemo }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-[#F7F8FA]/95 backdrop-blur-sm border-b border-[#E2E6EC]">
      <div className="max-w-[1320px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <a
          href="#structure"
          className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
        >
          HashMap 原理图解
        </a>

        <nav
          aria-label="章节导航"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]"
        >
          <a
            href="#structure"
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
          >
            底层结构
          </a>
          <a
            href="#perturbation"
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
          >
            扰动函数
          </a>
          <a
            href="#resize"
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
          >
            扩容机制
          </a>
          <a
            href="#power-of-two"
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
          >
            幂次论证
          </a>
          <a
            href="#equality"
            className="hover:text-[#0F172A] transition-colors whitespace-nowrap shrink-0"
          >
            判等契约
          </a>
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
