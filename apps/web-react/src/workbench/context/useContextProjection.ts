import {useEffect} from 'react';
import {projectContextAtScale, resolveMacroRegion, type ResearchContextDocument} from '../../../../../packages/context-engine/src/index.js';
import type {Research} from './useResearchState';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Session} from '../project/useSessionState';
import type {Catalog} from '../project/useCatalogState';
import type {Selection} from '../canvas/useSelectionState';
import type {Views} from '../layers/useViews';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {Viewport} from '../canvas/useViewportState';

type Inputs = {
  research: Research; transitions: Transitions; session: Session; catalog: Catalog; selection: Selection;
  views: Views; authoredScene: AuthoredScene; viewport: Viewport;
};

export function useContextProjection({
  research: {contextPolicy, setContextEntry, context, contextEntry, entryAnchor, contextView, contextId},
  transitions: {mode},
  session: {ws},
  catalog: {snapshot},
  selection: {selected, selectedNodeRenderId},
  views: {authoredConfig, viewScopeId},
  authoredScene: {authoredCanvas},
  viewport: {setZoom, zoom},
}: Inputs){
  const overviewLevel=contextPolicy?.levels.find(level=>level.contextVisible&&level.sections==='headers')
    ??contextPolicy?.levels.find(level=>level.contextVisible&&level.sections!=='none');
  const hasContextAnchor=(item:ResearchContextDocument,recordId:string)=>item.context.macroAnchorIds.includes(recordId)||
    item.anchors.some(anchor=>anchor.macroRecordId===recordId);
  const entryContexts=mode==='explore'&&(!contextPolicy||overviewLevel)?(ws?.contexts??[]).filter(item=>
    snapshot?.records.has(selected)&&hasContextAnchor(item,selected)):[];
  const anchorDisplays=authoredConfig?(authoredCanvas.scene?.graph.nodes.filter(node=>node.entityId===selected&&
    authoredConfig.layers.some(layer=>layer.id===node.layerId&&layer.visible))??[]):[];
  const anchorDisplayResolved=!authoredConfig||(selectedNodeRenderId?
    anchorDisplays.some(node=>node.renderId===selectedNodeRenderId):anchorDisplays.length===1);
  useEffect(()=>{setContextEntry(undefined);},[viewScopeId]);
  useEffect(()=>{if(mode!=='context')setContextEntry(undefined);},[mode]);
  function contextMacroTarget(recordId:string){
    if(!context?.memberships.some(member=>member.subject.kind!=='claim'&&member.subject.id===recordId&&member.status!=='rejected'))return;
    if(contextEntry?.scope===viewScopeId&&entryAnchor)return entryAnchor;
    const decision=resolveMacroRegion(context,{kind:'record',id:recordId});
    return decision.macroIds.length===1?decision.macroIds[0]:undefined;
  }
  function onSpatialZoom(scale:number){
    setZoom(scale);
  }
  const activeContextView=contextView&&contextView.contextId===contextId&&context?.views.some(view=>view.id===contextView.viewId)
    ?contextView.viewId:undefined;
  const contextState=context&&contextPolicy?projectContextAtScale(context,contextPolicy,zoom,selected,activeContextView):undefined;
  // This graph is already projected for the authored layers. Camera zoom
  // does not change its members; keep its identity until the scene changes.
  const sceneGraph=authoredConfig?authoredCanvas.scene?.graph:undefined;

  return {
    overviewLevel, hasContextAnchor, entryContexts, anchorDisplayResolved, contextMacroTarget, onSpatialZoom,
    activeContextView, contextState, sceneGraph
  };
}

export type ContextProjection = ReturnType<typeof useContextProjection>;
