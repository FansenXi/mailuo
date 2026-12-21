import {Plane,Raycaster,Vector2,Vector3,type PerspectiveCamera} from 'three';
import type {Vec3} from '../../../../../packages/spatial-engine/src/index.js';

type ScreenPoint={x:number;y:number;ndcZ:number;visible:boolean};
const vector=new Vector3();

// Coordinates are CSS pixels. A caller scanning many nodes can reuse its
// output, while labels retain independent points for the rest of the frame.
export function projectToCanvas(camera:PerspectiveCamera,position:Vec3,width:number,height:number,out?:ScreenPoint){
  vector.set(...position).project(camera);
  const {x,y,z}=vector;
  if(!Number.isFinite(z)||!Number.isFinite(x)||!Number.isFinite(y))return null;
  const point=out??{x:0,y:0,ndcZ:0,visible:false};
  point.x=(x*.5+.5)*width;
  point.y=(.5-y*.5)*height;
  point.ndcZ=z;
  point.visible=z>-1&&z<1&&Math.abs(x)<=1.06&&Math.abs(y)<=1.06;
  return point;
}

// Drag capture can continue outside the canvas, unlike blank-space creation.
export function createLayerProjector(container:Pick<HTMLElement,'clientWidth'|'clientHeight'>){
  const ray=new Raycaster(),pointer=new Vector2(),plane=new Plane(new Vector3(0,0,1)),world=new Vector3();
  return (camera:PerspectiveCamera,point:{x:number;y:number},depth:number,
    layer:{scale:number;originX:number;originY:number})=>{
    pointer.set(2*point.x/Math.max(1,container.clientWidth)-1,1-2*point.y/Math.max(1,container.clientHeight));
    ray.setFromCamera(pointer,camera);
    plane.constant=-depth;
    if(!ray.ray.intersectPlane(plane,world))return null;
    return {x:(world.x-layer.originX)/layer.scale,y:(layer.originY-world.y)/layer.scale};
  };
}
