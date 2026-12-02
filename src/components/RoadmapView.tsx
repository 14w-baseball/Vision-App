import { useState } from 'react';
import { Copy, Check, Download, RefreshCw, AlertCircle } from 'lucide-react';
import { formatRoadmapMarkdown } from '../shared/constants.ts';
import type { ClientWorkshopState } from '../shared/types.ts';
import type { SynthesisProgressState } from '../hooks/useWorkshop.ts';

interface RoadmapViewProps {
  state: ClientWorkshopState;
  isFacilitator: boolean;
  synthProgress: SynthesisProgressState;
  onRunSynthesis3: () => Promise<{ ok: boolean; error?: string }>;
  onClearSynthError: () => void;
}

export function RoadmapView({
  state,
  isFacilitator,
  synthProgress,
  onRunSynthesis3,
  onClearSynthError,
}: RoadmapViewProps) {
  const [copied, setCopied] = useState(false);
  const roadmap = state.roadmap;
  const isRunning = synthProgress.stage === 3;

  const handleCopyMarkdown = async () => {
    if (!roadmap) return;
    const md = formatRoadmapMarkdown(roadmap);
    try {
      await navigator.clipboard.writeText(md);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback textarea copy
      const el = document.createElement('textarea');
      el.value = md;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleDownloadMarkdown = () => {
    if (!roadmap) return;
    const md = formatRoadmapMarkdown(roadmap);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = '14th-ward-2027-strategic-plan.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-10">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E8F0] pb-6">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-mono tracking-wide text-[#64748B]">
            FACILITATOR ONLY · DRAFT FOR THE BOARD TO REVIEW
          </div>
          <h1 className="font-display text-[22px] sm:text-4xl font-medium text-[#334155]">
            Draft 2027 Plan
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {roadmap && (
            <>
              <button
                type="button"
                onClick={handleCopyMarkdown}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] text-[#334155] text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap"
              >
                {copied ? <Check className="w-4 h-4 text-[#14532D]" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied Markdown' : 'Copy Markdown'}
              </button>
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] bg-white border border-[#CBD5E1] hover:bg-[#F1F5F9] text-[#334155] text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Download .md
              </button>
            </>
          )}
          {isFacilitator && (
            <button
              type="button"
              disabled={isRunning}
              onClick={onRunSynthesis3}
              className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${isRunning ? 'animate-spin' : ''}`} />
              {isRunning ? 'Drafting…' : roadmap ? 'Redraft 2027 Plan' : 'Draft 2027 Plan'}
            </button>
          )}
        </div>
      </header>

      {/* Progress & Error */}
      {isRunning && (
        <div className="p-5 bg-[#F1F5F9] border border-[#CBD5E1] rounded-lg space-y-1.5">
          <div className="text-sm font-semibold text-[#334155]">
            Synthesizing the 2027 Strategic Action Plan…
          </div>
          <p className="text-sm text-[#475569]">{synthProgress.message}</p>
        </div>
      )}

      {synthProgress.error && (
        <div
          role="alert"
          className="p-5 bg-[#FEF2F2] border border-[#FECACA] rounded-lg flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-start gap-2.5 text-sm text-[#DC2626]">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Plan generation failed</p>
              <p className="mt-0.5 text-[#B91C1C]">{synthProgress.error}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClearSynthError}
              className="px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:underline"
            >
              Dismiss
            </button>
            {isFacilitator && (
              <button
                type="button"
                onClick={onRunSynthesis3}
                className="px-3.5 py-2 text-xs font-medium bg-[#DC2626] text-white rounded-md"
              >
                Retry
              </button>
            )}
          </div>
        </div>
      )}

      {!roadmap ? (
        <div className="p-10 bg-white border border-[#E2E8F0] rounded-lg text-center space-y-2.5">
          <h2 className="font-display text-xl text-[#334155]">No plan drafted yet</h2>
          <p className="text-sm text-[#64748B] max-w-lg mx-auto leading-relaxed">
            When the priorities above look right, draft the plan: Vision &amp; Mission check, 3 focus
            areas, quarterly initiatives with owners and success measures, and Keep-doing and
            Stop-doing lists. It takes about a minute.
          </p>
        </div>
      ) : (
        <div className="space-y-12">
          {/* 1. Vision & Mission Alignment */}
          <section className="space-y-4">
            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#334155]">
              01. Vision &amp; Mission Alignment
            </h2>
            <p className="text-base leading-relaxed text-[#334155] max-w-3xl">
              {roadmap.visionMissionAlignment.assessment}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-1">
              <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-2">
                <div className="text-xs font-semibold text-[#14532D]">Recommended Vision</div>
                <p className="font-display text-base leading-relaxed text-[#334155]">
                  “{roadmap.visionMissionAlignment.recommendedVision}”
                </p>
              </div>
              <div className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-2">
                <div className="text-xs font-semibold text-[#14532D]">Recommended Mission</div>
                <p className="font-display text-base leading-relaxed text-[#334155]">
                  “{roadmap.visionMissionAlignment.recommendedMission}”
                </p>
              </div>
            </div>
          </section>

          {/* 2. Focus Areas */}
          <section className="space-y-4">
            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#334155]">
              02. 2027 Focus Areas
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {roadmap.focusAreas.map((area, idx) => (
                <div
                  key={`${area.title}-${idx}`}
                  className="bg-white border border-[#E2E8F0] rounded-lg p-5 space-y-2"
                >
                  <div className="font-mono text-xs tabular-nums text-[#64748B]">
                    Focus Area 0{idx + 1}
                  </div>
                  <h3 className="font-display text-lg font-medium text-[#334155]">{area.title}</h3>
                  <p className="text-sm leading-relaxed text-[#475569]">{area.whyItMatters}</p>
                </div>
              ))}
            </div>
          </section>

          {/* 3. Quarterly Initiatives Table */}
          <section className="space-y-4">
            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#334155]">
              03. 2027 Quarterly Initiatives
            </h2>
            <div className="bg-white border border-[#E2E8F0] rounded-lg overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F1F5F9]/70 text-xs font-semibold text-[#475569]">
                    <th scope="col" className="py-3.5 px-4">Focus Area</th>
                    <th scope="col" className="py-3.5 px-4">Initiative</th>
                    <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Timeline</th>
                    <th scope="col" className="py-3.5 px-4 whitespace-nowrap">Owner</th>
                    <th scope="col" className="py-3.5 px-4">Success Metric</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] text-sm align-top">
                  {roadmap.initiatives.map((item, idx) => (
                    <tr key={idx} className="hover:bg-[#F8FAFC]/80 transition-colors">
                      <td className="py-4 px-4 font-medium text-[#14532D] w-[18%]">
                        {item.focusArea}
                      </td>
                      <td className="py-4 px-4 text-[#334155] leading-relaxed w-[32%]">
                        {item.initiative}
                      </td>
                      <td className="py-4 px-4 font-mono text-xs tabular-nums text-[#475569] whitespace-nowrap">
                        {item.timeline}
                      </td>
                      <td className="py-4 px-4 font-medium text-[#334155] w-[16%]">
                        {item.owner}
                      </td>
                      <td className="py-4 px-4 text-[#475569] leading-relaxed w-[24%]">
                        {item.successMetric}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Keep-Doing List */}
          <section className="space-y-4">
            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#14532D]">
              04. Keep-Doing List (2027)
            </h2>
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-6">
              <ul className="space-y-3 text-sm sm:text-base text-[#334155] leading-relaxed">
                {(roadmap.keepDoingList ?? []).map((item, idx) => (
                  <li key={idx} className="flex items-baseline gap-3">
                    <span className="font-mono text-xs tabular-nums text-[#14532D] shrink-0">
                      0{idx + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* 5. Stop-Doing List */}
          <section className="space-y-4">
            <h2 className="font-display text-xl sm:text-2xl font-medium text-[#DC2626]">
              05. Stop-Doing List (2027)
            </h2>
            <div className="bg-white border border-[#E2E8F0] rounded-lg p-6">
              <ul className="space-y-3 text-sm sm:text-base text-[#334155] leading-relaxed">
                {roadmap.stopDoingList.map((item, idx) => (
                  <li key={idx} className="flex items-baseline gap-3">
                    <span className="font-mono text-xs tabular-nums text-[#DC2626] shrink-0">
                      0{idx + 1}.
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
