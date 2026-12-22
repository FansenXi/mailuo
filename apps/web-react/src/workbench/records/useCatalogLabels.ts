import {evidenceStatusLabel} from '../../evidence-status';
import {useMemo} from 'react';
import type {FieldDefinition, RelationTypeDefinition} from '../../../../../packages/core-model/src/index.js';
import {emptyFieldSources, readFieldSources} from '../../../../../packages/core-model/src/field-sources.js';
import {roleLabel} from '../../../../../packages/presentation-engine/src/role-label.js';
import {disambiguateOptions} from '../../ReferenceSelect';
import {recordHasReadableContent} from '../../RecordReading';
import {readWorkspaceCitations} from '../../citation-workspace';
import {getName} from '../../record-labels';
import {buildFieldReferenceOptions} from './reference-options';
import type {Catalog} from '../project/useCatalogState';
import type {Session} from '../project/useSessionState';
import type {AuthoredScene} from '../canvas/useAuthoredScene';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {Views} from '../layers/useViews';
import type {Selection} from '../canvas/useSelectionState';
import type {Records} from './useRecordsState';
import type {Relations} from '../relations/useRelationsState';

type Inputs = {
  catalog: Catalog; session: Session; authoredScene: AuthoredScene; lineSelection: LineSelection; views: Views;
  selection: Selection; records: Records; relations: Relations;
};

export function useCatalogLabels({
  catalog: {snapshot, panelData, wsSnapshot},
  session: {ws},
  authoredScene: {canvasSchema},
  lineSelection: {selectedRelationId},
  views: {appearances, authoredConfig},
  selection: {selected},
  records: {typeId, recordDraftTarget},
  relations: {relationType, editingRelation},
}: Inputs){
  const workspaceCitations=useMemo(()=>snapshot?readWorkspaceCitations(ws?.exchangeState,snapshot):undefined,[ws?.exchangeState,snapshot]);
  const contentRecordIds=useMemo(()=>{
    const ids=new Set<string>();
    if(ws)for(const record of snapshot?.records.values()??[])if(recordHasReadableContent(record,panelData?.recordTypes.get(record.typeId),
      ws.presentation.fieldRoles.label,ws.presentation.fieldRoles.date,undefined,
      {field:ws.presentation.fieldRoles.evidenceStatus,label:evidenceStatusLabel(record.fields[ws.presentation.fieldRoles.evidenceStatus],ws.presentation)}))ids.add(record.id);
    for(const citation of workspaceCitations?.evidence?.citations.values()??[])if(citation.target.kind==='record')ids.add(citation.target.id);
    return ids;
  },[snapshot,workspaceCitations,panelData,ws?.presentation]);
  const types=useMemo(()=>canvasSchema?.recordTypes??[],[canvasSchema]);
  const relationTypes=useMemo(()=>canvasSchema?.relationTypes??[],[canvasSchema]);
  const typeOptions=useMemo(()=>disambiguateOptions(types.map(type=>({id:type.id,label:type.label??'未命名类型',
    context:type.fields.map(field=>field.label??field.id).slice(0,4).join('、'),
  }))),[types]);
  const relationTypeOptions=useMemo(()=>disambiguateOptions(relationTypes.map(type=>({id:type.id,label:type.label??'未命名关系类型',
    context:Object.entries(type.roles).map(([role,definition])=>roleLabel(role,definition.label)).slice(0,4).join('、'),
  }))),[relationTypes]);
  const relationsList=useMemo(()=>wsSnapshot?[...wsSnapshot.relations.values()]:[],[wsSnapshot]);
  const relationTypeName=useMemo(()=>(typeId:string)=>relationTypes.find(type=>type.id===typeId)?.label??typeId,[relationTypes]);
  const canvasRoleName=useMemo(()=>(relationId:string,role:string,semanticId?:string)=>{
    const relation=wsSnapshot?.relations.get(relationId);
    const typeId=relation?.mailuoSemantics?.items.find(item=>item.id===semanticId)?.relationTypeId??relation?.typeId;
    return roleLabel(role,relationTypes.find(type=>type.id===typeId)?.roles[role]?.label);
  },[wsSnapshot,relationTypes]);
  const selectedRelation=snapshot?.relations.get(selectedRelationId);
  const selectedAppearances=appearances.get(selected)??0;
  const selectedRecord=snapshot?.records.get(selected),selectedName=getName(selectedRecord,ws?.presentation),chosenType=types.find(x=>x.id===typeId),chosenRelation=relationTypes.find(x=>x.id===relationType);
  const defaultRelation:RelationTypeDefinition={id:'relation.default.pending',version:1,label:'待分类关系',
    roles:{source:{min:1,max:1,label:'起点'},target:{min:1,max:1,label:'终点'}},fields:[]};
  const relationDraftType=chosenRelation??(!relationType&&!editingRelation?defaultRelation:undefined);
  const fieldReferences=useMemo(()=>buildFieldReferenceOptions(ws,panelData,authoredConfig),[panelData,ws?.presentation,authoredConfig]);
  const referenceRecordNames=useMemo(()=>new Map(fieldReferences['record-reference'].map(option=>[option.id,option.label])),[fieldReferences]);
  const referenceSourceNames=useMemo(()=>new Map(fieldReferences['source-reference'].map(option=>[option.id,option.label])),[fieldReferences]);
  function referencesFor(field:FieldDefinition){
    if(field.dataType==='source-reference-list')return fieldReferences['source-reference'];
    if(field.dataType==='source-reference'||field.dataType==='record-reference')return fieldReferences[field.dataType];
  }
  const editedRecord=recordDraftTarget?snapshot?.records.get(recordDraftTarget.record.id):undefined;
  const literature=useMemo(()=>!chosenType||editedRecord?.mailuoFieldSources===undefined?emptyFieldSources():
    readFieldSources(editedRecord.mailuoFieldSources,chosenType.fields),[editedRecord,chosenType]);

  return {
    workspaceCitations, contentRecordIds, types, relationTypes, typeOptions, relationTypeOptions,
    relationsList, relationTypeName, canvasRoleName, selectedRelation, selectedAppearances, selectedRecord,
    selectedName, chosenType, chosenRelation, relationDraftType, fieldReferences, referenceRecordNames,
    referenceSourceNames, referencesFor, editedRecord, literature
  };
}

export type CatalogLabels = ReturnType<typeof useCatalogLabels>;
