import { useEffect, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { ArrowDown, ArrowRight, Check } from 'lucide-react';
import { BOARD_ROLES } from '../shared/constants.ts';
import type { Member } from '../shared/types.ts';

// How each exercise feeds the next: step cards on computer and iPad, an animated timeline card on phones.
// Every version (phone timeline, computer and iPad cards) uses the animated previews.

type CssVars = CSSProperties & Record<`--${string}`, string>;

// Box 1: each pill wanders along its own slow loop (only when animated).
const PILL_PATHS: CssVars[] = [
  { animationDuration: '9s', animationDelay: '-1s', '--x1': '6px', '--y1': '-5px', '--x2': '10px', '--y2': '2px', '--x3': '3px', '--y3': '6px', '--r': '2deg' },
  { animationDuration: '7.5s', animationDelay: '-3s', '--x1': '-6px', '--y1': '-4px', '--x2': '-9px', '--y2': '3px', '--x3': '-2px', '--y3': '-6px', '--r': '-2.5deg' },
  { animationDuration: '10s', animationDelay: '-5s', '--x1': '5px', '--y1': '6px', '--x2': '9px', '--y2': '-3px', '--x3': '2px', '--y3': '-6px', '--r': '2.5deg' },
  { animationDuration: '8.5s', animationDelay: '-2s', '--x1': '-5px', '--y1': '5px', '--x2': '-8px', '--y2': '9px', '--x3': '3px', '--y3': '7px', '--r': '-2deg' },
  { animationDuration: '9.5s', animationDelay: '-6s', '--x1': '6px', '--y1': '5px', '--x2': '2px', '--y2': '9px', '--x3': '9px', '--y3': '3px', '--r': '1.5deg' },
];

function WardUpPreview({ animated = false }: { animated?: boolean }) {
  const pills = [
    { word: 'community', count: 3 },
    { word: 'character', count: 1 },
    { word: 'growth', count: 2 },
    { word: 'fun', count: 3 },
    { word: 'teamwork', count: 1 },
  ];

  return (
    <div aria-hidden="true" className="flex flex-wrap items-center justify-center gap-x-2 gap-y-2 max-w-[185px]">
      {pills.map((p, i) => {
        const repeated = p.count > 1;
        return (
          <span
            key={p.word}
            style={animated ? PILL_PATHS[i] : undefined}
            className={`relative inline-flex items-center rounded-full border bg-white px-2.5 py-0.5 text-[11px] font-medium leading-tight shadow-[0_1px_2px_rgba(15,23,42,0.05)] ${
              repeated ? 'border-[#14532D]/30 text-[#14532D] pr-3' : 'border-[#E2E8F0] text-[#334155]'
            } ${animated ? 'pill-wander' : ''}`}
          >
            {p.word}
            {repeated && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#14532D] text-white text-[9px] font-mono leading-[16px] text-center">
                {p.count}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

const RTB_CARDS = [
  { border: 'border-[#E11D48]/50', bar: 'bg-[#FFE4E6]', fan: '-rotate-[8deg] translate-y-1 z-10', orbit: 'orbit-left', delay: '-2s' },
  { border: 'border-[#D97706]/50', bar: 'bg-[#FEF3C7]', fan: '-translate-y-1 z-20', orbit: 'orbit-front', delay: '0s' },
  { border: 'border-[#16A34A]/50', bar: 'bg-[#DCFCE7]', fan: 'rotate-[8deg] translate-y-1 z-10', orbit: 'orbit-right', delay: '-4s' },
];

function RtbCardFace({ bar }: { bar: string }) {
  return (
    <div className="space-y-1.5">
      <div className={`h-2.5 w-full rounded-sm ${bar}`} />
      <div className="h-1 w-4/5 rounded-full bg-[#CBD5E1]" />
      <div className="h-1 w-3/5 rounded-full bg-[#E2E8F0]" />
    </div>
  );
}

// Box 2: a still fan, or (animated) the three cards circling: front slides left, left swings behind to the right.
function RtbPreview({ animated = false }: { animated?: boolean }) {
  const card = 'w-[62px] h-[74px] rounded-lg border-[1.5px] bg-white p-1.5 shadow-sm';
  if (animated) {
    return (
      <div aria-hidden="true" className="relative w-[170px] h-[96px]">
        {RTB_CARDS.map((c, idx) => (
          <div
            key={idx}
            style={{ animationDelay: c.delay }}
            className={`absolute left-1/2 top-1/2 -ml-[31px] -mt-[37px] ${card} ${c.border} ${c.orbit} orbit-card`}
          >
            <RtbCardFace bar={c.bar} />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div aria-hidden="true" className="flex items-center justify-center">
      {RTB_CARDS.map((c, idx) => (
        <div key={idx} className={`-mx-1.5 ${card} ${c.border} ${c.fan}`}>
          <RtbCardFace bar={c.bar} />
        </div>
      ))}
    </div>
  );
}

// Box 3: the 2027 clipboard; animated, its three lines write themselves left to right.
function PrioritiesPreview({ animated = false }: { animated?: boolean }) {
  const rows = ['w-14', 'w-12', 'w-10'];

  return (
    <div aria-hidden="true" className="relative pt-1.5">
      {/* Red binder clip accent */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-2.5 rounded-full bg-[#DC2626] border border-white shadow-xs z-10" />
      <div className="w-[104px] rounded-lg border-[1.5px] border-[#14532D] bg-white overflow-hidden shadow-sm">
        <div className="bg-[#14532D] pt-2 pb-1.5 text-center text-[11px] font-mono font-bold tracking-wider text-white">
          2027
        </div>
        <div className="p-2 space-y-1.5">
          {rows.map((width, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              <span
                className={`w-3.5 h-3.5 rounded-[3px] bg-[#ECFDF5] border border-[#14532D]/30 text-[#14532D] flex items-center justify-center shrink-0 ${
                  animated ? `write-check write-check-${idx + 1}` : ''
                }`}
              >
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </span>
              <span
                className={`h-1.5 rounded-full bg-[#CBD5E1] ${width} ${animated ? `write-line write-line-${idx + 1}` : ''}`}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const VISION_STEPS = [
  {
    num: '01',
    name: 'Ward Up!',
    text: 'Share what you personally care about',
    animated: <WardUpPreview animated />,
    thumbScale: 0.4,
  },
  {
    num: '02',
    name: 'Rose / Thorn / Bud',
    text: 'Suggest what to protect, fix and build',
    animated: <RtbPreview animated />,
    thumbScale: 0.4,
  },
  {
    num: '03',
    name: 'Priorities',
    text: 'Prioritize focus areas for 2027 and beyond',
    animated: <PrioritiesPreview animated />,
    thumbScale: 0.5,
  },
];

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
}

// Small "install this app" tip: a button where the browser supports it (Android, desktop Chrome/Edge),
// instructions on iPhone/iPad Safari, nothing once installed or dismissed.
function InstallTip() {
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem('ward14-install-tip') === 'dismissed';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  const installed =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  if (installed || dismissed || (!promptEvent && !isIOS)) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem('ward14-install-tip', 'dismissed');
    } catch {
      // Storage unavailable: the tip just comes back next time.
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#475569] border border-dashed border-[#CBD5E1] rounded-lg px-3.5 py-2.5">
      <span>
        {promptEvent
          ? 'Add this workshop to your home screen for a full-screen app.'
          : 'Add to your home screen: tap Share, then “Add to Home Screen”.'}
      </span>
      <span className="flex items-center gap-2">
        {promptEvent && (
          <button
            type="button"
            onClick={async () => {
              await promptEvent.prompt();
              setPromptEvent(null);
            }}
            className="px-3 py-1.5 rounded-md bg-[#14532D] text-white text-xs font-semibold"
          >
            Install app
          </button>
        )}
        <button type="button" onClick={dismiss} className="text-xs text-[#64748B] hover:text-[#334155]">
          Not now
        </button>
      </span>
    </div>
  );
}

interface JoinBannerProps {
  currentMember: Member | null;
  isFacilitator: boolean;
  demoMode: boolean;
  projectorMode: boolean;
  onJoin: (name: string, role: string) => Promise<{ ok: boolean; error?: string }>;
  // Called after a first-time join (and from "Continue") to move on to Exercise 1
  onJoined: () => void;
  onOpenFacilitatorAuth: () => void;
}

export function JoinBanner({
  currentMember,
  isFacilitator,
  demoMode,
  projectorMode,
  onJoin,
  onJoined,
  onOpenFacilitatorAuth,
}: JoinBannerProps) {
  const [name, setName] = useState(currentMember?.name ?? '');
  const [role, setRole] = useState(currentMember?.role ?? '');
  const [editing, setEditing] = useState(!currentMember);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const wasJoined = Boolean(currentMember);
    if (!name.trim()) {
      setError('Please enter your name to participate.');
      return;
    }
    setSaving(true);
    const res = await onJoin(name.trim(), role);
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not join workshop.');
      return;
    }
    setEditing(false);
    if (!wasJoined) onJoined();
  };

  return (
    <section className="border-b border-[#E2E8F0] bg-[#F1F5F9]/60">
      <div className="max-w-[75rem] mx-auto px-4 sm:px-6 py-3 sm:py-5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-10 items-start">
          <div className="lg:col-span-12 space-y-3">
            <div className="max-w-4xl space-y-3">
              <h1 className="font-display text-[22px] sm:text-3xl font-medium text-[#334155]">Visioning</h1>
              <div className="border-l-4 border-[#14532D]/45 bg-white/70 rounded-r-lg py-3 pl-4 pr-4 space-y-3 text-sm sm:text-base leading-relaxed text-[#334155]">
                <p>
                  We’ve had another successful year. Before another busy season kicks into gear, let’s step back,
                  zoom out, hear every voice in the room, and align on where 14th Ward should go next.
                </p>
                <p>
                  <strong className="font-semibold">Tonight’s goal:</strong> Imagine a brighter future for 14th Ward
                  and leave with a short list of priorities the whole board owns for 2027. Here’s how we’ll get there:
                </p>
              </div>
            </div>
            {/* Three equal boxes, light grey to light green, joined by thin grey arrows */}
            {/* Phones: compact timeline card with small animated previews and a flowing connector */}
            <div className="sm:hidden bg-white border border-[#E2E8F0] rounded-xl shadow-sm px-3.5 py-2.5">
              <ol aria-label="How the three exercises connect" className="relative">
                <span aria-hidden="true" className="tl-rail absolute left-[37px] top-10 bottom-10 w-0.5" />
                {VISION_STEPS.map((step, i) => (
                  <li key={step.name} className="relative flex items-center gap-3.5 py-[7px]">
                    <div
                      className={`relative z-[1] shrink-0 w-[76px] h-[76px] rounded-xl border bg-[#F1F5F9] shadow-[0_1px_3px_rgba(15,23,42,0.06)] overflow-hidden flex items-center justify-center ${
                        i === VISION_STEPS.length - 1 ? 'border-[#14532D]/50' : 'border-[#E2E8F0]'
                      }`}
                    >
                      {/* Lay the preview out at full size, then shrink it into the thumbnail */}
                      <div
                        className="shrink-0 w-[185px] flex items-center justify-center"
                        style={{ transform: `scale(${step.thumbScale})` }}
                      >
                        {step.animated}
                      </div>
                    </div>
                    <div className="min-w-0">
                      <div className="font-display text-base font-semibold text-[#334155]">
                        <span className="font-mono text-[#14532D]">{step.num}</span>
                        <span className="mx-1.5 text-[#94A3B8]">·</span>
                        {step.name}
                      </div>
                      <p className="mt-0.5 text-[13.5px] leading-snug text-[#475569]">{step.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Computer and iPad: three step cards */}
            <MotionConfig reducedMotion="user">
              <ol
                aria-label="How the three exercises connect"
                className="hidden sm:grid grid-cols-1 sm:grid-cols-3 gap-7 sm:gap-8 pt-1 max-w-4xl"
              >
                {VISION_STEPS.map((step, i) => (
                  <motion.li
                    key={step.name}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 + i * 0.15, duration: 0.35, ease: 'easeOut' }}
                    className="relative"
                  >
                    <div className="h-full rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] flex flex-col">
                      {/* Mini visual preview stage */}
                      <div className="h-[128px] rounded-lg bg-[#F1F5F9]/80 border border-[#E2E8F0]/70 flex items-center justify-center px-3 py-2 overflow-hidden">
                        {step.animated}
                      </div>

                      {/* Step title & caption */}
                      <div className="pt-3.5 px-0.5 space-y-1">
                        <div className="font-display text-base sm:text-[17px] font-semibold text-[#334155]">
                          <span className="font-mono text-[#14532D]">{step.num}</span>
                          <span className="mx-1.5 text-[#94A3B8]">·</span>
                          {step.name}
                        </div>
                        <p className="text-[13px] sm:text-sm leading-snug text-[#475569]">{step.text}</p>
                      </div>
                    </div>

                    {i < VISION_STEPS.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="absolute left-1/2 -bottom-5 -translate-x-1/2 text-[#14532D] sm:left-auto sm:bottom-auto sm:top-1/2 sm:-right-6 sm:translate-x-0 sm:-translate-y-1/2"
                      >
                        <ArrowDown className="w-4 h-4 sm:hidden" />
                        <ArrowRight className="w-4 h-4 hidden sm:block" />
                      </span>
                    )}
                  </motion.li>
                ))}
              </ol>
            </MotionConfig>
            {!(isFacilitator && !currentMember) && (
              <p className="text-sm sm:text-base leading-relaxed text-[#475569]">Enter your name below to join.</p>
            )}
          </div>

          {/* Name-first Join Panel (hidden in Projector-Safe mode to keep projection clean) */}
          {!projectorMode && (
            <div className="lg:col-span-6">
              {demoMode ? (
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
                  <div className="text-sm font-semibold text-[#334155]">
                    Local Rehearsal Demo Active
                  </div>
                  <p className="mt-1 text-sm text-[#475569]">
                    You are exploring a 12-member sample board session locally. All edits stay in
                    your browser and never modify the real workshop.
                  </p>
                </div>
              ) : isFacilitator && !currentMember ? (
                <div className="bg-white border border-[#E2E8F0] rounded-lg p-4">
                  <div className="text-sm font-semibold text-[#334155]">Facilitator screen</div>
                  <p className="mt-1 text-sm text-[#475569]">
                    Board members join on their own phones. To take part yourself, join on your phone too.
                  </p>
                </div>
              ) : !currentMember || editing ? (
                <form
                  onSubmit={handleSubmit}
                  className="bg-white border border-[#E2E8F0] rounded-lg p-4 space-y-3.5"
                >
                  <h2 className="font-display text-lg font-medium text-[#334155]">
                    {currentMember ? 'Update your name' : 'Join the session'}
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="member-name"
                        className="block text-xs font-medium text-[#475569] mb-1"
                      >
                        Your name
                      </label>
                      <input
                        id="member-name"
                        type="text"
                        required
                        maxLength={80}
                        placeholder="Jordan Rivera"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#334155] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="member-role"
                        className="block text-xs font-medium text-[#475569] mb-1"
                      >
                        Board role <span className="text-[#64748B] font-normal">(optional)</span>
                      </label>
                      <select
                        id="member-role"
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded-md text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
                      >
                        <option value="">Board Member (optional)</option>
                        {BOARD_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {error && (
                    <p role="alert" className="text-xs font-medium text-[#DC2626]">
                      {error}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2.5 min-h-[44px] bg-[#14532D] hover:bg-[#166534] disabled:opacity-60 text-white text-sm font-medium rounded-md transition-colors whitespace-nowrap"
                    >
                      {saving
                        ? 'Joining…'
                        : currentMember
                          ? 'Save changes'
                          : 'Join'}
                    </button>

                    <div className="flex items-center gap-3">
                      {currentMember && (
                        <button
                          type="button"
                          onClick={() => setEditing(false)}
                          className="text-xs font-medium text-[#64748B] hover:text-[#334155]"
                        >
                          Cancel
                        </button>
                      )}
                      {!isFacilitator && (
                        <button
                          type="button"
                          onClick={onOpenFacilitatorAuth}
                          className="text-xs font-medium text-[#475569] underline underline-offset-4 hover:text-[#334155]"
                        >
                          President / Facilitator login
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              ) : (
                <div className="bg-white border border-[#E2E8F0] rounded-lg px-5 py-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs text-[#64748B]">Joined as</div>
                    <div className="text-sm font-semibold text-[#334155] truncate">
                      {currentMember.name}
                      {currentMember.role && currentMember.role !== 'Board Member'
                        ? ` · ${currentMember.role}`
                        : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setName(currentMember.name);
                        setRole(currentMember.role === 'Board Member' ? '' : currentMember.role);
                        setEditing(true);
                      }}
                      className="px-3 py-2 min-h-[40px] text-xs font-medium text-[#475569] hover:text-[#334155] border border-[#E2E8F0] rounded-md bg-[#F8FAFC] whitespace-nowrap"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={onJoined}
                      className="px-3 py-2 min-h-[40px] text-xs font-medium text-white bg-[#14532D] hover:bg-[#166534] rounded-md whitespace-nowrap"
                    >
                      Continue
                    </button>
                  </div>
                </div>
              )}
              {/* Same subtle facilitator link after joining (the join form's link is gone by then). */}
              {currentMember && !editing && !isFacilitator && !demoMode && (
                <div className="mt-2 text-right">
                  <button
                    type="button"
                    onClick={onOpenFacilitatorAuth}
                    className="text-xs font-medium text-[#475569] underline underline-offset-4 hover:text-[#334155]"
                  >
                    President / Facilitator login
                  </button>
                </div>
              )}
              <div className="mt-3">
                <InstallTip />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
