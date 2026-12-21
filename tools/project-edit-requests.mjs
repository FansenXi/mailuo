import {sameValue} from '../dist/workspace-commands/src/value-equality.js';
import {requireJsonValue} from '../dist/workspace-commands/src/versioned-batch.js';
import {uuid} from './project-directory.mjs';

// Detach and validate direct requests before any asynchronous session work.
export function captureVisibility(input){
  const request=structuredClone(input),{expectedRevision,requestId,intent}=request??{};
  const viewId=intent?.viewId,{id,visible}=intent?.action??{};
  if(typeof viewId!=='string'||!viewId.trim()||typeof id!=='string'||!id.trim()||typeof visible!=='boolean'||
    !sameValue(request,{expectedRevision,requestId,intent:{viewId,action:{type:'visibility',id,visible}}}))
    throw Error('显隐操作只能更改一个已有图层的可见性。');
  return request;
}

// Bind the request to an exact workspace and request UUID. Each command
// additionally checks its own intent and permitted edits.
export function captureWorkspaceRequest(input){
  const request=structuredClone(input),{expectedRevision,requestId,expectedWorkspaceSha256,intent}=request??{};
  const exact={direct:true,expectedRevision,requestId,expectedWorkspaceSha256,intent};
  if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||typeof requestId!=='string'||!uuid.test(requestId)||
    typeof expectedWorkspaceSha256!=='string'||!/^[a-f0-9]{64}$/.test(expectedWorkspaceSha256)||
    !intent||typeof intent!=='object'||Array.isArray(intent)||!sameValue(request,exact))
    throw Error('直接提交请求无效');
  requireJsonValue(request,'direct workspace request');
  return request;
}

// Only the new-source form has no choice or existing identity to resolve.
// Import, field references and existing-source edits keep their own plans.
export function captureDirectSourceCreation(input){
  const request=captureWorkspaceRequest(input),{intent}=request;
  const {title,locator,location}=intent.value??{};
  if(!sameValue(intent,{kind:'source-save',value:{title,locator,location}}))
    throw Error('来源创建请求无效');
  return request;
}

// A node request carries only the picked point. Entity identities are
// derived by the service from the request UUID, never supplied by the caller.
export function captureDirectCanvasNode(input){
  const request=captureWorkspaceRequest(input),{intent}=request;
  const {viewId,input:node}=intent??{},target=node?.target,position=node?.position;
  const picked=target?.kind==='initial'?{kind:'initial'}:target?.kind==='existing'?
    {kind:'existing',layerId:target.layerId,visible:target.visible,...(Object.hasOwn(target,'revealed')?{revealed:target.revealed}:{})}:undefined;
  const exact={viewId,input:{target:picked,position:{x:position?.x,y:position?.y},name:node?.name}};
  if(typeof viewId!=='string'||!viewId.trim()||typeof node?.name!=='string'||!picked||
    target.kind==='existing'&&Object.hasOwn(target,'revealed')&&typeof target.revealed!=='boolean'||!sameValue(intent,exact))
    throw Error('画布节点直接提交请求无效');
  return request;
}

export function captureDirectCanvasLink(input){
  const request=captureWorkspaceRequest(input),intent=request.intent;
  const {viewId,sourceDisplayId,targetDisplayId,selection}=intent;
  const picked=selection?.kind==='type'?{kind:'type',id:selection.id}:selection?.kind==='new'?{kind:'new'}:undefined;
  if(![viewId,sourceDisplayId,targetDisplayId].every(value=>typeof value==='string'&&value.trim())||!picked||
    picked.kind==='type'&&(typeof picked.id!=='string'||!picked.id.trim())||
    !sameValue(intent,{viewId,sourceDisplayId,targetDisplayId,selection:picked}))
    throw Error('画布连线直接提交请求无效');
  return request;
}

export function captureDirectPositionOffset(input){
  const request=captureWorkspaceRequest(input),intent=request.intent,{viewId,items,delta,groupId}=intent;
  const exact={viewId,items,delta,...(Object.hasOwn(intent,'groupId')?{groupId}:{})};
  if(typeof viewId!=='string'||!viewId.trim()||!Array.isArray(items)||!items.length||
    groupId!==undefined&&(typeof groupId!=='string'||!groupId.trim())||
    !delta||!Number.isFinite(delta.x)||!Number.isFinite(delta.y)||delta.x===0&&delta.y===0||
    !sameValue(delta,{x:delta.x,y:delta.y})||!sameValue(intent,exact)||
    items.some(item=>!item||!item.node||typeof item.node.id!=='string'||!item.node.id.trim()||
      !item.position||!Number.isFinite(item.position.x)||!Number.isFinite(item.position.y)||!sameValue(item,{node:item.node,position:item.position})))
    throw Error('坐标直接提交请求无效');
  return request;
}


// A form may supply an entity ID, but never a history operation or generated
// display ID. Bind the expected effect to the request and check it against
// the authority's own plan before publishing.
export function captureDirectRecordCreation(input){
  const request=structuredClone(input),{expectedRevision,requestId,expectedWorkspaceSha256,intent,expected}=request??{};
  const {viewId,recordId,typeId,fields,name,layerId,anchorId}=intent??{};
  const exactIntent={viewId,recordId,...(Object.hasOwn(intent??{},'typeId')?{typeId}:{}),fields,name,
    ...(Object.hasOwn(intent??{},'layerId')?{layerId}:{}),...(Object.hasOwn(intent??{},'anchorId')?{anchorId}:{})};
  if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||typeof requestId!=='string'||!uuid.test(requestId)||
    typeof expectedWorkspaceSha256!=='string'||!/^[a-f0-9]{64}$/.test(expectedWorkspaceSha256)||
    ![viewId,recordId].every(value=>typeof value==='string'&&value.trim())||typeof name!=='string'||
    !fields||typeof fields!=='object'||Array.isArray(fields)||
    [typeId,layerId,anchorId].some(value=>value!==undefined&&(typeof value!=='string'||!value.trim()))||
    !expected||typeof expected!=='object'||Array.isArray(expected)||!sameValue(intent,exactIntent)||
    !sameValue(request,{direct:true,expectedRevision,requestId,expectedWorkspaceSha256,intent,expected}))
    throw Error('节点创建直接提交请求无效');
  requireJsonValue(request,'direct record creation request');
  return request;
}

// Both workflows run the same complete transaction planner. Direct requests
// use IDs derived from their request UUID so they can be verified on recovery.
