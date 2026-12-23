import {useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import type {DomainSchema,GraphSnapshot,ViewDefinition} from '../../../packages/core-model/src/index.js';
import {composePreparedAuthoredSpatial,prepareAuthoredSpatial,selectAuthoredSpatial,
  type AuthoredSpatialResult,type PreparedAuthoredSpatial} from '../../../packages/spatial-engine/src/index.js';
import {readAuthoredDisplay} from '../../../packages/view-engine/src/index.js';
import {measureAuthoredLayoutLabels} from './authored-layout-measurement';
import type {PresentationConfig} from './presentation';
import type {Workspace} from './workspace.js';
import {type DisplayScope,projectionScope,displayFilters} from './canvas-frame.js';
import {CanvasSceneStore,readableScene} from './canvas-scene-store.js';
export type {DisplayScope} from './canvas-frame.js';
import type {EditorPanelData} from './editor-panel-data.js';

type LayoutState={scope:string;prepared?:PreparedAuthoredSpatial;error?:string};
/** The `authored` variant of a composed scene (the only variant these hooks surface). */
export type AuthoredScene=Extract<AuthoredSpatialResult,{status:'authored'}>;

// The per-layer world transform is stable by construction: a layer's scale/origin come from its
// persisted `mailuoLayerSpace` when present, otherwise from an adaptive normalization of its content
// extent, and only the layer *depth* varies separately (explicit authored depth, or the fixed
// author-order spacing). Once the space is persisted (on the first layout edit) it never depends on
// node positions, selection, the wheel or the window, so moving one display never rescales or
// recentres its layer, and reopening the same view reproduces the same world positions.

export function useAuthoredCanvas(
  scope:string|undefined,view:ViewDefinition|undefined,snapshot:GraphSnapshot|undefined,
  presentation:PresentationConfig|undefined,selectedId:string,revealLayerId?:string,layers?:ReadonlySet<string>,schema?:DomainSchema,
  nodes?:DisplayScope,relations?:ReadonlySet<string>,revealed?:ReadonlySet<string>,
){
  const {selectedLayerIds,sessionNodeDisplayIdsByLayer,relationIds,revealedNodeDisplayIds}=projectionScope(layers,nodes,relations,revealed);
  const [layout,setLayout]=useState<LayoutState>();
  const previous=useRef<{scope:string;prepared:PreparedAuthoredSpatial}|undefined>(undefined);
  useEffect(()=>{
    if(!scope||!view||!snapshot)return;
    let active=true;
    void prepareAuthoredSpatial({view,snapshot,presentation,schema,measureLabels:measureAuthoredLayoutLabels,
      reuseLayoutFrom:previous.current?.scope===scope?previous.current.prepared:undefined}).then(prepared=>{
      if(active){previous.current={scope,prepared};setLayout({scope,prepared});}
    },error=>{
      if(active)setLayout({scope,error:String(error)});
    });
    return ()=>{active=false;};
  },[scope,view,snapshot,presentation,schema]);
  const prepared=layout?.scope===scope?layout?.prepared:undefined;
  const visibility=useMemo(()=>{
    if(!scope||!view)return;
    const live=readAuthoredDisplay(view);
    if(!live)return;
    return {
      sessionHiddenLayerIds:new Set([
        ...live.layers.filter(layer=>!layer.visible&&layer.id!==revealLayerId&&!selectedLayerIds?.has(layer.id)).map(layer=>layer.id),
        ...(prepared?.status==='authored'?prepared.config.layers.filter(layer=>!live.layers.some(current=>current.id===layer.id)).map(layer=>layer.id):[]),
      ]),
      sessionRevealedLayerIds:new Set(live.layers.filter(layer=>layer.visible||layer.id===revealLayerId||selectedLayerIds?.has(layer.id)).map(layer=>layer.id)),
    };
  },[scope,view,revealLayerId,selectedLayerIds,prepared]);
  const unselectedScene=useMemo(()=>{
    if(!prepared||!visibility)return;
    const result=composePreparedAuthoredSpatial(prepared,{revealedNodeDisplayIds,...visibility,...displayFilters(prepared,sessionNodeDisplayIdsByLayer,relationIds)});
    return result.status==='authored'?result:undefined;
  },[prepared,visibility,sessionNodeDisplayIdsByLayer,relationIds,revealedNodeDisplayIds]);
  const scene=useMemo(()=>unselectedScene&&selectedId?selectAuthoredSpatial(unselectedScene,{selectedId}):unselectedScene,
    [unselectedScene,selectedId]);
  return {scene,error:layout?.scope===scope?layout?.error:undefined};
}

/** React only subscribes to complete frames. Selection never launches a
 * layout or invalidates a pending geometry calculation. */
export function useVersionedAuthoredCanvas(scope:string|undefined,workspace:Workspace|undefined,revision:number,
  data:EditorPanelData|undefined,selectedId:string,revealLayerId?:string,layers?:ReadonlySet<string>,
  nodes?:DisplayScope,relations?:ReadonlySet<string>,revealed?:ReadonlySet<string>,usePreviewOrder=false,localSession?:string,restoring=false,owner?:CanvasSceneStore){
  const [store]=useState(()=>owner??new CanvasSceneStore());
  const input=useMemo(()=>scope&&workspace&&data?{scope,workspace,data,usePreviewOrder,localSession,restoring}:undefined,
    [scope,workspace,revision,data,workspace?.view,workspace?.presentation,usePreviewOrder,localSession,restoring]);
  const mask=useMemo(()=>({...projectionScope(layers,nodes,relations,revealed),revealLayerId}),
    [layers,nodes,relations,revealed,revealLayerId]);
  const read=useMemo(()=>store.reader(input,mask),[store,input,mask]);
  const last=useSyncExternalStore(store.subscribe,read);
  useLayoutEffect(()=>()=>store.reset(),[store]);
  useLayoutEffect(()=>{store.request(input,mask,read);},[store,input,mask,read]);
  const visible=useMemo(()=>readableScene(last,input,mask),[last,input,mask]);
  const frame=visible?.frame;
  const scene=useMemo(()=>frame&&selectedId?selectAuthoredSpatial(frame,{selectedId}):frame,[frame,selectedId]);
  return {scene,error:visible?.error,registry:visible?.geometry?.canvas.plan.registry,readingOrderOnly:!!visible?.geometry?.order,
    refreshing:!!input&&last?.input.scope===scope&&last?.input!==input,
    prepareAutomatic:(layerId:string)=>store.prepareAutomatic(input,layerId),
    saveArrangement:()=>store.saveArrangement(input),
    editArrangement:(current:Workspace,unplacedLayer?:string)=>store.editArrangement(input,current,unplacedLayer)};
}
