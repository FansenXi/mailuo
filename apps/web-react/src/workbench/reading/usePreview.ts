import {useEffect} from 'react';
import type {AuthoredViewNodeDisplay} from '../../../../../packages/core-model/src/index.js';
import {selectWorkspaceView, type Workspace} from '../../workspace';
import {layerReadingBand} from '../../layer-input-mode';
import {readAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {overviewReading, hasReadingStack, nodeDisplayRenderId, type ReadingScope} from '../../preview-reading';
import {emptyVisits} from '../../visit-stack';
import {type PreviewEditTarget} from '../navigation/selection-types';
import {workspaceViewScope} from '../project/view-scope';
import type {Session} from '../project/useSessionState';
import type {Selection} from '../canvas/useSelectionState';
import type {Viewport} from '../canvas/useViewportState';
import type {Layers} from '../layers/useLayersState';
import type {Reader} from './useReaderState';
import type {ReadingRoutesModel} from './useReadingRoutesModel';
import type {Tools} from '../canvas/useTools';
import type {Research} from '../context/useResearchState';
import type {Transitions} from '../navigation/useTransitionsState';
import type {SearchForm} from '../search/useSearchFormState';
import type {ViewEntry} from '../navigation/createViewEntry';
import type {Views} from '../layers/useViews';
import type {LayerFocus} from '../layers/createLayerFocus';
import type {Clipboard} from '../canvas/useClipboardState';
import type {Dock} from '../panels/useDockState';
import type {ReadingPlan} from './useReadingPlan';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {AuthoredScene} from '../canvas/useAuthoredScene';

type Inputs = {
  session: Session; selection: Selection; viewport: Viewport; layers: Layers; reader: Reader;
  readingRoutesModel: ReadingRoutesModel; tools: Tools; research: Research; transitions: Transitions;
  searchForm: SearchForm; viewEntry: ViewEntry; views: Views; layerFocus: LayerFocus; clipboard: Clipboard;
  dock: Dock; readingPlan: ReadingPlan; lineSelection: LineSelection; authoredScene: AuthoredScene;
};

export function usePreview({
  session: {workspaceCacheKey, projectSessionId, ws, latestWorkspace, setWorkspace},
  selection: {
    canvasSelectionScope, replaceSelection, selected, selectedRecordRef, canvasSelectionRef,
    selectedNodeRenderId
  },
  viewport: {latestNodeDisplay, spatialControls, spatialReady, zoom, openEditingView, setZoom},
  layers: {
    setAuthoringLayerId, layerWorkspaceMode, pendingLayerFocus, pendingLayerReturn, pendingAuthoringLayerFocus,
    setFocusContextRenderIds, setRouteReveal, setLayerVisits, setEditingReveal, editingReveal, routeReveal,
    layerVisits, focusContextRenderIds, setLayerWorkspaceMode
  },
  reader: {setPick, previewEditSnapshot, setPreviewReading, previewReading, setExpandedSummary},
  readingRoutesModel: {canTravelLayer},
  tools: {referenceActivity},
  research: {restoringContext},
  transitions: {transitionIntent},
  searchForm: {lookupOrigin, setPendingSearchEnter, setSearchPicked, search, searchPicked, setSearch},
  viewEntry: {enterEditorView},
  views: {authoringLayer, viewScopeId, authoredConfig},
  layerFocus: {focusLayerForTarget},
  clipboard: {cutPanelOpen},
  dock: {dockTab, editorHierarchy, setDockTab, inspectorPlace, setInspectorPlace, editors},
  readingPlan: {readingSelectedDisplay, readingContext},
  lineSelection: {setRelationSelection},
  authoredScene: {spatialProjectionPending, authoredCanvas},
}: Inputs){
  function selectEditingDisplay(target:Workspace,node:AuthoredViewNodeDisplay|undefined,locate=false){
    const scope=workspaceViewScope(workspaceCacheKey,projectSessionId,target);
    const renderId=node&&nodeDisplayRenderId(target.view.id,node.id);
    const selection=node&&renderId?[{recordId:node.entityId,nodeDisplayId:node.id,renderId}]:[];
    canvasSelectionScope.current=scope;
    replaceSelection(selection);
    latestNodeDisplay.current=node?.id;
    if(node)setAuthoringLayerId(node.layerId);
    if(locate&&renderId)setPick({view:scope,selection,intent:{renderId,center:true,frameLayer:true}});
  }
  // An explicit location promises the context in that layer. Use the same
  // temporary whole-layer reveal as a layer click, with the chosen occurrence
  // as the only selection. No layer visibility or fold changes are persisted.
  function locateSharedRecord(viewId:string,displayId:string){
    if(!ws||ws!==latestWorkspace.current||!canTravelLayer()||layerWorkspaceMode!=='edit'||
      selected!==selectedRecordRef.current||referenceActivity.pending()||restoringContext.current)return;
    const next=selectWorkspaceView(ws,viewId);
    const config=next.view.id===viewId?readAuthoredDisplay(next.view):undefined;
    const node=config?.nodeDisplays.find(n=>n.id===displayId&&n.entityId===selected);
    const layer=node&&config?.layers.find(l=>l.id===node.layerId);
    if(!node||!layer)return;
    ++transitionIntent.current;
    pendingLayerFocus.current=undefined;pendingLayerReturn.current=undefined;pendingAuthoringLayerFocus.current=undefined;
    lookupOrigin.current=undefined;setPendingSearchEnter(undefined);
    setFocusContextRenderIds(undefined);setRouteReveal(undefined);
    if(next!==ws){
      enterEditorView(next);
      setLayerVisits(emptyVisits());
    }else if(node.layerId!==authoringLayer?.id)focusLayerForTarget(node.layerId);
    setEditingReveal(layer.visible?undefined:{
      viewScope:workspaceViewScope(workspaceCacheKey,projectSessionId,next),layerId:layer.id,
    });
    setSearchPicked([]);
    selectEditingDisplay(next,node,true);
  }
  function setPreviewMode(enter:boolean,requestedScope?:ReadingScope,target?:PreviewEditTarget){
    if(!viewScopeId||cutPanelOpen)return;
    setPick(undefined);
    lookupOrigin.current=undefined;
    setPendingSearchEnter(undefined);
    pendingLayerFocus.current=undefined;pendingLayerReturn.current=undefined;pendingAuthoringLayerFocus.current=undefined;
    if(enter){
      const camera=spatialControls.current&&spatialReady?{mode:'3d' as const,state:spatialControls.current.cameraState()}:undefined;
      previewEditSnapshot.current={viewId:ws!.view.id,dock:{search,dockTab},authoringLayerId:authoringLayer?.id??'',
        canvasSelection:structuredClone(canvasSelectionRef.current),searchPicked:[...searchPicked],
        editingReveal,routeReveal,layerVisits,focusContextRenderIds,camera,zoom};
      // Keep the author's real selection (or an empty one): only a concrete selected display draws
      // reading edges. Without one the current authoring layer (else the first author-visible one)
      // stays the reading layer.
      const readingLayerId=readingSelectedDisplay?.layerId??authoringLayer?.id??(authoredConfig?.layers.find(layer=>layer.visible)??authoredConfig?.layers[0])?.id;
      setLayerVisits(emptyVisits());setRouteReveal(undefined);setEditingReveal(undefined);setFocusContextRenderIds(undefined);setSearchPicked([]);
      const scope=requestedScope??(authoredConfig&&hasReadingStack(authoredConfig)?'pyramid':'space');
      setPreviewReading({viewScope:viewScopeId,scope,layerId:readingLayerId,fromFile:false,hierarchy:editorHierarchy,details:true});
      setAuthoringLayerId(readingLayerId??'');
      setLayerWorkspaceMode('preview');
      return;
    }
    const snapshot=previewEditSnapshot.current;
    if(previewReading?.fromFile)openEditingView.current=viewScopeId;
    setExpandedSummary(undefined);
    previewEditSnapshot.current=undefined;
    setPreviewReading(undefined);
    setLayerVisits(emptyVisits());setRouteReveal(undefined);setEditingReveal(undefined);setFocusContextRenderIds(undefined);
    if(target&&ws){
      // Transfer only the chosen object. A line never implies a choice of
      // participant, and revealing a hidden authoring layer is temporary.
      const node='node' in target?target.node:undefined;
      selectEditingDisplay(ws,node);
      setSearchPicked([]);setSearch('');setDockTab('layers');
      if('relationId' in target){
        setAuthoringLayerId(target.layerId);
        if(authoredConfig?.layers.some(layer=>layer.id===target.layerId&&!layer.visible))
          setEditingReveal({viewScope:viewScopeId,layerId:target.layerId});
        setRelationSelection({id:target.relationId,renderId:target.renderId,subject:''});
        if(inspectorPlace==='hidden')setInspectorPlace('docked');
        editors.showSelection();
      }
    }else if(snapshot){
      // Returning from an author preview restores the original editing view.
      if(ws&&snapshot.viewId!==ws.view.id){
        const original=selectWorkspaceView(ws,snapshot.viewId);
        const scope=workspaceViewScope(workspaceCacheKey,projectSessionId,original);
        setWorkspace(original);
        canvasSelectionScope.current=scope;
        if(snapshot.camera)pendingLayerReturn.current={viewScope:scope,camera:snapshot.camera};
      }else if(snapshot.camera&&spatialControls.current&&spatialReady)spatialControls.current.restoreCamera(snapshot.camera.state);
      setAuthoringLayerId(snapshot.authoringLayerId);
      replaceSelection(snapshot.canvasSelection);
      setSearchPicked(snapshot.searchPicked);
      setSearch(snapshot.dock.search);setDockTab(snapshot.dock.dockTab);
      setEditingReveal(snapshot.editingReveal);
      setRouteReveal(snapshot.routeReveal);
      setLayerVisits(snapshot.layerVisits);
      setFocusContextRenderIds(snapshot.focusContextRenderIds);
      setZoom(snapshot.zoom);
    }
    setLayerWorkspaceMode('edit');
  }
  useEffect(()=>{
    const pending=pendingLayerFocus.current,previous=pendingLayerReturn.current;
    if(previous&&previous.viewScope!==viewScopeId)pendingLayerReturn.current=undefined;
    if(pending&&pending.viewScope!==viewScopeId){pendingLayerFocus.current=undefined;return;}
    if(previous&&previous.viewScope===viewScopeId&&!pending){
      if(!spatialReady||!spatialControls.current||spatialProjectionPending)return;
      spatialControls.current.restoreCamera(previous.camera.state);
      pendingLayerReturn.current=undefined;
      return;
    }
    if(!pending||routeReveal?.layerId!==pending.layerId)return;
    const target=authoredCanvas.scene?.graph.nodes.find(node=>'nodeDisplayId' in node&&node.nodeDisplayId===pending.nodeDisplayId);
    if(!target?.entityId)return;
    if(!spatialReady||!spatialControls.current)return;
    if(overviewReading(readingContext?.scope)){
      // Keep the same stable overview between subjects. When the wheel took
      // us off the overview, reveal the new destination before continuing.
      const camera=spatialControls.current.cameraState();
      if(pending.zoom!==undefined||camera.distance<camera.fitDistance*.92||camera.distance>camera.fitDistance*1.08)
        spatialControls.current.fitMacro();
    }else if(!readingContext&&authoredConfig&&authoredConfig.layers.filter(layer=>layer.visible).length>1){
      if(!spatialControls.current.locate(target.entityId,target.renderId))return;
    }else if(!readingContext){
      // Land at the far/near edge of the target layer's reading band so every layer keeps a
      // continuous near-reading region: entering (deeper) starts at the far edge, exiting
      // (shallower) at the near edge. Never use `instant` — it caused the cross-layer target
      // jump; and never pull back to fit adjacent-layer endpoints (world-space reading lines
      // already show them). The camera moves smoothly through its current actual state.
      const camera=spatialControls.current.cameraState();
      const targetLayer=authoredCanvas.scene?.projection.layers.find(item=>item.id===pending.layerId);
      const band=layerReadingBand(targetLayer?.worldExtent??0,{fitDistance:camera.fitDistance});
      const landingDistance=pending.direction==='enter'?band.farDistance:band.nearDistance;
      if(!spatialControls.current.locate(target.entityId,target.renderId,undefined,{distance:landingDistance,anchor:pending.anchor}))return;
    }
    pendingLayerFocus.current=undefined;
    const selection=[{recordId:target.entityId,renderId:target.renderId,nodeDisplayId:pending.nodeDisplayId}];
    replaceSelection(selection);setSearchPicked([]);
    setRouteReveal(undefined);
  },[authoredCanvas.scene,routeReveal,spatialReady,viewScopeId,selected,selectedNodeRenderId,layerWorkspaceMode,spatialProjectionPending,previewReading?.scope]);

  return {locateSharedRecord, setPreviewMode};
}

export type Preview = ReturnType<typeof usePreview>;
