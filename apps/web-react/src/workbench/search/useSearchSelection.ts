import {useEffect, useLayoutEffect} from 'react';
import type {RecordEntity} from '../../../../../packages/core-model/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {workspaceRecord, workspaceHas} from '../../workspace';
import {layerAfterTemporaryExit} from '../../AuthoringLayerListState';
import {inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import type {SearchForm} from './useSearchFormState';
import type {Reader} from '../reading/useReaderState';
import type {Dock} from '../panels/useDockState';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Views} from '../layers/useViews';
import type {Finder} from './useFinder';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {Feedback} from '../project/useFeedbackState';
import type {Live} from '../drafts/useLiveState';
import type {Session} from '../project/useSessionState';
import type {Selection} from '../canvas/useSelectionState';
import type {Drafts} from '../drafts/useDraftsState';
import type {Positions} from '../canvas/usePositionsState';
import type {PositionInput} from '../canvas/createPositionInput';
import type {PositionScope} from '../canvas/usePositionScope';
import type {ContextNavigation} from '../context/useContextNavigation';
import type {Viewport} from '../canvas/useViewportState';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {Research} from '../context/useResearchState';
import type {Tools} from '../canvas/useTools';
import type {History} from '../project/useHistory';
import type {Creation} from '../canvas/useCreationState';
import type {Layers} from '../layers/useLayersState';
import type {SelectNode} from '../canvas/useSelectNode';
import type {LayerFocus} from '../layers/createLayerFocus';
import type {ReadingPlan} from '../reading/useReadingPlan';
import type {Scene} from '../canvas/useScene';
import type {InspectLine} from '../relations/useInspectLine';
import type {Catalog} from '../project/useCatalogState';

type Inputs = {
  searchForm: SearchForm; reader: Reader; dock: Dock; transitions: Transitions; views: Views; finder: Finder;
  catalogLabels: CatalogLabels; feedback: Feedback; live: Live; session: Session; selection: Selection;
  drafts: Drafts; positions: Positions; positionInput: PositionInput; positionScope: PositionScope;
  contextNavigation: ContextNavigation; viewport: Viewport; authoredScene: AuthoredScene;
  lineSelection: LineSelection; research: Research; tools: Tools; history: History; creation: Creation;
  layers: Layers; selectNode: SelectNode; layerFocus: LayerFocus; readingPlan: ReadingPlan; scene: Scene;
  inspectLine: InspectLine; catalog: Catalog;
};

export function useSearchSelection({
  searchForm: {
    focusSearchOnOpen, knowledgeSearch, setRelationsOnly, search, currentSearch, reveal, setSearch,
    pendingRevealFocus, setReveal, pendingRevealRestore, lookupOrigin, setPendingSearchEnter,
    pendingSearchEnter
  },
  reader: {hierarchyOpen, previewReading, showReadingDock},
  dock: {dockTab, setDockTab, editorHierarchy, setHierarchyPlace},
  transitions: {transitionIntent, modeRef, chooseSearchResultRef, mode, setMode, chooseSearchDisplayRef},
  views: {authoredConfig, viewScopeId},
  finder: {
    searchDisplayHits, searchIndex, searchVisibility, searchAdapters, canLocateDisplay, foldedDisplays,
    searchMatches
  },
  catalogLabels: {referenceRecordNames},
  feedback: {setNotice},
  live: {livePending, liveQueue},
  session: {draftSession, ws, latestWorkspace, currentSession},
  selection: {selectedRecordRef, canvasSelectionRef, selected, selectRecordId, selectedNodeRenderId},
  drafts: {literatureDraftsRef, draftClock, requestDraftAction, clearLiteratureDrafts},
  positions: {positionHistoryDraft, setPositionHistoryDraft},
  positionInput: {hasActiveCoordinateInput},
  positionScope: {positionOwner},
  contextNavigation: {focusContextRecord},
  viewport: {spatialReady, spatialControls, zoom, setZoom},
  authoredScene: {authoredCanvas},
  lineSelection: {
    selectedRelationId, selectedRelationRenderId, relationPanelSide, clearRelationSelection,
    setRelationPanelSide
  },
  research: {
    contextId, contextView, unitScope, unitTrail, entryAnchor, setContextId, setContextView, setUnitScope,
    setUnitTrail, setEntryAnchor
  },
  tools: {canvasLinkMode, targetActivity, canvasTypeLocked},
  history: {writingWorkspace},
  creation: {canvasCreateDraftRef},
  layers: {authoringLayerRef, layerWorkspaceMode, setAuthoringLayerId},
  selectNode: {pickingRelationRole, selectCanvasRecord},
  layerFocus: {focusLayerForTarget},
  readingPlan: {wholeEditingLayerId, lastVisibleLayer},
  scene: {projection, renderView},
  inspectLine: {openRelationLine},
  catalog: {snapshot},
}: Inputs){
  useLayoutEffect(()=>{
    if(!focusSearchOnOpen.current)return;
    focusSearchOnOpen.current=false;
    if(hierarchyOpen&&dockTab==='search')knowledgeSearch.current?.select();
  },[hierarchyOpen,dockTab,!!previewReading]);
  function openKnowledgeSearch(){
    setRelationsOnly(false);rememberLookupOrigin();
    if(hierarchyOpen&&dockTab==='search'){knowledgeSearch.current?.select();return;}
    focusSearchOnOpen.current=true;
    setDockTab('search');
    if(previewReading)showReadingDock('hierarchy',true);else if(!editorHierarchy)setHierarchyPlace('docked');
  }
  function chooseSearchResult(record:RecordEntity,discardPosition=false,afterLive=false,discardLiterature=false){
    const intent=afterLive?transitionIntent.current:++transitionIntent.current;
    if(authoredConfig){
      const displays=authoredConfig.nodeDisplays.filter(node=>node.entityId===record.id);
      if(displays.length>1){
        const hits=searchDisplayHits.get(record.id);
        const ownName=referenceRecordNames.get(record.id)?.toLocaleLowerCase();
        const matching=hits&&!ownName?.includes(search.trim().toLocaleLowerCase())
          ?searchIndex?.byRecord.get(record.id)?.filter(item=>hits.has(item.id))??[]:[];
        const destination=matching.length===1?matching[0]?.node:undefined;
        if(destination)chooseSearchDisplay(record,destination.id,false,afterLive,discardPosition,discardLiterature);
        else setNotice('请选择搜索结果中的具体显示。');
        return;
      }
      if(displays.length===1){chooseSearchDisplay(record,displays[0]!.id,false,afterLive,discardPosition,discardLiterature);return;}
    }
    if(!afterLive&&livePending){const session=draftSession,viewId=ws?.view.id,query=search,selection=selectedRecordRef.current,canvas=structuredClone(canvasSelectionRef.current),sourceMode=modeRef.current;void liveQueue.current.then(async()=>{await new Promise(resolve=>setTimeout(resolve,0));const current=latestWorkspace.current,latest=workspaceRecord(current,record.id);if(intent===transitionIntent.current&&session===currentSession()&&current?.view.id===viewId&&currentSearch.current===query&&selectedRecordRef.current===selection&&sameValue(canvas,canvasSelectionRef.current)&&modeRef.current===sourceMode&&latest)chooseSearchResultRef.current?.(latest,discardPosition,true,discardLiterature);});return;}
    if(!discardLiterature&&mode==='record'&&Object.values(literatureDraftsRef.current).some(value=>!!value.trim())&&record.id!==selected){
      const session=draftSession,viewId=ws?.view.id,query=search,selection=selectedRecordRef.current,revision=draftClock.current;
      requestDraftAction({kind:'record',session,recordId:selected},true,'target',()=>{const latest=workspaceRecord(latestWorkspace.current,record.id);if(intent!==transitionIntent.current||session!==currentSession()||latestWorkspace.current?.view.id!==viewId||currentSearch.current!==query||selectedRecordRef.current!==selection||draftClock.current!==revision||!latest)return;clearLiteratureDrafts();chooseSearchResultRef.current?.(latest,discardPosition,true,true);});return;
    }
    if(!discardPosition&&record.id!==selected&&positionHistoryDraft&&!hasActiveCoordinateInput()){
      const session=draftSession,viewId=ws?.view.id,query=search,selection=selectedRecordRef.current,canvas=structuredClone(canvasSelectionRef.current),revision=draftClock.current;
      requestDraftAction(positionOwner,true,'target',()=>{const latest=workspaceRecord(latestWorkspace.current,record.id);if(intent!==transitionIntent.current||session!==currentSession()||latestWorkspace.current?.view.id!==viewId||currentSearch.current!==query||selectedRecordRef.current!==selection||!sameValue(canvas,canvasSelectionRef.current)||draftClock.current!==revision||!latest)return;setPositionHistoryDraft(false);if(modeRef.current==='position')setMode('explore');chooseSearchResultRef.current?.(latest,true,true,discardLiterature);});return;
    }
    const status=searchVisibility(record);
    if(status.locatable===false)return;
    if(!reveal&&status.visible){
      // Preserve the existing search selection behavior for semantic views; topic entry owns its camera move.
      if(ws?.view.semanticProjection!==undefined)selectRecordId(record.id);
      else focusContextRecord(record.id);
      setSearch('');return;
    }
    if(!spatialReady||!spatialControls.current||!authoredCanvas.scene&&!searchAdapters){setNotice('画布尚未就绪，请稍后重试');return;}
    const camera={mode:'3d' as const,state:spatialControls.current!.cameraState()};
    const previous=reveal??{recordId:record.id,selected,selectedRelationId,selectedRelationRenderId,relationPanelSide,contextId,contextView,unitScope,zoom,
      unitTrail:[...unitTrail],entryAnchor,camera};
    pendingRevealFocus.current=record.id;
    setReveal({...previous,recordId:record.id,layerId:status.layerId});
    selectRecordId(record.id);clearRelationSelection();setSearch('');
  }
  chooseSearchResultRef.current=chooseSearchResult;
  function chooseSearchDisplay(record:RecordEntity,displayId:string,additive:boolean,afterLive=false,discardPosition=false,discardLiterature=false){
    if(canvasLinkMode&&(targetActivity.pending()||canvasTypeLocked||writingWorkspace.current))return;
    const intent=afterLive?transitionIntent.current:++transitionIntent.current;
    const current=latestWorkspace.current,inspected=current&&inspectAuthoredDisplay(current.view),config=inspected?.status==='authored'?inspected.config:undefined;
    if(!current||!config||!workspaceHas(current,'records',record.id))return;
    const session=draftSession,query=search,viewId=current.view.id;
    if(!afterLive&&livePending){const selection=selectedRecordRef.current,canvas=structuredClone(canvasSelectionRef.current),sourceMode=modeRef.current;void liveQueue.current.then(async()=>{
      await new Promise(resolve=>setTimeout(resolve,0));const latest=workspaceRecord(latestWorkspace.current,record.id);
      if(intent===transitionIntent.current&&session===currentSession()&&latestWorkspace.current?.view.id===viewId&&currentSearch.current===query&&selectedRecordRef.current===selection&&sameValue(canvas,canvasSelectionRef.current)&&modeRef.current===sourceMode&&latest)
        chooseSearchDisplayRef.current?.(latest,displayId,additive,true,discardPosition,discardLiterature);
    });return;}
    const display=config.nodeDisplays.find(item=>item.id===displayId&&item.entityId===record.id);
    const layer=display&&config.layers.find(item=>item.id===display.layerId);
    if(!display||!layer)return;
    const renderId=JSON.stringify(['node-display',viewId,display.id]);
    if(!discardLiterature&&mode==='record'&&Object.values(literatureDraftsRef.current).some(value=>!!value.trim())&&record.id!==selected){
      const selection=selectedRecordRef.current,revision=draftClock.current;
      requestDraftAction({kind:'record',session,recordId:selected},true,'target',()=>{const latest=workspaceRecord(latestWorkspace.current,record.id);if(intent!==transitionIntent.current||session!==currentSession()||latestWorkspace.current?.view.id!==viewId||currentSearch.current!==query||selectedRecordRef.current!==selection||draftClock.current!==revision||!latest)return;clearLiteratureDrafts();chooseSearchDisplayRef.current?.(latest,displayId,additive,true,discardPosition,true);});return;
    }
    if(!discardPosition&&positionHistoryDraft&&!hasActiveCoordinateInput()&&record.id!==selected){
      const selection=selectedRecordRef.current,canvas=structuredClone(canvasSelectionRef.current),revision=draftClock.current;
      requestDraftAction(positionOwner,true,'target',()=>{const latest=workspaceRecord(latestWorkspace.current,record.id);if(intent!==transitionIntent.current||session!==currentSession()||latestWorkspace.current?.view.id!==viewId||currentSearch.current!==query||selectedRecordRef.current!==selection||!sameValue(canvas,canvasSelectionRef.current)||draftClock.current!==revision||!latest)return;setPositionHistoryDraft(false);chooseSearchDisplayRef.current?.(latest,displayId,additive,true,true,discardLiterature);});return;
    }
    if(!canLocateDisplay(layer.visible,renderId,display.id)){setNotice('该显示当前不可见。');return;}
    if(canvasCreateDraftRef.current&&layer.id!==authoringLayerRef.current){
      setNotice('请先完成当前的画布建点命名，或按 Esc 取消后再切换目标图层。');return;
    }
    const unchecking=additive&&layerWorkspaceMode==='edit'&&!canvasLinkMode&&!pickingRelationRole&&
      canvasSelectionRef.current.some(item=>item.renderId===renderId);
    if(!unchecking&&layerWorkspaceMode!=='preview')focusLayerForTarget(layer.id);
    // The old renderer cannot locate a folded descendant. Use the same
    // deferred centering intent as double-click, keyed by the new occurrence.
    const centerAfterReveal=!additive&&layerWorkspaceMode==='edit'&&foldedDisplays?.has(display.id);
    selectCanvasRecord(record.id,renderId,additive,{discardPosition:true,afterLive:true,discardLiterature:true,fromSearch:true,
      ...(centerAfterReveal?{pick:'center' as const}:{})});
    if(unchecking&&viewScopeId){
      const lead=canvasSelectionRef.current.at(-1);
      const remaining=config.nodeDisplays.find(node=>node.id===lead?.nodeDisplayId)?.layerId;
      const target=layerAfterTemporaryExit(config.layers,remaining??wholeEditingLayerId,
        lastVisibleLayer.current?.scope===viewScopeId?lastVisibleLayer.current.id:undefined);
      if(target)focusLayerForTarget(target);
      else setAuthoringLayerId('');
    }
    if(!additive&&!centerAfterReveal&&layer.visible&&layerWorkspaceMode==='edit'){
      spatialControls.current?.locate(record.id,renderId,undefined,{visibleOnly:true});
    }
  }
  chooseSearchDisplayRef.current=chooseSearchDisplay;
  function endReveal(){
    if(!reveal)return;
    pendingRevealFocus.current=undefined;
    spatialControls.current?.restoreCamera(reveal.camera.state);
    pendingRevealRestore.current=reveal;
    setReveal(undefined);selectRecordId(reveal.selected);setContextId(reveal.contextId);setContextView(reveal.contextView);
    setUnitScope(reveal.unitScope);setUnitTrail(reveal.unitTrail);setEntryAnchor(reveal.entryAnchor);
    setRelationPanelSide(reveal.relationPanelSide);setZoom(reveal.zoom);
  }
  useEffect(()=>{
    const id=pendingRevealFocus.current;
    if(!id||!reveal||reveal.recordId!==id||selected!==id||!spatialReady)return;
    pendingRevealFocus.current=undefined;
    if(!spatialControls.current?.locate(id)){
      setNotice('无法在当前画布定位该对象，已返回原视图');
      endReveal();
    }
  },[reveal,selected,spatialReady,projection,renderView]);
  useEffect(()=>{
    const previous=pendingRevealRestore.current;
    if(!previous||reveal||selected!==previous.selected||contextId!==previous.contextId)return;
    pendingRevealRestore.current=undefined;
    spatialControls.current?.restoreCamera(previous.camera.state);
    openRelationLine(previous.selectedRelationId,previous.selectedRelationRenderId);
  },[reveal,selected,contextId,renderView]);
  // Save the dock before typing changes its tab or query. Typing alone never adds history.
  function rememberLookupOrigin(){
    if(layerWorkspaceMode!=='preview'||!viewScopeId)return;
    const origin=lookupOrigin.current;
    if(origin?.viewScope===viewScopeId&&origin.renderId===selectedNodeRenderId)return;
    lookupOrigin.current={viewScope:viewScopeId,renderId:selectedNodeRenderId,dock:{search,dockTab}};
  }
  function queueSearchResult(recordId:string,requireUnique=false){
    if(!ws)return;
    const intent=++transitionIntent.current;
    setPendingSearchEnter({query:search,session:draftSession,viewId:ws.view.id,recordId,intent,requireUnique,
      ...(authoredConfig?{displayIds:authoredConfig.nodeDisplays.filter(node=>node.entityId===recordId).map(node=>node.id)}:{})});
  }
  useEffect(()=>{
    if(!pendingSearchEnter)return;
    const record=searchMatches.find(item=>item.id===pendingSearchEnter.recordId);
    const currentDisplays=authoredConfig?.nodeDisplays.filter(node=>node.entityId===pendingSearchEnter.recordId).map(node=>node.id);
    if(pendingSearchEnter.intent!==transitionIntent.current||pendingSearchEnter.session!==draftSession||pendingSearchEnter.viewId!==ws?.view.id||pendingSearchEnter.query!==search||!record||
      !sameValue(pendingSearchEnter.displayIds,currentDisplays)||pendingSearchEnter.requireUnique&&searchMatches.length!==1){setPendingSearchEnter(undefined);return;}
    const status=searchVisibility(record);
    if(livePending||status.label==='画布状态尚未就绪')return;
    setPendingSearchEnter(undefined);if(status.locatable!==false)chooseSearchResult(record);
  },[pendingSearchEnter,draftSession,search,snapshot,authoredConfig,ws?.view.id,authoredCanvas.scene,projection,searchAdapters,livePending]);

  return {
    openKnowledgeSearch, chooseSearchResult, chooseSearchDisplay, endReveal, rememberLookupOrigin,
    queueSearchResult
  };
}

export type SearchSelection = ReturnType<typeof useSearchSelection>;
