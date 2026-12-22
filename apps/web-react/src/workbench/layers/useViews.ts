import {useEffect, useMemo, useState} from 'react';
import {readExchange} from '../../workspace';
import {readingViews} from '../../reading-views';
import {writePinnedWindows} from '../../pinned-window-storage';
import {recordAppearances} from '../../edit-display-focus';
import {authoredLayerLayoutMode, readAuthoredDisplay, inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {emptyVisits} from '../../visit-stack';
import {workspaceViewScope} from '../project/view-scope';
import type {Session} from '../project/useSessionState';
import type {Layers} from './useLayersState';
import type {Research} from '../context/useResearchState';
import type {Reader} from '../reading/useReaderState';
import type {Catalog} from '../project/useCatalogState';
import type {Selection} from '../canvas/useSelectionState';
import type {Dock} from '../panels/useDockState';
import type {SearchForm} from '../search/useSearchFormState';

type Inputs = {
  session: Session; layers: Layers; research: Research; reader: Reader; catalog: Catalog; selection: Selection;
  dock: Dock; searchForm: SearchForm;
};

export function useViews({
  session: {ws, draftSession, workspaceCacheKey, projectSessionId, projectReadOnly},
  layers: {
    authoringLayerId, pendingLayerFocus, pendingLayerReturn, setLayerWorkspaceMode, setLayerVisits,
    setFocusContextRenderIds, authoringLayerRef
  },
  research: {queuedRestoreChoice},
  reader: {previewReading, previewEditSnapshot, setPreviewReading},
  catalog: {wsSnapshot},
  selection: {selected},
  dock: {restoredPinsSession, editors},
  searchForm: {lookupOrigin, setPendingSearchEnter},
}: Inputs){
  const authoredView=useMemo(()=>ws?inspectAuthoredDisplay(ws.view):undefined,[ws?.view]);
  const authoredConfig=authoredView?.status==='authored'?authoredView.config:undefined;
  const authoringLayer=authoredConfig?.layers.find(layer=>layer.id===authoringLayerId)??
    authoredConfig?.layers.find(layer=>layer.visible)??authoredConfig?.layers[0];
  const autoCanvasCreation=(()=>{
    if(!authoringLayer)return undefined;
    try{return authoredLayerLayoutMode(authoringLayer,authoredConfig?.nodeDisplays.filter(node=>node.layerId===authoringLayer.id))==='auto';}
    catch{return undefined;}
  })();
  const [manageViews,setManageViews]=useState(false);
  const availableViews=useMemo(()=>ws?.viewEditors.map(editor=>editor.view)??[],[ws]);
  const selectedViewId=queuedRestoreChoice?.session===draftSession&&queuedRestoreChoice.kind==='view'?queuedRestoreChoice.id:ws?.view.id;
  const projectViews=readExchange(ws?.exchangeState)?.views;
  const appearances=useMemo(()=>recordAppearances(projectViews?.map(readAuthoredDisplay)??[]),[projectViews]);
  const selectedViewIndex=availableViews.findIndex(view=>view.id===selectedViewId);
  const readerViews=useMemo(()=>previewReading&&wsSnapshot?readingViews(availableViews,wsSnapshot,selected):[],
    [!!previewReading,availableViews,wsSnapshot,selected]);
  const viewScopeId=ws?workspaceViewScope(workspaceCacheKey,projectSessionId,ws):undefined;
  useEffect(()=>{
    if(!projectSessionId||projectReadOnly||restoredPinsSession.current!==projectSessionId||workspaceCacheKey!==`remote:${projectSessionId}`)return;
    writePinnedWindows(projectSessionId,editors.pinned.flatMap(item=>item.session.parentId?
      [{viewId:item.session.viewId,displayId:item.session.parentId,placement:item.placement as 'floating'|'docked'|'folded',frame:item.frame}]:[]));
  },[projectSessionId,projectReadOnly,workspaceCacheKey,editors.windows]);
  useEffect(()=>{
    if(!previewReading||previewReading.viewScope===viewScopeId)return;
    lookupOrigin.current=undefined;
    setPendingSearchEnter(undefined);
    previewEditSnapshot.current=undefined;
    pendingLayerFocus.current=undefined;
    pendingLayerReturn.current=undefined;
    setLayerWorkspaceMode('edit');
    setPreviewReading(undefined);
    setLayerVisits(emptyVisits());
    setFocusContextRenderIds(undefined);
  },[viewScopeId,previewReading]);
  authoringLayerRef.current=authoringLayer?.id;
  function layerName(id:string){
    return authoredConfig?.layers.find(layer=>layer.id===id)?.name??id;
  }

  return {
    authoredView, authoredConfig, authoringLayer, autoCanvasCreation, manageViews, setManageViews,
    availableViews, selectedViewId, appearances, selectedViewIndex, readerViews, viewScopeId, layerName
  };
}

export type Views = ReturnType<typeof useViews>;
