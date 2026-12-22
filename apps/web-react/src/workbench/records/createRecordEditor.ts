import type {KeyboardEvent as ReactKeyboardEvent} from 'react';
import type {AuthoredDisplayConfig, FieldDefinition} from '../../../../../packages/core-model/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {workspaceRecord} from '../../workspace';
import {parseFieldValue, fieldText} from '../../EditorFields';
import {ProjectEditOutcomeError} from '../../project-service';
import {AUTHORED_DISPLAY_KEY} from '../../../../../packages/view-engine/src/index.js';
import {isSubmitEnter} from '../../keyboard-submit';
import type {History} from '../project/useHistory';
import type {Session} from '../project/useSessionState';
import type {Feedback} from '../project/useFeedbackState';
import type {Drafts} from '../drafts/useDraftsState';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Creation} from '../canvas/useCreationState';
import type {Views} from '../layers/useViews';
import type {Records} from './useRecordsState';
import type {Layers} from '../layers/useLayersState';
import type {CatalogLabels} from './useCatalogLabels';
import type {NodeCreation} from '../canvas/createNodeCreation';
import type {Selection} from '../canvas/useSelectionState';
import type {RecordSelection} from './createRecordSelection';
import type {DraftActions} from '../drafts/createDraftActions';
import type {Dock} from '../panels/useDockState';
import type {Fields} from '../drafts/useFields';
import type {Relations} from '../relations/useRelationsState';
import type {Live} from '../drafts/useLiveState';
import type {Availability} from '../project/createAvailability';
import type {ReadingPlan} from '../reading/useReadingPlan';
import type {Preview} from '../reading/usePreview';

type Inputs = {
  history: History; session: Session; feedback: Feedback; drafts: Drafts; transitions: Transitions;
  creation: Creation; views: Views; records: Records; layers: Layers; catalogLabels: CatalogLabels;
  nodeCreation: NodeCreation; selection: Selection; recordSelection: RecordSelection;
  draftActions: DraftActions; dock: Dock; fields: Fields; relations: Relations; live: Live;
  availability: Availability; readingPlan: ReadingPlan; preview: Preview;
};

export function createRecordEditor({
  history: {historyOutcome, writingWorkspace, projectService, submitEdit},
  session: {draftSession, ws, latestWorkspace, currentSession, projectReadOnly},
  feedback: {setNotice},
  drafts: {draftClock, editorDraftDirtyRef, requestDraftAction, clearLiteratureDrafts, editorDraftDirty},
  transitions: {transitionIntent, modeRef, setMode},
  creation: {recordCreationLayer},
  views: {viewScopeId, authoredConfig, authoringLayer},
  records: {
    recordDraftTargetRef, typeId, values, typeIdRef, setTypeId, setValues, setRecordDraftTarget,
    recordDraftTarget, createRecordButton
  },
  layers: {authoringLayerRef, pendingLayerFocus, pendingLayerReturn},
  catalogLabels: {chosenType, selectedRecord},
  nodeCreation: {layerForCreation},
  selection: {selected, replaceSelection, selectedRecordRef, canvasSelectionRef},
  recordSelection: {selectAuthoredDisplay},
  draftActions: {clearEditorDraft},
  dock: {composingInput},
  fields: {liveRecordGroup, liveRelationGroup, queueRecordField, queueRelationField},
  relations: {editingRelation},
  live: {invalidRecordValues, invalidRelationValues, liveInputs, livePending, liveQueue},
  availability: {previewTools},
  readingPlan: {readingSelectedDisplay},
  preview: {setPreviewMode},
}: Inputs){
  const createRecord=async()=>{
    if(historyOutcome?.session===draftSession){setNotice(historyOutcome.message);return;}
    if(!ws||writingWorkspace.current)return;
    try{
      const draftRevision=draftClock.current,transition=transitionIntent.current;
      const targetId=recordCreationLayer?.scope===viewScopeId?recordCreationLayer?.id:undefined;
      const canCommit=()=>modeRef.current==='record'&&!recordDraftTargetRef.current&&draftClock.current===draftRevision&&transitionIntent.current===transition&&
        (targetId!==undefined||!authoredConfig||authoringLayerRef.current===authoringLayer?.id);
      const id=`user:${crypto.randomUUID()}`;
      if(typeId&&!chosenType)throw Error('所选类型已不存在，请重新选择。');
      const fields:Record<string,unknown>={};
      for(const field of chosenType?.fields??[]){const raw=Object.hasOwn(values,field.id)?values[field.id]:undefined;const value=raw===undefined&&field.defaultValue!==undefined?field.defaultValue:parseFieldValue(field,raw??'');if(value!==undefined)fields[field.id]=value;}
      const intent={viewId:ws.view.id,recordId:id,...(chosenType?{typeId:chosenType.id}:{}),fields,name:values.name??'',...(authoredConfig||targetId?{layerId:layerForCreation(targetId)}:{}),...(selected?{anchorId:selected}:{})};
      const plan=await projectService.previewRecordCreation(intent,canCommit);
      if(latestWorkspace.current!==ws)throw Error('工作区已变化，请重新操作。');
      await submitEdit(ws,{
        commit:()=>projectService.commitRecordCreation(plan),
        canCommit,
        origin:{kind:'record',id:plan.record.id,typeId:typeIdRef.current,fieldIds:Object.keys(plan.record.fields),wasNew:true}
      });
      const next=latestWorkspace.current;
      if(!next||next.view.id!==ws.view.id||draftSession!==currentSession()
        ||transition!==transitionIntent.current||modeRef.current!=='record')return;
      const config=next.view[AUTHORED_DISPLAY_KEY] as AuthoredDisplayConfig|undefined;
      // A form supplies a record, not a clicked point. Resolve its committed
      // occurrence in this view before asking the camera to make room for it.
      const display=plan.layerId?config?.nodeDisplays.find(node=>node.entityId===id&&node.layerId===plan.layerId):undefined;
      if(display)selectAuthoredDisplay(display,'record');
      else replaceSelection(id?[{recordId:id}]:[]);
      if(!chosenType)setTypeId(plan.typeId);
      setValues({});setRecordDraftTarget(undefined);clearEditorDraft();setNotice('已创建节点');
    }catch(error){setNotice(error instanceof ProjectEditOutcomeError?error.message:`节点未创建：${error instanceof Error?error.message:String(error)}`);}
  };
  function createRecordOnEnter(event:ReactKeyboardEvent<HTMLElement>){
    if(recordDraftTarget||projectReadOnly)return;
    const target=event.target;
    if(!(target instanceof HTMLTextAreaElement)&&(!(target instanceof HTMLInputElement)||!['text','number'].includes(target.type)))return;
    if(!isSubmitEnter(event,composingInput.current,target instanceof HTMLTextAreaElement))return;
    event.preventDefault();event.stopPropagation();createRecordButton.current?.click();
  }
  function resumeFieldOnEnter(event:ReactKeyboardEvent<HTMLElement>,field:FieldDefinition,kind:'record'|'relation'){
    const target=event.target;
    if(!(target instanceof HTMLTextAreaElement)&&(!(target instanceof HTMLInputElement)||!['text','number'].includes(target.type)))return;
    const group=kind==='record'?liveRecordGroup.current:liveRelationGroup.current;
    if(!isSubmitEnter(event,!!group?.composing||composingInput.current,target instanceof HTMLTextAreaElement))return;
    const id=kind==='record'?recordDraftTarget?.record.id:editingRelation?.id;
    const input=id?(kind==='record'?invalidRecordValues:invalidRelationValues).receipt(JSON.stringify([draftSession,id,field.id])):undefined;
    if(!input)return;
    event.preventDefault();event.stopPropagation();
    // onChange already scheduled this value. Re-accepting Enter during preview
    // advances draftRevision and makes this very preview appear stale.
    if(!liveInputs.canRetryScheduled(input))return;
    if(kind==='record')queueRecordField(field,target.value,false,input);else queueRelationField(field,target.value,false,input);
  }
  function startNewRecord(afterLive=false,discardDraft=false){
    const intent=afterLive?transitionIntent.current:++transitionIntent.current;
    const target=recordDraftTargetRef.current,session=draftSession,viewId=ws?.view.id,recordId=target?.record.id,selectedAtStart=selectedRecordRef.current,canvas=structuredClone(canvasSelectionRef.current);
    if(!target||!recordId)return;
    const stillCurrent=()=>session===currentSession()&&
      latestWorkspace.current?.view.id===viewId&&modeRef.current==='record'&&selectedRecordRef.current===selectedAtStart&&sameValue(canvas,canvasSelectionRef.current)&&recordDraftTargetRef.current?.record.id===recordId;
    if(!afterLive&&livePending){void liveQueue.current.then(async()=>{await new Promise(resolve=>setTimeout(resolve,0));if(intent!==transitionIntent.current)return;if(stillCurrent())startNewRecord(true,discardDraft);else setNotice('项目、视图或选中对象已变化，请重新操作。');});return;}
    if(!stillCurrent())return;
    if(!discardDraft&&editorDraftDirtyRef.current){
      const revision=draftClock.current;
      requestDraftAction({kind:'record',session,recordId},true,'target',()=>{if(intent===transitionIntent.current&&stillCurrent()&&draftClock.current===revision)startNewRecord(true,true);else setNotice('项目、视图、对象或输入已变化，请重新操作。');});return;
    }
    resetRecordForm();
  }
  function resetRecordForm(){
    clearLiteratureDrafts();liveRecordGroup.current=undefined;setRecordDraftTarget(undefined);setValues({});clearEditorDraft();
  }
  function editSelected(transfer=false){
    if(!selectedRecord||projectReadOnly)return;
    if(transfer&&(!previewTools||pendingLayerFocus.current||pendingLayerReturn.current))return;
    const record=structuredClone(selectedRecord),loaded=Object.fromEntries(Object.entries(record.fields).map(([k,v])=>[k,fieldText(v)]));
    requestDraftAction({kind:'record',session:draftSession,recordId:recordDraftTarget?.record.id},editorDraftDirty,'reload',()=>{
      if(transfer){
        const current=latestWorkspace.current;
        if(!current||!readingSelectedDisplay||current.view.id!==ws?.view.id||record.id!==selectedRecordRef.current||
           readingSelectedDisplay.entityId!==record.id||!sameValue(workspaceRecord(current,record.id),record)||
           draftSession!==currentSession()){
          setNotice('记录已变化，请重新选择。');return;
        }
        setPreviewMode(false,undefined,{node:readingSelectedDisplay});
      }
      setRecordDraftTarget({session:draftSession,record,values:loaded});setTypeId(record.typeId);setValues(loaded);clearEditorDraft();setMode('record');
    });
  }
  ;

  return {
    createRecord, createRecordOnEnter, resumeFieldOnEnter, startNewRecord, resetRecordForm, editSelected
  };
}

export type RecordEditor = ReturnType<typeof createRecordEditor>;
