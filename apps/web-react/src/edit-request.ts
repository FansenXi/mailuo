import type {FieldDefinition,RecordEntity,ViewDefinition} from '../../../packages/core-model/src/index.js';
import type {CanvasSelectionItem} from '../../../packages/view-engine/src/index.js';
import type {ResearchContextDocument} from '../../../packages/context-engine/src/index.js';
import type {HistoryAction} from '../../../packages/workspace-commands/src/history-contract.js';
import {sameValue} from '../../../packages/workspace-commands/src/value-equality.js';
import type {CanvasCreateDraft} from './CanvasCreationSession';
import type {LiveInputReceipt} from './live-input-coordinator';
import type {ProjectHistoryState} from './project-service';
import {workspaceRelation,type Workspace} from './workspace';

type Point={x:number;y:number};
export type SearchBatchOption={key:string;typeId:string;field:FieldDefinition;recordIds:string[]};
export type SearchBatchGroup={id:string;session:string;viewId:string;query:string;options:SearchBatchOption[];selection:CanvasSelectionItem[];bases?:RecordEntity[];historyId?:string;committed:boolean;composing:boolean;focused:boolean;pending:number;invalid:boolean};
export type BatchPositionGroup={id:string;historyId?:string;session:string;viewId:string;axis:'x'|'y';selection:CanvasSelectionItem[];scenePositions:Map<string,Point>;waitedForEdit:boolean;baseView?:ViewDefinition;positions?:Map<string,Point>;expected?:unknown[];signature?:string;committed:boolean;focused:boolean;composing:boolean;pending:number;invalid:boolean;baselineAmount?:number};
export type LivePositionGroup={session:string;committed:boolean};
export type SinglePositionIntent={session:string;viewId:string;recordId:string;displayId?:string;axis:'x'|'y';groupId:string;group:LivePositionGroup;input?:LiveInputReceipt<string>};
type ViewInputOutcome={session:string;viewId:string;historyId:string;input:LiveInputReceipt<string>};

type EntityOrigin={kind:'record'|'relation'|'source';id:string;typeId:string;fieldIds:string[];wasNew?:boolean};
export type Publication={state:ProjectHistoryState;workspace:Workspace};

// An approved plan owns the mutation. Only its recovery hints may be supplied
// alongside it. Raw actions are always executed by the command service.
export type EditRequest=(
  | {action:HistoryAction;commit?:never;groupId?:never;changes?:never}
  | {commit:()=>Promise<Publication>;action?:never;groupId?:string;changes?:readonly unknown[]}
)&{
  canCommit?:()=>boolean;
  input?:LiveInputReceipt;
  position?:BatchPositionGroup;
  batch?:SearchBatchGroup;
  singlePosition?:SinglePositionIntent;
  origin?:EntityOrigin|{kind:'writer';id:string};
};

export type ContextGroup={session:string;base?:ResearchContextDocument;version?:number;at?:string;committed:boolean;historyId?:string};
export interface DraftContext {
  draftRevision:number;
  mode:string;
  dirty:boolean;
  recordId?:string;
  relationId?:string;
  sourceId?:string;
  sourceLocator?:string;
  recordType:string;
  relationType:string;
  canvasDraft?:CanvasCreateDraft;
  search?:SearchBatchGroup;
  position?:BatchPositionGroup;
  contexts:ReadonlyMap<string,ContextGroup>;
}

export interface Recovery {
  draft?:{session:string;viewId:string;kind:'record'|'relation'|'source';id:string;typeId:string;draftRevision:number;wasNew:boolean;fieldIds:string[];groupId?:string;input?:LiveInputReceipt;canvasDraft?:CanvasCreateDraft};
  batch?:{session:string;viewId:string;query:string;group:SearchBatchGroup;selection:CanvasSelectionItem[];draftRevision:number;targets:{kind:'record';id:string;fields:string[]}[];input?:LiveInputReceipt<string>};
  context?:{session:string;viewId:string;id:string;draftRevision:number;groupId:string;group:ContextGroup;input?:LiveInputReceipt<string>};
  position?:{session:string;viewId:string;group:BatchPositionGroup;draftRevision:number;input?:LiveInputReceipt<string>};
  singlePosition?:SinglePositionIntent;
  view?:ViewInputOutcome&{layerId:string};
  style?:ViewInputOutcome;
  pin?:ViewInputOutcome;
  literature?:{session:string;recordId:string;fieldId:string;sourceId:string;title:string};
}

function matchingGroup<T extends {id:string;historyId?:string}>(id:string|undefined,hint?:T,active?:T){
  if(!id)return;
  if(hint&&(hint.historyId??hint.id)===id)return hint;
  if(active&&(active.historyId??active.id)===id)return active;
}

function batchTargets(group:SearchBatchGroup,changes:readonly unknown[]){
  const fields=new Map<string,Set<string>>();
  for(const option of group.options)for(const id of option.recordIds){
    if(!fields.has(id))fields.set(id,new Set());
    fields.get(id)!.add(option.field.id);
  }
  const ids=changes.length?changes.flatMap(change=>{
    const op=change as {type?:string;value?:{id?:unknown}}|undefined;
    return op?.type==='record.upsert'&&typeof op.value?.id==='string'?[op.value.id]:[];
  }):[...fields.keys()];
  return ids.map(id=>({kind:'record' as const,id,fields:[...fields.get(id)??[]]}));
}

// Resolve field diffs against the immutable pre-edit workspace only if the
// result became uncertain. A writer's note must never claim the underlying form.
function entityOrigin(ws:Workspace,ctx:DraftContext,request:EditRequest,changes:readonly unknown[]):EntityOrigin|undefined{
  if(request.origin)return request.origin.kind==='writer'?undefined:request.origin;
  for(const change of changes){
    const op=change as {type?:string;value?:{id?:string;fields?:Record<string,unknown>}}|undefined;
    const id=op?.value?.id;
    if(!op||typeof id!=="string")continue;
    const kind=op?.type==='record.upsert'&&(ctx.canvasDraft||ctx.mode==='record'&&(ctx.dirty||ctx.recordId===id))?'record':
      op?.type==='relation.upsert'&&ctx.mode==='relation'&&(ctx.dirty||ctx.relationId===id)?'relation':
      op?.type==='source.upsert'&&ctx.mode==='source'&&ctx.sourceId===id?'source':undefined;
    if(!kind)continue;
    const graph=ws.editor.panelSnapshot?.()??ws.editor.snapshot;
    const entity=kind==='record'?graph.records.get(id):kind==='relation'?graph.relations.get(id):undefined;
    const before=kind==='source'?graph.sources.get(id) as Record<string,unknown>|undefined:entity?.fields;
    const after:Record<string,unknown>=(kind==='source'?op.value:op.value?.fields)??{};
    const keys=new Set([...Object.keys(before??{}),...Object.keys(after)]);
    const typeId=kind==='record'?ctx.recordType:kind==='relation'?ctx.relationType:ctx.sourceLocator??'';
    return {kind,id,typeId,wasNew:kind!=='source'&&!entity,fieldIds:[...keys].filter(key=>!sameValue(before?.[key],after[key]))};
  }
  const target=request.input?.target;
  if(!target)return;
  const {kind,path:[id,field]}=target;
  if((kind==='record'||kind==='relation'||kind==='source')&&typeof id==='string'&&typeof field==='string'){
    const entity=kind==='record'?(ws.editor.panelSnapshot?.()??ws.editor.snapshot).records.get(id):kind==='relation'?workspaceRelation(ws,id):undefined;
    return {kind,id,typeId:entity?.typeId??(kind==='source'?ctx.sourceLocator??'':''),fieldIds:[field]};
  }
}

/** Freeze ownership before dispatch. Preserve group identities for rebasing queued inputs. */
export function captureRecovery(ws:Workspace,session:string,request:EditRequest,ctx:DraftContext):()=>Recovery{
  const edit=request.action?.kind==='edit'?request.action:undefined;
  const groupId=edit?.groupId??request.groupId;
  const batch=matchingGroup(groupId,request.batch,ctx.search);
  const selection=batch?structuredClone(batch.selection):undefined;
  const position=matchingGroup(groupId,request.position,ctx.position);
  const context=groupId?ctx.contexts.get(groupId):undefined;
  const {draftRevision,canvasDraft}=ctx;
  return ()=>{
    const changes=edit?.operations??request.changes??[];
    const input=request.input as LiveInputReceipt<string>|undefined;
    const base={session,viewId:ws.view.id,draftRevision,input};
    const outcome:Recovery={singlePosition:request.singlePosition};
    const origin=entityOrigin(ws,ctx,request,changes);
    if(origin)outcome.draft={...base,...origin,wasNew:origin.wasNew??false,groupId,canvasDraft};
    if(batch&&selection){
      const targets=batchTargets(batch,edit?.cancelGroup?[]:changes);
      if(targets.length)outcome.batch={...base,group:batch,selection,query:batch.query,targets};
    }
    if(position)outcome.position={...base,viewId:position.viewId,group:position};
    if(context&&groupId){
      const op=changes.find(item=>item&&typeof item==='object'&&'type' in item&&item.type==='context.upsert') as
        {document?:{context?:{id?:unknown}}}|undefined;
      const id=op?.document?.context?.id??(input?.target.kind==='context'?input.target.path[0]:undefined);
      if(typeof id==='string')outcome.context={...base,group:context,groupId,id};
    }
    if(groupId&&input){
      const {kind,path}=input.target;
      const view={session,viewId:String(path[0]),historyId:groupId,input};
      if(kind==='layer')outcome.view={...view,layerId:String(path[1])};
      if(kind==='style')outcome.style=view;
      if(kind==='context-pin')outcome.pin=view;
    }
    return outcome;
  };
}
