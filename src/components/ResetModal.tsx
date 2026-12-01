import { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface ResetModalProps {
  open: boolean;
  demoMode: boolean;
  onClose: () => void;
  onConfirmReset: () => Promise<{ ok: boolean; error?: string }>;
}

export function ResetModal({ open, demoMode, onClose, onConfirmReset }: ResetModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [typed, setTyped] = useState('');
  const [resetting, setResetting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleClose = () => {
    setStep(1);
    setTyped('');
    setError(null);
    onClose();
  };

  const handleReset = async () => {
    setError(null);
    setResetting(true);
    const res = await onConfirmReset();
    setResetting(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not reset session.');
      return;
    }
    handleClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-modal-title"
    >
      <div className="w-full max-w-md bg-[#FBF9F5] border border-[#E2DDD3] rounded-lg shadow-xl overflow-hidden">
        <div className="px-6 py-4 bg-white border-b border-[#E2DDD3] flex items-center justify-between">
          <div className="flex items-center gap-2 text-[#991B1B]">
            <AlertTriangle className="w-4 h-4" />
            <h2 id="reset-modal-title" className="font-display text-lg font-medium text-[#1C1917]">
              {demoMode ? 'Reset Local Demo Data' : 'Reset Live Workshop Session'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close dialog"
            className="p-1.5 text-[#6B655D] hover:text-[#1C1917] rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {step === 1 ? (
            <>
              <p className="text-sm text-[#475569] leading-relaxed">
                {demoMode
                  ? 'This will reload the fresh 12-member sample board workshop in your local browser sandbox.'
                  : 'This permanently wipes all board members, Exercise 1 submissions, Exercise 2 ideas & upvotes, priority candidates, Exercise 3 votes, all AI syntheses, and the 2027 plan so a fresh meeting starts empty.'}
              </p>
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 min-h-[40px] text-sm font-medium text-[#6B655D] hover:text-[#1C1917]"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2 min-h-[40px] text-sm font-medium bg-[#991B1B] hover:bg-[#7F1D1D] text-white rounded-md"
                >
                  Continue to Final Step
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm text-[#1C1917]">
                Step 2 of 2: Type <span className="font-mono font-semibold">RESET</span> below to
                confirm wiping all session data.
              </p>
              <input
                type="text"
                autoFocus
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                placeholder="Type RESET"
                className="w-full min-h-[44px] px-3 py-2 text-sm font-mono bg-white border border-[#D6D0C4] rounded-md text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#991B1B]"
              />
              {error && (
                <p role="alert" className="text-xs font-medium text-[#991B1B]">
                  {error}
                </p>
              )}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2 min-h-[40px] text-sm font-medium text-[#6B655D] hover:text-[#1C1917]"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={typed.trim() !== 'RESET' || resetting}
                  onClick={handleReset}
                  className="px-4 py-2 min-h-[40px] text-sm font-medium bg-[#991B1B] hover:bg-[#7F1D1D] disabled:opacity-40 text-white rounded-md"
                >
                  {resetting ? 'Resetting…' : 'Wipe & Start Fresh'}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
