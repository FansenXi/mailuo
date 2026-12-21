import type {AuthoredDisplayConfig,AuthoredViewNodeDisplay,GraphSnapshot,ProjectedAuthoredBranch,RelationTypeDefinition} from '../../core-model/src/index.js';
import {primarySemanticId} from '../../core-model/src/relation-semantics.js';
import {collapsedTopicDisplays} from '../../view-engine/src/topic-hierarchy.js';
import {authoredLayerLayoutMode} from '../../view-engine/src/authored-layer-layout.js';
import {layoutTopicForest} from '../../layout-engine/src/topic-layout.js';
import {projectAuthoredDisplays} from './authored-displays.js';

export interface ReadingInput {
  viewId:string;
  config:AuthoredDisplayConfig;
  graph:Pick<GraphSnapshot,'records'|'relations'>;
  relationTypes:readonly RelationTypeDefinition[];
  recordName:(id:string)=>string;
}
export interface Publication {
  title:string;
  selected:ReadonlySet<string>;
  descriptions:boolean;
  notes:boolean;
  relations:boolean;
}
type Node={id:number;name:string;x:number;y:number;parent?:number;body?:string;note?:string;also?:number};
type Connection={name:string;ends:{node:number;role:string}[]};
type Layer={name:string;nodes:Node[];links:Connection[]};
export type ReadingDocument={title:string;layers:Layer[];routes:[number,number][]};
const text=(value:unknown)=>typeof value==='string'?value.trim():'';

// Source objects, extension bags and project IDs never enter the document.
// Visibility is a projection over occurrences, not a property of a record.
export function readingGroups({config,graph}:ReadingInput){
  const hidden=collapsedTopicDisplays(config.nodeDisplays);
  const byLayer=new Map<string,AuthoredViewNodeDisplay[]>();
  for(const node of config.nodeDisplays){
    if(hidden.has(node.id)||!graph.records.has(node.entityId))continue;
    const rows=byLayer.get(node.layerId)??[];
    rows.push(node);byLayer.set(node.layerId,rows);
  }
  return config.layers.map(layer=>({layer,nodes:byLayer.get(layer.id)??[]})).filter(g=>g.nodes.length);
}

export function createReadingDocument(input:ReadingInput,options:Publication):ReadingDocument{
  const {config,graph,viewId,recordName,relationTypes}=input;
  const document:ReadingDocument={title:options.title.trim(),layers:[],routes:[]};
  const publicIds=new Map<string,number>(),byRecord=new Map<string,number>();
  const included=new Map<string,Layer>();
  for(const {layer,nodes} of readingGroups(input)){
    const chosen=nodes.filter(n=>options.selected.has(n.id));
    if(!chosen.length)continue;
    const out:Layer={name:layer.name,nodes:[],links:[]};
    included.set(layer.id,out);document.layers.push(out);
    for(const node of chosen)publicIds.set(node.id,publicIds.size);
    const forest=chosen.map(n=>n.mailuoParentDisplayId&&!publicIds.has(n.mailuoParentDisplayId)?
      {...n,mailuoParentDisplayId:undefined}:n);
    const manual=authoredLayerLayoutMode(layer,nodes)==='manual';
    const layout=manual?undefined:layoutTopicForest(forest);
    const columns=Math.ceil(Math.sqrt(chosen.length*0.65));
    forest.forEach((node,i)=>{
      const record=graph.records.get(node.entityId)!;
      const point=manual?node.position:layout?.get(node.id);
      const id=publicIds.get(node.id)!;
      const visible:Node={id,name:text(recordName(node.entityId))||'未命名',
        x:point?.x??i%columns*240,y:point?.y??Math.floor(i/columns)*112};
      if(node.mailuoParentDisplayId)visible.parent=publicIds.get(node.mailuoParentDisplayId);
      const first=byRecord.get(node.entityId);
      if(first===undefined)byRecord.set(node.entityId,id);else visible.also=first;
      if(options.descriptions&&text(record.fields.description))visible.body=text(record.fields.description);
      if(options.notes&&text(record.mailuoNote))visible.note=text(record.mailuoNote);
      out.nodes.push(visible);
    });
  }
  for(const route of config.transitions??[]){
    const from=publicIds.get(route.upperNodeDisplayId),to=publicIds.get(route.lowerNodeDisplayId);
    if(from!==undefined&&to!==undefined)document.routes.push([from,to]);
  }
  if(!options.relations)return document;
  const types=new Map(relationTypes.map(t=>[t.id,t]));
  const displays=config.relationDisplays.filter(d=>included.has(d.layerId));
  const projected=projectAuthoredDisplays({viewId,records:graph.records,relations:graph.relations,
    nodeDisplays:config.nodeDisplays,relationDisplays:displays,visibleNodeDisplayIds:new Set(publicIds.keys())});
  const layerById=new Map(config.nodeDisplays.map(node=>[node.id,node.layerId]));
  const groups=new Map<string,ProjectedAuthoredBranch[]>();
  for(const b of projected.edges){
    if(b.partial)continue;
    const key=JSON.stringify([b.displayId,b.semanticId??primarySemanticId(graph.relations.get(b.relationId)!)]);
    const members=groups.get(key)??[];
    members.push(b);groups.set(key,members);
  }
  for(const branches of groups.values()){
    const b=branches[0],relation=graph.relations.get(b.relationId)!;
    if(branches.some(e=>layerById.get(e.nodeDisplayId)!==b.layerId))continue;
    const item=relation.mailuoSemantics?.items.find(s=>s.id===(b.semanticId??primarySemanticId(relation)));
    if(relation.mailuoSemantics&&!item||item?.completion||(!item&&relation.mailuoRelationCompletion))continue;
    const fields=item?.fields??relation.fields;
    const type=types.get(item?.relationTypeId??relation.typeId);
    const ends=branches.map(branch=>({node:publicIds.get(branch.nodeDisplayId)!,
      role:text(type?.roles[branch.role]?.label)||'参与者'}));
    if(ends.length>=2)included.get(b.layerId)?.links.push({name:text(fields.alias)||text(fields.name)||text(type?.label)||'关联',ends});
  }
  return document;
}
