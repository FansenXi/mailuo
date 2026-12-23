import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createPrivateHistoryDigest,digest,historyWireLimit} from '../../dist/workspace-commands/src/workspace-validation.js';

test('a large immutable history captures the same ordered UTF-8 bytes across turns and Unicode boundaries',async t=>{
  const limit=historyWireLimit();
  if(!limit)return t.skip('requires the native Node history adapter');
  const batch=1024*1024;
  const value='x'.repeat(batch-1)+'🌱中文'+'y'.repeat(limit-batch)+'\ud800';
  const expected=createHash('sha256').update(value).digest('hex');
  const contiguous=t.mock.method(crypto.subtle,'digest');
  let ran=false;
  setImmediate(()=>{ran=true;});
  assert.equal(await digest(value),expected);
  assert.ok(ran);
  assert.equal(contiguous.mock.callCount(),0);
});

test('an oversized private canonical digest yields inside one large fragment and preserves byte order',async t=>{
  const limit=historyWireLimit();
  if(!limit)return t.skip('requires the native Node history adapter');
  const block=Buffer.alloc(limit+1,0x37),tail=Buffer.from('末尾');
  const expected=createHash('sha256').update('[').update(block).update(',').update(tail).update(']').digest('hex');
  const contiguous=t.mock.method(crypto.subtle,'digest');
  let ran=false;
  setImmediate(()=>{ran=true;});
  const local=createPrivateHistoryDigest();
  assert.equal(await local([91,block,44,tail,93],block.length+tail.length+3),expected);
  assert.ok(ran);
  assert.equal(contiguous.mock.callCount(),0);
});
