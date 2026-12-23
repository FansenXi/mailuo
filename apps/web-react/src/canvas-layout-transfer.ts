import type {LayoutBuffer} from './canvas-layout-buffer.js';
import type {AuthoredDisplayLayout,Position} from '../../../packages/layout-engine/src/index.js';
import type {AuthoredLayoutTask} from '../../../packages/spatial-engine/src/authored-layout-task.js';
import {yieldCanvasTask} from './canvas-schedule.js';

// The wire carries only placement inputs. Each new pair uses the last
// successful job on this port as its base, including unpublished previews.
type Span<T>={start:number;remove:number;insert:T[]};
function span<T>(a:readonly T[],b:readonly T[],equal:(x:T,y:T)=>boolean):Span<T>|undefined{
  if(a===b)return;
  let start=0,left=a.length,right=b.length;
  while(start<left&&start<right&&equal(a[start]!,b[start]!))start++;
  if(start===left&&start===right)return;
  while(start<left&&start<right&&equal(a[left-1]!,b[right-1]!)){left--;right--;}
  return {start,remove:left-start,insert:b.slice(start,right)};
}
function apply<T>(rows:T[],edit?:Span<T>):T[];
function apply<T>(rows:readonly T[],edit?:Span<T>):readonly T[];
function apply<T>(rows:readonly T[],edit?:Span<T>):readonly T[]{
  if(!edit)return rows;
  return rows.slice(0,edit.start).concat(edit.insert,rows.slice(edit.start+edit.remove));
}
function members(a:readonly string[],b:readonly string[]){
  return a===b||a.length===b.length&&a.every((id,i)=>id===b[i]);
}
function point(a:Position,b:Position){
  return a===b||Object.is(a.x,b.x)&&Object.is(a.y,b.y);
}
/** Copy only solver inputs across the thread boundary. Metadata, text
 * and opaque extensions may belong to the local editor only. */
export function compactTask({viewId,unitScale,config,graph,labels}:AuthoredLayoutTask){
  const nodes=graph.nodes.map(node=>{
    const {kind,renderId,layerId}=node;
    return kind==='record'?{kind,renderId,layerId,nodeDisplayId:node.nodeDisplayId}:
      {kind,renderId,layerId,displayId:node.displayId,memberRenderIds:node.memberRenderIds};
  });
  const edges=graph.edges.map(({renderId,relationId,displayId,source,target})=>
    ({renderId,relationId,displayId,source,target}));
  const layers=config.layers.map(layer=>{
    const {id,name,visible,mailuoLayoutMode}=layer;
    const depth='mailuoLayerDepth' in layer?{mailuoLayerDepth:layer.mailuoLayerDepth}:{};
    return {id,name,visible,mailuoLayoutMode,...depth};
  });
  const nodeDisplays=config.nodeDisplays.map(({id,entityId,layerId,mailuoParentDisplayId,mailuoTopicSide,position})=>({
    id,entityId,layerId,mailuoParentDisplayId,mailuoTopicSide,position:position&&{x:position.x,y:position.y},
  }));
  return {viewId,unitScale,config:{layers,nodeDisplays},graph:{nodes,edges},labels:{
    nodes:new Map([...labels.nodes].map(([id,{width,height}])=>[id,{width,height}])),
    edges:new Map([...labels.edges].map(([id,{width,height,scope}])=>[id,{width,height,scope}])),
  }} satisfies AuthoredLayoutTask;
}

export function taskChanges(a:AuthoredLayoutTask,b:AuthoredLayoutTask){
  // Layers and measured metrics are small relative to the projected
  // displays. Send them verbatim, including order and optional metadata.
  const displays=span(a.config.nodeDisplays,b.config.nodeDisplays,(x,y)=>x===y||
    x.id===y.id&&x.entityId===y.entityId&&x.layerId===y.layerId&&x.mailuoParentDisplayId===y.mailuoParentDisplayId&&
    x.mailuoTopicSide===y.mailuoTopicSide&&(x.position===y.position||!!x.position&&!!y.position&&point(x.position,y.position)));
  const nodes=span(a.graph.nodes,b.graph.nodes,(x,y)=>x===y||x.renderId===y.renderId&&x.layerId===y.layerId&&
    (x.kind==='record'?y.kind==='record'&&x.nodeDisplayId===y.nodeDisplayId:
      y.kind==='aggregate'&&x.displayId===y.displayId&&members(x.memberRenderIds,y.memberRenderIds)));
  const edges=span(a.graph.edges,b.graph.edges,(x,y)=>x===y||x.renderId===y.renderId&&x.relationId===y.relationId&&
    x.displayId===y.displayId&&x.source===y.source&&x.target===y.target);
  // Compare the original immutable rows before allocating transport objects.
  const edit=compactTask({...b,config:{layers:b.config.layers,nodeDisplays:displays?.insert??[]},
    graph:{nodes:nodes?.insert??[],edges:edges?.insert??[]}});
  if(displays)displays.insert=edit.config.nodeDisplays;
  if(nodes)nodes.insert=edit.graph.nodes;
  if(edges)edges.insert=edit.graph.edges;
  return {viewId:edit.viewId,unitScale:edit.unitScale,layers:edit.config.layers,labels:edit.labels,displays,nodes,edges};
}
export function applyTaskChanges(a:AuthoredLayoutTask,b:ReturnType<typeof taskChanges>):AuthoredLayoutTask{
  return {viewId:b.viewId,unitScale:b.unitScale,labels:b.labels,
    config:{layers:b.layers,nodeDisplays:apply(a.config.nodeDisplays,b.displays)},
    graph:{nodes:apply(a.graph.nodes,b.nodes),edges:apply(a.graph.edges,b.edges)}};
}

// Reuse map entries by key, independently of their order. Inserting a
// record before a large group of hubs must not resend the hubs.
function mapChanges<T>(a:ReadonlyMap<string,T>,b:ReadonlyMap<string,T>,equal:(x:T,y:T)=>boolean){
  if(a===b)return;
  // Most rows share their key and ordinal. Allocate key arrays only for
  // a mismatched tail (for example inserting a record before the hubs).
  const left=a.keys(),right=b.keys();
  let order:Span<string>|undefined;
  for(let start=0;;start++){
    const x=left.next(),y=right.next();
    if(x.done&&y.done)break;
    if(x.value===y.value)continue;
    const before=x.done?[]:[x.value,...left],after=y.done?[]:[y.value,...right];
    const tail=span(before,after,(u,v)=>u===v)!;
    order={...tail,start};
    break;
  }
  const changed=new Map<string,T>();
  for(const [id,value] of b){
    const prior=a.get(id);
    if(prior===undefined||!equal(prior,value))changed.set(id,value);
  }
  if(order||changed.size)return {order,changed};
}
export function layoutChanges(a:AuthoredDisplayLayout,b:AuthoredDisplayLayout){
  const {nodePositions,positionsByRenderId,hubMembers,...placements}=b;
  return {placements,coords:mapChanges(a.nodePositions,nodePositions,point),
    render:mapChanges(a.positionsByRenderId,positionsByRenderId,point),
    members:mapChanges(a.hubMembers,hubMembers,members)};
}
async function updateMap<T>(a:ReadonlyMap<string,T>,delta:ReturnType<typeof mapChanges<T>>){
  if(!delta)return a;
  const {order,changed}=delta;
  const out=new Map<string,T>();
  let started=performance.now(),index=0;
  const rows=a.entries();
  while(true){
    if(order&&index===order.start){
      for(const id of order.insert){
        const value=changed.get(id)??a.get(id);
        if(value===undefined)throw Error('排布坐标基线不匹配');
        out.set(id,value);
        if((out.size&2047)===0&&performance.now()-started>=5){
          await yieldCanvasTask();
          started=performance.now();
        }
      }
    }
    const entry=rows.next();
    if(entry.done)break;
    const [id,value]=entry.value;
    if(!order||index<order.start||index>=order.start+order.remove)out.set(id,changed.get(id)??value);
    if((++index&2047)===0&&performance.now()-started>=5){
      await yieldCanvasTask();
      started=performance.now();
    }
  }
  return out;
}
export async function applyLayoutChanges(base:AuthoredDisplayLayout,delta:ReturnType<typeof layoutChanges>):Promise<AuthoredDisplayLayout>{
  return {...delta.placements,nodePositions:await updateMap(base.nodePositions,delta.coords),
    positionsByRenderId:await updateMap(base.positionsByRenderId,delta.render),
    hubMembers:await updateMap(base.hubMembers,delta.members)};
}

export type LayoutRequest={id:number;task:AuthoredLayoutTask}|{id:number;from:number;changes:ReturnType<typeof taskChanges>};
export type LayoutResponse={id:number;buffer:LayoutBuffer}|{id:number;layout:AuthoredDisplayLayout}|{id:number;error:string}|
  {id:number;from:number;changes:ReturnType<typeof layoutChanges>};
export type LayoutBase={id:number;task:AuthoredLayoutTask;layout:AuthoredDisplayLayout};
