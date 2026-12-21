import assert from 'node:assert/strict';
import test from 'node:test';
import {recoveryScope} from '../../apps/web-react/src/recovery-scope.ts';

test('an empty recovery can follow history, but a detached draft must keep its own revision',()=>{
  assert.deepEqual(recoveryScope([],false),{protectRevision:false,record:false,relation:false});
  assert.equal(recoveryScope([],true).protectRevision,true);
});

test('partial values protect the draft without reading field definitions or parsing unfinished input',()=>{
  for(const kind of ['source','record','relation','batch-field','context','canvas','batch-position']){
    const input={target:{kind,path:['a','b']},get value(){throw Error('unexpected access to draft text');}};
    const scope=recoveryScope([input],false);
    assert.equal(scope.protectRevision,true);
    assert.equal(scope.record,kind==='batch-field'||kind==='record');
    assert.equal(scope.relation,kind==='relation');
  }
});

test('malformed view targets stop recovery before a receipt can be acknowledged',()=>{
  for(const kind of ['style','context-pin','position','layer']){
    const invalid={target:{kind,path:[]},value:'{'};
    assert.throws(()=>recoveryScope([invalid],false));
  }
  const valid={target:{kind:'position',path:['view','id',undefined,'y']},value:'-'};
  assert.equal(recoveryScope([valid],false).protectRevision,true);
});
