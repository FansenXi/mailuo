import type {EditorPanelData} from '../../editor-panel-data';
import type {AuthoredDisplayConfig} from '../../../../../packages/core-model/src/index.js';
import type {Workspace} from '../../workspace';
import {disambiguateOptions} from '../../ReferenceSelect';
import {getName, referenceText} from '../../record-labels';

export function buildFieldReferenceOptions(project: Workspace|null|undefined,data?:EditorPanelData,config?:AuthoredDisplayConfig) {
  const graph = data?.snapshot,
    recordTypes = data?.recordTypes;
  const layerNames = new Map(config?.layers.map((layer) => [layer.id, layer.name])),
    recordLayers = new Map<string, Set<string>>();
  for (const display of config?.nodeDisplays ?? []) {
    const name = layerNames.get(display.layerId);
    if (!name) continue;
    const names = recordLayers.get(display.entityId) ?? new Set<string>();
    names.add(name);
    recordLayers.set(display.entityId, names);
  }
  return {
    'source-reference':disambiguateOptions([...graph?.sources.values()??[]].map(source=>{const locator=[source.archive_id,source.uri,source.url].find(value=>typeof value==='string'&&value.trim());return {id:source.id,label:referenceText(source.title)||'未命名来源',context:[referenceText(source.date),referenceText(locator,96)].filter(Boolean).join(' · ')};})),
    'record-reference':disambiguateOptions([...graph?.records.values()??[]].map(record=>{const label=getName(record,project?.presentation)||'未命名记录',type=recordTypes?.get(record.typeId);const details=(type?.fields??[]).flatMap(field=>{if(['record-reference','source-reference','source-reference-list'].includes(field.dataType))return [];const value=referenceText(record.fields[field.id],48);return value&&value!==label?[value]:[];});const layers=[...recordLayers.get(record.id)??[]].slice(0,2);return {id:record.id,label,context:[type?.label,...layers,...new Set(details)].filter(Boolean).slice(0,5).join(' · ')};})),
  };
  }
