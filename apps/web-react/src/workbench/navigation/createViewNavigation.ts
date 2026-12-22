import type {AuthoredViewNodeDisplay} from '../../../../../packages/core-model/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {selectWorkspaceView, type Workspace} from '../../workspace';
import {type ViewCollectionOperation} from '../../../../../packages/workspace-commands/src/view-collection.js';
import {type EditorDraftOwner} from '../../editor-draft-coordinator';
import {type ReadingSearchTarget} from '../../search-displays';
import {readAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {nodeDisplayRenderId, type ReadingScope} from '../../preview-reading';
import {workspaceViewScope} from '../project/view-scope';
import type {Views} from '../layers/useViews';
import type {Session} from '../project/useSessionState';
import type {Reader} from '../reading/useReaderState';
import type {Catalog} from '../project/useCatalogState';
import type {ReadingPlan} from '../reading/useReadingPlan';
import type {Viewport} from '../canvas/useViewportState';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {ReadingRoutesModel} from '../reading/useReadingRoutesModel';
import type {Layers} from '../layers/useLayersState';
import type {Visits} from '../reading/createVisits';
import type {Selection} from '../canvas/useSelectionState';
import type {SearchForm} from '../search/useSearchFormState';
import type {Dock} from '../panels/useDockState';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {Deletion} from '../canvas/useDeletionState';
import type {ReadingSelection} from '../reading/useReadingSelection';
import type {Research} from '../context/useResearchState';
import type {Feedback} from '../project/useFeedbackState';
import type {Transitions} from './useTransitionsState';
import type {Live} from '../drafts/useLiveState';
import type {History} from '../project/useHistory';
import type {Tools} from '../canvas/useTools';
import type {Drafts} from '../drafts/useDraftsState';
import type {Positions} from '../canvas/usePositionsState';
import type {PositionInput} from '../canvas/createPositionInput';
import type {PositionScope} from '../canvas/usePositionScope';
import type {Records} from '../records/useRecordsState';
import type {ModeSwitch} from './createModeSwitch';
import type {ViewEntry} from './createViewEntry';

type Inputs = {
  views: Views; session: Session; reader: Reader; catalog: Catalog; readingPlan: ReadingPlan;
  viewport: Viewport; authoredScene: AuthoredScene; readingRoutesModel: ReadingRoutesModel; layers: Layers;
  visits: Visits; selection: Selection; searchForm: SearchForm; dock: Dock; lineSelection: LineSelection;
  deletion: Deletion; readingSelection: ReadingSelection; research: Research; feedback: Feedback;
  transitions: Transitions; live: Live; history: History; tools: Tools; drafts: Drafts; positions: Positions;
  positionInput: PositionInput; positionScope: PositionScope; records: Records; modeSwitch: ModeSwitch;
  viewEntry: ViewEntry;
};

export function createViewNavigation({
  views: {readerViews, authoredConfig, viewScopeId},
  session: {
    ws, workspaceCacheKey, projectSessionId, setWorkspace, currentSession, draftSession, latestWorkspace
  },
  reader: {previewReading, setExpandedSummary, setPick, setPreviewReading, showReadingDock},
  catalog: {snapshot},
  readingPlan: {previewReadingPlan, readingSelectedDisplay},
  viewport: {spatialControls, spatialReady},
  authoredScene: {spatialProjectionPending},
  readingRoutesModel: {canTravelLayer},
  layers: {
    pendingLayerFocus, pendingLayerReturn, pendingAuthoringLayerFocus, setAuthoringLayerId, setEditingReveal,
    setRouteReveal, setFocusContextRenderIds, layerWorkspaceMode
  },
  visits: {visitFrame, rememberVisit},
  selection: {canvasSelectionScope, replaceSelection, selectedRecordRef, canvasSelectionRef},
  searchForm: {setSearch, setSearchPicked},
  dock: {setDockTab},
  lineSelection: {clearRelationSelection},
  deletion: {setDeletePrompt},
  readingSelection: {inspection},
  research: {
    restoringContext, contextRestoreTarget, setQueuedRestoreChoice, queuedRestoreChoice,
    contextContentDirtyRef, contextDraftTarget, contextId, contextHistoryDraft, contextDraftDirtyRef
  },
  feedback: {setNotice},
  transitions: {transitionIntent, changeWorkspaceViewRef, modeRef, mode, setMode},
  live: {livePendingRef, liveQueue, liveInputs},
  history: {writingWorkspace, submitEdit},
  tools: {referenceActivity},
  drafts: {editorDraftDirtyRef, draftClock, requestDraftAction},
  positions: {positionHistoryDraft, setPositionHistoryDraft},
  positionInput: {hasActiveCoordinateInput},
  positionScope: {positionOwner},
  records: {recordDraftTarget, recordDraftTargetRef},
  modeSwitch: {discardEditorDraft},
  viewEntry: {enterEditorView},
}: Inputs){
  function readInView(id:string,displayId?:string){
    const destination=readerViews.find(view=>view.id===id);
    if(!ws||!destination)return;
    const next=selectWorkspaceView(ws,id);
    if(next===ws)return;
    const location=displayId?destination.locations.find(item=>item.node.id===displayId):destination.locations[0];
    if(displayId&&!location)return;
    const node=location?.node;
    openReadingLocation(next,node?.layerId??destination.firstLayerId,node,
      node?(displayId?'layer':'focus'):destination.stack?'pyramid':'space');
  }
  function readSearchTarget(target:ReadingSearchTarget){
    if(!ws||!previewReading||!snapshot?.records.has(target.recordId)||target.viewId===ws.view.id||
      !readerViews.some(view=>view.id===target.viewId))return;
    const next=selectWorkspaceView(ws,target.viewId);
    if(next.view.id!==target.viewId)return;
    const config=readAuthoredDisplay(next.view);
    const node=config?.nodeDisplays.find(n=>n.id===target.displayId&&n.entityId===target.recordId);
    if(node&&config?.layers.some(layer=>layer.id===node.layerId))openReadingLocation(next,node.layerId,node,'layer',true);
  }
  function readLayer(layerId:string){
    if(!ws||!authoredConfig||!previewReading)return;
    if(previewReading.scope==='layer'&&previewReadingPlan?.layerId===layerId)return;
    const members=authoredConfig.nodeDisplays.filter(node=>node.layerId===layerId);
    if(!members.length)return;
    // Carry the reader's subject only when there is a single, unambiguous
    // occurrence. Opening a chapter is not permission to choose its first record.
    const matches=members.filter(node=>node.entityId===readingSelectedDisplay?.entityId);
    const node=readingSelectedDisplay?.layerId===layerId?readingSelectedDisplay:matches.length===1?matches[0]:undefined;
    openReadingLocation(ws,layerId,node,'layer');
  }
  function openReadingLocation(next:Workspace,layerId:string,node:AuthoredViewNodeDisplay|undefined,reading:ReadingScope,fromSearch=false){
    const spatial=spatialControls.current;
    if(!previewReading||!ws||!viewScopeId||!spatial||!spatialReady||spatialProjectionPending||
       !canTravelLayer('reading-selection')||pendingLayerFocus.current||pendingLayerReturn.current)return;
    const id=next.view.id,scope=workspaceViewScope(workspaceCacheKey,projectSessionId,next);
    const renderId=node&&nodeDisplayRenderId(id,node.id);
    const selection=node&&renderId?[{recordId:node.entityId,nodeDisplayId:node.id,renderId}]:[];
    const frame=visitFrame(viewScopeId,{mode:'3d',state:spatial.cameraState()},fromSearch);
    rememberVisit({...frame,kind:'lookup'});
    // Commit the view, selection and reading projection together. The new scope
    // must never see a display identifier borrowed from the previous view.
    pendingAuthoringLayerFocus.current=undefined;
    canvasSelectionScope.current=scope;
    replaceSelection(selection);
    setAuthoringLayerId(layerId);
    setEditingReveal(undefined);setRouteReveal(undefined);setFocusContextRenderIds(undefined);
    // A result can move between views. Continue the same search in the
    // destination, while the return frame owns the previous dock and query.
    if(!fromSearch){setSearch('');setDockTab('layers');}
    setSearchPicked([]);setExpandedSummary(undefined);
    clearRelationSelection();setDeletePrompt(undefined);
    setPick(undefined);
    inspection.reset();
    setPreviewReading({...previewReading,viewScope:scope,layerId,scope:reading});
    if(fromSearch)showReadingDock('details',true);
    if(next!==ws)setWorkspace(next);
  }
  function changeWorkspaceView(id:string,discardDraft=false,afterLive=false){
    const restoring=restoringContext.current;
    if(restoring){
      if(restoring.session===currentSession()&&contextRestoreTarget.current===restoring.target){
        setQueuedRestoreChoice({session:restoring.session,target:restoring.target,kind:'view',id,ready:false});
      }else setNotice('项目或专题已变化，请重新选择视图。');
      return;
    }
    if(queuedRestoreChoice)setQueuedRestoreChoice(undefined);
    const intent=afterLive?transitionIntent.current:++transitionIntent.current;
    if(!afterLive&&livePendingRef.current){const session=draftSession,viewId=ws?.view.id,selection=selectedRecordRef.current,canvas=structuredClone(canvasSelectionRef.current);void liveQueue.current.then(async()=>{await new Promise(resolve=>setTimeout(resolve,0));if(intent===transitionIntent.current&&session===currentSession()&&latestWorkspace.current?.view.id===viewId&&selectedRecordRef.current===selection&&sameValue(canvas,canvasSelectionRef.current))changeWorkspaceViewRef.current?.(id,discardDraft,true);});return;}
    const current=latestWorkspace.current;
    if(!current||writingWorkspace.current||referenceActivity.pending())return;
    const next=selectWorkspaceView(current,id);
    if(next===current)return;
    const onlyTrackedPin=modeRef.current==='context'&&!contextContentDirtyRef.current&&liveInputs.pending(draftSession).some(item=>item.target.kind==='context-pin'&&item.target.path[1]===(contextDraftTarget??contextId));
    if(!discardDraft&&(editorDraftDirtyRef.current||positionHistoryDraft&&!hasActiveCoordinateInput()||!onlyTrackedPin&&(contextHistoryDraft||contextDraftDirtyRef.current))){
      const owner:EditorDraftOwner=mode==='position'?positionOwner:mode==='context'?{kind:'context',session:draftSession,contextId:contextDraftTarget??contextId}:mode==='record'?{kind:'record',session:draftSession,recordId:recordDraftTarget?.record.id}:{kind:'other',session:draftSession};
      const session=draftSession,viewId=current.view.id,selection=selectedRecordRef.current,target=recordDraftTargetRef.current?.record.id,sourceMode=modeRef.current,draftRevision=draftClock.current;
      requestDraftAction(owner,true,'view',()=>{if(intent!==transitionIntent.current||session!==currentSession()||latestWorkspace.current?.view.id!==viewId||selectedRecordRef.current!==selection||recordDraftTargetRef.current?.record.id!==target||modeRef.current!==sourceMode||draftClock.current!==draftRevision){setNotice('项目、视图或输入已变化，请重新操作。');return;}changeWorkspaceViewRef.current?.(id,true,true);});return;
    }
    if(discardDraft){discardEditorDraft();setPositionHistoryDraft(false);setMode('explore');}
    if(previewReading){readInView(id);return;}
    enterEditorView(next);
  }
  async function applyViewOperation(operation:ViewCollectionOperation){
    if(!ws||ws!==latestWorkspace.current||mode!=='explore'||layerWorkspaceMode!=='edit')
      throw Error('当前视图已更改，请重新选择。');
    const session=draftSession;
    await submitEdit(ws,{
      action:{kind:'edit',operations:[operation]},
      canCommit:()=>session===currentSession()&&latestWorkspace.current===ws
    });
    const next=latestWorkspace.current;
    if(!next||session!==currentSession())return;
    if(operation.type==='view.create'||operation.type==='view.copy')enterEditorView(selectWorkspaceView(next,operation.viewId));
    else if(operation.type==='view.delete')enterEditorView(next);
    setNotice(({'view.create':'已新建视图','view.copy':'已复制视图','view.rename':'已重命名视图','view.delete':'已删除视图'})[operation.type],'confirmation');
  }
  changeWorkspaceViewRef.current=changeWorkspaceView;

  return {readInView, readSearchTarget, readLayer, changeWorkspaceView, applyViewOperation};
}

export type ViewNavigation = ReturnType<typeof createViewNavigation>;
