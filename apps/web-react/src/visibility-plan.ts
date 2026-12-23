import {finish,type Work} from '../../../packages/core-model/src/work-steps.js';
import {hasFrozenJsonProof} from '../../../packages/core-model/src/json-data.js';
import type {AuthoredDisplayConfig} from '../../../packages/core-model/src/index.js';
import {usesLabelRefinement} from '../../../packages/spatial-engine/src/authored-layout-refinement.js';
import {prepareAuthoredStyles} from '../../../packages/presentation-engine/src/index.js';
import {captureSpatialGraph,projectCapturedSpatial,resolveAuthoredLayoutLabels,type AuthoredLayoutPlan,type LayoutLabel,type LayoutLabels} from '../../../packages/spatial-engine/src/index.js';
import {bindAuthoredLayout,type LayoutIdentity} from '../../../packages/spatial-engine/src/authored-layout-task.js';
import {AUTHORED_DISPLAY_KEY,checkAuthoredDisplay} from '../../../packages/view-engine/src/index.js';
import {sameOrderedJson} from '../../../packages/workspace-commands/src/value-equality.js';
import type {EditorPanelData} from './editor-panel-data.js';
import {capturePublishedGraph,isPublishedGraph,type Workspace} from './workspace.js';

type Plan=Extract<AuthoredLayoutPlan,{status:'authored'}>;
type Measure=(labels:LayoutLabels)=>LayoutLabels;

export interface CanvasPlan {
  scope:string;
  data:EditorPanelData;
  plan:Plan&{registry:{referenceLabels:LayoutLabels}};
  labels:LayoutLabels;
}

type Layer=AuthoredDisplayConfig['layers'][number];
type Node=AuthoredDisplayConfig['nodeDisplays'][number];

// Full projection includes hidden layers and folded descendants. Its
// targets depend on display order and membership, not the layer name,
// plane order or the topic tree. Unknown extensions must still match.
function layerContent(layer:Layer){
  const {visible,name,mailuoLayoutMode,mailuoLayerDepth,mailuoLayerSpace,...content}=layer as Layer&Record<string,unknown>;
  return content;
}
function nodeContent({position,fixed,mailuoParentDisplayId,mailuoCollapsed,...content}:Node){return content;}

// Measurement callbacks own and can change every scalar in their copy.
// Start from reference widths even if a newly loaded font is narrower.
function measureReference({nodes,edges}:LayoutLabels,measure:Measure){
  if(!nodes.size&&!edges.size)return {nodes,edges};
  const copy=(source:Map<string,LayoutLabel>)=>{
    const result=new Map<string,LayoutLabel>();
    for(const [id,label] of source)result.set(id,{...label});
    return result;
  };
  return measure({nodes:copy(nodes),edges:copy(edges)});
}

// Projection binds records by membership, never by their fields. Relations
// carry roles, visibility and semantic metadata, so changes there rebuild.
// Compare against the captured graph, not a mutable UI map or a revision ID.
function* contentPlan(previous:CanvasPlan,workspace:Workspace,data:EditorPanelData,after:ReturnType<typeof captureSpatialGraph>,measure:Measure,identify?:LayoutIdentity):Work<CanvasPlan|undefined>{
  const {plan:{base,registry:old},scope}=previous;
  const before=base.snapshot;
  if(!sameOrderedJson(workspace.view,base.view)||!sameOrderedJson(workspace.presentation,base.presentation)||
      !sameOrderedJson(previous.data.definitions,data.definitions)||
      before.records.size!==after.records.size||before.relations.size!==after.relations.size)return;
  const prior=before.relations.values();
  let processed=0;
  for(const row of after.relations.values()){
    if(!sameOrderedJson(row,prior.next().value))return;
    if((++processed&1023)===0)yield;
  }
  const refine=usesLabelRefinement(base.config,old.projection);
  const changedRecords=new Set<string>();
  for(const [id,row] of after.records){
    if((++processed&1023)===0)yield;
    const existing=before.records.get(id);
    if(!existing)return;
    if(refine&&row!==existing)changedRecords.add(id);
  }
  const snapshot=after;
  const {config,view,presentation,unitScale}=base;
  const styles=old.styles.status==='absent'?old.styles:prepareAuthoredStyles(view,snapshot,{schema:data.definitions});
  const referenceLabels=refine?resolveAuthoredLayoutLabels(config.layers,old.projection,snapshot,presentation,styles,
    data.definitions,{previous:old.referenceLabels,changedRecords}):old.referenceLabels;
  const registry={projection:old.projection,styles,referenceLabels,checkedIssues:old.checkedIssues};
  const labels=measureReference(referenceLabels,measure);
  const {layoutKey,layoutNow,layout}=bindAuthoredLayout({viewId:view.id,config,graph:registry.projection,unitScale,labels},identify);
  return {scope,data,labels,plan:{status:'authored',base:{...base,snapshot,layoutKey},registry,layoutNow,layout}};
}

function geometryPlan(previous:CanvasPlan,workspace:Workspace,measure:Measure,identify?:LayoutIdentity):CanvasPlan|undefined{
  const {plan:{base,registry:old},data,scope}=previous;
  const display=workspace.view[AUTHORED_DISPLAY_KEY];
  if(!checkAuthoredDisplay(display)||display.layers.length!==base.config.layers.length||
      display.nodeDisplays.length!==base.config.nodeDisplays.length||!sameOrderedJson(base.presentation,workspace.presentation))return;
  const byId=new Map(base.config.layers.map(layer=>[layer.id,layer]));
  let relabel=false;
  for(const [i,layer] of display.layers.entries()){
    const prior=byId.get(layer.id);
    if(!prior||!sameOrderedJson(layerContent(layer),layerContent(prior)))return;
    if(prior.name!==layer.name||base.config.layers[i]!==prior)relabel=true;
  }
  if(!display.nodeDisplays.every((node,i)=>sameOrderedJson(nodeContent(node),nodeContent(base.config.nodeDisplays[i]))))return;
  const {layers,nodeDisplays}=display;
  const candidate={...base.config,layers,nodeDisplays};
  if(!sameOrderedJson({...base.view,[AUTHORED_DISPLAY_KEY]:candidate},workspace.view))return;
  const config={...base.config,...structuredClone({layers,nodeDisplays})};
  const view={...base.view,[AUTHORED_DISPLAY_KEY]:config};

  // Font loading can change the footprint without changing a single record.
  const registry=relabel&&usesLabelRefinement(config,old.projection)?{...old,referenceLabels:resolveAuthoredLayoutLabels(
    config.layers,old.projection,base.snapshot,base.presentation,old.styles,data.definitions)}:old;
  const labels=measureReference(registry.referenceLabels,measure);
  const {layoutKey,layoutNow,layout}=bindAuthoredLayout({viewId:view.id,config,graph:registry.projection,unitScale:base.unitScale,labels},identify);
  return {scope,data,labels,plan:{status:'authored',base:{...base,view,config,layoutKey},registry,layoutNow,layout}};
}

/** The one previous plan belongs to a committed render of this canvas.
 * Reuse is limited to checked revisions with matching dependencies. */
export function planCanvas(...input:Parameters<typeof canvasPlanSteps>):CanvasPlan|undefined{
  return finish(canvasPlanSteps(...input));
}

export function* canvasPlanSteps(scope:string,workspace:Workspace,data:EditorPanelData,measure:Measure,
  previous?:CanvasPlan,identify?:LayoutIdentity):Work<CanvasPlan|undefined>{
  if(workspace.editor!==data.editor)return;
  const reusable=previous?.scope===scope&&isPublishedGraph(previous.data.editor)&&isPublishedGraph(workspace.editor);
  if(reusable&&previous.data===data){
    const refreshed=geometryPlan(previous,workspace,measure,identify);
    if(refreshed)return refreshed;
  }
  const view=hasFrozenJsonProof(workspace.view)?workspace.view:structuredClone(workspace.view);
  const snapshot=(yield* capturePublishedGraph(workspace.editor))??captureSpatialGraph(data.snapshot);
  yield;
  if(reusable&&previous.data!==data){
    const refreshed=yield* contentPlan(previous,workspace,data,snapshot,measure,identify);
    if(refreshed)return refreshed;
  }
  let labels:LayoutLabels|undefined,referenceLabels:LayoutLabels|undefined;
  const plan=yield* projectCapturedSpatial({view,snapshot,schema:data.definitions,presentation:workspace.presentation,
    labelsForPlacementOnly:true,measureLabels:raw=>{referenceLabels=raw;return labels=measureReference(raw,measure);}},identify,reusable?previous.plan:undefined);
  if(plan.status==='authored'&&labels&&referenceLabels)
    return {scope,data,plan:{...plan,registry:{...plan.registry,referenceLabels}},labels};
}
