import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const root=fileURLToPath(new URL('../..',import.meta.url));
const {outputFiles}=await build({bundle:true,platform:'node',format:'esm',write:false,stdin:{resolveDir:root,contents:`
  export {parseProjectWorkspace,parseWorkspace,selectWorkspaceView} from './apps/web-react/src/workspace.ts';
  export {readPanelData} from './apps/web-react/src/editor-panel-data.ts';
  export {planCanvas} from './apps/web-react/src/visibility-plan.ts';
  export {canvasIdentity,canvasLayoutTask} from './apps/web-react/src/canvas-layout-channel.ts';
  export {createProjectWorkspaceReader} from './apps/web-react/src/workspace.ts';
  export {planAuthoredSpatial,composeAuthoredCanvasFrame,composePreparedAuthoredSpatial} from './packages/spatial-engine/src/index.ts';
`}});
const {parseProjectWorkspace,parseWorkspace,selectWorkspaceView,readPanelData,planCanvas,canvasIdentity,canvasLayoutTask,createProjectWorkspaceReader,planAuthoredSpatial,composeAuthoredCanvasFrame,composePreparedAuthoredSpatial}=await import(
  'data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));
const input=JSON.parse(await readFile(new URL('../fixtures/context-restore-refresh-v3.json',import.meta.url),'utf8'));
const measure=labels=>labels;
const changed=(update,base=input)=>{const value=structuredClone(base);update(value.views[0].authoredDisplay,value);return JSON.stringify(value);};
async function first(){
  const ws=await parseProjectWorkspace(JSON.stringify(input));
  const data=readPanelData(ws.editor);
  const initial=planCanvas('here',ws,data,measure);
  assert.ok(initial);
  return {ws,data,initial};
}

test('hiding and revealing layers preserve the complete registry and match a fresh composition',async()=>{
  const {ws,data,initial}=await first();
  const layout=await initial.plan.layout();
  let previous=initial;
  for(const mask of [[true,false],[false,true],[false,false],[true,true]]){
    const next=await parseProjectWorkspace(changed(d=>d.layers.forEach((l,i)=>{l.visible=mask[i];})),ws);
    const reused=planCanvas('here',next,data,measure,previous);
    const fresh=planCanvas('here',next,data,measure);
    assert.strictEqual(reused.plan.registry,initial.plan.registry);
    assert.deepEqual(reused.plan.base,fresh.plan.base);
    assert.deepEqual(reused.plan.base.config.layers.map(l=>l.visible),mask);
    const updated=composePreparedAuthoredSpatial({...reused.plan.base,layout},{useAuthoredLayerDepth:true});
    const independent=composePreparedAuthoredSpatial({...fresh.plan.base,layout:await fresh.plan.layout()},{useAuthoredLayerDepth:true});
    assert.deepEqual(updated,independent);
    assert.ok(updated.graph.nodes.every(n=>mask[updated.config.layers.findIndex(l=>l.id===n.layerId)]));
    next.view.authoredDisplay.layers[0].name='external';
    assert.notEqual(reused.plan.base.config.layers[0].name,'external');
    previous=reused;
  }
  assert.deepEqual(initial.plan.base.config,input.views[0].authoredDisplay);
});

test('a new font footprint, renamed layer, new view, different graph or scope cannot reuse stale inputs',async()=>{
  const {ws,data,initial}=await first();
  const toggled=await parseProjectWorkspace(changed(d=>{d.layers[0].visible=false;}),ws);
  const bigger=labels=>{for(const label of labels.nodes.values())label.width+=24;return labels;};
  const updated=planCanvas('here',toggled,data,bigger,initial);
  assert.notEqual(updated.plan.base.layoutKey,initial.plan.base.layoutKey);
  assert.equal(updated.plan.base.layoutKey,planCanvas('here',toggled,data,bigger).plan.base.layoutKey);
  for(const update of [
    d=>{d.layers[0].name='收件人';},
    d=>d.layers.reverse(),
    d=>{d.nodeDisplays[0].extra={text:'备注'};},
    (d,raw)=>{raw.records[0].fields.name='更名';},
    (d,raw)=>{raw.schema.recordTypes[0].extra='元数据';},
    (d,raw)=>{raw.views[0].extra='其他';},
  ]){
    const next=await parseProjectWorkspace(changed(update),ws);
    const panel=readPanelData(next.editor,data);
    const plan=planCanvas('here',next,panel,measure,initial);
    assert.notStrictEqual(plan.plan.registry,initial.plan.registry,String(update));
    assert.deepEqual(plan.plan.base,planCanvas('here',next,panel,measure).plan.base);
  }
  assert.notStrictEqual(planCanvas('another',toggled,data,measure,initial).plan.registry,initial.plan.registry);
  const second=selectWorkspaceView(toggled,input.views[1].id);
  assert.notStrictEqual(planCanvas('here',second,data,measure,initial).plan.registry,initial.plan.registry);
  const arbitrary=await parseWorkspace(JSON.stringify(input)),unknown=readPanelData(arbitrary.editor);
  const prior=planCanvas('here',arbitrary,unknown,measure);
  assert.notStrictEqual(planCanvas('here',arbitrary,unknown,measure,prior).plan.registry,prior.plan.registry);
  assert.equal(planCanvas('here',arbitrary,data,measure,initial),undefined);
});

test('geometry updates keep only the unchanged registry and recompute placement from current coordinates and fonts',async()=>{
  const {ws,data,initial}=await first();
  let previous=initial;
  const before=structuredClone(initial.plan.base);
  const changes=[
    d=>{d.nodeDisplays[0].position.x+=170;},
    d=>{d.nodeDisplays[0].position.y+=90;d.layers[1].visible=false;},
    d=>{d.nodeDisplays[1].mailuoParentDisplayId=d.nodeDisplays[0].id;d.nodeDisplays[0].mailuoCollapsed=true;},
    d=>{d.nodeDisplays[1].mailuoParentDisplayId=d.nodeDisplays[0].id;},
    d=>{d.layers[0].mailuoLayoutMode='auto';for(const node of d.nodeDisplays)if(node.layerId===d.layers[0].id){delete node.position;delete node.fixed;}},
    d=>{d.layers[0].mailuoLayoutMode='manual';},
  ];
  for(const [index,update] of changes.entries()){
    const next=await parseProjectWorkspace(changed(update),ws);
    const metric=labels=>{for(const label of labels.nodes.values())label.width+=index===1?96:0;return labels;};
    const reused=planCanvas('here',next,data,metric,previous);
    const fresh=planCanvas('here',next,data,metric);
    assert.equal(reused.plan.registry===initial.plan.registry,true);
    assert.equal(reused.plan.base.snapshot===initial.plan.base.snapshot,true);
    assert.deepEqual(reused.labels,fresh.labels);
    assert.deepEqual(reused.plan.base,fresh.plan.base);
    assert.deepEqual(reused.plan.layoutNow(),fresh.plan.layoutNow());
    const scene=async p=>composePreparedAuthoredSpatial({...p.base,layout:await p.layout()},{useAuthoredLayerDepth:true});
    assert.deepEqual(await scene(reused.plan),await scene(fresh.plan));
    next.view.authoredDisplay.layers[0].name='not the committed value';
    const node=next.view.authoredDisplay.nodeDisplays.find(n=>n.position);
    if(node)node.position.x+=500;
    assert.deepEqual(reused.plan.base,fresh.plan.base);
    previous=reused;
  }
  assert.deepEqual(initial.plan.base,before);
});

test('a renamed or reordered plane has fresh labels and order while the unchanged style targets stay reusable',async()=>{
  const {ws,data,initial}=await first();
  const original=structuredClone(initial.labels);
  const large=raw=>{
    for(const label of raw.nodes.values()){label.width+=350;label.text+=' 拍摄时的字体';}
    return raw;
  };
  const wider=planCanvas('here',ws,data,large,initial);
  assert.notDeepEqual(wider.labels,original);
  const current=planCanvas('here',ws,data,measure,wider);
  assert.deepEqual(current.labels,original);
  const next=await parseProjectWorkspace(changed(c=>{
    c.layers[0].name='修改后的图层名称会影响下方的说明与标签尺寸';
    c.layers.reverse();
  }),ws);
  const refreshed=planCanvas('here',next,data,measure,current),fresh=planCanvas('here',next,data,measure);
  assert.equal(refreshed.plan.registry.styles===initial.plan.registry.styles,true);
  assert.equal(refreshed.plan.registry.projection===initial.plan.registry.projection,true);
  assert.notEqual(refreshed.plan.registry,initial.plan.registry);
  assert.deepEqual(refreshed.labels,fresh.labels);
  assert.notDeepEqual(refreshed.labels,original);
  assert.deepEqual(refreshed.plan.base,fresh.plan.base);
  assert.deepEqual(await refreshed.plan.layout(),await fresh.plan.layout());
  assert.deepEqual(initial.labels,original);
});

test('paint inputs change even when editing a style keeps geometry and the published graph intact',async()=>{
  const {ws,data,initial}=await first();
  const old=initial.plan.registry;
  for(const [key,defaults] of [['node',{shape:'diamond',fill:'#238888'}],['edge',{opacity:.24,line:'dotted'}]]){
    const workspace=await parseProjectWorkspace(changed((_,raw)=>{
      raw.views[0].authoredStyles[key].defaults=defaults;
    }),ws);
    assert.equal(workspace.editor,ws.editor);
    const next=planCanvas('here',workspace,data,measure,initial).plan;
    assert.equal(next.base.layoutKey,initial.plan.base.layoutKey);
    assert.notEqual(next.registry.styles,old.styles);
    if(key==='node'){
      const target={nodeDisplayId:next.base.config.nodeDisplays[0].id,stage:'selected'};
      assert.equal(old.styles.nodePaint(target).style.fill,undefined);
      assert.equal(next.registry.styles.nodePaint(target).style.fill,defaults.fill);
    }else{
      const {displayId,branchId}=next.registry.projection.edges[0];
      assert.equal(old.styles.edgePaint({displayId,branchId}).line,undefined);
      assert.equal(next.registry.styles.edgePaint({displayId,branchId}).line,defaults.line);
    }
  }
});

test('live canvas versions, local labels and complete scenes match detached rebuilds across mixed edits',async()=>{
  for(const styled of [true,false]){
    const reader=createProjectWorkspaceReader({immutableViews:true});
    const original=structuredClone(input);
    if(!styled)delete original.views[0].authoredStyles;
    let previous,previousLayout,previousKey,priorData,raw=structuredClone(original);
    const steps=[
      ['open',()=>{}],
      ['name',()=>{raw.records[0].fields.name='改写后的人物姓名';}],
      ['same width',()=>{raw.records[0].fields.name='再次修改人物姓名';}],
      ['hidden record',()=>{raw.records.at(-1).fields.name='隐藏图层的修改';}],
      ['reorder',()=>raw.records.reverse()],
      ['source',()=>{raw.sources[0].title='新资料';}],
      ['relation',()=>{raw.relations[0].extension={metadata:1};}],
      ['fold',d=>{d.nodeDisplays[1].mailuoParentDisplayId=d.nodeDisplays[0].id;d.nodeDisplays[0].mailuoCollapsed=true;}],
      ['side',d=>{d.nodeDisplays[1].mailuoTopicSide='left';}],
      ['move',d=>{d.nodeDisplays[0].position.x+=31;}],
      ['hide',d=>{d.layers[0].visible=false;}],
      ['restore',()=>{raw=structuredClone(original);}],
    ];
    for(const [name,edit] of steps){
      edit(raw.views[0].authoredDisplay);
      const {workspace}=await reader.open({workspace:raw,projectId:raw.id});
      assert.ok(Object.isFrozen(workspace.view.authoredDisplay));
      const data=readPanelData(workspace.editor,priorData);
      const next=planCanvas('active',workspace,data,measure,previous,canvasIdentity(previous));
      // The oracle takes mutable detached inputs, no registry, no cached
      // geometry and no worker. Compare the entire graph, not a count.
      const fresh=planAuthoredSpatial(structuredClone({view:workspace.view,snapshot:data.snapshot,
        schema:data.definitions,presentation:workspace.presentation}));
      const {layoutKey,...base}=next.plan.base,{layoutKey:portable,...reference}=fresh.base;
      assert.deepEqual(base,reference,name);
      assert.deepEqual(next.plan.registry.projection,fresh.registry.projection,name);
      if(previous)assert.equal(layoutKey===previous.plan.base.layoutKey,previousKey===portable,name);
      if(name==='name'||name==='source')assert.equal(next.plan.registry.projection,previous.plan.registry.projection);
      if(name==='relation')assert.notEqual(next.plan.registry.projection,previous.plan.registry.projection);
      const layout=await next.plan.layout(previousLayout),expected=await fresh.layout();
      assert.deepEqual(layout,expected,name);
      for(const options of [{},{includeHiddenLayers:true,includeCollapsedTopics:true},
        {selectedId:'p1',visibleNodeDisplayIds:new Set(['display1','display3']),useAuthoredLayerDepth:true}]){
        const frame=composeAuthoredCanvasFrame({...next.plan.base,layout},options,next.plan.registry.projection);
        assert.deepEqual(frame,composeAuthoredCanvasFrame({...next.plan.base,layout},options));
        const {config,...rebuilt}=composePreparedAuthoredSpatial({...fresh.base,layout:expected},options);
        assert.deepEqual(frame,rebuilt,name);
      }
      assert.equal(canvasIdentity(next)(canvasLayoutTask(next)),layoutKey,name);
      previous=next;priorData=data;previousLayout={status:'authored',layoutKey,layout};previousKey=portable;
    }
  }
});

test('the last refined size still measures labels, larger graphs keep their layout through renames',async()=>{
  const {surveyProject}=await import('../browser/scale/project.mjs');
  for(const size of [200,201]){
    const {workspace:raw}=await surveyProject(size,12);
    // Remove edges to isolate the record count from the separate edge budget.
    raw.relations.length=raw.views[0].authoredDisplay.relationDisplays.length=0;
    const ws=await parseProjectWorkspace(JSON.stringify(raw));
    let measurements=0;
    const track=labels=>{measurements+=labels.nodes.size;return labels;};
    const initial=planCanvas('size',ws,readPanelData(ws.editor),track,undefined,canvasIdentity());
    const firstLayout=await initial.plan.layout();
    raw.records[0].fields.name='新的名称会明显改变文字的宽度';
    const edited=await parseProjectWorkspace(JSON.stringify(raw),ws);
    const data=readPanelData(edited.editor);
    const next=planCanvas('size',edited,data,track,initial,canvasIdentity(initial));
    const fresh=planAuthoredSpatial({view:edited.view,snapshot:data.snapshot,schema:data.definitions,presentation:edited.presentation});
    assert.equal(measurements,size===200?400:0);
    assert.equal(next.plan.base.layoutKey===initial.plan.base.layoutKey,size===201);
    const live=await next.plan.layout({...initial.plan.base,layout:firstLayout});
    const layout=await fresh.layout();
    assert.deepEqual(live,layout);
    assert.deepEqual(composeAuthoredCanvasFrame({...next.plan.base,layout:live},{},next.plan.registry.projection),
      composeAuthoredCanvasFrame({...fresh.base,layout}));
    assert.equal(layout.labelPlacements!==undefined,size===200);
  }
});
