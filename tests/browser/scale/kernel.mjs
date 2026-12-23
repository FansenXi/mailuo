// node --expose-gc tests/browser/scale/kernel.mjs [checkout] [size] [visible] [topology] [history]
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {surveyProject} from './project.mjs';

const [checkout='.',count='100',plane='10',topology='chain',depth='0']=process.argv.slice(2);
const load=file=>import(pathToFileURL(resolve(checkout,file)).href);
const {LocalProjectAuthority}=await load('tools/local-project-authority.mjs');
const {canvasNodeRequestIds}=await load('dist/workspace-commands/src/canvas-node-create.js');
const {applyJsonDelta}=await load('tools/history-json-delta.mjs');
const size=Number(count),visible=Number(plane),history=Number(depth);
const root=await mkdtemp(join(tmpdir(),'ml-kernel-'));
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const heap=()=>{global.gc?.();return process.memoryUsage().heapUsed;};
try{
  const {buffer,workspace}=await surveyProject(size,visible,{topology});
  const auth=new LocalProjectAuthority(root);
  const start=performance.now();
  const {sessionId:id,clientId:client,workspace:base}=await auth.open(buffer);
  const open=performance.now()-start;
  const samples=[],retained=[],displays=[];
  let revision=0,sha=hash(base),current=base;
  assert.equal(sha,hash(workspace));
  const report=()=>({size,visible,topology,history,open,retained,samples,revision});
  const commit=async(kind,index,record=true)=>{
    const requestId=randomUUID(),meta={requestId,expectedRevision:revision},bound={...meta,direct:true,expectedWorkspaceSha256:sha};
    const input=kind==='rename'?{...meta,direct:true,intent:{groupId:randomUUID(),edits:[{kind:'record',id:'observation-1',typeId:'record.default.survey',field:'name',op:'set',value:'气象站'+index}]}}:
      kind==='node'?{...bound,intent:{viewId:'default',input:{target:{kind:'existing',layerId:'plane-0',visible:true},position:{x:1000+100*index,y:40},name:'添加'+index}}}:
      kind==='link'?{...bound,intent:{viewId:'default',sourceDisplayId:displays[0],targetDisplayId:displays[1],selection:{kind:'type',id:'relation.default.survey'}}}:{...meta,action:{kind}};
    const op={node:'commitCanvasNode',link:'commitCanvasLink',rename:'commitFieldIntent'}[kind]??'commit';
    const cpu=process.cpuUsage(),t=performance.now();
    const result=await auth[op](id,client,input,'delta-v1');
    const ms=performance.now()-t,cost=process.cpuUsage(cpu);
    assert.equal(result.revision,++revision);
    assert.equal(result.receipt.requestId,requestId);
    if(kind==='node')displays.push(canvasNodeRequestIds(requestId)('node-display'));
    current=result.workspace??applyJsonDelta(current,result.workspaceDelta.changes);
    sha=result.workspaceDelta?.sha256??hash(current);
    if(record){
      assert.equal(hash(current),sha);
      samples.push({kind,ms,cpu:(cost.user+cost.system)/1000,bytes:JSON.stringify(result).length,revision});
    }
  };
  retained.push({revision,heap:heap()});
  for(let i=1;i<=history;i++){
    await commit('rename',-i,i<=3||i>=history-2||i%100===0);
    if(i%100===0){retained.push({revision,heap:heap()});if(i%1000===0)console.error('history',i,retained.at(-1));}
  }
  for(let i=0;i<3;i++)await commit('rename',i);
  await commit('node',0);await commit('node',1);await commit('link',0);
  const saved=sha;
  await commit('undo');await commit('redo');
  assert.equal(sha,saved);
  assert.equal(current.records.length,size+2);
  assert.equal(current.relations.length,workspace.relations.length+1);
  retained.push({revision,heap:heap()});
  console.log(JSON.stringify(report()));
}finally{await rm(root,{recursive:true,force:true});}
