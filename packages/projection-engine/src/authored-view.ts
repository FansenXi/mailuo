import {finish} from '../../core-model/src/work-steps.js';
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

// Reuse only a proven prefix of the complete, unmasked registry. A branch
// depends on its display, its relation and its node bindings. Rebuild the
// changed tail through the same validator and projector as a fresh view.
export function refreshRegistry(...args:Parameters<typeof refreshRegistrySteps>){
  return finish(refreshRegistrySteps(...args));
}

export function* refreshRegistrySteps(viewId:string,config:AuthoredDisplayConfig,graph:AuthoredDisplayGraph,
  prior:{view:ViewDefinition;config:AuthoredDisplayConfig;snapshot:AuthoredDisplayGraph},
  full:AuthoredGraphProjection,cleanBase=false):Generator<void,Extract<AuthoredViewProjectionResult,{status:'authored'}>|undefined>{
  const before=prior.config,displays=config.relationDisplays;
  if(prior.view.id!==viewId||!cleanBase||!hasFrozenJsonProof(config)||!hasFrozenJsonProof(before)||
      full.issues.length||full.invalidatedTargets.length||full.orphanedOverrides.length)return;

  let shared=0,processed=0;
  for(const display of displays){
    if(display!==before.relationDisplays[shared])break;
    const row=graph.relations.get(display.relationId);
    if(!row||row!==prior.snapshot.relations.get(display.relationId)||!hasFrozenJsonProof(row))break;
    shared++;
    if((++processed&511)===0)yield;
  }
  if(!shared&&displays.length)return;
  const tail=displays.slice(shared);
  const targets=new Set<string>();
  for(const display of tail)for(const branch of display.branches){
    targets.add(branch.nodeDisplayId);
    if((++processed&511)===0)yield;
  }

  // A checked view already guarantees unique IDs. Identical old nodes,
  // layers and routes cannot acquire a binding issue when appending pins.
  let append=config.layers===before.layers&&config.transitions===before.transitions&&
    config.nodeDisplays.length>=before.nodeDisplays.length;
  if(append&&config.nodeDisplays!==before.nodeDisplays)for(let i=0;i<before.nodeDisplays.length;i++){
    if(before.nodeDisplays[i]!==config.nodeDisplays[i]){append=false;break;}
    if((++processed&1023)===0)yield;
  }
  if(!append&&diagnoseAuthoredDisplay(config,graph).length)return;
  const layers=new Set(config.layers.map(l=>l.id));
  const nodes:AuthoredGraphProjection['nodes']=[],endpoints:AuthoredDisplayConfig['nodeDisplays'][number][]=[];
  for(const display of config.nodeDisplays){
    if((++processed&511)===0)yield;
    if(!graph.records.has(display.entityId)||!layers.has(display.layerId))return;
    if(targets.has(display.id))endpoints.push(display);
    const same=full.nodes[nodes.length];
    nodes.push(same?.kind==='record'&&same.nodeDisplayId===display.id&&same.entityId===display.entityId&&same.layerId===display.layerId
      ?same:projectedRecord(viewId,display));
  }
  const removed=shared<before.relationDisplays.length?
    new Set(before.relationDisplays.slice(shared).map(display=>display.id)):undefined;
  for(let i=before.nodeDisplays.length;i<full.nodes.length;i++){
    const hub=full.nodes[i]!;
    if(hub.kind==='aggregate'&&!removed?.has(hub.displayId))nodes.push(hub);
    if((++processed&1023)===0)yield;
  }
  let edges=removed?full.edges.filter(edge=>!removed.has(edge.displayId)):full.edges;
  if(tail.length){
    // Transitions were proved above. They are unrelated to this subset.
    const added=projectCheckedDisplays(viewId,{...config,nodeDisplays:endpoints,relationDisplays:tail,transitions:[]},
      graph,{includeHiddenLayers:true,includeCollapsedTopics:true});
    if(added.issues.length||added.projection.issues.length||added.projection.invalidatedTargets.length)return;
    for(const node of added.projection.nodes)if(node.kind==='aggregate')nodes.push(node);
    edges=edges.concat(added.projection.edges);
  }
  return {status:'authored',config,projection:{...full,nodes,edges},issues:[]};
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
