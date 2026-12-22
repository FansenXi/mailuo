import {ProjectEditOutcomeError} from '../../project-service';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {OpenProject} from './useOpenProject';

type Inputs =
  Pick<WorkbenchState,
    'drafts' | 'session' | 'dock' | 'live' | 'positions' | 'research' | 'layers' | 'styles' | 'fusion' |
    'creation' | 'selection'
  > &
  Pick<WorkspaceModel, 'history' | 'authoredScene'> &
  {openProject: OpenProject};

export function createProjectBinding({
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
  history: {serviceHost, setHistoryOutcome, historyOutcome, projectService, submitEdit},
  authoredScene: {versionedCanvas},
  openProject: {adoptRemoteProject},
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
