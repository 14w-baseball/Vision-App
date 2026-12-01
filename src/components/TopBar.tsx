import type { Member, WorkshopStage } from '../shared/types.ts';

interface TopBarProps {
  stage: WorkshopStage;
  onSelectStage: (stage: WorkshopStage) => void;
  currentMember: Member | null;
  isFacilitator: boolean;
  onOpenAuth: () => void;
}

const NAV_ITEMS: Array<{ id: WorkshopStage; label: string; shortLabel: string }> = [
  { id: 'welcome', label: 'Visioning', shortLabel: 'Visioning' },
  { id: 'ex1', label: 'Ward Up!', shortLabel: 'Ward Up!' },
  { id: 'ex2', label: '2. Start / Stop / Reimagine', shortLabel: '2. Ideas' },
  { id: 'ex3', label: '3. Top 2 Priorities', shortLabel: '3. Priorities' },
  { id: 'plan', label: '2027 Plan', shortLabel: '2027 Plan' },
];

export function TopBar({
  stage,
  onSelectStage,
  currentMember,
  isFacilitator,
  onOpenAuth,
}: TopBarProps) {
  const actionLabel = isFacilitator
    ? currentMember
      ? `${currentMember.name} · Facilitator`
      : 'Facilitator'
    : currentMember
      ? currentMember.name
      : 'Facilitator Access';

  return (
    <header className="sticky top-0 z-30 bg-[#FBF9F5]/95 backdrop-blur-sm border-b border-[#E2DDD3]">
      {/* Strict 3-Zone Top Bar Contract: Brand | 4 Single-Line Links | 1 Primary Action */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onSelectStage('welcome')}
          className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] rounded-sm"
        >
          14th Ward Baseball
        </button>

        <nav
          aria-label="Workshop exercises"
          className="hidden md:flex items-center gap-6 lg:gap-8 text-sm font-medium text-[#475569]"
        >
          {NAV_ITEMS.map((item) => {
            const active = stage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectStage(item.id)}
                className={`relative py-2 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14532D] rounded-sm ${
                  active
                    ? 'text-[#14532D] font-semibold'
                    : 'text-[#475569] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-[17px] h-[2px] bg-[#14532D]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="shrink-0">
          <button
            type="button"
            onClick={onOpenAuth}
            className={`px-4 py-2 min-h-[40px] text-sm font-medium rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 max-w-[200px] truncate focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#14532D] ${
              isFacilitator
                ? 'bg-[#1E293B] text-[#F8FAFC] hover:bg-[#0F172A]'
                : 'bg-[#14532D] text-white hover:bg-[#166534]'
            }`}
          >
            {actionLabel}
          </button>
        </div>
      </div>

      {/* Compact Mobile Stage Nav (kept ultra-slim to respect 15% mobile sticky cap) */}
      <nav
        aria-label="Workshop exercises mobile"
        className="flex md:hidden items-center justify-between border-t border-[#E2DDD3]/80 px-2 bg-[#FBF9F5]"
      >
        {NAV_ITEMS.map((item) => {
          const active = stage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectStage(item.id)}
              className={`flex-1 py-2.5 px-1 text-xs font-medium text-center whitespace-nowrap transition-colors ${
                active
                  ? 'text-[#14532D] font-semibold border-b-2 border-[#14532D]'
                  : 'text-[#6B655D]'
              }`}
            >
              {item.shortLabel}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
