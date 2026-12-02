import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { BOARD_ROLES } from '../shared/constants.ts';
import type { Member } from '../shared/types.ts';

// How each exercise feeds the next, shown as a three-step strip on the Visioning page.
const VISION_STEPS = [
  { name: 'Ward Up!', text: 'Share what you personally care about', box: 'bg-[#F3F4F6] border-[#D1D5DB]' },
  { name: 'Rose / Thorn / Bud', text: 'Use it to suggest what to protect, fix, or build', box: 'bg-[#ECFDF3] border-[#A7F3D0]' },
  { name: 'Priorities', text: 'The ideas you vote up become our 2027 priorities', box: 'bg-[#D1FAE5] border-[#6EE7B7]' },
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
          <div className="lg:col-span-12 space-y-3 max-w-3xl">
            <div className="bg-white border border-[#E2E8F0] rounded-xl shadow-sm p-4 sm:p-5 space-y-3">
            <h1 className="font-display text-[22px] sm:text-3xl font-medium text-[#334155]">
              Visioning
            </h1>
            <div className="space-y-3 text-sm sm:text-base leading-relaxed text-[#334155]">
              <p>
                We’ve had another successful year. Before another busy season kicks into gear, let’s
                step back, zoom out, hear every voice in the room, and align on where 14th Ward should
                go next.
              </p>
              <p>
                <strong className="font-semibold">Tonight’s goal:</strong> Imagine a brighter future and
                focus it into strategic priorities we execute together. Over three short exercises,
                we’ll share what matters most to each of us, name what to protect, fix, and build, and
                identify high-impact priorities for 2027 and beyond.
              </p>
            </div>
            </div>
            {/* Three equal boxes, light grey to light green, joined by thin grey arrows */}
            <MotionConfig reducedMotion="user">
              <ol
                aria-label="How the three exercises connect"
                className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-8 pt-1"
              >
                {VISION_STEPS.map((step, i) => (
                  <motion.li
                    key={step.name}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 + i * 0.15, duration: 0.35, ease: 'easeOut' }}
                    className="relative"
                  >
                    <div className={`h-full rounded-xl border px-4 py-3.5 ${step.box}`}>
                      <div className="text-xs font-medium text-[#475569]">Step {i + 1}</div>
                      <div className="mt-0.5 font-display text-base sm:text-lg font-semibold text-[#334155]">
                        {step.name}
                      </div>
                      <p className="mt-1 text-[13px] sm:text-sm leading-snug text-[#475569]">{step.text}</p>
                    </div>
                    {i < VISION_STEPS.length - 1 && (
                      <span
                        aria-hidden="true"
                        className="absolute left-1/2 -bottom-6 -translate-x-1/2 text-[#9CA3AF] text-lg leading-6 sm:left-auto sm:bottom-auto sm:top-1/2 sm:-right-7 sm:translate-x-0 sm:-translate-y-1/2"
                      >
                        <span className="sm:hidden">↓</span>
                        <span className="hidden sm:inline">→</span>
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
