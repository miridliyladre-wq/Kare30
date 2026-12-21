import React from "react";

export type ActiveTab = "studio" | "templates" | "projects" | "sponsors";

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onOpenExport: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: "studio", label: "Stüdyo" },
  { id: "templates", label: "Şablonlar" },
  { id: "projects", label: "Projelerim" },
  { id: "sponsors", label: "Reklam & HD" },
];

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onTabChange,
  onOpenExport,
}) => {
  return (
    <header className="shrink-0 z-30 border-b border-zinc-800/80 bg-[#09090B]">
      <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-3 lg:gap-8 px-4 sm:px-6">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => onTabChange("studio")}
          className="text-base font-bold tracking-tight text-zinc-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] rounded"
        >
          Kare30
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav
          aria-label="Ana gezinme"
          className="flex min-w-0 items-center gap-3 sm:gap-7 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative py-3.5 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:text-white ${
                  isActive
                    ? "text-zinc-50"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-[2px] bg-[#E11D48]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className={activeTab === "studio" ? "hidden shrink-0 lg:block" : "shrink-0"}>
          <button
            type="button"
            onClick={onOpenExport}
            className="h-8 px-3.5 rounded-lg bg-[#E11D48] text-xs font-semibold text-white whitespace-nowrap shrink-0 hover:bg-[#BE123C] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D48] focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090B]"
          >
            Videoyu İndir
          </button>
        </div>
      </div>
    </header>
  );
};
