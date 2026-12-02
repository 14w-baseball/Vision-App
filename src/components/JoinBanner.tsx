import { useState } from 'react';
import type { FormEvent } from 'react';
import { MotionConfig, motion } from 'motion/react';
import { BOARD_ROLES } from '../shared/constants.ts';
import type { Member } from '../shared/types.ts';

// How each exercise feeds the next, shown as a three-step strip on the Visioning page.
const VISION_STEPS = [
  {
    name: 'Ward Up!',
    icon: '💬',
    text: 'Share what you personally care about',
    card: 'bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE] border-[#93C5FD]',
    label: 'text-[#1D4ED8]',
    title: 'text-[#1E3A8A]',
    body: 'text-[#1E40AF]',
  },
  {
    name: 'Rose / Thorn / Bud',
    icon: '🌹🌵🌱',
    text: 'Use it to suggest what to protect, fix, or build',
    card: 'bg-gradient-to-br from-[#FFF1F2] via-[#FFFBEB] to-[#F0FDF4] border-[#FCD34D]',
    label: 'text-[#B45309]',
    title: 'text-[#7C2D12]',
    body: 'text-[#78350F]',
  },
  {
    name: 'Priorities',
    icon: '🎯',
    text: 'The ideas you vote up become our 2027 priorities',
    card: 'bg-gradient-to-br from-[#166534] to-[#14532D] border-[#14532D] shadow-lg shadow-[#14532D]/20',
    label: 'text-[#BBF7D0]',
    title: 'text-white',
    body: 'text-[#DCFCE7]',
  },
];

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
    <section className="border-b border-[#E2DDD3] bg-[#F3EFE8]/60">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
          <div className="lg:col-span-12 space-y-3 max-w-3xl">
            <h1 className="font-display text-[22px] sm:text-3xl font-medium text-[#1C1917]">
              Visioning
            </h1>
            <div className="space-y-3 text-sm sm:text-base leading-relaxed text-[#1C1917]">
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
            <MotionConfig reducedMotion="user">
              <ol
                aria-label="How the three exercises connect"
                className="flex flex-col sm:flex-row sm:items-stretch gap-1 sm:gap-0 pt-2"
              >
                {VISION_STEPS.map((step, i) => (
                  <li key={step.name} className="flex flex-col sm:flex-row sm:items-center sm:flex-1">
                    <motion.div
                      initial={{ opacity: 0, y: 14, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ delay: 0.15 + i * 0.35, type: 'spring', stiffness: 180, damping: 18 }}
                      whileHover={{ y: -3 }}
                      className={`flex-1 h-full rounded-xl border p-3 sm:p-4 ${step.card}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-semibold tracking-wide uppercase ${step.label}`}>
                          Step {i + 1}
                        </span>
                        <span aria-hidden="true" className="text-lg sm:text-xl leading-none">
                          {step.icon}
                        </span>
                      </div>
                      <div className={`mt-0.5 sm:mt-1 font-display text-base sm:text-lg font-semibold ${step.title}`}>{step.name}</div>
                      <p className={`mt-0.5 sm:mt-1 text-[13px] sm:text-sm leading-snug ${step.body}`}>{step.text}</p>
                    </motion.div>
                    {i < VISION_STEPS.length - 1 && (
                      <motion.span
                        aria-hidden="true"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: [0.35, 1, 0.35], scale: [1, 1.25, 1] }}
                        transition={{ delay: 0.35 + i * 0.35, duration: 1.6, repeat: Infinity }}
                        className="self-center text-lg sm:text-2xl font-bold text-[#14532D] px-2 py-0 leading-none"
                      >
                        <span className="sm:hidden">↓</span>
                        <span className="hidden sm:inline">→</span>
                      </motion.span>
                    )}
                  </li>
                ))}
              </ol>
            </MotionConfig>
            <p className="text-sm sm:text-base leading-relaxed text-[#475569]">Enter your name below to join.</p>
          </div>

          {/* Name-first Join Panel (hidden in Projector-Safe mode to keep projection clean) */}
          {!projectorMode && (
            <div className="lg:col-span-6">
              {demoMode ? (
                <div className="bg-white border border-[#E2DDD3] rounded-lg p-5">
                  <div className="text-sm font-semibold text-[#1C1917]">
                    Local Rehearsal Demo Active
                  </div>
                  <p className="mt-1 text-sm text-[#475569]">
                    You are exploring a 12-member sample board session locally. All edits stay in
                    your browser and never modify the real workshop.
                  </p>
                </div>
              ) : !currentMember || editing ? (
                <form
                  onSubmit={handleSubmit}
                  className="bg-white border border-[#E2DDD3] rounded-lg p-5 space-y-3.5"
                >
                  <h2 className="font-display text-lg font-medium text-[#1C1917]">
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
                        placeholder="e.g. Jordan Rivera"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6D0C4] rounded-md text-[#1C1917] placeholder:text-[#9C958B] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="member-role"
                        className="block text-xs font-medium text-[#475569] mb-1"
                      >
                        Board role <span className="text-[#6B655D] font-normal">(optional)</span>
                      </label>
                      <select
                        id="member-role"
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 text-sm bg-[#FBF9F5] border border-[#D6D0C4] rounded-md text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#14532D] focus:border-[#14532D]"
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
                    <p role="alert" className="text-xs font-medium text-[#991B1B]">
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
                          className="text-xs font-medium text-[#6B655D] hover:text-[#1C1917]"
                        >
                          Cancel
                        </button>
                      )}
                      {!isFacilitator && (
                        <button
                          type="button"
                          onClick={onOpenFacilitatorAuth}
                          className="text-xs font-medium text-[#475569] underline underline-offset-4 hover:text-[#1C1917]"
                        >
                          President / Facilitator login
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              ) : (
                <div className="bg-white border border-[#E2DDD3] rounded-lg px-5 py-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-xs text-[#6B655D]">Joined as</div>
                    <div className="text-sm font-semibold text-[#1C1917] truncate">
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
                      className="px-3 py-2 min-h-[40px] text-xs font-medium text-[#475569] hover:text-[#1C1917] border border-[#E2DDD3] rounded-md bg-[#FBF9F5] whitespace-nowrap"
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
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
