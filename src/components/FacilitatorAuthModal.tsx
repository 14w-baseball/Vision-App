import { useState } from 'react';
import type { FormEvent } from 'react';
import { X, ShieldCheck } from 'lucide-react';
import type { AuthBootstrapStatus, Member } from '../shared/types.ts';

interface FacilitatorAuthModalProps {
  open: boolean;
  onClose: () => void;
  authStatus: AuthBootstrapStatus;
  isFacilitator: boolean;
  currentMember: Member | null;
  onClaim: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
  onLogin: (passcode: string) => Promise<{ ok: boolean; error?: string }>;
  onLogout: () => Promise<void>;
}

export function FacilitatorAuthModal({
  open,
  onClose,
  authStatus,
  isFacilitator,
  currentMember,
  onClaim,
  onLogin,
  onLogout,
}: FacilitatorAuthModalProps) {
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const isFirstRunSetup = !authStatus.isClaimed && !authStatus.hasEnvPasscode;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isFirstRunSetup) {
      if (passcode.trim().length < 4) {
        setError('Choose a passcode of at least 4 characters.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setError('Passcodes do not match.');
        return;
      }
      setSubmitting(true);
      const res = await onClaim(passcode);
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error ?? 'Could not claim facilitator passcode.');
        return;
      }
      setPasscode('');
      setConfirmPasscode('');
      onClose();
      return;
    }

    setSubmitting(true);
    const res = await onLogin(passcode);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'Incorrect facilitator passcode.');
      return;
    }
    setPasscode('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#334155]/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="facilitator-modal-title"
    >
      <div className="w-full max-w-md bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg shadow-xl overflow-hidden">
        <div className="px-6 py-4 bg-white border-b border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#14532D]" />
            <h2 id="facilitator-modal-title" className="font-display text-lg font-medium text-[#334155]">
              {isFacilitator
                ? 'Facilitator Session Active'
                : isFirstRunSetup
                  ? 'Set Facilitator Passcode'
                  : 'Facilitator Access'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-[#64748B] hover:text-[#334155] rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6">
          {isFacilitator ? (
            <div className="space-y-4">
              <p className="text-sm text-[#475569] leading-relaxed">
                You are authenticated as the workshop Facilitator. You can run AI syntheses, view
                the private Facilitator Lens, edit Vision/Mission/Pillars, toggle Projector-Safe
                Mode, rehearse in Local Demo Mode, and reset the session.
              </p>
              {currentMember && (
                <div className="text-xs text-[#64748B] border-t border-[#E2E8F0] pt-3">
                  Participating as: <span className="font-medium text-[#334155]">{currentMember.name}</span>
                </div>
              )}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 min-h-[40px] text-sm font-medium text-[#475569] hover:text-[#334155]"
                >
                  Done
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await onLogout();
                    onClose();
                  }}
                  className="px-4 py-2 min-h-[40px] text-sm font-medium bg-[#1E293B] text-white rounded-md hover:bg-[#0F172A]"
                >
                  Exit Facilitator Mode
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <p className="text-sm text-[#475569] leading-relaxed">
                {isFirstRunSetup
                  ? 'No facilitator passcode has been set yet. Create one now to protect AI syntheses, member names, and the private Facilitator Lens.'
                  : 'Enter the server facilitator passcode to unlock syntheses, pillar editing, and the private Facilitator Lens.'}
              </p>

              <div>
                <label
                  htmlFor="facilitator-passcode"
                  className="block text-xs font-medium text-[#475569] mb-1"
                >
                  {isFirstRunSetup ? 'Create facilitator passcode' : 'Facilitator passcode'}
                </label>
                <input
                  id="facilitator-passcode"
                  type="password"
                  required
                  autoFocus
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter passcode"
                  className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#14532D]"
                />
              </div>

              {isFirstRunSetup && (
                <div>
                  <label
                    htmlFor="facilitator-passcode-confirm"
                    className="block text-xs font-medium text-[#475569] mb-1"
                  >
                    Confirm passcode
                  </label>
                  <input
                    id="facilitator-passcode-confirm"
                    type="password"
                    required
                    value={confirmPasscode}
                    onChange={(e) => setConfirmPasscode(e.target.value)}
                    placeholder="Re-enter passcode"
                    className="w-full min-h-[44px] px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#14532D]"
                  />
                </div>
              )}

              {error && (
                <p role="alert" className="text-xs font-medium text-[#DC2626]">
                  {error}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 min-h-[40px] text-sm font-medium text-[#64748B] hover:text-[#334155]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 min-h-[40px] text-sm font-medium bg-[#1E293B] text-white rounded-md hover:bg-[#0F172A] disabled:opacity-60"
                >
                  {submitting
                    ? 'Verifying…'
                    : isFirstRunSetup
                      ? 'Set Passcode & Unlock'
                      : 'Unlock Facilitator Mode'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
