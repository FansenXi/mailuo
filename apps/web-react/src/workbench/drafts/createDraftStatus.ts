import type {WorkbenchState} from '../useWorkbenchState';

type Inputs =
  Pick<WorkbenchState,
    'drafts' | 'positions' | 'layers' | 'styles' | 'research' | 'live' | 'fusion' | 'dock' | 'creation'
  >;

export function createDraftStatus({
  drafts: {editorDraftDirty},
  positions: {positionHistoryDraft},
  layers: {layerHistoryDraft, layerOtherHistoryDraft, layerPositionOtherDraft, layerUntrackedDraft},
  styles: {edgeHistoryDraft, nodeHistoryDraft},
  research: {contextHistoryDraft},
  live: {recoveredLiveDraft, hasBatchPositionDraft},
  fusion: {fusionDraftDirty},
  dock: {editors},
  creation: {canvasCreateDraft},
}: Inputs){
  const historyDraftBlocked=editorDraftDirty||positionHistoryDraft||layerHistoryDraft||edgeHistoryDraft||nodeHistoryDraft||contextHistoryDraft;
  const selectionDraftBlocked=historyDraftBlocked||recoveredLiveDraft||hasBatchPositionDraft||fusionDraftDirty;
  const pendingProjectDraft=editors.dirty||selectionDraftBlocked||layerOtherHistoryDraft||layerPositionOtherDraft||layerUntrackedDraft||!!canvasCreateDraft;
  const exitDraft=editors.dirty||editorDraftDirty||recoveredLiveDraft||positionHistoryDraft||contextHistoryDraft||hasBatchPositionDraft||fusionDraftDirty;

  return {historyDraftBlocked, selectionDraftBlocked, pendingProjectDraft, exitDraft};
}

export type DraftStatus = ReturnType<typeof createDraftStatus>;
