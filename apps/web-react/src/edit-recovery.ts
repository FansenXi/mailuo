import {inspectAuthoredDisplay,type CanvasSelectionItem} from '../../../packages/view-engine/src/index.js';
import {sameValue} from '../../../packages/workspace-commands/src/value-equality.js';
import type {BatchPositionGroup,DraftContext,Recovery,SearchBatchOption} from './edit-request';
import {LiveInputCoordinator,type LiveInputReceipt} from './live-input-coordinator';
import {recoveryScope} from './recovery-scope';
import type {Workspace} from './workspace';

interface Focus {
  session:string;
  workspace:Workspace|null;
  editor:DraftContext;
  selection:CanvasSelectionItem[];
  query:string;
  options?:SearchBatchOption[];
  contextKey:string;
  other:{
    positionHistoryDraft:boolean;
    contextHistoryDraft:boolean;
    nodeHistoryDraft:boolean;
    edgeHistoryDraft:boolean;
    layerHistoryDraft:boolean;
    layerUntrackedDraft:boolean;
    canvasCreateDraft?:DraftContext['canvasDraft'];
  };
}

export function batchPositionDraftKey(session:string,viewId:string,selection:CanvasSelectionItem[],axis:'x'|'y'){
  const nodes=selection.map(item=>[item.recordId,item.nodeDisplayId,item.renderId]);
  nodes.sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return JSON.stringify([session,viewId,nodes,axis]);
}

function positionOwners(groups:Iterable<BatchPositionGroup>,pending:readonly LiveInputReceipt[],
  workspace:Workspace,session:string,position:Recovery['position']){
  const keys=new Set(pending.filter(({target})=>target.kind==='batch-position')
    .map(({target})=>JSON.stringify([session,...target.path])));
  const related=new Map<string,BatchPositionGroup>();
  const owners=new Map<string,BatchPositionGroup>();
  for(const group of groups){
    if(group.session!==session)continue;
    const key=batchPositionDraftKey(session,group.viewId,group.selection,group.axis);
    if(keys.has(key))owners.set(key,group);
  }
  // The operation that is being checked owns the original baseline.
  if(position){
    const group=position.group;
    const key=batchPositionDraftKey(session,group.viewId,group.selection,group.axis);
    if(keys.has(key))owners.set(key,group);
  }
  if(owners.size!==keys.size)throw Error('位移草稿无法核对，请保留输入。');
  for(const [key,group] of owners){
    const original=position?.group===group;
    const view=original?group.baseView:workspace.viewEditors.find(item=>item.view.id===group.viewId)?.view;
    const inspection=view&&inspectAuthoredDisplay(view);
    if(inspection?.status!=='authored')throw Error('原位移视图已变化，请保留输入。');
    const nodes=new Map(inspection.config.nodeDisplays.map(node=>[node.id,node]));
    for(const item of group.selection){
      const node=item.nodeDisplayId&&nodes.get(item.nodeDisplayId);
      if(!node||node.entityId!==item.recordId||!original&&!group.scenePositions.has(node.id))
        throw Error('原位移目标已变化，请保留输入。');
    }
    if(position&&position.viewId===group.viewId&&sameValue(group.selection,position.group.selection))related.set(key,group);
  }
  return related;
}

function uncertainField(inputs:LiveInputCoordinator,session:string,viewId:string,draftRevision:number):Recovery['draft']{
  const input=inputs.uncertain(session);
  if(!input)return;
  const {kind,path:[id,field]}=input.target;
  if((kind==='record'||kind==='relation'||kind==='source')&&typeof id==='string'&&typeof field==='string'){
    return {session,viewId,kind,id,typeId:'',draftRevision,wasNew:false,fieldIds:[field],input,
      groupId:inputs.group(input.groupId)?.historyId??input.groupId};
  }
}

function matchesForm(pending:NonNullable<Recovery['draft']>,editor:DraftContext){
  if(pending.canvasDraft)return editor.mode==='explore'&&editor.canvasDraft===pending.canvasDraft;
  if(editor.mode!==pending.kind)return false;
  const [id,type]=pending.kind==='record'?[editor.recordId,editor.recordType]:
    pending.kind==='relation'?[editor.relationId,editor.relationType]:[editor.sourceId,editor.sourceLocator??''];
  return pending.typeId===type&&(pending.wasNew?id===undefined:id===pending.id);
}

/** Freeze ownership, not draft text. The service calls canAdopt before sending
 * a request and again before acknowledging it. Replacing a receipt with the
 * same text is a new edit, even if the selected record has not changed. */
export function prepareEditRecovery(current:Workspace,session:string,recovery:Recovery,inputs:LiveInputCoordinator,
  blocked:Iterable<BatchPositionGroup>,read:()=>Focus){
  const initial=read(),{draftRevision,mode}=initial.editor;
  const selection=structuredClone(initial.selection);
  const receipts=inputs.pending(session);
  const {context,view,style,pin,batch,position,singlePosition}=recovery;
  const pending=recovery.draft??uncertainField(inputs,session,current.view.id,draftRevision);
  const tracked=!!pending&&pending.session===session&&pending.viewId===current.view.id&&matchesForm(pending,initial.editor);
  const detached=pending&&pending.session===session&&!pending.wasNew&&!pending.canvasDraft&&pending.input&&
    receipts.some(({target})=>target.kind===pending.kind&&target.path[0]===pending.id);
  const targets=[batch,context,view,style,pin,position,singlePosition].filter(item=>item!==undefined);
  const owns=tracked||targets.length>0;
  const knownView=(id:string)=>current.viewEditors.some(item=>item.view.id===id);
  function ownsViewInput(draft:NonNullable<Recovery['style']>){
    return receipts.some(item=>LiveInputCoordinator.key(item.target)===LiveInputCoordinator.key(draft.input.target))
      ||inputs.uncertain(session)?.sequence===draft.input.sequence;
  }
  const invalid='请保留当前输入；此操作的草稿目标无法安全核对。';
  if(pending&&!tracked&&!detached||targets.some(item=>item.session!==session||!knownView(item.viewId))||
    style&&!ownsViewInput(style)||pin&&!ownsViewInput(pin)||
    view&&!receipts.some(({target})=>target.kind==='layer'&&target.path[0]===view.viewId&&target.path[1]===view.layerId)||
    singlePosition&&!receipts.some(({target})=>target.kind==='position'&&
      JSON.stringify(target.path.slice(0,-1))===JSON.stringify([singlePosition.viewId,singlePosition.recordId,singlePosition.displayId]))){
    throw Error(invalid);
  }
  const has=(kind:LiveInputReceipt['target']['kind'])=>receipts.some(item=>item.target.kind===kind);
  function canAdopt(){
    const focus=read(),{editor,other}=focus;
    if(focus.session!==session||focus.workspace!==current||editor.draftRevision!==draftRevision||editor.mode!==mode||
      !sameValue(focus.selection,selection)||editor.dirty&&!owns)return false;
    const now=inputs.pending(session);
    if(now.length!==receipts.length||now.some((item,index)=>item.sequence!==receipts[index]?.sequence))return false;
    if(pending&&tracked&&!matchesForm(pending,editor))return false;
    if(context&&(context.viewId!==current.view.id||focus.contextKey!==JSON.stringify([session,context.id,'context',context.viewId])))return false;
    if(batch&&(batch.viewId!==current.view.id||mode!=='explore'||focus.query!==batch.query||
      !sameValue(focus.selection,batch.selection)||!sameValue(focus.options,batch.group.options)))return false;
    if(other.positionHistoryDraft&&!has('position')||other.contextHistoryDraft&&!context&&(!has('context-pin')||has('context')))return false;
    return !(other.nodeHistoryDraft||other.edgeHistoryDraft||other.layerHistoryDraft&&other.layerUntrackedDraft||
      other.canvasCreateDraft&&!(tracked&&pending?.canvasDraft));
  }
  if(!canAdopt())throw Error(invalid);
  const scope=recoveryScope(receipts,!!pending||owns);
  const relatedPositions=positionOwners(blocked,receipts,current,session,position);
  return {scope,relatedPositions,pending,tracked,draftRevision,canAdopt,
    original:pending?.input??batch?.input??singlePosition?.input??position?.input??context?.input??view?.input??style?.input??pin?.input};
}
