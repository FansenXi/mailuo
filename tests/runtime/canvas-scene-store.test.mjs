import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
import test from 'node:test';
import {surveyProject} from '../browser/scale/project.mjs';

const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  export {canvasPlanSteps} from './apps/web-react/src/visibility-plan.ts';
  export {presentationFrame} from './apps/web-react/src/spatial/presentation-frame.ts';
  export {CanvasSceneStore,readableScene} from './apps/web-react/src/canvas-scene-store.ts';
  export {solveAuthoredLayout,reviseFixedPlacement} from './packages/spatial-engine/src/authored-layout-task.ts';
  export {readPanelData} from './apps/web-react/src/editor-panel-data.ts';
  export {readCommitReply,CommitWorkspaceText} from './apps/web-react/src/commit-workspace.ts';
  export {diffJson} from './packages/workspace-commands/src/history-json-delta.ts';
  export {createProjectWorkspaceReader,parseProjectWorkspace} from './apps/web-react/src/workspace.ts';
  export {prepareAuthoredSpatial,composePreparedAuthoredSpatial,captureSpatialPlan,planAuthoredSpatial} from './packages/spatial-engine/src/index.ts';
`},bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const api=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const source=(await surveyProject(240,8,{topology:'dense'})).workspace;
async function input(raw=source,scope='current'){
  const workspace=await api.parseProjectWorkspace(JSON.stringify(raw));
  return {workspace,scope,data:api.readPanelData(workspace.editor),usePreviewOrder:false,restoring:false};
}
const turn=()=>new Promise(resolve=>setImmediate(resolve));
// A slow capture can take its own scheduled turn. Wait for the observable
// handoff, retaining the assertions on exactly which jobs and frames exist.
async function until(ready){
  for(let attempt=0;attempt<8&&!ready();attempt++)await turn();
  assert.ok(ready(),'expected a job or publication within the bounded stages');
}
function harness(){
  const jobs=[],published=[];
  const store=new api.CanvasSceneStore(()=>({start(){},cancelWaiting(){},close(){},run(key,create){
    const job=Promise.withResolvers();
    jobs.push({...job,task:create()});
    return job.promise;
  }}),turn);
  store.subscribe(()=>published.push(store.snapshot()));
  return {store,jobs,published};
}

test('large manual placement is off render, latest mask wins and a superseded result/error cannot publish',async()=>{
  const {store,jobs,published}=harness();
  const first=await input(),second=await input();
  store.request(first,{});
  assert.equal(jobs.length,0);
  await until(()=>jobs.length>0);
  assert.equal(jobs.length,1);
  store.request(second,{});
  store.request(second,{revealLayerId:'plane-1'});
  await until(()=>jobs.length>1);
  assert.equal(jobs.length,2);
  jobs[1].resolve(await api.solveAuthoredLayout(jobs[1].task));
  await until(()=>store.snapshot());
  jobs[0].reject(Error('obsolete'));
  await turn();
  assert.equal(published.length,1);
  const result=store.snapshot();
  assert.equal(result.input,second);
  assert.equal(result.error,undefined);
  const {workspace:ws,data}=second;
  const rebuilt=await api.prepareAuthoredSpatial({view:structuredClone(ws.view),snapshot:structuredClone(data.snapshot),
    schema:data.definitions,presentation:ws.presentation});
  const {config,...expected}=api.composePreparedAuthoredSpatial(rebuilt,{sessionRevealedLayerIds:new Set(['plane-1']),
    useAuthoredLayerDepth:true,useAuthoredLayerSpace:true});
  assert.deepEqual(result.frame,expected);
  // A reader can leave a revealed layer without editing anything. No
  // camera or selection effect may consume the wider reading frame as the
  // first editing frame, even before the layout effect requests its mask.
  assert.equal(api.readableScene(result,second,{revealLayerId:'plane-1'}),result);
  assert.ok(!api.readableScene(result,second,{}),'a new mask must invalidate the published reading frame');
  assert.ok(!api.readableScene(result,second,{revealLayerId:'plane-1',selectedLayerIds:new Set(['plane-2'])}));
  store.request(second,{});
  assert.equal(api.readableScene(store.snapshot(),second,{}),store.snapshot());
  assert.equal(store.snapshot().geometry,result.geometry);
  assert.equal(jobs.length,2);
  assert.equal(store.snapshot().frame.projection.nodes.filter(n=>n.kind==='record').length,8);
  store.reset();
  assert.equal(store.snapshot(),undefined);
});

test('retired views, rebinding and deletion never lend stale click targets to new geometry',async()=>{
  const {store,jobs,published}=harness();
  const raw=structuredClone(source);
  raw.views[0].authoredDisplay.nodeDisplays.pop();
  const a=await input(),b=await input(raw),c=await input(source,'other');
  store.request(a,{});await until(()=>jobs.length>0);
  jobs[0].resolve(await api.solveAuthoredLayout(jobs[0].task));await until(()=>store.snapshot());
  assert.equal(api.readableScene(store.snapshot(),b,{}),undefined);
  assert.equal(api.readableScene(store.snapshot(),c,{}),undefined);
  store.request(b,{});await until(()=>jobs.length>1);
  store.request(c,{});store.reset();
  jobs[1].resolve(await api.solveAuthoredLayout(jobs[1].task));await turn();
  assert.equal(published.length,1);
  assert.equal(store.snapshot(),undefined);
});

const wireBundle=await build({entryPoints:['apps/web-react/src/canvas-layout-transfer.ts'],bundle:true,
  platform:'node',format:'esm',write:false});
const wire=await import('data:text/javascript;base64,'+Buffer.from(wireBundle.outputFiles[0].contents).toString('base64'));
test('incremental task and result transfers reproduce full geometry including map order, undo and hidden layers',async()=>{
  const {store,jobs}=harness();
  store.request(await input(),{});await until(()=>jobs.length>0);
  const initial=wire.compactTask(jobs[0].task);
  const original=await api.solveAuthoredLayout(structuredClone(initial));
  let task=initial,layout=original;
  const sequence=[];
  for(const edit of [
    t=>{t.config.nodeDisplays[0].position.x+=50;},
    t=>{t.config.nodeDisplays.at(-1).position.y-=8;},
    t=>{t.graph.edges.reverse();t.graph.nodes.reverse();},
    t=>{t.config.layers.reverse();t.config.nodeDisplays.reverse();},
    t=>{t.config.nodeDisplays.push({id:'new',layerId:'plane-0',entityId:'extra',mailuoParentDisplayId:undefined,mailuoTopicSide:undefined,position:{x:12,y:30}});
      t.graph.nodes.splice(8,0,{kind:'record',nodeDisplayId:'new',renderId:'new-pin',layerId:'plane-0'});},
  ]){
    const next=structuredClone(initial);edit(next);
    sequence.push(next,initial);
  }
  for(const [i,next] of sequence.entries()){
    const incomingSource=structuredClone(next);
    incomingSource.config.layers[0].unused={ext:'private'};
    for(const node of incomingSource.config.nodeDisplays)node.unused='private';
    for(const edge of incomingSource.graph.edges)edge.unused='private';
    for(const metric of incomingSource.labels.nodes.values())metric.caption='private';
    const delta=structuredClone(wire.taskChanges(task,incomingSource));
    const incoming=wire.applyTaskChanges(task,delta);
    assert.deepEqual(incoming,next);
    const solved=await api.solveAuthoredLayout(incoming,layout);
    const expected=await api.solveAuthoredLayout(structuredClone(next));
    const response=structuredClone(wire.layoutChanges(layout,solved));
    const delivered=await wire.applyLayoutChanges(layout,response);
    if(!i){
      assert.equal(delta.displays.insert.length,1);assert.equal(delta.edges,undefined);
      assert.equal(response.coords.changed.size,1);assert.equal(response.members,undefined);
    }
    assert.deepEqual(delivered,expected);
    for(const key of ['nodePositions','positionsByRenderId','hubMembers'])
      assert.deepEqual([...delivered[key]],[...expected[key]]);
    layout=delivered;task=incoming;
  }
  assert.deepEqual(layout,original);
  store.reset();
});

test('frozen arrays cannot attest to mutable children or make a bad replacement display valid',async()=>{
  const {assertFrozenJsonData,frozenJsonSequence,hasFrozenJsonProof}=await import('../../dist/core-model/src/json-data.js');
  const {checkAuthoredDisplay}=await import('../../dist/view-engine/src/authored-display.js');
  const freeze=value=>{
    if(!value||typeof value!=='object'||Object.isFrozen(value))return value;
    for(const child of Object.values(value))freeze(child);
    return Object.freeze(value);
  };
  assert.throws(()=>frozenJsonSequence([{}]));
  assert.throws(()=>frozenJsonSequence([NaN]));
  assert.throws(()=>frozenJsonSequence([{}],()=>Object.freeze({unchecked:{}})));
  const borrowed=Object.freeze({id:'retained'});
  assertFrozenJsonData(borrowed);
  let prepared=0;
  const mixed=frozenJsonSequence([borrowed,{id:'new'}],row=>{prepared++;return Object.freeze(row);});
  assert.equal(prepared,1);
  assert.equal(mixed[0],borrowed);
  assert.ok(hasFrozenJsonProof(mixed)&&hasFrozenJsonProof(mixed[1]));
  const config=freeze(structuredClone(source.views[0].authoredDisplay));
  assertFrozenJsonData(config);
  assert.ok(checkAuthoredDisplay(config));
  const copy=[...config.nodeDisplays],fresh=frozenJsonSequence(copy);
  assert.ok(!hasFrozenJsonProof(copy)&&hasFrozenJsonProof(fresh));
  copy.reverse();
  assert.deepEqual(fresh,config.nodeDisplays);
  const [one,two]=config.nodeDisplays;
  const [line]=config.relationDisplays;
  for(const invalid of [
    {nodeDisplays:[...config.nodeDisplays,one]},
    {nodeDisplays:[{...one,mailuoParentDisplayId:two.id},{...two,mailuoParentDisplayId:one.id}]},
    {relationDisplays:[...config.relationDisplays,line]},
    {relationDisplays:[{...line,branches:[line.branches[0],line.branches[0]]}]},
  ]){
    const bad=freeze({...config,...invalid});assertFrozenJsonData(bad);
    assert.throws(()=>checkAuthoredDisplay(bad));
  }
});

test('a fixed scene can change branches without another placement and still publishes the correct hits',async()=>{
  const {store,jobs}=harness();
  const start=await input();
  store.request(start,{});
  await until(()=>jobs.length>0);
  const layout=await api.solveAuthoredLayout(jobs[0].task);
  jobs[0].resolve(layout);
  await until(()=>store.snapshot());
  const initial=store.snapshot().frame;
  const reduced=structuredClone(source);
  const removed=reduced.views[0].authoredDisplay.relationDisplays.shift();
  assert.ok(initial.graph.edges.some(e=>e.displayId===removed.id));
  for(const raw of [reduced,source]){
    const target=await input(raw);
    store.request(target,{});
    await until(()=>store.snapshot()?.input===target);
    assert.equal(jobs.length,1);
    assert.equal(store.snapshot().input,target);
    assert.equal(store.snapshot().geometry.layout.nodePositions,layout.nodePositions);
    const {workspace:ws,data}=target;
    const fresh=await api.prepareAuthoredSpatial({view:structuredClone(ws.view),snapshot:structuredClone(data.snapshot),
      schema:data.definitions,presentation:ws.presentation});
    for(const field of ['nodePositions','positionsByRenderId','hubMembers'])
      assert.deepEqual([...store.snapshot().geometry.layout[field]],[...fresh.layout[field]]);
    const {config,...expected}=api.composePreparedAuthoredSpatial(fresh,{useAuthoredLayerDepth:true,useAuthoredLayerSpace:true});
    assert.deepEqual(store.snapshot().frame,expected);
    assert.equal(store.snapshot().frame.graph.edges.some(e=>e.displayId===removed.id),raw===source);
  }
  store.reset();
});

test('changed hub membership reflows its layer, automatic layout and caption refinement bypass the shortcut',async()=>{
  const {store,jobs}=harness();
  store.request(await input(),{});await until(()=>jobs.length>0);
  const a=structuredClone(jobs[0].task),b=structuredClone(a);
  const previous=await api.solveAuthoredLayout(a);
  const revise=()=>api.reviseFixedPlacement(a,b,previous,384);
  b.graph.edges.pop();
  assert.equal(revise(),previous);
  const hub=b.graph.nodes.find(n=>n.kind==='aggregate');
  hub.memberRenderIds=[b.graph.nodes[3].renderId,b.graph.nodes[6].renderId];
  const next=revise();
  assert.equal(next.nodePositions,previous.nodePositions);
  assert.deepEqual(next,await api.solveAuthoredLayout(b));
  assert.equal(api.reviseFixedPlacement(a,b,previous,1),undefined);
  b.graph.nodes[1].layerId='elsewhere';
  assert.equal(revise(),undefined);
  b.graph.nodes[1].layerId=a.graph.nodes[1].layerId;
  a.config.layers[0].mailuoLayoutMode=b.config.layers[0].mailuoLayoutMode='auto';
  assert.equal(revise(),undefined);
  for(const t of [a,b]){
    t.config.layers[0].mailuoLayoutMode='manual';
    t.config.nodeDisplays=t.config.nodeDisplays.slice(0,8);
    t.graph.nodes=t.graph.nodes.slice(0,8);
    t.graph.edges=t.graph.edges.slice(0,2);
  }
  assert.equal(revise(),undefined);
  store.reset();
});

test('the exact workspace consumes its staged frame once, before another React commit',async()=>{
  const {store,jobs,published}=harness();
  const reader=api.createProjectWorkspaceReader({immutableViews:true});
  const {workspace,snapshot}=await reader.open({projectId:source.id,workspace:source,revision:0});
  const first={workspace,scope:'here',data:api.readPanelData(workspace.editor),restoring:false,usePreviewOrder:false};
  store.request(first,{});await until(()=>jobs.length>0);
  jobs[0].resolve(await api.solveAuthoredLayout(jobs[0].task));
  await until(()=>store.snapshot());
  const initial=store.snapshot();
  const changed=structuredClone(source);
  changed.records[2].fields.name='恢复后的名称';
  const body=new api.CommitWorkspaceText('projection');
  const request={requestId:'field',expectedRevision:0};
  const reply=await api.readCommitReply({projectId:source.id,revision:1,status:'committed',
    receipt:{requestId:'field',committedRevision:1,replayed:false},
    workspaceDelta:{version:1,baseRevision:0,changes:api.diffJson(snapshot.workspace,changed),
      sha256:createHash('sha256').update(JSON.stringify(changed)).digest('hex')}},
    request,snapshot,assert.fail,body);
  const next=await reader.consume(reply,body,workspace);
  const data=api.readPanelData(next.editor,first.data);
  const input={...first,workspace:next,data,restoring:true};
  await store.stage(next,workspace,data,0);
  const read=store.reader(input,{});
  const ready=read();
  assert.equal(store.snapshot(),initial);
  assert.equal(published.length,1);
  assert.equal(ready.input,input);
  assert.equal(read(),ready);
  assert.equal(store.reader(input,{revealLayerId:'plane-1'})(),initial);
  for(const change of [{workspace:{...next}},{scope:'another'},{data:{...data}},{usePreviewOrder:true},{localSession:'other'}])
    assert.equal(store.reader({...input,...change},{})(),initial);
  store.request(input,{},read);
  assert.equal(store.snapshot(),ready);
  assert.equal(published.length,2);
  assert.equal(jobs.length,1);
  const full=await api.prepareAuthoredSpatial({view:structuredClone(next.view),snapshot:structuredClone(data.snapshot),
    schema:data.definitions,presentation:next.presentation});
  const {config,...expected}=api.composePreparedAuthoredSpatial(full,{useAuthoredLayerDepth:true,useAuthoredLayerSpace:true});
  assert.deepEqual(ready.frame,expected);
  store.request(input,{revealLayerId:'plane-1'});
  assert.equal(read(),store.snapshot());
  assert.notEqual(read().frame,ready.frame);
  store.reset();
  assert.equal(read(),undefined);
});

test('a scheduled projection consumes the captured graph even if the calling panel changes',async()=>{
  const {data,workspace}=await input();
  const task={view:workspace.view,snapshot:data.snapshot,schema:data.definitions,presentation:workspace.presentation};
  const expected=api.planAuthoredSpatial(task);
  assert.equal(expected.status,'authored');
  const project=api.captureSpatialPlan(task);
  task.snapshot.records.clear();
  task.snapshot.relations.clear();
  const actual=project();
  assert.deepEqual(actual.base,expected.base);
  assert.deepEqual(actual.registry,expected.registry);
});

test('a retired scene stops inside capture, the winning projection uses private sealed rows',async()=>{
  const raw=(await surveyProject(1300,10)).workspace;
  const reader=api.createProjectWorkspaceReader({immutableViews:true});
  const {workspace}=await reader.open({projectId:raw.id,revision:1,workspace:structuredClone(raw),
    canUndo:false,canRedo:false,readOnly:false});
  const data=api.readPanelData(workspace.editor);
  const measure=metrics=>metrics;
  const build=()=>api.canvasPlanSteps('scope',workspace,data,measure);
  const retired=build();
  assert.equal(retired.next().done,false);
  retired.return();
  const work=build();
  assert.equal(work.next().done,false);
  data.snapshot.records.clear();
  data.snapshot.relations.clear();
  let step=work.next();
  while(!step.done)step=work.next();
  const expected=api.planAuthoredSpatial({view:structuredClone(workspace.view),snapshot:workspace.editor.snapshot,
    schema:data.definitions,presentation:workspace.presentation,labelsForPlacementOnly:true});
  assert.deepEqual(step.value.plan.base,expected.base);
  assert.deepEqual(step.value.plan.registry.projection,expected.registry.projection);
  assert.deepEqual(await step.value.plan.layout(),await expected.layout());
});

test('full worker transfers preserve the exact order, precision and independent solver baseline',async()=>{
  const result=await build({entryPoints:['apps/web-react/src/canvas-layout-buffer.ts'],bundle:true,
    platform:'node',format:'esm',write:false});
  const {packLayout,unpackLayout}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
  const {store,jobs}=harness();
  store.request(await input(),{});await until(()=>jobs.length>0);
  const task=wire.compactTask(jobs[0].task);
  task.graph.nodes.reverse();
  task.config.nodeDisplays[0].position={x:-0,y:1.23456789012345};
  const solved=await api.solveAuthoredLayout(task);
  const original=structuredClone(solved);
  const buffer=packLayout(task,solved);
  const incoming=structuredClone(buffer,{transfer:[buffer.points.buffer,buffer.renderOrder.buffer]});
  assert.equal(buffer.points.byteLength,0);
  assert.deepEqual(solved,original);
  const delivered=await unpackLayout(task,incoming);
  assert.deepEqual(delivered,original);
  for(const field of ['nodePositions','positionsByRenderId','hubMembers'])
    assert.deepEqual([...delivered[field]],[...original[field]]);
  incoming.renderOrder[1]=incoming.renderOrder[0];
  await assert.rejects(unpackLayout(task,incoming),/重复/);
  await assert.rejects(unpackLayout(task,{...incoming,points:new Float64Array(2)}),/数量/);
  solved.hubMembers.clear();
  assert.equal(packLayout(task,solved),undefined);
  store.reset();
});

test('a pending marker keeps one visual revision until its new record is drawable',()=>{
  const projection={nodes:[{entityId:'a'}]};
  const displayed={viewScopeId:'work',focusLayerId:'top',authoredRegistry:{projection},
    selectedId:'a',records:new Map([['a',{}]])};
  const next={...displayed,authoredRegistry:{projection},retainingFrame:true,
    selectedId:'b',selectedNodeRenderIds:new Set(['node-b']),records:new Map([...displayed.records,['b',{}]])};
  assert.equal(api.presentationFrame(displayed,next),displayed);
  const later={...next,selectedId:'c',records:new Map([...next.records,['c',{}]])};
  assert.equal(api.presentationFrame(displayed,later),displayed);
  assert.equal(api.presentationFrame(undefined,next),next);
  for(const change of [
    {retainingFrame:false},{projectionPending:true},{viewScopeId:'other'},{focusLayerId:'base'},
    {authoredRegistry:{projection:{...projection}}},{authoredRegistry:undefined},{readingContext:{}},
    {selectedId:'a'},{selectedId:null},{selectedId:'missing'},{selectedRelationId:'r'},
    {selectedNodeRenderId:'node-b'},{selectedNodeRenderIds:new Set(['node-a','node-b'])},
  ]){
    const current={...next,...change};
    assert.equal(api.presentationFrame(displayed,current),current);
  }
  const updated={...displayed,readingContext:{}};
  assert.equal(api.presentationFrame(updated,next),next);
});
