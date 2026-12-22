import {useFieldEdits} from '../../useFieldEdits';
import {useEffect} from 'react';
import {fieldText} from '../../EditorFields';
import type {Live} from './useLiveState';
import type {Session} from '../project/useSessionState';
import type {Catalog} from '../project/useCatalogState';
import type {History} from '../project/useHistory';
import type {PublishInput} from './createPublishInput';
import type {Feedback} from '../project/useFeedbackState';
import type {Drafts} from './useDraftsState';
import type {Records} from '../records/useRecordsState';
import type {Relations} from '../relations/useRelationsState';
import type {Sources} from '../sources/useSourcesState';
import type {Transitions} from '../navigation/useTransitionsState';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {DraftActions} from './createDraftActions';
import type {Selection} from '../canvas/useSelectionState';

type Inputs = {
  live: Live; session: Session; catalog: Catalog; history: History; publishInput: PublishInput;
  feedback: Feedback; drafts: Drafts; records: Records; relations: Relations; sources: Sources;
  transitions: Transitions; catalogLabels: CatalogLabels; draftActions: DraftActions; selection: Selection;
};

export function useFields({
  live: {edits, invalidSourceValues, invalidRecordValues, livePending, invalidRelationValues},
  session: {draftSession, currentSession, latestWorkspace},
  catalog: {editorData, snapshot},
  history: {projectService, submitEdit},
  publishInput: {publishFieldInput},
  feedback: {setNotice},
  drafts: {
    touchEditorDraft, markEditorDraft, editorDraftDirtyBaseRef, editorDraftRevision, editorDraftDirty
  },
  records: {
    recordDraftTarget, setValues, focusDraftCache, focusDraftKey, setRecordDraftTarget, setTypeId,
    recordDraftTargetRef, values, preserveRecoveredRecordDraft
  },
  relations: {editingRelation, setRelationValues, setEditingRelation, setRelRoles},
  sources: {editingSource, setSourceTitle, setSourceUri},
  transitions: {mode},
  catalogLabels: {selectedRecord, types, relationTypes},
  draftActions: {clearEditorDraft},
  selection: {selected},
}: Inputs){
  const {liveRecordGroup,liveRelationGroup,liveSourceGroup,beginRecordField,beginRelationField,beginSourceField,
    queueRecordField,queueRelationField,queueSourceField}=useFieldEdits({
    edits,session:draftSession,currentSession,latest:()=>latestWorkspace.current,read:editorData,
    service:projectService,submit:submitEdit,publish:publishFieldInput,notice:message=>setNotice(message),touch:touchEditorDraft,
    ids:{record:recordDraftTarget?.record.id,relation:editingRelation?.id,source:editingSource?.id},
    update:(target,raw)=>{
      if(target.kind==='source'){
        if(target.field==='title')setSourceTitle(raw);else setSourceUri(raw);
      }else{
        const set=target.kind==='record'?setValues:setRelationValues;
        set(previous=>({...previous,[target.field.id]:raw}));
      }
    },
  });
  useEffect(()=>{
    if(!editingSource||liveSourceGroup.current)return;
    const source=snapshot?.sources.get(editingSource.id);if(!source)return;
    const titleKey=JSON.stringify([draftSession,editingSource.id,'title']),locatorKey=JSON.stringify([draftSession,editingSource.id,editingSource.locator]);
    setSourceTitle(invalidSourceValues.get(titleKey)??String(source.title??''));
    setSourceUri(invalidSourceValues.get(locatorKey)??String(source[editingSource.locator]??''));
  },[snapshot,editingSource,draftSession]);
  useEffect(()=>{
    if(mode!=='record'||!selectedRecord)return;
    if(recordDraftTarget?.session===draftSession&&recordDraftTarget.record.id===selectedRecord.id)return;
    const cached=focusDraftCache.current.get(focusDraftKey(draftSession,selectedRecord.id));
    if(cached&&cached.session===draftSession){
      liveRecordGroup.current=undefined;
      setRecordDraftTarget({session:draftSession,record:cached.record,values:cached.values});
      setTypeId(cached.record.typeId);setValues(cached.values);
      if(cached.dirtyBase)markEditorDraft();else clearEditorDraft();
      return;
    }
    const record=structuredClone(selectedRecord),loaded=Object.fromEntries(Object.entries(record.fields).map(([key,value])=>[key,fieldText(value)]));
    for(const field of types.find(type=>type.id===record.typeId)?.fields??[]){
      const pending=invalidRecordValues.get(JSON.stringify([draftSession,record.id,field.id]));if(pending!==undefined)loaded[field.id]=pending;
    }
    liveRecordGroup.current=undefined;setRecordDraftTarget({session:draftSession,record,values:loaded});setTypeId(record.typeId);setValues(loaded);clearEditorDraft();
  },[mode,selected,draftSession]);
  useEffect(()=>{
    const target=recordDraftTargetRef.current;
    if(mode!=='record'||!target||target.session!==draftSession||!editorDraftDirtyBaseRef.current)return;
    focusDraftCache.current.set(focusDraftKey(draftSession,target.record.id),{session:draftSession,record:target.record,values,dirtyBase:true});
  },[values,recordDraftTarget,draftSession,editorDraftRevision,mode]);
  useEffect(()=>{
    if(mode!=='record'||!selectedRecord||!recordDraftTarget||recordDraftTarget.session!==draftSession||recordDraftTarget.record.id!==selectedRecord.id||liveRecordGroup.current||livePending)return;
    if(preserveRecoveredRecordDraft.current?.session===draftSession&&preserveRecoveredRecordDraft.current.id===selectedRecord.id){preserveRecoveredRecordDraft.current=undefined;return;}
    const loaded=Object.fromEntries(Object.entries(selectedRecord.fields).map(([key,value])=>[key,fieldText(value)]));
    for(const field of types.find(type=>type.id===selectedRecord.typeId)?.fields??[]){const pending=invalidRecordValues.get(JSON.stringify([draftSession,selectedRecord.id,field.id]));if(pending!==undefined)loaded[field.id]=pending;}
    setRecordDraftTarget({session:draftSession,record:structuredClone(selectedRecord),values:loaded});setTypeId(selectedRecord.typeId);setValues(loaded);
  },[mode,selectedRecord,recordDraftTarget?.record.id,draftSession,livePending]);
  useEffect(()=>{
    if(mode!=='relation'||!editingRelation||liveRelationGroup.current||livePending||editorDraftDirty)return;
    const relation=snapshot?.relations.get(editingRelation.id);if(!relation)return;
    const loaded=Object.fromEntries(Object.entries(relation.fields).map(([key,value])=>[key,fieldText(value)]));
    for(const field of relationTypes.find(type=>type.id===relation.typeId)?.fields??[]){const pending=invalidRelationValues.get(JSON.stringify([draftSession,relation.id,field.id]));if(pending!==undefined)loaded[field.id]=pending;}
    setEditingRelation(structuredClone(relation));setRelationValues(loaded);setRelRoles(structuredClone(relation.roles));
  },[mode,editingRelation?.id,snapshot,livePending,editorDraftDirty,draftSession]);

  return {
    liveRecordGroup, liveRelationGroup, liveSourceGroup, beginRecordField, beginRelationField,
    beginSourceField, queueRecordField, queueRelationField, queueSourceField
  };
}

export type Fields = ReturnType<typeof useFields>;
