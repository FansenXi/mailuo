import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {fileURLToPath} from 'node:url';

const {outputFiles}=await build({stdin:{contents:`
  export {prepareEditRecovery,batchPositionDraftKey} from './edit-recovery';
  export {LiveInputCoordinator,PositionInputChannel} from './live-input-coordinator';
`,resolveDir:fileURLToPath(new URL('../../apps/web-react/src',import.meta.url)),loader:'ts'},
  bundle:true,platform:'node',format:'esm',write:false});
const {prepareEditRecovery,batchPositionDraftKey,LiveInputCoordinator,PositionInputChannel}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

function fixture(){
  const view={id:'chapter'},workspace={view,viewEditors:[{view}]};
  const session='session',inputs=new LiveInputCoordinator();
  const editor={mode:'record',dirty:true,recordId:'person',recordType:'character',draftRevision:3};
  const focus={session,workspace,editor,selection:[{recordId:'person',nodeDisplayId:'left'}],other:{}};
  const target={session,kind:'record',path:['person','name']};
  const enter=value=>inputs.accept(target,'focus',value);
  const draft={session,viewId:view.id,kind:'record',id:'person',typeId:'character',input:enter('林')};
  const prepare=(recovery={draft})=>prepareEditRecovery(workspace,session,recovery,inputs,[],()=>focus);
  return {prepare,focus,enter,inputs,draft};
}

test('the same recovery checks own both dispatch and receipt acknowledgement',()=>{
  for(const change of [
    f=>f.session='other', f=>f.workspace={...f.workspace}, f=>f.editor.recordId='someone else',
    f=>f.editor.recordType='place', f=>f.selection[0].nodeDisplayId='right',
    f=>f.editor.draftRevision++, f=>f.other.nodeHistoryDraft=true,
  ]){
    const {prepare,focus}=fixture();
    const plan=prepare();
    assert.ok(plan.tracked&&plan.canAdopt());
    change(focus);
    assert.equal(plan.canAdopt(),false);
  }
});

test('a replacement with the same visible value is still a different receipt',()=>{
  const {prepare,enter}=fixture();
  const plan=prepare();
  enter('林');
  assert.equal(plan.canAdopt(),false);
  assert.equal(prepare().canAdopt(),true);
});

test('a detached form can reconcile its own receipt but cannot overwrite another dirty form',()=>{
  const {prepare,focus}=fixture();
  focus.editor.recordId='another';
  assert.throws(()=>prepare(),/保留当前输入/);
  focus.editor.dirty=false;
  const plan=prepare();
  assert.equal(plan.tracked,false);
  assert.ok(plan.scope.protectRevision&&plan.canAdopt());
  focus.editor.dirty=true;
  assert.equal(plan.canAdopt(),false);
});

test('an unrelated live coordinate cannot be claimed by another node on the same view',()=>{
  const {prepare,inputs,focus}=fixture();
  const {session}=focus;
  const singlePosition={session,viewId:'chapter',recordId:'person',displayId:'left'};
  const accept=display=>inputs.accept({session,kind:'position',path:['chapter','person',display,'x']},display,'-');
  accept('right');
  assert.throws(()=>prepare({singlePosition}),/保留当前输入/);
  accept('left');
  assert.ok(prepare({singlePosition}).canAdopt());
});

test('a batch displacement keeps occurrence identity independent of selection order',()=>{
  const {prepare,inputs,focus}=fixture();
  const {session}=focus;
  const nodes=[...focus.selection,{recordId:'person',nodeDisplayId:'right'}];
  const key=batchPositionDraftKey(session,'chapter',nodes,'y');
  assert.equal(key,batchPositionDraftKey(session,'chapter',[...nodes].reverse(),'y'));
  assert.notEqual(key,batchPositionDraftKey(session,'chapter',nodes,'x'));
  inputs.accept({session,kind:'batch-position',path:JSON.parse(key).slice(1)},'offset','-');
  assert.throws(()=>prepare(),/位移草稿/);
});

test('a record-level coordinate round trips without ever identifying a placed occurrence',()=>{
  const {prepare,inputs,focus}=fixture();
  const {session}=focus;
  const singlePosition={session,viewId:'chapter',recordId:'person'};
  const key=JSON.stringify([session,'chapter','person',undefined]);
  const positions=new PositionInputChannel(inputs);
  const receipt=positions.accept(key,'x','offset',{x:'3',y:'-'});
  assert.ok(prepare({singlePosition:{...singlePosition,input:receipt}}).canAdopt());
  for(const override of [{displayId:'left'},{viewId:'elsewhere'},{recordId:'other'}]){
    assert.throws(()=>prepare({singlePosition:{...singlePosition,...override}}),/保留/);
  }
  assert.equal(positions.receipt(key,'x').sequence,receipt.sequence);
});
