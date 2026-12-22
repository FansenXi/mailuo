import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';

type Inputs =
  Pick<WorkbenchState,
    'layers' | 'session' | 'live' | 'drafts' | 'positions' | 'styles' | 'research' | 'feedback' | 'reader' |
    'relations' | 'creation' | 'files' | 'clipboard' | 'fusion' | 'searchForm' | 'dock'
  > &
  Pick<WorkspaceModel, 'history' | 'travel' | 'readingSelection' | 'views' | 'readingPlan' | 'tools'> &
  Pick<EditOperations, 'viewEntry'>;

export function createAvailability({
  layers: {layerWorkspaceMode, layerHistoryDraft, layerEditorOpen, layerActivity},
  session: {draftSession, latestWorkspace, currentSession, projectReadOnly, ws},
  live: {
    liveQueue, recoveredLiveDraft, hasBatchPositionDraft, livePendingRef, invalidRecordValues,
    invalidRelationValues, invalidSourceValues, invalidPositionValues, invalidLayerNames
  },
  drafts: {editorDraftDirty},
  positions: {positionHistoryDraft},
  styles: {edgeHistoryDraft, nodeHistoryDraft, stylePanelOpen, nodeStyleOpen},
  research: {contextHistoryDraft, restoreWriting, contextRestoreDraftGuard},
  feedback: {setNotice},
  reader: {previewReading},
  relations: {savingRelation},
  creation: {canvasCreateDraft, recordCreationLayer},
  files: {projectPreparing},
  clipboard: {copyPanelOpen, cutPanelOpen},
  fusion: {fusionSelection, fusionDraftDirty},
  searchForm: {reveal},
  dock: {editors},
  history: {historyOutcome, writingWorkspace, submitEdit, historyDraftBlocked},
  travel: {showLayerReturn, canTravelLayer},
  readingSelection: {singleReader},
  views: {authoredConfig, viewScopeId},
  readingPlan: {readingSelectedDisplay},
  tools: {canvasLinkMode},
  viewEntry: {enterEditorView},
}: Inputs){
  async function updateUndo(direction:'undo'|'redo'){
    if(historyOutcome||layerWorkspaceMode==='preview')return;
    const session=draftSession;await liveQueue.current;
    const current=latestWorkspace.current;
    if(!current||session!==currentSession()||projectReadOnly||writingWorkspace.current)return;
    if(editorDraftDirty||positionHistoryDraft||layerHistoryDraft||edgeHistoryDraft||nodeHistoryDraft||contextHistoryDraft){setNotice('请先保存或放弃编辑草稿');return;}
    try{
      await submitEdit(current,{action:{kind:direction}});
      const updated=latestWorkspace.current;
      if(updated&&updated.view.id!==current.view.id)enterEditorView(updated);
    }catch(error){
      setNotice(`无法${direction==='undo'?'撤销':'重做'}：${error instanceof Error?error.message:String(error)}`);
    }
  }
  const canReturn=showLayerReturn&&canTravelLayer(previewReading?'reading-selection':undefined);
  const previewTools=singleReader&&!!authoredConfig&&!!readingSelectedDisplay&&layerWorkspaceMode==='preview'&&canTravelLayer();
  const canExitTemporary=layerWorkspaceMode==='edit'&&!restoreWriting&&!savingRelation&&canTravelLayer('relation');
  const writerToolsDisabled=restoreWriting||!!canvasCreateDraft||!ws||projectReadOnly||projectPreparing||
    layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||cutPanelOpen||!!fusionSelection||!!reveal||!!historyOutcome||canvasLinkMode;
  const layerToolsDisabled=writerToolsDisabled||layerWorkspaceMode==='preview';
  const recordLayerId=recordCreationLayer?.scope===viewScopeId?recordCreationLayer?.id:undefined;
  const explicitRecordLayer=recordLayerId?authoredConfig?.layers.find(layer=>layer.id===recordLayerId):undefined;
  const canRefreshSession=!editors.windows.length&&!historyDraftBlocked&&!recoveredLiveDraft&&!hasBatchPositionDraft&&!fusionDraftDirty&&
    !canvasCreateDraft&&!stylePanelOpen&&!nodeStyleOpen&&!copyPanelOpen&&!projectPreparing;
  contextRestoreDraftGuard.current=editorDraftDirty||positionHistoryDraft||layerHistoryDraft||edgeHistoryDraft||nodeHistoryDraft||contextHistoryDraft||
    hasBatchPositionDraft||!!canvasCreateDraft||projectPreparing;
  const hasContextRestoreDraft=(session:string)=>{
    if(layerActivity.pending()||contextRestoreDraftGuard.current||livePendingRef.current>0)return true;
    return [invalidRecordValues,invalidRelationValues,invalidSourceValues,invalidPositionValues,invalidLayerNames].some(map=>
      [...map.keys()].some(key=>{try{return JSON.parse(key)[0]===session;}catch{return true;}}));
  };

  return {
    updateUndo, canReturn, previewTools, canExitTemporary, writerToolsDisabled, layerToolsDisabled,
    recordLayerId, explicitRecordLayer, canRefreshSession, hasContextRestoreDraft
  };
}

export type Availability = ReturnType<typeof createAvailability>;
