import {indexTopicChild} from '../../../packages/view-engine/src/topic-hierarchy.ts';
import {finish} from '../../../packages/core-model/src/work-steps.ts';
import type {AuthoredDisplayConfig,AuthoredViewNodeDisplay} from '../../../packages/core-model/src/index.js';
import type {Workspace} from './workspace';

// Detach one set of maps per editor for the read-only panel tree. A sealed
// projection can share its deeply frozen rows. Drafts own their values.
export function readPanelData(editor:Workspace['editor'],rendered?:EditorPanelData):EditorPanelData{
  if(rendered?.editor===editor)return rendered;
  const snapshot=editor.panelSnapshot?.()??editor.snapshot,schema=editor.schema;
  const definitions=schema.toJSON();
  return {editor,snapshot,schema,definitions,
    recordTypes:new Map(definitions.recordTypes.map(type=>[type.id,type])),
    relationTypes:new Map(definitions.relationTypes.map(type=>[type.id,type]))};
}

/** One window's queued handlers may read a new version before its React
 * render, or outlive the render that captured them. Resolve using the
 * exact editor handle without holding older versions alive. */
export function createPanelReader(){
  const panels=new WeakMap<Workspace['editor'],EditorPanelData>();
  return (editor:Workspace['editor']):EditorPanelData=>{
    const existing=panels.get(editor);
    if(existing)return existing;
    const data=readPanelData(editor);
    panels.set(editor,data);
    return data;
  };
}

type Definitions=ReturnType<Workspace['editor']['schema']['toJSON']>;
export interface EditorPanelData {
  readonly editor:Workspace['editor'];
  readonly snapshot:Workspace['editor']['snapshot'];
  readonly schema:Workspace['editor']['schema'];
  readonly definitions:Definitions;
  readonly recordTypes:ReadonlyMap<string,Definitions['recordTypes'][number]>;
  readonly relationTypes:ReadonlyMap<string,Definitions['relationTypes'][number]>;
}

// Number equal display labels by occurrence within a layer. Counting
// occurrences first avoids searching every display again for each label.
export function displayLabels(displays:readonly AuthoredViewNodeDisplay[],recordName:(id:string)=>string):ReadonlyMap<string,string>{
  const layers=new Map<string,Map<string,string[]>>();
  for(const node of displays){
    let names=layers.get(node.layerId);
    if(!names)layers.set(node.layerId,names=new Map());
    const label=recordName(node.entityId);
    const ids=names.get(label);
    if(ids)ids.push(node.id);
    else names.set(label,[node.id]);
  }
  const result=new Map<string,string>();
  for(const names of layers.values())for(const [label,ids] of names){
    ids.forEach((id,index)=>result.set(id,ids.length===1?label:`${label} · 同名第 ${index+1} 个`));
  }
  return result;
}

// The layer directory follows display ownership, not record identity. Preserve
// author order within each layer and leave orphan diagnostics to the view.
export function groupLayerDisplays(config:AuthoredDisplayConfig|undefined){
  return finish(indexLayerDisplays(config)).layerGroups;
}

export type DisplayIndex=ReturnType<typeof indexLayerDisplays> extends Generator<unknown,infer Rows>?Rows:never;

export function* indexLayerDisplays(config:AuthoredDisplayConfig|undefined){
  const nodeById=new Map<string,AuthoredViewNodeDisplay>();
  const children=new Map<string,string[]>();
  let hasCollapsed=false;
  let scanned=0;
  const groups=new Map<string,{
    nodes:AuthoredViewNodeDisplay[];
    relations:AuthoredDisplayConfig['relationDisplays'][number][];
  }>();
  if(!config)return {layerGroups:groups,nodeById,children,hasCollapsed};
  for(const layer of config.layers)groups.set(layer.id,{nodes:[],relations:[]});
  for(const node of config.nodeDisplays){
    if((++scanned&1023)===0)yield;
    nodeById.set(node.id,node);
    indexTopicChild(children,node);
    if(node.mailuoCollapsed)hasCollapsed=true;
    groups.get(node.layerId)?.nodes.push(node);
  }
  for(const line of config.relationDisplays){
    if((++scanned&1023)===0)yield;
    groups.get(line.layerId)?.relations.push(line);
  }
  return {layerGroups:groups,nodeById,children,hasCollapsed};
}

type LayerRows={id:string;label:string}[];
export interface LayerDirectoryEntry {
  nodeCount:number;
  relationCount:number;
  nodeLabels:()=>ReadonlyMap<string,string>;
  rows:()=>{nodes:LayerRows;relations:LayerRows};
}

// Counts and display order come from the same membership index. A closed
// directory does not need formatted relationship names. A context picker can
// request just the names on its own layer without formatting the others.
export function layerDirectory(groups:ReturnType<typeof groupLayerDisplays>,recordName:(id:string)=>string,
  describe:(rows:AuthoredDisplayConfig['relationDisplays'])=>LayerRows){
  const directory=new Map<string,LayerDirectoryEntry>();
  for(const [id,{nodes,relations}] of groups){
    let names:ReadonlyMap<string,string>|undefined;
    let rows:ReturnType<LayerDirectoryEntry['rows']>|undefined;
    const nodeLabels=()=>names??=displayLabels(nodes,recordName);
    directory.set(id,{
      nodeCount:nodes.length,relationCount:relations.length,nodeLabels,
      rows:()=>rows??={
        nodes:nodes.map(node=>({id:node.id,label:nodeLabels().get(node.id)!})),
        relations:describe(relations),
      },
    });
  }
  return directory;
}
