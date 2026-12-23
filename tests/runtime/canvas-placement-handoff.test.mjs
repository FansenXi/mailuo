import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';

const {outputFiles}=await build({entryPoints:['apps/web-react/src/workbench/canvas/createNodeCreation.ts'],
  bundle:true,platform:'node',format:'esm',write:false});
const {createNodeCreation}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

test('a pointer released after the previous queue drains starts a fresh session without replacing another draft',()=>{
  const layer={id:'layer',name:'测试',visible:true};
  const ws={view:{id:'view',authoredDisplay:{format:'mailuo-authored-display',version:1,
    layers:[layer],nodeDisplays:[],relationDisplays:[]}}};
  const old={id:'previous',target:{kind:'existing'}};
  const owner={current:old},appended=[],started=[],paints=[],notices=[];
  const writing={current:true};
  const input={
    catalog:{},layers:{authoringLayerRef:{current:layer.id}},
    creation:{canvasCreateDraft:old,canvasCreateDraftRef:owner,creationSession:{current:{place:item=>appended.push(item)}}},
    session:{ws,latestWorkspace:{current:ws},draftSession:'editing',currentSession:()=>'editing'},
    feedback:{setNotice:x=>notices.push(x)},live:{liveInputs:{noteInput:()=>paints.push(true)}},
    transitions:{},records:{},readingPlan:{},views:{viewScopeId:'view',authoringLayer:layer},
    history:{writingWorkspace:writing,projectService:{historyState:()=>({revision:3})}},
    tools:{canvasCreateMode:true},authoredScene:{},recordSelection:{},
    draftActions:{setCanvasCreateDraft:item=>{owner.current=item;started.push(item);}},
  };
  const {blankCreation}=createNodeCreation(input);
  const click=()=>blankCreation.onPlace({x:5,y:7},{x:100,y:100});
  click();
  assert.equal(appended.length,1);
  // The receipt cleared the last draft, but the event handler still
  // belongs to the previous committed React render.
  owner.current=undefined;
  writing.current=false;
  click();
  assert.equal(started.length,1);
  assert.equal(started[0].revision,3);
  assert.notEqual(started[0].id,old.id);
  assert.notEqual(started[0].id,appended[0].id);
  click();
  assert.equal(started.length,1);
  assert.equal(appended.length,1);
  assert.equal(paints.length,2);
  assert.deepEqual(notices,[]);
  input.session.latestWorkspace.current={view:{id:'another'}};
  click();
  assert.equal(notices.length,1);
  assert.equal(started.length,1);
});
