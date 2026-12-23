import type {EditorPanelData} from '../../editor-panel-data';
import type {AuthoredDisplayConfig,RecordEntity} from '../../../../../packages/core-model/src/index.js';
import type {Workspace} from '../../workspace';
import {disambiguateOptions,type ReferenceOption} from '../../ReferenceSelect';
import {getName, referenceText} from '../../record-labels';
import {publicationChanges} from '../../workspace-changes';

function reference(record:RecordEntity,data:EditorPanelData,project:Workspace,layers?:Set<string>){
  const label=getName(record,project.presentation)||'未命名记录',type=data.recordTypes.get(record.typeId);
  const details=(type?.fields??[]).flatMap(field=>{
    if(['record-reference','source-reference','source-reference-list'].includes(field.dataType))return [];
    const value=referenceText(record.fields[field.id],48);
    return value&&value!==label?[value]:[];
  });
  const context=[type?.label,...[...layers??[]].slice(0,2),...new Set(details)].filter(Boolean).slice(0,5).join(' · ');
  return {id:record.id,label,context};
}

type Index={project?:Workspace|null;raw:ReferenceOption[];options:ReturnType<typeof options>};
function options(raw:ReferenceOption[],sources:ReferenceOption[]){
  return {'source-reference':sources,'record-reference':disambiguateOptions(raw)};
}

// Preserve the undisambiguated labels, not the previous numbers. Renaming
// one record can also change the number or the qualifier of an untouched row.
export function referenceIndex(project:Workspace|null|undefined,data?:EditorPanelData,config?:AuthoredDisplayConfig,prior?:Index):Index{
  const change=prior?.project&&project?publicationChanges(prior.project,project):undefined;
  const sources=prior&&change?.sources.kind==='unchanged'?prior.options['source-reference']:
    disambiguateOptions([...data?.snapshot.sources.values()??[]].map(source=>{
      const locator=[source.archive_id,source.uri,source.url].find(value=>typeof value==='string'&&value.trim());
      return {id:source.id,label:referenceText(source.title)||'未命名来源',
        context:[referenceText(source.date),referenceText(locator,96)].filter(Boolean).join(' · ')};
    }));
  // getName reads only the label role. Type labels and field definitions
  // come from the record's own type, checked by preservesTypes.
  const reusable=prior&&change?.preservesTypes&&change.layers.kind==='unchanged'&&
    (change.nodes.kind==='unchanged'||change.nodes.kind==='append')&&change.records.kind!=='structural'&&
    prior.project?.presentation.fieldRoles.label===project?.presentation.fieldRoles.label;
  if(reusable&&change.records.kind==='unchanged'&&change.nodes.kind==='unchanged')
    return {project,raw:prior.raw,options:{...prior.options,'source-reference':sources}};
  const dirty=reusable?new Set(change.records.ids):undefined;
  if(dirty&&change?.nodes.kind==='append')
    for(const node of config?.nodeDisplays.slice(-change.nodes.ids.size)??[])dirty.add(node.entityId);
  const layerNames=new Map(config?.layers.map(layer=>[layer.id,layer.name]));
  const recordLayers=new Map<string,Set<string>>();
  for(const display of config?.nodeDisplays??[]){
    if(dirty&&!dirty.has(display.entityId))continue;
    const name=layerNames.get(display.layerId);
    if(!name)continue;
    const names=recordLayers.get(display.entityId)??new Set<string>();
    names.add(name);
    recordLayers.set(display.entityId,names);
  }
  const raw:ReferenceOption[]=[];
  if(project&&data)for(const record of data.snapshot.records.values()){
    const previous=prior?.raw[raw.length];
    raw.push(dirty&&previous?.id===record.id&&!dirty.has(record.id)?previous:
      reference(record,data,project,recordLayers.get(record.id)));
  }
  return {project,raw,options:options(raw,sources)};
}

export function buildFieldReferenceOptions(project:Workspace|null|undefined,data?:EditorPanelData,config?:AuthoredDisplayConfig){
  return referenceIndex(project,data,config).options;
}
