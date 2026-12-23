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
  return {viewId:b.viewId,unitScale:b.unitScale,layers:b.config.layers,labels:b.labels,displays,nodes,edges};
}
export function applyTaskChanges(a:AuthoredLayoutTask,b:ReturnType<typeof taskChanges>):AuthoredLayoutTask{
  return {viewId:b.viewId,unitScale:b.unitScale,labels:b.labels,
    config:{layers:b.layers,nodeDisplays:apply(a.config.nodeDisplays,b.displays)},
    graph:{nodes:apply(a.graph.nodes,b.nodes),edges:apply(a.graph.edges,b.edges)}};
}

// Reuse map entries by key, independently of their order. Inserting a
// record before a large group of hubs must not resend the hubs.
function mapChanges<T>(a:ReadonlyMap<string,T>,b:ReadonlyMap<string,T>,equal:(x:T,y:T)=>boolean){
  const order=span([...a.keys()],[...b.keys()],(x,y)=>x===y);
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
  const keys=order?apply([...a.keys()],order):a.keys();
  const out=new Map<string,T>();
  let started=performance.now();
  for(const id of keys){
    const value=changed.get(id)??a.get(id);
    if(value===undefined)throw Error('排布坐标基线不匹配');
    out.set(id,value);
    if((out.size&2047)===0&&performance.now()-started>=5){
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
export type LayoutResponse={id:number;layout:AuthoredDisplayLayout}|{id:number;error:string}|
  {id:number;from:number;changes:ReturnType<typeof layoutChanges>};
export type LayoutBase={id:number;task:AuthoredLayoutTask;layout:AuthoredDisplayLayout};
