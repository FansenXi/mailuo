// node tests/browser/scale/rebuild.mjs after build:core. Correctness only.
// Use the shipping digest worker and its actual messages on a separate thread.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {Worker as NodeWorker,isMainThread,workerData,parentPort} from 'node:worker_threads';
import {WorkspaceDigestChannel} from '../../../apps/web-react/src/workspace-digest-channel.ts';

if(!isMainThread){
  globalThis.self={
    postMessage:data=>parentPort.postMessage(data),
    addEventListener:(type,run)=>parentPort.on('message',data=>run({data})),
  };
  await import(workerData);
}else await verify();

async function verify(){
  const {surveyProject}=await import('./project.mjs');
  const {build}=await import('esbuild');
  const root=fileURLToPath(new URL('../../../',import.meta.url));
  const bundle=await build({stdin:{resolveDir:root,loader:'ts',contents:`
    export {packLayout,unpackLayout} from './apps/web-react/src/canvas-layout-buffer.ts';
    export {planCanvas} from './apps/web-react/src/visibility-plan.ts';
    export {compactTask,taskChanges,applyTaskChanges,layoutChanges,applyLayoutChanges} from './apps/web-react/src/canvas-layout-transfer.ts';
    export {solveAuthoredLayout,reviseFixedPlacement} from './packages/spatial-engine/src/authored-layout-task.ts';
    export {canvasIdentity,layoutSource} from './apps/web-react/src/canvas-layout-channel.ts';
    export {planAuthoredSpatial,composeAuthoredCanvasFrame,composePublishedCanvas} from './packages/spatial-engine/src/authored-spatial.ts';
    export {readPanelData} from './apps/web-react/src/editor-panel-data.ts';
    export {parseWorkspace,materializeWorkspace,createProjectWorkspaceReader} from './apps/web-react/src/workspace.ts';
    export {readCommitReply,CommitWorkspaceText} from './apps/web-react/src/commit-workspace.ts';
    export {diffJson} from './packages/workspace-commands/src/history-json-delta.ts';
  `},bundle:true,platform:'node',format:'esm',write:false});
  const api=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
  const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
  let postings=0,replies=0;
  globalThis.Worker=class {
    constructor(url){
      this.worker=new NodeWorker(new URL(import.meta.url),{workerData:url.href});
      this.worker.on('message',data=>{
        assert.match(data.digest,/^[a-f0-9]{64}$/);
        replies++;
        this.onmessage({data});
      });
      this.worker.on('error',error=>{throw error;});
    }
    postMessage(data){postings++;this.worker.postMessage(data);}
    terminate(){void this.worker.terminate();}
  };
  const scope='survey',measure=x=>x;
  const sizes=[[3000,12],[3000,48],[3000,3000],[10000,48]];
  for(const [size,visible] of sizes){
    const started=postings;
    const {workspace:raw}=await surveyProject(size,visible);
    const reader=api.createProjectWorkspaceReader({immutableViews:true});
    let {snapshot,workspace}=await reader.open({projectId:raw.id,revision:1,workspace:structuredClone(raw),canUndo:false,canRedo:false,readOnly:false});
    const channel=new WorkspaceDigestChannel();
    try{
      assert.equal(await channel.open(snapshot.workspace,JSON.stringify(snapshot.workspace)),digest(raw));
      let data=api.readPanelData(workspace.editor);
      let previous=api.planCanvas(scope,workspace,data,measure,undefined,api.canvasIdentity());
      let previousLayout={status:'authored',layoutKey:previous.plan.base.layoutKey,layout:await previous.plan.layout()};
      let source=api.layoutSource(previous);
      let received=structuredClone(api.compactTask(source));
      let solved=await api.solveAuthoredLayout(received);
      const buffer=api.packLayout(received,solved);
      assert.ok(buffer);
      let published=await api.unpackLayout(source,structuredClone(buffer,
        {transfer:[buffer.points.buffer,buffer.renderOrder.buffer]}));
      assert.deepEqual(published,previousLayout.layout);
      for(const key of ['nodePositions','positionsByRenderId','hubMembers'])
        assert.deepEqual([...published[key]],[...previousLayout.layout[key]],'initial '+key);
      const actions=[
        ['rename',w=>{w.records[1].fields.name='本次调查的完整注记';}],
        ['other',w=>{w.records.at(-1).fields.name='更远的观测点';}],
        ['move',w=>{w.views[0].authoredDisplay.nodeDisplays[2].position.x+=100;}],
        ['new node',w=>{
          const node=w.views[0].authoredDisplay.nodeDisplays[0];
          w.records.push({...w.records[0],id:'r-new',fields:{name:'新记录😀'}});
          w.views[0].authoredDisplay.nodeDisplays.push({...node,entityId:'r-new',id:'n-new',position:{x:0,y:0}});
        }],
        ['link',w=>{
          const {relationDisplays}=w.views[0].authoredDisplay;
          w.relations.push({...w.relations[0],id:'route-new',roles:{source:['observation-0'],target:['r-new']}});
          const [source,target]=relationDisplays[0].branches;
          relationDisplays.push({...relationDisplays[0],id:'line-new',relationId:'route-new',
            branches:[source,{...target,nodeDisplayId:'n-new',participantId:'r-new'}]});
        }],
        ['unlink',w=>{w.views[0].authoredDisplay.relationDisplays.pop();w.relations.pop();}],
        ['reorder',w=>w.views[0].authoredDisplay.nodeDisplays.reverse()],
        ['repeat display',w=>{const d=w.views[0].authoredDisplay.nodeDisplays;d.splice(1,0,{...d[0],id:'n-extra',position:{x:8,y:-1}});}],
        ['remove display',w=>w.views[0].authoredDisplay.nodeDisplays.splice(1,1)],
        ['relation',w=>{w.relations[1].extension={metadata:77};}],
        ['hide',w=>{w.views[0].authoredDisplay.layers.at(-1).visible=!w.views[0].authoredDisplay.layers.at(-1).visible;}],
        ['restore',w=>{Object.assign(w,structuredClone(raw));}],
      ];
      for(const [action,apply] of actions){
        const expected=structuredClone(snapshot.workspace);
        apply(expected);
        const revision=snapshot.revision+1;
        const req={requestId:'r'+revision,expectedRevision:snapshot.revision};
        const delta={projectId:raw.id,revision,status:'committed',canUndo:true,canRedo:false,readOnly:false,
          receipt:{requestId:req.requestId,committedRevision:revision,replayed:false},
          workspaceDelta:{version:1,baseRevision:revision-1,changes:api.diffJson(snapshot.workspace,expected),sha256:digest(expected)}};
        const body=new api.CommitWorkspaceText('projection',channel);
        const reply=await api.readCommitReply(delta,req,snapshot,()=>assert.fail('Unexpected read repair'),body);
        const next=await reader.consume(reply,body,workspace);
        assert.deepEqual(await api.materializeWorkspace(next),expected);
        data=api.readPanelData(next.editor,data);
        const live=api.planCanvas(scope,next,data,measure,previous,api.canvasIdentity(previous));
        const detached=await api.parseWorkspace(JSON.stringify(expected));
        const independent=api.readPanelData(detached.editor);
        const fresh=api.planAuthoredSpatial(structuredClone({view:detached.view,snapshot:independent.snapshot,schema:independent.definitions,presentation:detached.presentation}));
        assert.deepEqual(live.plan.registry.projection,fresh.registry.projection);
        const layout=await live.plan.layout(previousLayout);
        const fullLayout=await fresh.layout();
        assert.deepEqual(layout,fullLayout);
        // Keep separate copies on both sides of the worker boundary. An
        // independent full build must agree with the delivered, ordered maps.
        const nextSource=api.layoutSource(live);
        const revised=api.reviseFixedPlacement(source,nextSource,published,384);
        if(visible<3000&&['move','new node','link','unlink'].includes(action))assert.ok(revised,action);
        if(action==='link'||action==='unlink'){
          const old=previous.plan.registry.projection;
          assert.equal(live.plan.registry.projection.edges[0],old.edges[0],action);
        }
        if(revised)for(const key of ['nodePositions','positionsByRenderId','hubMembers'])
          assert.deepEqual([...revised[key]],[...fullLayout[key]],action+' '+key);
        received=api.applyTaskChanges(received,structuredClone(api.taskChanges(source,nextSource)));
        assert.deepEqual(received,api.compactTask(nextSource));
        const result=await api.solveAuthoredLayout(received,solved);
        published=await api.applyLayoutChanges(published,structuredClone(api.layoutChanges(solved,result)));
        assert.deepEqual(published,fullLayout);
        for(const key of ['nodePositions','positionsByRenderId','hubMembers'])
          assert.deepEqual([...published[key]],[...fullLayout[key]]);
        solved=result;
        source=nextSource;
        for(const options of [{useAuthoredLayerDepth:true,useAuthoredLayerSpace:true},{includeHiddenLayers:true,includeCollapsedTopics:true,useAuthoredLayerDepth:true}]){
          const frame=api.composeAuthoredCanvasFrame({...live.plan.base,layout},options,live.plan.registry.projection);
          const full=api.composeAuthoredCanvasFrame({...fresh.base,layout:fullLayout},options);
          assert.deepEqual(frame,full);
          if(revised)assert.deepEqual(api.composePublishedCanvas(live.plan,revised,options),full);
          assert.deepEqual(api.composePublishedCanvas(live.plan,published,options),full);
        }
        const hit=live.plan.registry.projection===previous.plan.registry.projection;
        if(action==='rename'||action==='other')assert.equal(hit,true);
        if(action==='relation')assert.equal(hit,false);
        console.log('PASS',size,visible,action,'projection',hit?'reuse':'rebuild','workspace',digest(expected));
        previousLayout={status:'authored',layoutKey:live.plan.base.layoutKey,layout};
        snapshot=reply;workspace=next;previous=live;
      }
      assert.equal(postings-started,1+actions.length);
      assert.equal(replies,postings);
    }finally{channel.close();}
  }
  console.log('Verified worker messages',postings);
}
