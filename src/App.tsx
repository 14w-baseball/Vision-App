import { useEffect, useRef, useState } from 'react';
import { TopBar } from './components/TopBar.tsx';
import { FacilitatorBar } from './components/FacilitatorBar.tsx';
import { JoinBanner } from './components/JoinBanner.tsx';
import { Exercise1View } from './components/Exercise1View.tsx';
import { IdeasView } from './components/IdeasView.tsx';
import { PrioritiesView } from './components/PrioritiesView.tsx';
import { FacilitatorAuthModal } from './components/FacilitatorAuthModal.tsx';
import { ConfigModal } from './components/ConfigModal.tsx';
import { ResetModal } from './components/ResetModal.tsx';
import { LoadingScreen } from './components/LoadingScreen.tsx';
import { BackupModal, formatBackupTime } from './components/BackupModal.tsx';
import { useWorkshop } from './hooks/useWorkshop.ts';
import type { WorkshopStage } from './shared/types.ts';

export default function App() {
  const [stage, setStage] = useState<WorkshopStage>('welcome');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [configModalOpen, setConfigModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [restoreMsg, setRestoreMsg] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  const workshop = useWorkshop();

  // On first load, members who already joined (saved session) skip Welcome.
  const initialRouteDone = useRef(false);
  useEffect(() => {
    if (workshop.loading || initialRouteDone.current) return;
    initialRouteDone.current = true;
    if (workshop.currentMember) setStage('ex1');
  }, [workshop.loading, workshop.currentMember]);

  // Each page opens at the top, not at the previous page's scroll spot.
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [stage]);

  if (workshop.loading) return <LoadingScreen />;

  const showJoinNotice =
    !workshop.currentMember && !workshop.demoMode && !workshop.projectorMode && !workshop.isFacilitator;

  return (
    <div
      className={`min-h-screen flex flex-col bg-[#F8FAFC] text-[#334155] ${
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
          onOpenBackup={() => setBackupOpen(true)}
          storagePersistent={workshop.state.storage.persistent}
        />
      )}

      {/* The server came back empty (e.g. a restart wiped its disk) but this browser has the workshop. */}
      {workshop.isFacilitator &&
        !workshop.demoMode &&
        !workshop.projectorMode &&
        workshop.state.storage.empty &&
        workshop.localBackup &&
        (workshop.localBackup.members > 0 || workshop.localBackup.cards > 0) && (
          <div className="bg-[#FFFBEB] border-b border-[#FDE68A]">
            <div className="max-w-[75rem] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-[#92400E]">
              <span>
                <strong>The server came back empty</strong> (probably a restart). This browser has a backup from{' '}
                {formatBackupTime(workshop.localBackup.savedAt)}: {workshop.localBackup.members} members,{' '}
                {workshop.localBackup.cards} cards.
                {restoreMsg && <span className="block text-[#DC2626]">{restoreMsg}</span>}
              </span>
              <button
                type="button"
                disabled={restoring}
                onClick={async () => {
                  setRestoring(true);
                  setRestoreMsg(null);
                  const res = await workshop.restoreBackup(workshop.localBackup!.snapshot);
                  setRestoring(false);
                  if (!res.ok) setRestoreMsg(res.error ?? 'Could not restore.');
                }}
                className="px-4 py-2 min-h-[40px] bg-[#14532D] hover:bg-[#166534] disabled:opacity-50 text-white text-sm font-medium rounded-md"
              >
                {restoring ? 'Restoring…' : 'Restore everything'}
              </button>
            </div>
          </div>
        )}

      {stage === 'welcome' ? (
        <div className="flex-1">
          <JoinBanner
            currentMember={workshop.currentMember}
            isFacilitator={workshop.isFacilitator}
            demoMode={workshop.demoMode}
            projectorMode={workshop.projectorMode}
            onJoin={workshop.joinWorkshop}
            onJoined={() => setStage('ex1')}
            onOpenFacilitatorAuth={() => setAuthModalOpen(true)}
          />
        </div>
      ) : (
        <main className="flex-1 max-w-[75rem] w-full mx-auto px-4 sm:px-6 py-4 sm:py-5">
          {showJoinNotice && (
            <div className="mb-4 p-4 bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg text-sm text-[#475569] flex flex-wrap items-center justify-between gap-3">
              <span>You haven't joined the session yet.</span>
              <button
                type="button"
                onClick={() => setStage('welcome')}
                className="px-3 py-2 min-h-[40px] text-xs font-medium text-white bg-[#14532D] hover:bg-[#166534] rounded-md whitespace-nowrap"
              >
                Go to Visioning to join
              </button>
            </div>
          )}
          {stage === 'ex1' ? (
            <Exercise1View
              state={workshop.state}
              currentMember={workshop.currentMember}
              isFacilitator={workshop.isFacilitator}
              projectorMode={workshop.projectorMode}
              onSubmitWords={workshop.submitExercise1}
              onGoToExercise2={() => setStage('ideas')}
            />
          ) : stage === 'ideas' ? (
            <IdeasView
              state={workshop.state}
              currentMember={workshop.currentMember}
              isFacilitator={workshop.isFacilitator}
              projectorMode={workshop.projectorMode}
              onSaveCard={workshop.saveCard}
              onRemoveCard={workshop.removeCard}
              onSetDone={workshop.setPostDone}
              onSubmitVote={workshop.submitRtbVote}
              onSetPhase={workshop.setRtbPhase}
              onGoToPriorities={() => setStage('priorities')}
            />
          ) : (
            <PrioritiesView
              state={workshop.state}
              isFacilitator={workshop.isFacilitator}
              synthProgress={workshop.synthProgress}
              onPriorityAction={workshop.priorityAction}
              onRunSynthesis3={() => workshop.triggerSynthesis(3)}
              onClearSynthError={workshop.clearSynthError}
              onGoToIdeas={() => setStage('ideas')}
            />
          )}
        </main>
      )}

      {/* Footer only on Ward Up!; removed from Ideas and Priorities. */}
      {stage === 'ex1' && (
        <footer className="hidden sm:block border-t border-[#E2E8F0] py-3 px-4 sm:px-6 text-xs text-[#64748B]">
          <div className="max-w-[75rem] mx-auto flex flex-wrap items-center justify-between gap-3">
            <span>14th Ward Youth Baseball Association · Board Visioning &amp; Strategy Workshop</span>
            <span>T-Ball through Super Colt · Volunteer-Run Community Baseball</span>
          </div>
        </footer>
      )}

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

      <BackupModal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        persistent={workshop.state.storage.persistent}
        cloud={workshop.state.storage.cloud}
        localBackup={workshop.localBackup}
        onDownload={workshop.downloadBackup}
        onRestore={workshop.restoreBackup}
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
