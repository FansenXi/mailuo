import {composeAuthoredCanvasFrame,type PreparedAuthoredSpatial} from '../../../packages/spatial-engine/src/index.js';
import {layoutWithoutSolver,type Position} from '../../../packages/layout-engine/src/index.js';
import {allDisplaysPositioned} from '../../../packages/spatial-engine/src/authored-layout-task.js';
import {explicitAuthoredLayerLayoutMode} from '../../../packages/view-engine/src/authored-layer-layout.js';
import type {CanvasPlan} from './visibility-plan.js';

export type DisplayScope=ReadonlyMap<string,ReadonlySet<string>>;

// A normal selection creates fresh empty sets. They impose no visibility
// changes. A layer mapped to an empty set, or an explicit empty relation
// filter within that layer, still suppresses its displays.
export function projectionScope(layers?:ReadonlySet<string>,nodes?:DisplayScope,relations?:ReadonlySet<string>,revealed?:ReadonlySet<string>){
  return {
    selectedLayerIds:layers?.size?layers:undefined,
    sessionNodeDisplayIdsByLayer:nodes?.size?nodes:undefined,
    relationIds:nodes?.size?relations:undefined,
    revealedNodeDisplayIds:revealed?.size?revealed:undefined,
  };
}

/** Resolve the mask against the same immutable view that is going to be projected.
 * Unlisted layers keep the regular visibility policy. A missing participant is
 * filtered here, never removed from the prepared registry or its diagnostic data. */
export function displayFilters(prepared:PreparedAuthoredSpatial,byLayer?:DisplayScope,relations?:ReadonlySet<string>){
  if(prepared.status!=='authored'||!byLayer?.size)return {};
  const visibleNodeDisplayIds=new Set(prepared.config.nodeDisplays
    .filter(node=>byLayer.get(node.layerId)?.has(node.id)??true).map(node=>node.id));
  // A single search hit must not create a fan of dangling partial branches.
  // Keep ordinary layer projection unchanged, including genuinely partial relations.
  const visibleRelationDisplayIds=relations??new Set(prepared.config.relationDisplays.filter(display=>
    !byLayer.has(display.layerId)||display.branches.every(branch=>visibleNodeDisplayIds.has(branch.nodeDisplayId))
  ).map(display=>display.id));
  return {visibleNodeDisplayIds,visibleRelationDisplayIds};
}

// In a named layer or focused neighbourhood the reader assigns each marker, junction
// and route its own slot. Only peer order comes from authored coordinates.
// Leave unplaced peers in display order after them. A topic tree needs
// its real branch geometry, as do all previews without a concrete subject.
export function previewOrder(plan:CanvasPlan['plan']){
  const {config,view}=plan.base;
  if(config.nodeDisplays.some(n=>n.mailuoParentDisplayId)||allDisplaysPositioned(config))return;
  const automatic=new Set(config.layers.filter(l=>explicitAuthoredLayerLayoutMode(l)==='auto').map(l=>l.id));
  const nodePositions=new Map<string,Position>();
  for(const n of config.nodeDisplays)if(n.position&&!automatic.has(n.layerId))nodePositions.set(n.id,n.position);
  const positions=new Map<string,Position>();
  for(const n of plan.registry.projection.nodes)if(n.kind==='record'){
    const point=nodePositions.get(n.nodeDisplayId);
    if(point)positions.set(n.renderId,point);
  }
  const ordered=[...config.nodeDisplays].sort((left,right)=>{
    const a=nodePositions.get(left.id),b=nodePositions.get(right.id);
    return a&&b?a.x-b.x||b.y-a.y:a?-1:b?1:0;
  });
  const layout=layoutWithoutSolver(view.id,{
    layers:config.layers.map(layer=>({...layer,mailuoLayoutMode:'manual' as const})),
    nodeDisplays:ordered.map((node,x)=>({...node,position:{x,y:0}})),
  },plan.registry.projection);
  return layout&&{layout,positions,nodePositions};
}

export type Visibility=ReturnType<typeof projectionScope>&{revealLayerId?:string};

function sameMembers(a?:ReadonlySet<string>,b?:ReadonlySet<string>){
  if(a===b)return true;
  if(!a||!b||a.size!==b.size)return false;
  for(const key of a)if(!b.has(key))return false;
  return true;
}
export function sameVisibility(a:Visibility,b:Visibility){
  if(a===b)return true;
  if(a.revealLayerId!==b.revealLayerId||!sameMembers(a.selectedLayerIds,b.selectedLayerIds)||
    !sameMembers(a.relationIds,b.relationIds)||!sameMembers(a.revealedNodeDisplayIds,b.revealedNodeDisplayIds))return false;
  const left=a.sessionNodeDisplayIdsByLayer,right=b.sessionNodeDisplayIdsByLayer;
  if(left===right)return true;
  if(!left||!right||left.size!==right.size)return false;
  for(const [id,nodes] of left)if(!sameMembers(nodes,right.get(id)))return false;
  return true;
}

export function canvasFrame(plan:CanvasPlan['plan'],layout:NonNullable<ReturnType<typeof plan.layoutNow>>,
  visibility:Visibility,depth:boolean,order?:ReturnType<typeof previewOrder>){
  const {selectedLayerIds,sessionNodeDisplayIdsByLayer,relationIds,revealedNodeDisplayIds,revealLayerId}=visibility;
  const prepared={...plan.base,layout};
  const sessionHiddenLayerIds=new Set<string>(),sessionRevealedLayerIds=new Set<string>();
  for(const layer of prepared.config.layers){
    const visible=layer.visible||layer.id===revealLayerId||selectedLayerIds?.has(layer.id);
    (visible?sessionRevealedLayerIds:sessionHiddenLayerIds).add(layer.id);
  }
  const frame=composeAuthoredCanvasFrame(prepared,{revealedNodeDisplayIds,
    ...displayFilters(prepared,sessionNodeDisplayIdsByLayer,relationIds),
    useAuthoredLayerDepth:depth,useAuthoredLayerSpace:depth,sessionHiddenLayerIds,sessionRevealedLayerIds,
  },plan.registry.projection);
  return order?{...frame,positions:order.positions,nodePositions:order.nodePositions}:frame;
}
