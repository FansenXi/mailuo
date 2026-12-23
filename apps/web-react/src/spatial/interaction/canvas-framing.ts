import type {Bounds3} from '../../../../../packages/spatial-engine/src/index.js';
import type {SpatialAdapterResult} from '../contracts.js';
import type {CameraRig} from './CameraRig.js';
import {editingFrame,stackFrame} from './stack-frame.js';
import {EDIT_TOPIC_GUTTER} from './title-metrics.js';
import {controlRects} from './label-placement.js';

// Reserve room for perspective across the layer depth as well as the planar
// extent; otherwise the nearest layer can fall outside the fitted viewport.
export function authoredFitBounds(bounds:Bounds3):Bounds3{
  const reserve=(bounds.max[2]-bounds.min[2])*.225;
  return {...bounds,min:[bounds.min[0]-reserve,bounds.min[1]-reserve,bounds.min[2]],
    max:[bounds.max[0]+reserve,bounds.max[1]+reserve,bounds.max[2]]};
}

/** Frame the actual 3D stack in edit mode. Project along the tilted camera
 * basis first, then solve the horizontal and vertical FOV constraints at
 * each marker's own depth. The authored world positions stay untouched. */
export function fitCanvas(rig:CameraRig,adapter:SpatialAdapterResult,duration:number,space=false){
  const bounds=adapter.macroBounds;
  if(!bounds)return;
  if(adapter.authoredLayers&&(space||!rig.isReadingView())){
    const points=adapter.projection.nodes.filter(node=>node.kind==='record').map(node=>node.position);
    const {height,region}=rig.fitViewport();
    const frame=stackFrame(points,rig.camera.fov,height,region);
    if(frame){
      const {target,pitch,distance}=frame;
      rig.restore({...rig.snapshot(),target,yaw:0,pitch,distance,fitDistance:distance,extraZoom:1},duration);
      return frame;
    }
  }
  const topics=adapter.authoredLayers&&!space&&!rig.isReadingView()&&adapter.projection.nodes.some(node=>node.kind==='record'&&node.topic?.parentRenderId);
  rig.fitBounds(adapter.authoredLayers?authoredFitBounds(bounds):bounds,{duration,padding:adapter.authoredLayers?1.3:undefined,
    horizontalInset:topics?EDIT_TOPIC_GUTTER:undefined});
}

// Visit the rest of the active layer only if revealing a topic needs
// a pan. Do not allocate a second list of projected positions.
export function* layerMarkers(scene:SpatialAdapterResult,layer:string){
  for(const node of scene.projection.nodes){
    if(node.kind==='record'&&node.layerId===layer)yield node.position;
  }
}

// Direct participants and neighbouring topics take priority over unrelated
// markers. Only use occurrences that made it into this layer's projection.
export function* occurrencePeers(scene:SpatialAdapterResult,layer:string,subject:string){
  const attention=scene.editAttention;
  const local=attention?.subjectRenderId===subject?attention.localRenderIds:undefined;
  for(const linked of [true,false]){
    if(linked&&!local)continue;
    for(const node of scene.projection.nodes){
      if(node.kind==='record'&&node.layerId===layer&&node.renderId!==subject&&
        !!local?.has(node.renderId)===linked)yield node.position;
    }
  }
}

export function openWorkspace(rig:CameraRig,adapter:SpatialAdapterResult,layerId?:string|null,selected?:string|null){
  const stack=fitCanvas(rig,adapter,0);
  if(!adapter.authoredLayers)return;
  const active=adapter.projection.nodes.filter(n=>n.kind==='record'&&n.layerId===layerId);
  const subject=active.find(n=>n.renderId===selected);
  const {height,region}=rig.fitViewport();
  const frame=editingFrame(active.map(n=>n.position),point=>rig.projectToScreen(point),
    height/(2*Math.tan(rig.camera.fov*Math.PI/360)),region,
    stack?.pitch??0,subject?.position);
  if(frame)rig.restore({...rig.snapshot(),...frame,yaw:0,fitDistance:frame.distance,extraZoom:1},0);
  else if(subject)rig.revealOutside(subject.position,controlRects(rig.element,false));
}
