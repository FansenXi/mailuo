import type {History} from './useHistory';
import type {Layers} from '../layers/useLayersState';
import type {Session} from './useSessionState';
import type {Live} from '../drafts/useLiveState';
import type {Drafts} from '../drafts/useDraftsState';
import type {Positions} from '../canvas/usePositionsState';
import type {Styles} from '../layers/useStylesState';
import type {Research} from '../context/useResearchState';
import type {Feedback} from './useFeedbackState';
import type {ViewEntry} from '../navigation/createViewEntry';
import type {ReadingRoutesModel} from '../reading/useReadingRoutesModel';
import type {Reader} from '../reading/useReaderState';
import type {ReadingSelection} from '../reading/useReadingSelection';
import type {Views} from '../layers/useViews';
import type {ReadingPlan} from '../reading/useReadingPlan';
import type {Relations} from '../relations/useRelationsState';
import type {Creation} from '../canvas/useCreationState';
import type {Files} from './useFilesState';
import type {Clipboard} from '../canvas/useClipboardState';
import type {Fusion} from '../records/useFusionState';
import type {SearchForm} from '../search/useSearchFormState';
import type {Tools} from '../canvas/useTools';
import type {Dock} from '../panels/useDockState';

type Inputs = {
  history: History; layers: Layers; session: Session; live: Live; drafts: Drafts; positions: Positions;
  styles: Styles; research: Research; feedback: Feedback; viewEntry: ViewEntry;
  readingRoutesModel: ReadingRoutesModel; reader: Reader; readingSelection: ReadingSelection; views: Views;
  readingPlan: ReadingPlan; relations: Relations; creation: Creation; files: Files; clipboard: Clipboard;
  fusion: Fusion; searchForm: SearchForm; tools: Tools; dock: Dock;
};

export function createAvailability({
  history: {historyOutcome, writingWorkspace, submitEdit, historyDraftBlocked},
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
  viewEntry: {enterEditorView},
  readingRoutesModel: {showLayerReturn, canTravelLayer},
  reader: {previewReading},
  readingSelection: {singleReader},
  views: {authoredConfig, viewScopeId},
  readingPlan: {readingSelectedDisplay},
  relations: {savingRelation},
  creation: {canvasCreateDraft, recordCreationLayer},
  files: {projectPreparing},
  clipboard: {copyPanelOpen, cutPanelOpen},
  fusion: {fusionSelection, fusionDraftDirty},
  searchForm: {reveal},
  tools: {canvasLinkMode},
  dock: {editors},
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
