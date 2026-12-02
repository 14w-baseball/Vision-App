import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { DEFAULT_CONFIG } from '../shared/constants.ts';
import type { PillarConfig, SessionConfig } from '../shared/types.ts';

interface ConfigModalProps {
  open: boolean;
  onClose: () => void;
  config: SessionConfig;
  onSave: (config: SessionConfig) => Promise<{ ok: boolean; error?: string }>;
}

export function ConfigModal({ open, onClose, config, onSave }: ConfigModalProps) {
  const [vision, setVision] = useState(config.vision);
  const [mission, setMission] = useState(config.mission);
  const [pillars, setPillars] = useState<PillarConfig[]>(config.pillars);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setVision(config.vision);
      setMission(config.mission);
      setPillars(config.pillars.map((p) => ({ ...p })));
      setError(null);
    }
  }, [open, config]);

  if (!open) return null;

  const updatePillar = (idx: number, field: keyof PillarConfig, val: string) => {
    setPillars((prev) => prev.map((p, i) => (i === idx ? { ...p, [field]: val } : p)));
  };

  const addPillar = () => {
    if (pillars.length >= 10) return;
    setPillars((prev) => [
      ...prev,
      { name: '', source: 'Vision & Mission', hint: '' },
    ]);
  };

  const removePillar = (idx: number) => {
    if (pillars.length <= 1) return;
    setPillars((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const res = await onSave({
      vision: vision.trim(),
      mission: mission.trim(),
      pillars: pillars.map((p) => ({
        name: p.name.trim(),
        source: p.source.trim() || 'Vision & Mission',
        hint: p.hint.trim(),
      })),
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not save settings.');
      return;
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#334155]/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="config-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg shadow-xl overflow-hidden">
        <div className="px-6 py-4 bg-white border-b border-[#E2E8F0] flex items-center justify-between">
          <h2 id="config-modal-title" className="font-display text-lg font-medium text-[#334155]">
            Edit Vision, Mission &amp; Pillars
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-[#64748B] hover:text-[#334155] rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-4 space-y-4">
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                League Vision
              </label>
              <textarea
                rows={2}
                required
                value={vision}
                onChange={(e) => setVision(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#14532D]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#475569] mb-1">
                League Mission
              </label>
              <textarea
                rows={2}
                required
                value={mission}
                onChange={(e) => setMission(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-[#CBD5E1] rounded-md text-[#334155] focus:outline-none focus:ring-2 focus:ring-[#14532D]"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#334155]">
                Workshop Pillars ({pillars.length})
              </h3>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setVision(DEFAULT_CONFIG.vision);
                    setMission(DEFAULT_CONFIG.mission);
                    setPillars(DEFAULT_CONFIG.pillars.map((p) => ({ ...p })));
                  }}
                  className="text-xs font-medium text-[#64748B] hover:text-[#334155] underline underline-offset-4"
                >
                  Restore 14th Ward defaults
                </button>
                <button
                  type="button"
                  onClick={addPillar}
                  disabled={pillars.length >= 10}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-white border border-[#CBD5E1] rounded-md text-[#334155] hover:bg-[#F1F5F9] disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Pillar
                </button>
              </div>
            </div>

            <div className="space-y-3">
              {pillars.map((p, idx) => (
                <div
                  key={idx}
                  className="p-4 bg-white border border-[#E2E8F0] rounded-md grid grid-cols-1 sm:grid-cols-12 gap-3 items-start"
                >
                  <div className="sm:col-span-5">
                    <label className="block text-xs text-[#64748B] mb-1">
                      Pillar {idx + 1} Name
                    </label>
                    <input
                      type="text"
                      required
                      value={p.name}
                      onChange={(e) => updatePillar(idx, 'name', e.target.value)}
                      className="w-full px-2.5 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded text-[#334155]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs text-[#64748B] mb-1">Source</label>
                    <input
                      type="text"
                      value={p.source}
                      onChange={(e) => updatePillar(idx, 'source', e.target.value)}
                      className="w-full px-2.5 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded text-[#334155]"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs text-[#64748B] mb-1">Member Hint</label>
                    <input
                      type="text"
                      value={p.hint}
                      onChange={(e) => updatePillar(idx, 'hint', e.target.value)}
                      className="w-full px-2.5 py-2 text-sm bg-[#F8FAFC] border border-[#CBD5E1] rounded text-[#334155]"
                    />
                  </div>
                  <div className="sm:col-span-1 flex sm:justify-end sm:pt-4">
                    <button
                      type="button"
                      onClick={() => removePillar(idx)}
                      disabled={pillars.length <= 1}
                      aria-label={`Remove pillar ${idx + 1}`}
                      className="p-2 text-[#64748B] hover:text-[#DC2626] disabled:opacity-30 rounded"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-[#DC2626]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E2E8F0]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 min-h-[40px] text-sm font-medium text-[#64748B] hover:text-[#334155]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 min-h-[40px] text-sm font-medium bg-[#14532D] hover:bg-[#166534] text-white rounded-md disabled:opacity-60"
            >
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
