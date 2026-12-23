import type {PortablePackV3} from '../../../packages/package-io/src/index.js';
import {hasFrozenJsonProof} from '../../../packages/core-model/src/json-data.js';
import {readAuthoredDisplay} from '../../../packages/view-engine/src/index.js';
import type {Workspace} from './workspace.js';

// A fact about two verified bodies, never a promise attached to a command.
// A skipped publication, a view switch or a detached body loses the proof.
type Rows={kind:'unchanged'|'append'|'replace'|'structural';ids:ReadonlySet<string>};
const unchanged:Rows={kind:'unchanged',ids:new Set()};
function rows<T extends {id:string}>(before:readonly T[],after:readonly T[]):Rows{
  if(before===after)return unchanged;
  const ids=new Set<string>();
  let structure=before.length>after.length;
  for(let i=0;i<after.length;i++){
    const row=after[i]!;
    if(before[i]===row)continue;
    if(i<before.length&&row.id!==before[i]!.id)structure=true;
    ids.add(row.id);
  }
  if(structure){
    // Reorders, removals and arbitrary splices invalidate membership and order.
    const remaining=new Set(after.map(row=>row.id));
    for(const row of before)if(!remaining.has(row.id))ids.add(row.id);
    return {kind:'structural',ids};
  }
  if(after.length>before.length)return {kind:ids.size===after.length-before.length?'append':'structural',ids};
  return ids.size?{kind:'replace',ids}:unchanged;
}

function changes(before:PortablePackV3,after:PortablePackV3){
  const records=rows(before.records,after.records);
  const relations=rows(before.relations,after.relations);
  const sources=rows(before.sources,after.sources);
  const schema=before.schema!==after.schema;
  const preservesTypes=!schema||[rows(before.schema.recordTypes,after.schema.recordTypes),
    rows(before.schema.relationTypes,after.schema.relationTypes)].every(r=>r.kind==='append'||r.kind==='unchanged');
  return {records,relations,sources,schema,preservesTypes,
    graphUnchanged:!schema&&records===unchanged&&relations===unchanged&&sources===unchanged};
}
type GraphChanges=ReturnType<typeof changes>;
const pairs=new WeakMap<Workspace['exchangeState'],WeakMap<Workspace['exchangeState'],GraphChanges>>();

export function trackPublication(prior:Workspace,before:PortablePackV3,current:Workspace,after:PortablePackV3){
  if(before.id!==after.id||!hasFrozenJsonProof(before)||!hasFrozenJsonProof(after))return;
  const graph=changes(before,after);
  pairs.set(current.exchangeState,new WeakMap([[prior.exchangeState,graph]]));
  return graph;
}

export function publicationChanges(prior:Workspace,current:Workspace){
  const graph=pairs.get(current.exchangeState)?.get(prior.exchangeState);
  if(!graph||prior.view.id!==current.view.id||!hasFrozenJsonProof(prior.view)||!hasFrozenJsonProof(current.view))return;
  const a=readAuthoredDisplay(prior.view),b=readAuthoredDisplay(current.view);
  if(!a||!b)return;
  const nodes=rows(a.nodeDisplays,b.nodeDisplays);
  const lines=rows(a.relationDisplays,b.relationDisplays);
  const layers=rows(a.layers,b.layers);
  // Only additive edits to an unchanged coordinate system can keep the
  // old pick surface interactive. A deleted/rebound display may never hit.
  const additive=(r:Rows)=>r.kind==='unchanged'||r.kind==='append';
  const stableTargets=graph.preservesTypes&&layers===unchanged&&[nodes,lines,graph.records,graph.relations,graph.sources].every(additive);
  return {...graph,nodes,lines,layers,stableTargets};
}
export type PublicationChanges=ReturnType<typeof publicationChanges>;
