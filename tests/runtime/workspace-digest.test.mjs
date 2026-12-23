import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {WorkspaceDigestChannel} from '../../apps/web-react/src/workspace-digest-channel.ts';
import {captureWorkspaceSnapshot,CommitWorkspaceText,readCommitReply,snapshotSha256} from '../../apps/web-react/src/commit-workspace.ts';
import {diffJson} from '../../packages/workspace-commands/src/history-json-delta.ts';

const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const seed={records:[{id:'a',title:'河口'}],notes:'字'.repeat(270000),views:[{id:'v',nodes:[1,2]}]};
const next={...seed,records:[...seed.records,{id:'b',title:'海岸🌊'}],views:[{id:'v',nodes:[1,2,3]}]};
const request={requestId:'one',expectedRevision:2};
function message(workspace){
  return {projectId:'project',revision:3,status:'committed',
    receipt:{requestId:'one',committedRevision:3,replayed:false},
    workspaceDelta:{version:1,baseRevision:2,changes:diffJson(seed,workspace),sha256:hash(workspace)}};
}

// Run the actual worker handler over a controllable, cloning message port.
// Real browser worker loading is exercised separately in the scale journey.
async function setup(t){
  const workers=[];
  let dispatch;
  globalThis.self={addEventListener:(type,fn)=>{assert.equal(type,'message');dispatch=fn;}};
  await import('../../apps/web-react/src/workspace-digest.worker.ts?case='+encodeURIComponent(t.name));
  globalThis.Worker=class {
    jobs=[];
    constructor(){workers.push(this);}
    postMessage(job){this.jobs.push(structuredClone(job));}
    async run(){
      globalThis.self.postMessage=data=>this.onmessage({data});
      await dispatch({data:this.jobs.shift()});
    }
    terminate(){this.stopped=true;}
  };
  const captured=captureWorkspaceSnapshot({workspace:seed,projectId:'project',revision:2});
  const channel=new WorkspaceDigestChannel();
  t.after(()=>{channel.close();delete globalThis.Worker;delete globalThis.self;});
  captured.prime(channel);
  const [port]=workers;
  assert.equal(port.jobs[0].text,JSON.stringify(seed));
  await port.run();
  return {base:captured.snapshot,channel,workers,port,body:new CommitWorkspaceText('projection',channel)};
}

test('only a detached delta crosses the port and exact order survives nested inserts, moves and deletion',async t=>{
  const {base,channel,port,body}=await setup(t);
  const msg=message(next);
  const pending=readCommitReply(msg,request,base,assert.fail,body);
  assert.equal(port.jobs.length,1);
  assert.equal(Object.hasOwn(port.jobs[0],'text'),false);
  assert.ok(JSON.stringify(port.jobs[0]).length<1000);
  msg.workspaceDelta.changes.length=0;
  await port.run();
  const reply=await pending;
  assert.equal(await snapshotSha256(reply),hash(next));
  assert.equal(reply.workspace.records[0],base.workspace.records[0]);
  assert.equal(body.take(reply),JSON.stringify(next));
  const moved={notes:next.notes,views:[],records:next.records.slice(1),extension:JSON.parse('{"__proto__":"值"}')};
  assert.equal(channel.advance(structuredClone(reply.workspace),[],moved),undefined);
  const job=channel.advance(reply.workspace,diffJson(next,moved),moved);
  await port.run();
  assert.equal(await job,hash(moved));
});

test('a failed worker falls back to local hashing and a late response cannot finish a new session',async t=>{
  const {base,channel,port,body,workers}=await setup(t);
  const result=readCommitReply(message(next),request,base,assert.fail,body);
  const old=port.jobs[0];
  port.onerror();
  assert.equal(port.stopped,true);
  assert.deepEqual((await result).workspace,next);
  const pending=channel.open(seed,JSON.stringify(seed));
  port.onmessage({data:{id:old.id,digest:hash(next)}});
  await workers[1].run();
  assert.equal(await pending,hash(seed));
  const abandoned=channel.advance(seed,diffJson(seed,next),next);
  channel.close();
  assert.equal(await abandoned,undefined);
});

test('a bad receipt hash repairs by one authoritative read and never accepts the divergent revision',async t=>{
  const {base,body,port}=await setup(t);
  const msg=message(next);
  msg.workspaceDelta.sha256=hash(seed);
  let reads=0;
  const repair={...next,repair:true};
  const pending=readCommitReply(msg,request,base,async()=>{reads++;return {workspace:repair,projectId:'project',revision:3};},body);
  await port.run();
  const reply=await pending;
  assert.equal(reads,1);
  assert.deepEqual(reply.workspace,repair);
  assert.equal(body.consume(reply).text,JSON.stringify(repair));
});

test('worker bytes match a fresh serialization across chunk boundaries, splices and key order changes',async()=>{
  const {createWorkspaceByteBlocks}=await import('../../apps/web-react/src/workspace-byte-blocks.ts');
  const rows=Array.from({length:385},(_,id)=>({id,fields:{name:'𠮷🌊'+id,escaped:'\n"\\\ud800'},tags:[null,true,1e-9]}));
  const encoder=createWorkspaceByteBlocks();
  const raw={records:rows,views:[{config:{nested:rows.slice(0,256)}}],ext:JSON.parse('{"__proto__":"原值","2":12,"1":-0}')};
  encoder.prime(raw);
  for(const change of [
    raw,{...raw,records:rows.slice(0,128)}, {...raw,records:rows.slice(0,127)},
    {...raw,records:rows.toSpliced(128,1,{fields:rows[128].fields,id:128,tags:rows[128].tags})},
    {...raw,records:rows.toSpliced(126,7)}, {...raw,records:rows.toReversed()},
    {views:raw.views,records:rows,ext:raw.ext},raw,
  ])assert.deepEqual(encoder.encode(change),new TextEncoder().encode(JSON.stringify(change)));
});
