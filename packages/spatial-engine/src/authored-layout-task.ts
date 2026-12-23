import {reviseAuthoredHubs} from '../../layout-engine/src/authored-hubs.js';
import {layoutAuthoredDisplays,layoutWithoutSolver,type AuthoredDisplayLayout,type LayoutProjection,type LayoutSettings} from '../../layout-engine/src/authored-layout.js';
import type {ReusableAuthoredLayout} from './authored-spatial.js';
import {explicitAuthoredLayerLayoutMode} from '../../view-engine/src/authored-layer-layout.js';
import type {LayoutMetrics} from './authored-layout-labels.js';
import {refineAuthoredLayout,usesLabelRefinement} from './authored-layout-refinement.js';

/** Geometry and measured footprints only. All solver and refinement rules
 * are shared by the local, server and worker executions. */
export interface AuthoredLayoutTask {
  viewId:string;
  config:LayoutSettings;
  graph:LayoutProjection;
  unitScale:number;
  labels:LayoutMetrics;
}

export function authoredLayoutKey({viewId,config,graph,unitScale,labels}:AuthoredLayoutTask){
  // Recompute for topology, position or a changed label footprint; selection,
  // visibility and the reader's camera do not change the layout.
  return JSON.stringify([viewId,unitScale,
    config.layers.map(layer=>{const raw=layer as unknown as Record<string,unknown>;return [layer.id,raw.mailuoLayoutMode,raw.mailuoLayerDepth];}),
    config.nodeDisplays.map(node=>[node.id,node.layerId,node.position,node.mailuoParentDisplayId,node.mailuoTopicSide]),
    graph.nodes.map(node=>node.kind==='record'
      ?[node.kind,node.renderId,node.nodeDisplayId,node.layerId]
      :[node.kind,node.renderId,node.displayId,node.layerId,node.memberRenderIds]),
    graph.edges.map(edge=>[edge.renderId,edge.relationId,edge.displayId,edge.source,edge.target]),
    [...labels.nodes].map(([id,label])=>[id,label.width,label.height]),
    [...labels.edges].map(([id,label])=>[id,label.width,label.height,label.scope])]);
}

// Compare the exact solver inputs of two in-memory plans. No digest or
// serialized graph is needed. Only the current and preview plans are owners.
export type LayoutIdentity=(task:AuthoredLayoutTask)=>string;
function equalRows<T>(a:readonly T[],b:readonly T[],same:(a:T,b:T)=>boolean){
  if(a===b)return true;
  if(a.length!==b.length)return false;
  for(let i=0;i<a.length;i++)if(a[i]!==b[i]&&!same(a[i]!,b[i]!))return false;
  return true;
}

function sameMetrics(a:LayoutMetrics['edges'],b:LayoutMetrics['edges']){
  if(a===b)return true;
  if(a.size!==b.size)return false;
  const other=b.entries();
  for(const [id,label] of a){
    const entry=other.next().value;
    if(!entry||entry[0]!==id)return false;
    const next=entry[1];
    if(label!==next&&(label.width!==next.width||label.height!==next.height||label.scope!==next.scope))return false;
  }
  return true;
}

function samePlanes(a:AuthoredLayoutTask,b:AuthoredLayoutTask):boolean{
  if(a.viewId!==b.viewId||a.unitScale!==b.unitScale)return false;
  const depth=(layer:LayoutSettings['layers'][number])=>'mailuoLayerDepth' in layer?layer.mailuoLayerDepth:undefined;
  return equalRows(a.config.layers,b.config.layers,(x,y)=>x.id===y.id&&x.mailuoLayoutMode===y.mailuoLayoutMode&&
      JSON.stringify(depth(x))===JSON.stringify(depth(y)));
}

function sameDisplayInputs(a:AuthoredLayoutTask,b:AuthoredLayoutTask){
  return samePlanes(a,b)&&equalRows(a.config.nodeDisplays,b.config.nodeDisplays,(x,y)=>x.id===y.id&&x.layerId===y.layerId&&
      Object.is(x.position?.x,y.position?.x)&&Object.is(x.position?.y,y.position?.y)&&
      x.mailuoParentDisplayId===y.mailuoParentDisplayId&&x.mailuoTopicSide===y.mailuoTopicSide);
}

function sameProjectedNodes(a:AuthoredLayoutTask,b:AuthoredLayoutTask){
  return equalRows(a.graph.nodes,b.graph.nodes,(x,y)=>x.renderId===y.renderId&&x.layerId===y.layerId&&
      (x.kind==='record'?y.kind==='record'&&x.nodeDisplayId===y.nodeDisplayId:
        y.kind==='aggregate'&&x.displayId===y.displayId&&equalRows(x.memberRenderIds,y.memberRenderIds,(l,r)=>l===r)));
}

export function sameLayoutInputs(a:AuthoredLayoutTask,b:AuthoredLayoutTask):boolean{
  return sameDisplayInputs(a,b)&&sameProjectedNodes(a,b)&&
    equalRows(a.graph.edges,b.graph.edges,(x,y)=>x.renderId===y.renderId&&x.relationId===y.relationId&&
      x.displayId===y.displayId&&x.source===y.source&&x.target===y.target)&&
    sameMetrics(a.labels.nodes,b.labels.nodes)&&sameMetrics(a.labels.edges,b.labels.edges);
}

// Complete manual coordinates are independent of the edge list. Captions
// and automatic placements depend on that list and need a separate pass.
export function reviseFixedPlacement(a:AuthoredLayoutTask,b:AuthoredLayoutTask,
  layout:AuthoredDisplayLayout,budget:number){
  if(usesLabelRefinement(a.config,a.graph)||usesLabelRefinement(b.config,b.graph)||
    !allDisplaysPositioned(a.config)||!allDisplaysPositioned(b.config))return;
  const stable=sameDisplayInputs(a,b);
  if(!stable&&!samePlanes(a,b))return;
  if(stable&&sameProjectedNodes(a,b))return layout;
  return reviseAuthoredHubs(a.graph,b.graph,layout,budget,stable?undefined:b.config.nodeDisplays);
}

export function solveAuthoredLayout({viewId,config,graph,unitScale,labels}:AuthoredLayoutTask,previous?:AuthoredDisplayLayout){
  return layoutAuthoredDisplays(viewId,config,graph,{
    previous,refine:raw=>refineAuthoredLayout(config,graph,raw,unitScale,labels),
  });
}

// Fully placed manual layers never need a solver. Legacy coordinates have
// the same meaning unless the author explicitly chose automatic placement.
// Empty layers impose no constraints.
export function allDisplaysPositioned(config:LayoutSettings){
  const occupied=new Set<string>();
  for(const node of config.nodeDisplays){
    if(!node.position)return false;
    occupied.add(node.layerId);
  }
  return config.layers.every(layer=>!occupied.has(layer.id)||explicitAuthoredLayerLayoutMode(layer)!=='auto');
}

// Always bind both placement functions to the new geometry. Sharing an
// unchanged projection never authorizes reusing a previous layout closure.
export function bindAuthoredLayout(task:AuthoredLayoutTask,identify:LayoutIdentity=authoredLayoutKey){
  const {viewId,config,graph,unitScale,labels}=task;
  const layoutKey=identify(task);
  const refine=(raw:AuthoredDisplayLayout)=>refineAuthoredLayout(config,graph,raw,unitScale,labels);
  const layoutNow=(previous?:AuthoredDisplayLayout)=>{
    // A small grid fits in the edit render. Caption refinement for large
    // sets of unlinked notes still belongs on the layout worker.
    const {layers,nodeDisplays}=config;
    const local=layers.length===1&&!graph.edges.length&&
      (nodeDisplays.length<=12||nodeDisplays.some(n=>n.mailuoParentDisplayId));
    if(!local&&!allDisplaysPositioned(config))return;
    return layoutWithoutSolver(viewId,config,graph,{previous,refine});
  };
  const layout=async(previous?:ReusableAuthoredLayout)=>previous?.status==='authored'&&previous.layoutKey===layoutKey?previous.layout:
    await solveAuthoredLayout(task,previous?.status==='authored'?previous.layout:undefined);
  return {layoutKey,layoutNow,layout};
}
