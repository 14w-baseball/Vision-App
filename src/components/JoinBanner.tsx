import { useState } from 'react';
import type { FormEvent } from 'react';
import { BOARD_ROLES } from '../shared/constants.ts';
import type { Member, SessionConfig } from '../shared/types.ts';

interface JoinBannerProps {
  config: SessionConfig;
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
  config,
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
          {/* Editorial Vision & Mission Anchor */}
          <div className={projectorMode ? 'lg:col-span-12' : 'lg:col-span-7 space-y-3'}>
            <div className="text-xs font-medium tracking-wide text-[#6B655D]">
              14th Ward Youth Baseball Association · Vision Workshop
            </div>
            <div className="space-y-2.5 max-w-3xl">
              <p className="text-sm sm:text-base leading-relaxed text-[#1C1917]">
                <span className="font-semibold text-[#14532D]">Vision: </span>
                “{config.vision}”
              </p>
              <p className="text-sm leading-relaxed text-[#475569]">
                <span className="font-semibold text-[#1C1917]">Mission: </span>
                “{config.mission}”
              </p>
            </div>
          </div>

          {/* Name-first Join Panel (hidden in Projector-Safe mode to keep projection clean) */}
          {!projectorMode && (
            <div className="lg:col-span-5">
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
                    {currentMember ? 'Update your name' : 'Join the board session'}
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
                          : 'Ward Up!'}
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
