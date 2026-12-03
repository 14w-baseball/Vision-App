import { useRef, useState } from 'react';
import { X, Download, Upload } from 'lucide-react';
import type { LocalBackup } from '../hooks/useWorkshop.ts';

interface BackupModalProps {
  open: boolean;
  onClose: () => void;
  persistent: boolean;
  cloud?: { enabled: boolean; lastSavedAt: string | null; lastError: string | null; restoredAt: string | null } | null;
  localBackup: LocalBackup | null;
  onDownload: () => Promise<{ ok: boolean; error?: string }>;
  onRestore: (snapshot: unknown) => Promise<{ ok: boolean; error?: string }>;
}

export const formatBackupTime = (iso: string) =>
  new Date(iso).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });

export function BackupModal({ open, onClose, persistent, cloud, localBackup, onDownload, onRestore }: BackupModalProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<{ snapshot: unknown; label: string } | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const pickFile = async (file: File) => {
    setMessage(null);
    try {
      const snapshot = JSON.parse(await file.text()) as { exportedAt?: string };
      setPending({
        snapshot,
        label: snapshot.exportedAt ? `the backup from ${formatBackupTime(snapshot.exportedAt)}` : 'this backup',
      });
    } catch {
      setMessage({ ok: false, text: 'That file is not a workshop backup.' });
    }
  };

  const restore = async () => {
    if (!pending) return;
    setBusy(true);
    const res = await onRestore(pending.snapshot);
    setBusy(false);
    setPending(null);
    setMessage(res.ok ? { ok: true, text: 'Restored. Everyone’s screens will catch up in a moment.' } : { ok: false, text: res.error ?? 'Could not restore.' });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0F172A]/50" role="dialog" aria-label="Backup">
      <div className="w-full max-w-md bg-white rounded-lg border border-[#E2E8F0] p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h2 className="text-lg text-[#334155]">Backup</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1 text-[#64748B] hover:text-[#334155]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className={`p-3 rounded-md text-sm ${persistent ? 'bg-[#ECFDF5] text-[#14532D]' : 'bg-[#FFFBEB] text-[#92400E]'}`}>
          {cloud?.enabled && !cloud.lastError
            ? `Cloud backup is on. Every change is saved to Google Cloud Storage${
                cloud.lastSavedAt ? ` (last saved ${formatBackupTime(cloud.lastSavedAt)})` : ''
              } and comes back on its own after a restart or republish.`
            : cloud?.enabled && cloud.lastError
              ? `Cloud backup is set up but not working: ${cloud.lastError} Until it's fixed, this browser's backup is your safety net.`
              : persistent
                ? 'The server saves the workshop on permanent storage.'
                : 'The server is not on permanent storage, so a server restart can wipe the workshop. This browser keeps a backup automatically. Keep using it as the facilitator screen.'}
          {cloud?.restoredAt && (
            <span className="block mt-1">Restored from the cloud backup at {formatBackupTime(cloud.restoredAt)}.</span>
          )}
        </div>

        <p className="text-sm text-[#475569]">
          {localBackup
            ? `Backup in this browser: ${formatBackupTime(localBackup.savedAt)} · ${localBackup.members} members · ${localBackup.cards} cards. It updates a few seconds after every change.`
            : 'No backup in this browser yet. One is saved automatically as soon as someone joins.'}
        </p>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={async () => {
              const res = await onDownload();
              if (!res.ok) setMessage({ ok: false, text: res.error ?? 'Could not download.' });
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-sm font-medium bg-[#14532D] hover:bg-[#166534] text-white rounded-md"
          >
            <Download className="w-4 h-4" /> Download backup file
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-sm font-medium bg-white border border-[#CBD5E1] text-[#334155] rounded-md hover:bg-[#F1F5F9]"
          >
            <Upload className="w-4 h-4" /> Restore from file…
          </button>
          {localBackup && (
            <button
              type="button"
              onClick={() => setPending({ snapshot: localBackup.snapshot, label: `this browser’s backup from ${formatBackupTime(localBackup.savedAt)}` })}
              className="px-3.5 py-2 min-h-[40px] text-sm font-medium bg-white border border-[#CBD5E1] text-[#334155] rounded-md hover:bg-[#F1F5F9]"
            >
              Restore this browser’s backup
            </button>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void pickFile(f);
              e.target.value = '';
            }}
          />
        </div>

        {pending && (
          <div className="p-3 rounded-md border border-[#FECACA] bg-[#FEF2F2] space-y-2" role="alertdialog">
            <p className="text-sm text-[#991B1B]">
              Replace everything on the server with {pending.label}? Anything added since then is lost.
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setPending(null)} className="px-3 py-1.5 text-sm border border-[#CBD5E1] rounded-md bg-white">
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={restore}
                className="px-3 py-1.5 text-sm font-medium text-white bg-[#DC2626] rounded-md disabled:opacity-50"
              >
                {busy ? 'Restoring…' : 'Yes, restore'}
              </button>
            </div>
          </div>
        )}

        {message && (
          <p role="status" className={`text-sm ${message.ok ? 'text-[#14532D]' : 'text-[#DC2626]'}`}>
            {message.text}
          </p>
        )}
      </div>
    </div>
  );
}
