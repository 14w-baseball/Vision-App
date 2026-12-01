import { useState } from 'react';
import { TopBar } from './components/TopBar.tsx';
import { FacilitatorBar } from './components/FacilitatorBar.tsx';
import { JoinBanner } from './components/JoinBanner.tsx';
import { Exercise1View } from './components/Exercise1View.tsx';
import { Exercise2View } from './components/Exercise2View.tsx';
import { Exercise3View } from './components/Exercise3View.tsx';
import { RoadmapView } from './components/RoadmapView.tsx';
import { FacilitatorAuthModal } from './components/FacilitatorAuthModal.tsx';
import { ConfigModal } from './components/ConfigModal.tsx';
import { ResetModal } from './components/ResetModal.tsx';
import { useWorkshop } from './hooks/useWorkshop.ts';
import type { WorkshopStage } from './shared/types.ts';

export default function App() {
  const [stage, setStage] = useState<WorkshopStage>('ex1');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const workshop = useWorkshop();

  return (
    <div
      className={`min-h-screen flex flex-col bg-[#FBF9F5] text-[#1C1917] ${
        workshop.projectorMode ? 'projector-scale' : ''
      }`}
    >
      <TopBar
        stage={stage}
        onSelectStage={setStage}
        currentMember={workshop.currentMember}
        isFacilitator={workshop.isFacilitator}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      {workshop.isFacilitator && (
        <FacilitatorBar
          projectorMode={workshop.projectorMode}
          onToggleProjector={() => workshop.setProjectorMode((v) => !v)}
          demoMode={workshop.demoMode}
          onToggleDemo={workshop.toggleDemoMode}
          onOpenConfig={() => setConfigModalOpen(true)}
          onOpenReset={() => setResetModalOpen(true)}
          onLockFacilitator={workshop.logoutFacilitator}
          memberCount={workshop.state.memberCount}
          submittedEx1Count={workshop.state.submittedEx1Count}
        />
      )}

      {!workshop.loading && (
        <JoinBanner
          config={workshop.state.config}
          currentMember={workshop.currentMember}
          isFacilitator={workshop.isFacilitator}
          demoMode={workshop.demoMode}
          projectorMode={workshop.projectorMode}
          memberCount={workshop.state.memberCount}
          onJoin={workshop.joinWorkshop}
          onOpenFacilitatorAuth={() => setAuthModalOpen(true)}
        />
      )}

      <main className="flex-1 max-w-[1200px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {workshop.loading ? (
          <div className="space-y-4 py-8">
            <div className="h-8 w-64 bg-[#E2DDD3]/60 rounded animate-pulse" />
            <div className="h-40 w-full bg-white border border-[#E2DDD3] rounded-lg animate-pulse" />
          </div>
        ) : stage === 'ex1' ? (
          <Exercise1View
            state={workshop.state}
            currentMember={workshop.currentMember}
            isFacilitator={workshop.isFacilitator}
            projectorMode={workshop.projectorMode}
            synthProgress={workshop.synthProgress}
            onSubmitWords={workshop.submitExercise1}
            onRunSynthesis1={() => workshop.triggerSynthesis(1)}
            onClearSynthError={workshop.clearSynthError}
            onGoToExercise2={() => setStage('ex2')}
          />
        ) : stage === 'ex2' ? (
          <Exercise2View
            state={workshop.state}
            currentMember={workshop.currentMember}
            isFacilitator={workshop.isFacilitator}
            projectorMode={workshop.projectorMode}
            synthProgress={workshop.synthProgress}
            onAddIdea={workshop.addIdea}
            onToggleVote={workshop.toggleIdeaVote}
            onDeleteIdea={workshop.removeIdea}
            onRunSynthesis2={() => workshop.triggerSynthesis(2)}
            onClearSynthError={workshop.clearSynthError}
            onGoToExercise3={() => setStage('ex3')}
          />
        ) : stage === 'ex3' ? (
          <Exercise3View
            state={workshop.state}
            currentMember={workshop.currentMember}
            isFacilitator={workshop.isFacilitator}
            projectorMode={workshop.projectorMode}
            synthProgress={workshop.synthProgress}
            onSubmitVote={workshop.submitPriorityVote}
            onAddCustomPriority={workshop.addCustomPriority}
            onRunSynthesis3={() => workshop.triggerSynthesis(3)}
            onClearSynthError={workshop.clearSynthError}
            onGoToPlan={() => setStage('plan')}
          />
        ) : (
          <RoadmapView
            state={workshop.state}
            isFacilitator={workshop.isFacilitator}
            synthProgress={workshop.synthProgress}
            onRunSynthesis3={() => workshop.triggerSynthesis(3)}
            onClearSynthError={workshop.clearSynthError}
          />
        )}
      </main>

      <footer className="border-t border-[#E2DDD3] py-6 px-4 sm:px-6 text-xs text-[#6B655D]">
        <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <span>14th Ward Youth Baseball Association · Board Visioning &amp; Strategy Workshop</span>
          <span>T-Ball through Super Colt · Volunteer-Run Community Baseball</span>
        </div>
      </footer>

      <FacilitatorAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        authStatus={workshop.state.authStatus}
        isFacilitator={workshop.isFacilitator}
        currentMember={workshop.currentMember}
        onClaim={workshop.claimFacilitator}
        onLogin={workshop.loginFacilitator}
        onLogout={workshop.logoutFacilitator}
      />

      <ConfigModal
        open={configModalOpen}
        onClose={() => setConfigModalOpen(false)}
        config={workshop.state.config}
        onSave={workshop.updateConfig}
      />

      <ResetModal
        open={resetModalOpen}
        demoMode={workshop.demoMode}
        onClose={() => setResetModalOpen(false)}
        onConfirmReset={workshop.resetLiveSession}
      />
    </div>
  );
}
