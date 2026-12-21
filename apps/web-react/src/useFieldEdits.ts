import {useRef} from 'react';
import type {FieldDefinition,RecordEntity,RelationEntity,SourceEntity} from '../../../packages/core-model/src/index.js';
import {sameValue} from '../../../packages/workspace-commands/src/value-equality.js';
import {parseFieldValue} from './EditorFields';
import type {EditorPanelData} from './editor-panel-data';
import type {EditRequest} from './edit-request';
import type {Workspace} from './workspace';
import type {useLiveEdits} from './useLiveEdits';
import {ProjectEditOutcomeError,type ProjectService,type FieldIntent} from './project-service';
import {LiveInputValidationError,type LiveInputReceipt} from './live-input-coordinator';

type SourceField='title'|'url'|'uri'|'archive_id';
type Target={kind:'record'|'relation';field:FieldDefinition}|{kind:'source';field:SourceField};
type Focus={id:string;session:string;entityId:string;fieldId:string;composing:boolean};
type FieldHost={
  session:string;
  currentSession:()=>string;
  latest:()=>Workspace|null;
  read:(workspace:Workspace)=>EditorPanelData;
  service:Pick<ProjectService,'canCancelGroup'|'requireResolvedEditForRevert'>;
  submit:(workspace:Workspace,request:EditRequest)=>Promise<Workspace>;
  publish:(workspace:Workspace,receipt:LiveInputReceipt,intent:FieldIntent)=>Promise<Workspace>;
  edits:Pick<ReturnType<typeof useLiveEdits>,'liveInputs'|'invalidRecordValues'|'invalidRelationValues'|
    'invalidSourceValues'|'scheduleField'|'liveFailures'|'refreshLiveInputs'>;
  ids:{record?:string;relation?:string;source?:string};
  update:(target:Target,raw:string)=>void;
  touch:()=>void;
  notice:(message:string)=>void;
};

export function ownField(fields:Record<string,unknown>,id:string):unknown{
  return Object.hasOwn(fields,id)?fields[id]:undefined;
}
export function parseLiveField(field:FieldDefinition,raw:string):unknown{
  if(field.required&&!raw.trim())throw new LiveInputValidationError('必填字段尚未填写');
  try{return parseFieldValue(field,raw);}
  catch(error){throw new LiveInputValidationError(error instanceof Error?error.message:String(error));}
}

function readValue(target:Target,entity:RecordEntity|RelationEntity|SourceEntity){
  return target.kind==='source'?String((entity as SourceEntity)[target.field]??''):
    ownField((entity as RecordEntity|RelationEntity).fields,target.field.id);
}
function parse(target:Target,raw:string){
  if(target.kind!=='source')return parseLiveField(target.field,raw);
  if(target.field==='title'&&!raw.trim())throw new LiveInputValidationError('来源标题不能为空');
  return raw;
}

function validate(target:Target,entity:RecordEntity|RelationEntity|SourceEntity,value:unknown,panel:EditorPanelData){
  if(target.kind==='source')return; // Source constraints are checked by parse.
  const id=target.field.id,fields={...(entity as RecordEntity|RelationEntity).fields};
  if(value===undefined)delete fields[id];else fields[id]=value;
  const result=target.kind==='record'?panel.schema.validateRecord({...entity as RecordEntity,fields}):
    panel.schema.validateRelation({...entity as RelationEntity,fields},panel.snapshot.records,{allowIncomplete:true});
  if(result.errors.some(error=>error.startsWith(id+':')))throw new LiveInputValidationError('输入不符合字段约束。');
}

const names={record:'记录',relation:'关系',source:'来源'};
function lookup(panel:EditorPanelData,kind:Target['kind'],id:string){
  const {records,relations,sources}=panel.snapshot;
  return (kind==='record'?records:kind==='relation'?relations:sources).get(id);
}

/** Each focus has one cancellation baseline. Ownership, conflict checks,
 * validation and undo grouping must agree across all field editors. */
export function useFieldEdits(host:FieldHost){
  const liveRecordGroup=useRef<Focus|undefined>(undefined),liveRelationGroup=useRef<Focus|undefined>(undefined),liveSourceGroup=useRef<Focus|undefined>(undefined);
  const {edits,session,service}=host;
  const {liveInputs}=edits;
  const groups={record:liveRecordGroup,relation:liveRelationGroup,source:liveSourceGroup};
  const channels={record:edits.invalidRecordValues,relation:edits.invalidRelationValues,source:edits.invalidSourceValues};
  function begin(kind:Target['kind'],fieldId:string){
    const entityId=host.ids[kind];
    if(entityId)groups[kind].current={session,entityId,fieldId,id:crypto.randomUUID(),composing:false};
  }

  function queue(target:Target,raw:string,discrete=false,retry?:LiveInputReceipt<string>){
    const {kind}=target,entityId=host.ids[kind],ref=groups[kind];
    if(kind==='source')host.update(target,raw);
    if(!entityId)return;
    const fieldId=target.kind==='source'?target.field:target.field.id;
    let focus=retry?{session:retry.target.session,entityId:retry.target.path[0],fieldId,id:retry.groupId,composing:false}:ref.current;
    if(discrete||!focus||focus.session!==session||focus.entityId!==entityId||focus.fieldId!==fieldId){
      const fresh={session,entityId,fieldId,id:crypto.randomUUID(),composing:false};
      if(!discrete)ref.current=fresh;
      focus=fresh;
    }
    const key=JSON.stringify([session,entityId,fieldId]);
    const input=retry??channels[kind].accept(key,focus.id,raw,focus.composing);
    if(discrete)liveInputs.close(input.groupId);
    const latest=host.latest();
    const accepted=latest&&lookup(host.read(latest),kind,entityId);
    if(accepted)liveInputs.rememberBaseline(input,accepted);
    if(kind!=='source')host.update(target,raw);
    host.touch();
    if(focus.composing)return;

    const field={kind,id:entityId,field:fieldId};
    if(accepted&&liveInputs.canDiscardUnpublishedEarlier(input)){
      try{
        if(sameValue(parse(target,raw),readValue(target,accepted))){
          service.requireResolvedEditForRevert([field]);
          liveInputs.discardEarlier(input);
          liveInputs.settle(input,'applied');edits.refreshLiveInputs();
          return;
        }
      }catch{/* Intermediate text or an uncertain earlier edit needs the normal queue. */}
    }
    let reported:unknown;
    const report=(error:unknown)=>{
      if(reported===error)return;
      reported=error;edits.liveFailures.current++;
      const uncertain=error instanceof ProjectEditOutcomeError;
      liveInputs.settle(input,uncertain?'unknown':'failed');
      edits.refreshLiveInputs();
      const prefix=kind==='source'?'来源输入尚未生效：':'输入尚未生效：';
      host.notice(uncertain?error.message:prefix+(error instanceof Error?error.message:String(error)));
    };
    async function execute(){
      const current=host.latest();
      if(!current||session!==host.currentSession())throw Error('项目已切换，请重新选择'+names[kind]);
      const panel=host.read(current),entity=lookup(panel,kind,field.id);
      if(!entity)throw Error(names[kind]+'已不存在');
      const value=parse(target,raw),actual=readValue(target,entity);
      const groupId=input.groupId;
      if(input.previous!==undefined&&!liveInputs.group(groupId)?.committed){
        // A new focus can arrive while the preceding focus is still publishing.
        let prior:unknown,valid=false;
        try{prior=parse(target,input.previous);validate(target,entity,prior,panel);valid=true;}catch{/* incomplete value */}
        if(valid){
          if(!sameValue(actual,prior)&&!sameValue(actual,value))throw Error('输入目标已被修改，请保留输入并检查冲突。');
          liveInputs.rebase(groupId);
        }
      }
      const previous=liveInputs.group(groupId);
      if(previous?.committed&&!await service.canCancelGroup(previous.historyId))liveInputs.rebase(groupId);
      const base=liveInputs.captureBaseline(input,entity) as typeof entity;
      const initial=readValue(target,base),group=liveInputs.group(groupId)!;
      if(!group.committed&&!sameValue(actual,initial)&&!sameValue(actual,value))
        throw Error('输入字段已被修改，请保留输入并检查冲突。');
      validate(target,entity,value,panel);
      if(sameValue(value,initial)){
        service.requireResolvedEditForRevert([field]);
        if(group.committed){
          await host.submit(current,{action:{kind:'edit',groupId:group.historyId,cancelGroup:true,operations:[]},input});
          liveInputs.markCommitted(groupId,false);
        }else liveInputs.discardEarlier(input);
      }else if(!sameValue(actual,value)){
        const metadata=target.kind==='source'?{}:{typeId:(entity as RecordEntity|RelationEntity).typeId,definition:target.field};
        await host.publish(current,input,{groupId:group.historyId,edits:[{...field,...metadata,
          ...(value===undefined?{op:'remove' as const}:{op:'set' as const,value})}]});
        liveInputs.markCommitted(groupId,true);
      }
      liveInputs.settle(input,'applied');edits.refreshLiveInputs();host.notice('');
    }
    edits.scheduleField(input,!retry&&!discrete,execute,report);
  }

  return {liveRecordGroup,liveRelationGroup,liveSourceGroup,
    beginRecordField:(field:FieldDefinition)=>begin('record',field.id),
    beginRelationField:(field:FieldDefinition)=>begin('relation',field.id),
    beginSourceField:(field:SourceField)=>begin('source',field),
    queueRecordField:(field:FieldDefinition,raw:string,discrete=false,retry?:LiveInputReceipt<string>)=>queue({kind:'record',field},raw,discrete,retry),
    queueRelationField:(field:FieldDefinition,raw:string,discrete=false,retry?:LiveInputReceipt<string>)=>queue({kind:'relation',field},raw,discrete,retry),
    queueSourceField:(field:SourceField,raw:string,retry?:LiveInputReceipt<string>)=>queue({kind:'source',field},raw,false,retry)};
}
