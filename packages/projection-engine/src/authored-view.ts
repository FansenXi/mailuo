import type {AuthoredDisplayConfig,AuthoredGraphProjection,DisplayTarget,ViewDefinition} from '../../core-model/src/index.js';
import {collapsedTopicDisplays,diagnoseAuthoredDisplay,inspectAuthoredDisplay,type AuthoredDisplayGraph,type AuthoredDisplayIssue} from '../../view-engine/src/index.js';
import {hasFrozenJsonProof} from '../../core-model/src/json-data.js';
import {projectAuthoredDisplays,projectedRecord} from './authored-displays.js';

export interface AuthoredViewProjectionOptions {
  /** Temporary visibility changes are session inputs and never rewrite the authored layer. */
  sessionRevealedLayerIds?:ReadonlySet<string>;
  sessionHiddenLayerIds?:ReadonlySet<string>;
  /** Search/selection reveals ancestors within the current layer mask. */
  revealedNodeDisplayIds?:ReadonlySet<string>;
  /** Layout and style preparation require even currently folded descendants. */
  includeCollapsedTopics?:boolean;
  /** Include hidden layers for complete registries. Explicit session masks still win. */
  includeHiddenLayers?:boolean;
  visibleNodeDisplayIds?:ReadonlySet<string>;
  visibleRelationDisplayIds?:ReadonlySet<string>;
  invalidatedTargets?:readonly DisplayTarget[];
}
export type AuthoredViewProjectionResult=
  |{status:'absent'}
  |{status:'occupied';value:unknown}
  |{status:'authored';config:AuthoredDisplayConfig;projection:AuthoredGraphProjection;issues:AuthoredDisplayIssue[]};

/** Resolve an author view without mutating it; callers can fall back when the slot is absent or occupied. */
export function projectAuthoredView(view:ViewDefinition,graph:AuthoredDisplayGraph,
  options:AuthoredViewProjectionOptions={}):AuthoredViewProjectionResult {
  const inspected=inspectAuthoredDisplay(view);
  if(inspected.status!=='authored')return inspected;
  return projectCheckedDisplays(view.id,inspected.config,graph,options);
}

// The caller supplies the last complete, unmasked registry, never a frame.
// A record may be added, removed or reordered without changing any relation.
// Reuse branches only when their immutable definitions and their semantic
// rows are identical, and every endpoint still resolves in the new view.
export function refreshRegistryNodes(viewId:string,config:AuthoredDisplayConfig,graph:AuthoredDisplayGraph,
  prior:{view:ViewDefinition;config:AuthoredDisplayConfig;snapshot:AuthoredDisplayGraph},
  full:AuthoredGraphProjection,cleanBase=false):Extract<AuthoredViewProjectionResult,{status:'authored'}>|undefined{
  const displays=config.relationDisplays;
  if(prior.view.id!==viewId||displays!==prior.config.relationDisplays||!hasFrozenJsonProof(displays)||
      full.issues.length||full.invalidatedTargets.length||full.orphanedOverrides.length)return;
  for(const {relationId} of displays){
    const row=graph.relations.get(relationId);
    if(!row||row!==prior.snapshot.relations.get(relationId)||!hasFrozenJsonProof(row))return;
  }
  // With identical layers, routes, endpoint rows and every original
  // node, a verified clean binding cannot break when a new pin appears.
  const append=cleanBase&&hasFrozenJsonProof(config)&&hasFrozenJsonProof(prior.config)&&
    config.layers===prior.config.layers&&config.transitions===prior.config.transitions&&
    config.nodeDisplays.length>=prior.config.nodeDisplays.length&&
    prior.config.nodeDisplays.every((n,i)=>n===config.nodeDisplays[i]&&graph.records.has(n.entityId));
  if(append){
    const layers=new Set(config.layers.map(l=>l.id));
    for(let i=prior.config.nodeDisplays.length;i<config.nodeDisplays.length;i++){
      const node=config.nodeDisplays[i]!;
      if(!layers.has(node.layerId)||!graph.records.has(node.entityId))return;
    }
  }else if(diagnoseAuthoredDisplay(config,graph).length)return;
  const issues:AuthoredDisplayIssue[]=[];
  const nodes:AuthoredGraphProjection['nodes']=[];
  for(const display of config.nodeDisplays){
    const same=full.nodes[nodes.length];
    nodes.push(same?.kind==='record'&&same.nodeDisplayId===display.id&&same.entityId===display.entityId&&same.layerId===display.layerId
      ?same:projectedRecord(viewId,display));
  }
  // Full projection always places record rows before relation hubs.
  for(const hub of full.nodes)if(hub.kind==='aggregate')nodes.push(hub);
  return {status:'authored',config,projection:{...full,nodes},issues};
}

// A complete registry already resolved roles, semantic filters and branch
// identities. A partially visible relation needs fresh missing-role metadata.
// Give it the normal resolution path, as for invalidated bindings.
function visibleRegistry(full:AuthoredGraphProjection,nodes:Set<string>,relations:Set<string>){
  if(full.issues.length||full.invalidatedTargets.length||full.orphanedOverrides.length)return;
  const edges:AuthoredGraphProjection['edges']=[];
  for(const edge of full.edges){
    if(!relations.has(edge.displayId))continue;
    if(!nodes.has(edge.nodeDisplayId))return;
    edges.push(edge);
  }
  const visible=full.nodes.filter(node=>node.kind==='record'?nodes.has(node.nodeDisplayId):relations.has(node.displayId));
  // Published frames may be mutated by consumers. Never expose a registry
  // row or one of its nested member/semantic arrays through the frame.
  return structuredClone({nodes:visible,edges,issues:[],invalidatedTargets:[],orphanedOverrides:[]});
}

/** Internal projection of an already inspected view. The returned config
 * belongs to the caller. Visibility and topology are evaluated on every call. */
export function projectCheckedDisplays(viewId:string,config:AuthoredDisplayConfig,graph:AuthoredDisplayGraph,
  options:AuthoredViewProjectionOptions,full?:AuthoredGraphProjection,checkedIssues?:readonly AuthoredDisplayIssue[]):Extract<AuthoredViewProjectionResult,{status:'authored'}>{
  const visibleLayers=new Set(config.layers.filter(layer=>
    (layer.visible||options.includeHiddenLayers||(options.sessionRevealedLayerIds?.has(layer.id)??false))&&!(options.sessionHiddenLayerIds?.has(layer.id)??false),
  ).map(layer=>layer.id));
  const folded=options.includeCollapsedTopics?undefined:collapsedTopicDisplays(config.nodeDisplays,options.revealedNodeDisplayIds);
  const visibleNodeDisplayIds=new Set(config.nodeDisplays.filter(node=>visibleLayers.has(node.layerId)&&
    !folded?.has(node.id)&&(options.visibleNodeDisplayIds?.has(node.id)??true)).map(node=>node.id));
  const visibleRelationDisplayIds=new Set(config.relationDisplays.filter(display=>visibleLayers.has(display.layerId)&&
    (options.visibleRelationDisplayIds?.has(display.id)??true)).map(display=>display.id));
  // Folding a participant must not leave a lone spoke ending in space.
  // A multi-party relation still links the remaining visible participants.
  if(folded?.size)for(const display of config.relationDisplays){
    if(!display.branches.some(b=>folded.has(b.nodeDisplayId)))continue;
    const endpoints=new Set(display.branches.filter(b=>visibleNodeDisplayIds.has(b.nodeDisplayId)).map(b=>b.nodeDisplayId));
    if(endpoints.size<2)visibleRelationDisplayIds.delete(display.id);
  }
  const selected=full&&!options.invalidatedTargets?.length?
    visibleRegistry(full,visibleNodeDisplayIds,visibleRelationDisplayIds):undefined;
  const projection:AuthoredGraphProjection=selected??projectAuthoredDisplays({viewId,records:graph.records,relations:graph.relations,
    nodeDisplays:config.nodeDisplays,relationDisplays:config.relationDisplays,visibleNodeDisplayIds,visibleRelationDisplayIds,
    invalidatedTargets:options.invalidatedTargets});
  const issues=checkedIssues?structuredClone([...checkedIssues]):diagnoseAuthoredDisplay(config,graph);
  // A missing author layer is a lost target, not a visibility filter. Carry its affected display
  // or branch identities forward so an explicit prior state can prevent silent reattachment.
  const targets=new Map(projection.invalidatedTargets.map(target=>[targetKey(target),target]));
  for(const issue of issues){
    if(issue.kind==='relation-display'&&issue.reason==='layer-missing'&&issue.displayId){
      const target={displayId:issue.displayId};targets.set(targetKey(target),target);
    }else if(issue.kind==='branch'&&issue.reason==='node-layer-missing'&&issue.displayId&&issue.branchId){
      const target={displayId:issue.displayId,branchId:issue.branchId};targets.set(targetKey(target),target);
    }
  }
  projection.invalidatedTargets=[...targets.values()];
  return {status:'authored',config,projection,issues};
}

const targetKey=(target:DisplayTarget)=>JSON.stringify(target.branchId===undefined
  ?['display',target.displayId]:['branch',target.displayId,target.branchId]);
