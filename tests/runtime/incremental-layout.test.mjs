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

import {layoutWithoutSolver} from '../../dist/layout-engine/src/authored-layout.js';
import {createAuthoredHubPositioner,createAuthoredHubSequence} from '../../dist/view-engine/src/authored-hub-position.js';

test('indexed hub placement matches scanning all earlier hubs, including overlapping positions',()=>{
  const records=Array.from({length:160},(_,i)=>({x:(i%16-7)*39,y:(i%10-5)*51}));
  const scan=createAuthoredHubPositioner(records),place=createAuthoredHubSequence(records),placed=[];
  for(let i=0;i<225;i++){
    const members=[records[i%160],records[(i*3)%160],records[(i+5)%160]];
    const expected=scan(members,placed);
    assert.deepEqual(place(members),expected);
    placed.push(expected);
  }
});

test('manual placement tracks moves, cross-layer membership and removals independently of published maps',()=>{
  const layers=['a','b'].map(id=>({id,mailuoLayoutMode:'manual'}));
  const records=Array.from({length:8},(_,i)=>({id:String(i),layerId:i<4?'a':'b',position:{x:90*(i%4),y:0}}));
  const hubs=layers.map(({id})=>({kind:'aggregate',layerId:id,displayId:id,renderId:id,memberRenderIds:['0','1','4','6']}));
  let previous;
  function compare(){
    const nodes=records.map(r=>({kind:'record',layerId:r.layerId,renderId:r.id,nodeDisplayId:r.id})).concat(hubs);
    const args=['v',{layers,nodeDisplays:records},{nodes,edges:[]}];
    const next=layoutWithoutSolver(...args,{previous,refine:raw=>raw});
    assert.ok(next);
    assert.deepEqual(next,layoutWithoutSolver(...structuredClone(args)));
    previous=next;
  }
  compare();
  previous.positionsByRenderId.get('b').x+=1000;
  records[2].position.x=42;compare();
  records[1].layerId='b';compare();
  hubs[0].memberRenderIds.push('3');compare();
  records.pop();compare();
  hubs.shift();compare();
  hubs[0].memberRenderIds.reverse();compare();
});
