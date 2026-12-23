import type {LayoutProjection} from './authored-layout.js';
import type {Position} from './index.js';
import {createAuthoredHubSequence} from '../../view-engine/src/authored-hub-position.js';
import type {AuthoredDisplayLayout} from './authored-layout.js';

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
