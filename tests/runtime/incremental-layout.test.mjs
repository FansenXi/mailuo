import test from 'node:test';
import assert from 'node:assert/strict';
import {IncrementalLayout} from '../../dist/layout-engine/src/index.js';

const layout=new IncrementalLayout();
const initial={id:'test',positions:{a:{x:0,y:0},b:{x:400,y:200}}};
const projection={nodes:['a','b','c','d'].map(id=>({kind:'record',entityId:id,renderId:`record:${id}`})),edges:[]};
const computed=layout.compute(projection,initial,{anchorId:'a',minDistance:75});
test('fixed coordinates never change',()=>assert.deepEqual(computed.positions.a,{x:0,y:0}));
test('new nodes receive stable coordinates',()=>assert.deepEqual(layout.compute(projection,initial,{anchorId:'a',minDistance:75}),computed));
test('layout never rewrites source view',()=>assert(!initial.positions.c));
test('new nodes keep separation',()=>assert(Object.values(computed.positions).every((p,i,a)=>a.every((q,j)=>i===j||Math.hypot(p.x-q.x,p.y-q.y)>=75))));
test('invalid layout separation rejected',()=>assert.throws(()=>layout.compute(projection,initial,{minDistance:NaN}),/invalid/));
