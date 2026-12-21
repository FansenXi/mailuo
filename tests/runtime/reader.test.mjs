import test from 'node:test';
import assert from 'node:assert/strict';
import {createReadingDocument,readingGroups} from '../../dist/projection-engine/src/reader.js';

function fixture(){
  const records=new Map(['a','b','c','hidden'].map(key=>[key,{id:key,fields:{name:key,source:'private-source',description:'description-'+key},
    mailuoNote:'note-'+key,mailuoFieldSources:{name:'private-ref'}}]));
  const node=(key,layerId='map',entityId=key)=>({id:'occurrence-'+key,entityId,layerId,position:{x:2,y:6}});
  const roles={from:['a'],to:['b']};
  const item=(id,alias)=>({id,relationTypeId:'type',roles,fields:{alias,internal:'private-meta'}});
  const relation={id:'private-relation',typeId:'type',roles,fields:{alias:'private-legacy'},
    mailuoSemantics:{items:[item('s1','private-alias'),item('s2','公开判断')]}};
  const branches=['s1','s2'].flatMap(semanticId=>['a','b'].map((key,i)=>({id:key+semanticId,semanticId,
    participantId:key,role:i?'to':'from',nodeDisplayId:'occurrence-'+key})));
  const config={
    layers:[{id:'map',name:'图'},{id:'sub',name:'细节'},{id:'draft',name:'private-layer'}],
    nodeDisplays:[{...node('a'),mailuoCollapsed:true},node('b'),{...node('hidden'),mailuoParentDisplayId:'occurrence-a'},
      node('copy','sub','a'),node('c','draft')],
    transitions:['copy','c'].map(key=>({upperNodeDisplayId:'occurrence-a',lowerNodeDisplayId:'occurrence-'+key})),
    relationDisplays:[{id:'private-edge',layerId:'map',relationId:relation.id,branches,mailuoVisibleSemanticIds:['s2']}]
  };
  const input={viewId:'private-view',config,graph:{records,relations:new Map([[relation.id,relation]])},recordName:id=>records.get(id).fields.name,
    relationTypes:[{id:'type',roles:{from:{label:'作者'},to:{label:'书名'}}}]};
  const publish={title:' 分享 ',selected:new Set(config.nodeDisplays.slice(0,4).map(n=>n.id)),relations:true,notes:false,descriptions:false};
  return {input,config,publish,relation};
}
test('publication whitelists visible occurrences, chosen judgments and both ends of routes',()=>{
  const {input,publish,config}=fixture(),before=structuredClone(config);
  assert.deepEqual(readingGroups(input).map(group=>group.nodes.length),[2,1,1]);
  const out=createReadingDocument(input,publish);
  assert.deepEqual(out.layers.map(l=>l.name),['图','细节']);
  assert.deepEqual(out.layers[0].links,[{name:'公开判断',ends:[{node:0,role:'作者'},{node:1,role:'书名'}]}]);
  assert.equal(out.layers[1].nodes[0].also,0);
  assert.deepEqual(out.routes,[[0,2]]);
  assert.doesNotMatch(JSON.stringify(out),/private-|hidden|occurrence-|note-|description-/);
  assert.deepEqual(config,before);
});
test('opt-ins are independent and a repeated record cannot pull an excluded occurrence back in',()=>{
  const {input,publish}=fixture();
  publish.selected.delete('occurrence-a');
  const out=createReadingDocument(input,{...publish,notes:true});
  assert.deepEqual(out.layers[0].links,[]);
  assert.deepEqual(out.routes,[]);
  const copy=out.layers[1].nodes[0];
  assert.equal(copy.note,'note-a');
  assert.equal(copy.also,undefined);
  assert.equal(copy.body,undefined);
  publish.selected.add('occurrence-a');
  const plain=createReadingDocument(input,{...publish,relations:false,descriptions:true});
  assert.equal(plain.layers[0].nodes[0].body,'description-a');
  assert.doesNotMatch(JSON.stringify(plain),/公开判断|private-|note-/);
});
test('a partially included multi-party judgment is never published as a binary link',()=>{
  const {input,publish,config,relation}=fixture();
  const third=config.nodeDisplays.at(-1);
  third.layerId='map';
  relation.roles.to.push('c');
  config.relationDisplays[0].branches.push({id:'third',role:'to',semanticId:'s2',participantId:'c',nodeDisplayId:third.id});
  assert.deepEqual(createReadingDocument(input,publish).layers[0].links,[]);
  publish.selected.add(third.id);
  assert.equal(createReadingDocument(input,publish).layers[0].links[0].ends.length,3);
  relation.mailuoSemantics.items[1].completion={};
  assert.deepEqual(createReadingDocument(input,publish).layers[0].links,[]);
});

test('cross-layer participants follow the selected occurrences, never same-record substitutes on another layer',()=>{
  const {input,publish,config}=fixture();
  const target={id:'target',layerId:'sub',entityId:'b',position:{x:8,y:22}};
  config.nodeDisplays.push(target);
  for(const branch of config.relationDisplays[0].branches)if(branch.participantId==='b')branch.nodeDisplayId=target.id;
  assert.deepEqual(createReadingDocument(input,publish).layers[0].links,[]);
  publish.selected.add(target.id);
  const out=createReadingDocument(input,publish);
  assert.deepEqual(out.layers[0].links[0].ends.map(e=>e.node),[out.layers[0].nodes[0].id,out.layers[1].nodes[1].id]);
  publish.selected.delete('occurrence-a');
  assert.deepEqual(createReadingDocument(input,publish).layers[0].links,[]);
});
