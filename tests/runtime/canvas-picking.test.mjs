import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {PerspectiveCamera} from 'three';

const {outputFiles}=await build({stdin:{contents:`
  export {createCanvasPicker} from './canvas-picking';
  export {createLayerProjector,projectToCanvas} from './canvas-projection';
`,resolveDir:process.cwd()+'/apps/web-react/src/spatial/interaction',loader:'ts'},
  bundle:true,platform:'node',format:'esm',write:false});
const {createCanvasPicker,createLayerProjector,projectToCanvas}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'));

const camera=new PerspectiveCamera(40,2,.1,500);
camera.position.z=20;
camera.updateMatrixWorld();
const container={clientWidth:800,clientHeight:400};
const centre={x:400,y:200};

function scene(){
  const node={renderId:'marker',layerId:'top',kind:'record'};
  const frame={visible:true,position:[0,0,0],opacity:1};
  const projection={nodes:[node],edges:[]};
  const label={renderId:'title',layerId:'top',visible:true,priority:10,x:382,y:190,width:44,height:21};
  const props={focusLayerId:'top'};
  const runtime={frames:new Map([['marker',frame]])};
  const picker=createCanvasPicker({container,rigRef:{current:{camera}},adapterRef:{current:{projection}},
    propsRef:{current:props},runtimeRef:{current:runtime},screenPositionsRef:{current:new Map([['title',label]])}});
  return {picker,node,frame,props,label,runtime};
}

test('reading prefers a visible marker centre to an overlapping title, editing prefers the title',()=>{
  const {picker,node,frame,props}=scene();
  assert.equal(picker.resolveTap(centre).renderId,'title');
  props.readingContext={scope:'all'};
  assert.equal(picker.resolveTap(centre).renderId,'marker');
  assert.equal(picker.resolveTap({x:410,y:200}).renderId,'title');
  node.kind='aggregate';
  assert.equal(picker.resolveTap(centre).renderId,'title');
  node.kind='record';frame.visible=false;
  assert.equal(picker.resolveTap(centre).renderId,'title');
});

test('only a nearby visible background body can block blank creation',()=>{
  const {picker,node,frame,label}=scene();
  label.visible=false;node.layerId='below';
  assert.deepEqual(picker.resolveTap(centre),{renderId:null,blocked:true});
  assert.deepEqual(picker.resolveTap({x:450,y:200}),{renderId:null,blocked:false});
  frame.opacity=.1;
  assert.deepEqual(picker.resolveTap(centre),{renderId:null,blocked:false});
});

test('probes pick edges once and project a reading miss only once per body',()=>{
  const {picker,frame,props,runtime}=scene();
  props.readingContext={scope:'all'};
  let edges=0,positions=0;
  runtime.pickRelation=()=>{edges++;return [];};
  Object.defineProperty(frame,'position',{get(){positions++;return [0,0,0];}});
  assert.equal(picker.probe(40,20).renderId,null);
  assert.equal(edges,1);assert.equal(positions,1);
});

test('drag and manual placement round-trip a translated and scaled layer at multiple depths',()=>{
  const toLayer=createLayerProjector(container);
  const layer={originX:-4,originY:6,scale:2};
  for(const depth of [-20,0,4]){
    const screen=projectToCanvas(camera,[2,4,depth],800,400);
    const point=toLayer(camera,screen,depth,layer);
    assert.ok(Math.abs(point.x-3)<1e-7&&Math.abs(point.y-1)<1e-7);
  }
});
