import {ProjectEditOutcomeError} from '../../project-service';
import type {History} from './useHistory';
import type {Drafts} from '../drafts/useDraftsState';
import type {Session} from './useSessionState';
import type {Dock} from '../panels/useDockState';
import type {Live} from '../drafts/useLiveState';
import type {Positions} from '../canvas/usePositionsState';
import type {Research} from '../context/useResearchState';
import type {Layers} from '../layers/useLayersState';
import type {Styles} from '../layers/useStylesState';
import type {Fusion} from '../records/useFusionState';
import type {Creation} from '../canvas/useCreationState';
import type {Selection} from '../canvas/useSelectionState';
import type {OpenProject} from './useOpenProject';
import type {AuthoredScene} from '../canvas/useAuthoredScene';

type Inputs = {
  history: History; drafts: Drafts; session: Session; dock: Dock; live: Live; positions: Positions;
  research: Research; layers: Layers; styles: Styles; fusion: Fusion; creation: Creation; selection: Selection;
  openProject: OpenProject; authoredScene: AuthoredScene;
};

export function createProjectBinding({
  history: {serviceHost, setHistoryOutcome, historyOutcome, projectService, submitEdit},
  drafts: {draftClock, editorDraftDirty},
  session: {
    workspaceCacheKey, projectSessionId, projectReadOnly, currentSession, ws, latestWorkspace, draftSession
  },
  dock: {editors},
  live: {recoveredLiveDraft, hasBatchPositionDraft, livePending, livePendingRef, liveInputs},
  positions: {positionHistoryDraft},
  research: {contextHistoryDraft},
  layers: {layerHistoryDraft, layerOtherHistoryDraft, layerPositionOtherDraft, layerUntrackedDraft},
  styles: {edgeHistoryDraft, nodeHistoryDraft},
  fusion: {fusionDraftDirty},
  creation: {canvasCreateDraft},
  selection: {canvasSelectionRef},
  openProject: {adoptRemoteProject},
  authoredScene: {versionedCanvas},
}: Inputs){
  serviceHost.current={draftRevision:draftClock.current,cacheKey:workspaceCacheKey,
    sessionId:projectSessionId,pendingDraft:editors.dirty||editorDraftDirty||recoveredLiveDraft||positionHistoryDraft||contextHistoryDraft||hasBatchPositionDraft||layerHistoryDraft||layerOtherHistoryDraft||layerPositionOtherDraft||layerUntrackedDraft||edgeHistoryDraft||nodeHistoryDraft||fusionDraftDirty||!!canvasCreateDraft,readOnly:projectReadOnly,
    selectionKey:()=>JSON.stringify(canvasSelectionRef.current),
    adoptRemote:(client,snapshot,name,expected)=>adoptRemoteProject(client,snapshot,name,'open-file',expected),
    outcome:outcome=>setHistoryOutcome({session:currentSession(),message:new ProjectEditOutcomeError(outcome).message})};
  serviceHost.current.editArrangement=versionedCanvas.editArrangement;
  // Only offer history once the rendered workspace has adopted the complete
  // queue. A failed or composing input must not undo a different property.
  const styleHistoryReady=!livePending&&!serviceHost.current.pendingDraft&&!historyOutcome;
  async function applyStyleHistory(direction:'undo'|'redo'){
    if(!ws||!styleHistoryReady)throw Error('请先处理当前输入。');
    const choice=projectService.choice();
    const stillReady=()=>latestWorkspace.current===ws&&!livePendingRef.current&&
      !liveInputs.pending(draftSession).length&&projectService.choiceCurrent(choice,true);
    await submitEdit(ws,{action:{kind:direction},canCommit:stillReady});
  }

  return {styleHistoryReady, applyStyleHistory};
}

export type ProjectBinding = ReturnType<typeof createProjectBinding>;
