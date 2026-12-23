import type {LayoutProjection,LayoutSettings,AuthoredDisplayLayout} from './authored-layout.js';
import type {Position} from './index.js';
import {createAuthoredHubSequence} from '../../view-engine/src/authored-hub-position.js';

type Hub={id:string;members:string[]};
type Plane={records:Map<string,Position>;hubs:Hub[]};
type Snapshot=Plane&{points:Position[]};
type Pass=Map<string,Snapshot>;

// Neither caller edits nor a later refinement can poison the raw positions.
const planes=new WeakMap<AuthoredDisplayLayout,Pass>();
export function rememberHubPositions(layout:AuthoredDisplayLayout,pass:Pass){
  if(pass.size)planes.set(layout,pass);
}
function unchanged(old:Snapshot,current:Plane){
  if(old.records.size!==current.records.size||old.hubs.length!==current.hubs.length)return false;
  for(const [id,p] of current.records){
    const q=old.records.get(id);
    if(!q||!Object.is(q.x,p.x)||!Object.is(q.y,p.y))return false;
  }
  return current.hubs.every(({id,members},i)=>{
    const hub=old.hubs[i]!;
    return id===hub.id&&members.length===hub.members.length&&members.every((m,j)=>m===hub.members[j]);
  });
}
function solve({records,hubs}:Plane):Snapshot{
  const place=createAuthoredHubSequence([...records.values()]);
  const points=hubs.map(hub=>{
    const point=place(hub.members.map(id=>records.get(id)!));
    if(!Number.isFinite(point.x)||!Number.isFinite(point.y))throw Error('missing hub position '+hub.id);
    return point;
  });
  return {records,hubs,points};
}

/** Each layer has an independent XY frame. Supply every node of the layers
 * being positioned, including hidden nodes and the earlier hubs on each layer. */
export function placeAuthoredHubs(graph:Pick<LayoutProjection,'nodes'>,positions:Map<string,Position>,
  previous?:AuthoredDisplayLayout):Pass{
  const inputs=new Map<string,Plane>(),result:Pass=new Map();
  const old=previous&&planes.get(previous);
  const nodes=[...graph.nodes].sort((a,b)=>a.renderId<b.renderId?-1:a.renderId>b.renderId?1:0);
  for(const node of nodes)if(node.kind==='aggregate'&&!inputs.has(node.layerId))
    inputs.set(node.layerId,{records:new Map(),hubs:[]});
  if(!inputs.size)return result;
  for(const node of nodes){
    if(node.kind!=='record')continue;
    const position=positions.get(node.renderId);
    if(!position)throw Error('missing layout position '+node.nodeDisplayId);
    inputs.get(node.layerId)?.records.set(node.renderId,{...position});
  }
  // Cross-layer moves can change local membership without changing the hub.
  for(const node of nodes){
    if(node.kind!=='aggregate')continue;
    const {records,hubs}=inputs.get(node.layerId)!;
    hubs.push({id:node.renderId,members:node.memberRenderIds.filter(id=>records.has(id)).sort()});
  }
  const points=new Map<string,Position>();
  for(const [id,plane] of inputs){
    const prior=old?.get(id);
    const next=prior&&unchanged(prior,plane)?prior:solve(plane);
    result.set(id,next);
    next.hubs.forEach((hub,i)=>points.set(hub.id,next.points[i]!));
  }
  for(const node of nodes)if(node.kind==='aggregate')positions.set(node.renderId,{...points.get(node.renderId)!});
  return result;
}

/** All authored record positions are fixed. Check the projected bindings
 * separately, as a filter can change them without moving any display.
 * A hub can displace later hubs, so always solve its entire layer. */
export function reviseAuthoredHubs(before:LayoutProjection,after:LayoutProjection,
  layout:AuthoredDisplayLayout,budget:number,displays?:LayoutSettings['nodeDisplays']):AuthoredDisplayLayout|undefined{
  // Include unresolved displays too, in authored order. Only projected
  // records occupy space when placing hubs on their layer.
  const next=new Map<string,Position>();
  if(displays)for(const {id,position} of displays){
    if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.y))return;
    next.set(id,{x:position.x,y:position.y});
  }
  const nodePositions=displays?next:layout.nodePositions;
  const old=new Map(before.nodes.map(n=>[n.renderId,n]));
  const changed=new Set<string>();
  const positions=new Map<string,Position>(),members=new Map<string,readonly string[]>();
  for(const node of after.nodes){
    const id=node.renderId,prior=old.get(id);
    old.delete(id);
    if(node.kind==='record'){
      const point=nodePositions.get(node.nodeDisplayId),oldPoint=layout.positionsByRenderId.get(id);
      if(!point||prior?.kind==='aggregate'||(!displays&&prior&&prior.layerId!==node.layerId))return;
      if(!prior||prior.layerId!==node.layerId||prior.nodeDisplayId!==node.nodeDisplayId||
        !Object.is(point.x,oldPoint?.x)||!Object.is(point.y,oldPoint?.y)){
        changed.add(node.layerId);
        if(prior)changed.add(prior.layerId);
        positions.set(id,{...point});
      }else positions.set(id,oldPoint!);
      continue;
    }
    if(prior?.kind==='record')return;
    if(!prior||prior.layerId!==node.layerId||prior.memberRenderIds.length!==node.memberRenderIds.length||
      prior.memberRenderIds.some((member,i)=>member!==node.memberRenderIds[i])){
      changed.add(node.layerId);
      if(prior)changed.add(prior.layerId);
      members.set(id,[...node.memberRenderIds].sort());
    }else members.set(id,layout.hubMembers.get(id)!);
  }
  for(const removed of old.values())changed.add(removed.layerId);
  // A changed binding may have removed a member. Never borrow a hub
  // coordinate from a graph that the full solver would reject.
  for(const ids of members.values())if(!ids?.length||ids.some(id=>!positions.has(id)))return;
  const nodes:LayoutProjection['nodes']=[];
  for(const node of after.nodes)if(changed.has(node.layerId)){
    budget-=node.kind==='record'?1:1+node.memberRenderIds.length;
    if(budget<0)return;
    nodes.push(node);
  }
  const updated=new Map<string,Position>();
  for(const node of nodes)if(node.kind==='record')updated.set(node.renderId,positions.get(node.renderId)!);
  placeAuthoredHubs({nodes},updated);
  // Full placement publishes records in projection order, hubs in ID order
  // and memberships in projection order. Preserve all three map contracts.
  for(const id of [...members.keys()].sort()){
    const point=updated.get(id)??layout.positionsByRenderId.get(id);
    if(!point)return;
    positions.set(id,point);
  }
  return {nodePositions,positionsByRenderId:positions,hubMembers:members};
}
