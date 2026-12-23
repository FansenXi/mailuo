import {build} from 'esbuild';
import assert from 'node:assert/strict';
import test from 'node:test';
import {surveyProject} from '../browser/scale/project.mjs';

const bundle=await build({stdin:{resolveDir:process.cwd(),contents:`
  export {CanvasSceneStore,readableScene} from './apps/web-react/src/canvas-scene-store.ts';
  export {solveAuthoredLayout} from './packages/spatial-engine/src/authored-layout-task.ts';
  export {readPanelData} from './apps/web-react/src/editor-panel-data.ts';
  export {parseProjectWorkspace} from './apps/web-react/src/workspace.ts';
  export {prepareAuthoredSpatial,composePreparedAuthoredSpatial} from './packages/spatial-engine/src/index.ts';
`},bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'});
const api=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const source=(await surveyProject(240,8,{topology:'dense'})).workspace;
async function input(raw=source,scope='current'){
  const workspace=await api.parseProjectWorkspace(JSON.stringify(raw));
  return {workspace,scope,data:api.readPanelData(workspace.editor),usePreviewOrder:false,restoring:false};
}
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function harness(){
  const jobs=[],published=[];
  const store=new api.CanvasSceneStore(()=>({cancelWaiting(){},close(){},run(key,create){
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
  await turn();await turn();
  assert.equal(jobs.length,1);
  store.request(second,{});
  store.request(second,{revealLayerId:'plane-1'});
  await turn();await turn();
  assert.equal(jobs.length,2);
  jobs[1].resolve(await api.solveAuthoredLayout(jobs[1].task));
  await turn();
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
  store.request(second,{});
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
  store.request(a,{});await turn();await turn();
  jobs[0].resolve(await api.solveAuthoredLayout(jobs[0].task));await turn();
  assert.equal(api.readableScene(store.snapshot(),b,{}),undefined);
  assert.equal(api.readableScene(store.snapshot(),c,{}),undefined);
  store.request(b,{});await turn();await turn();
  store.request(c,{});store.reset();
  jobs[1].resolve(await api.solveAuthoredLayout(jobs[1].task));await turn();
  assert.equal(published.length,1);
  assert.equal(store.snapshot(),undefined);
});
