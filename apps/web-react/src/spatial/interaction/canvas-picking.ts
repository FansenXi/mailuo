import type {SpatialCanvasProps,SpatialAdapterResult} from '../contracts.js';
import type {SpatialRuntime} from '../runtime.js';
import type {ScreenPositionTable} from './label-contracts.js';
import type {CameraRig} from './CameraRig.js';
import {semanticHits} from '../../authored-edge-semantics.js';
import {readingTargetAt} from './reading-targets.js';
import {titleContainsPoint} from './label-placement.js';
import {spatialReading} from '../../preview-reading.js';
import {isHitFocusEligible} from '../focus-layer.js';
import {projectToCanvas} from './canvas-projection.js';

export const FOREGROUND_OPACITY=.18;
type Live<T>={readonly current:T};
interface Scene {
  container:Pick<HTMLElement,'clientWidth'|'clientHeight'>;
  rigRef:Live<CameraRig|null>;
  adapterRef:Live<SpatialAdapterResult|null>;
  propsRef:Live<SpatialCanvasProps>;
  runtimeRef:Live<SpatialRuntime>;
  screenPositionsRef:Live<ScreenPositionTable>;
}

/** Mouse, touch, inspection and diagnostic probes share the same hit order. */
export function createCanvasPicker({container,rigRef,adapterRef,propsRef,runtimeRef,screenPositionsRef}:Scene){
  const pointer={x:0,y:0,ndcZ:0,visible:false};
  // Full preview accepts inspection on any layer. Editing stays on its active plane.
  const hitFocusLayerId=()=>{
    const {readingContext,focusLayerId}=propsRef.current;
    return readingContext?.scope==='all'||spatialReading(readingContext?.scope)?null:readingContext?.layerId??focusLayerId??null;
  };
  // Focus keeps the old neighbourhood under the pointer on single click.
  // Its peers remain interactive even when the selected peer lives on a
  // different layer and is no longer in its own list of destinations.
  const focusPeer=(id:string)=>{
    const {displayPick,readingContext}=propsRef.current;
    const layout=displayPick?.layout??readingContext;
    return layout?.scope==='focus'&&(layout.subjectRenderId===id||layout.targetRenderIds.has(id));
  };
  const resolveTap=(point:{x:number;y:number},inspect=false):{renderId:string|null;blocked:boolean}=>{
    const rig=rigRef.current,adapter=adapterRef.current;
    if(!rig||!adapter)return {renderId:null,blocked:false};
    const camera=rig.camera;
    const focusLayerId=hitFocusLayerId();
    const width=container.clientWidth||1,height=container.clientHeight||1;
    // In a reading preview the focus layer's real node centres win over nearby labels: two nodes can
    // share a screen line, and a neighbouring label used to swallow a tap on one of the actual balls.
    // Use only the current frame projection of visible, interactive records.
    const reading=propsRef.current.readingContext;
    // Cross-layer edit targets may be inspected, never dragged on another plane.
    const editableContext=inspect?adapter.editAttention:undefined;
    const eligible=(layerId:string,id:string)=>isHitFocusEligible(layerId,focusLayerId)||
      focusPeer(id)||editableContext?.targetRenderIds.has(id);
    const preferCentre=!!(reading||editableContext);
    // In editing mode a title owns its rectangle. Reading also considers
    // exact centre hits, but each body is projected at most once.
    let labelHit:string|null=null,labelPriority=-Infinity,labelBlocked=false;
    for(const label of screenPositionsRef.current.values()){
      if(label.visible&&label.priority>labelPriority&&titleContainsPoint(label,point,!!propsRef.current.blankCreation)){
        if(eligible(label.layerId,label.renderId)){
          labelHit=label.renderId;labelPriority=label.priority;
        }else labelBlocked=true;
      }
    }
    if(labelHit&&!preferCentre)return {renderId:labelHit,blocked:false};
    let centre:string|null=null,nearest:string|null=null,background=false;
    let centreDistance=9*9,nearestDistance=16*16;
    for(const {renderId,layerId,kind} of adapter.projection.nodes){
      const frame=runtimeRef.current.frames.get(renderId);
      if(!frame?.visible)continue;
      const near=preferCentre&&kind!=='aggregate';
      const foreground=frame.opacity>=FOREGROUND_OPACITY;
      if(!near&&(!foreground||labelHit))continue;
      const screen=projectToCanvas(camera,frame.position,width,height,pointer);
      if(!screen||screen.ndcZ>1||screen.ndcZ< -1)continue;
      const dx=screen.x-point.x,dy=screen.y-point.y,distance=dx*dx+dy*dy;
      if(distance>=16*16)continue;
      if(!eligible(layerId,renderId)){
        if(foreground)background=true;
        continue;
      }
      if(near&&distance<=centreDistance){centreDistance=distance;centre=renderId;}
      if(foreground&&distance<nearestDistance){nearestDistance=distance;nearest=renderId;}
    }
    const renderId=centre??labelHit??nearest;
    return {renderId,blocked:!renderId&&(labelBlocked||background)};
  };
  // Build indexes only for a projection that actually received edge hits.
  // The canvas retains at most the latest projection used for picking.
  type Projection=SpatialAdapterResult['projection'];
  let indexed:Projection|undefined;
  const layerByNode=new Map<string,string>();
  const edges=new Map<string,Projection['edges'][number]>();
  const index=(projection:Projection)=>{
    if(indexed===projection)return;
    layerByNode.clear();edges.clear();
    for(const node of projection.nodes)layerByNode.set(node.renderId,node.layerId);
    for(const edge of projection.edges)edges.set(edge.renderId,edge);
    indexed=projection;
  };
  const focusEdgesAt=(point:{x:number;y:number},relationIds:SpatialCanvasProps['relationIds']|null)=>{
    const runtime=runtimeRef.current,adapter=adapterRef.current;
    if(!runtime||!adapter||relationIds!==null&&!relationIds?.size)return {raw:[],focused:[],foreground:[]};
    const focusLayerId=hitFocusLayerId();
    const raw=runtime.pickRelation?.(point,id=>relationIds===null||relationIds.has(id))??[];
    if(!raw.length)return {raw,focused:[],foreground:[]};
    index(adapter.projection);
    const background=new Set<string>();
    const focused=raw.filter(line=>{
      const edge=edges.get(line.renderId);
      if(!edge)return false;
      // Authored branches take the lesser of the two endpoint opacities.
      // A subdued junction may be picked in empty space, but must not
      // outrank the visible reading thread painted over its branches.
      if(adapter.readingPlanes&&edge.endpointRenderIds.some(id=>
        (runtime.frames.get(id)?.opacity??0)<FOREGROUND_OPACITY))background.add(line.renderId);
      return edge.endpointRenderIds.some(renderId=>{
        const layer=layerByNode.get(renderId);
        return layer!==undefined&&isHitFocusEligible(layer,focusLayerId);
      });
    });
    const lines=semanticHits(focused,adapter.semanticGeometry);
    return {raw,focused:lines,foreground:background.size?lines.filter(line=>!background.has(line.renderId)):lines};
  };
  const threadAt=(point:{x:number;y:number},hit:ReturnType<typeof resolveTap>,edges:ReturnType<typeof focusEdgesAt>)=>{
    const current=propsRef.current,adapter=adapterRef.current,rig=rigRef.current;
    if(!current.onReadingLink||!adapter?.authoredLayers||!rig||rig.isAnimating()||hit.blocked||
      current.nodeDrag?.tool==='move'||current.placement||current.blankCreation||current.suppressDoubleSelectNavigation)return;
    // Real markers, titles and semantic junctions own their hit regions.
    if(hit.renderId){
      const marker=adapter.projection.nodes.find(node=>node.renderId===hit.renderId);
      if(marker?.kind!=='aggregate'||adapter.semanticGeometry?.displays.has(hit.renderId)||
        hit.renderId.startsWith('relation-hub:')||edges.foreground.length)return;
    }
    if(!current.readingContext&&edges.raw.length)return;
    return readingTargetAt(point,current.readingContext??adapter.editAttention,runtimeRef.current.readingLinks,position=>{
      const screen=projectToCanvas(rig.camera,position,container.clientWidth,container.clientHeight);
      if(screen&&screen.ndcZ>=-1&&screen.ndcZ<=1)return screen;
    },edges.foreground[0]?.distanceSquared);
  };
  const relationHasFocusBranch=(relationId:string)=>{
    const adapter=adapterRef.current;
    if(!adapter)return false;
    const focusLayerId=hitFocusLayerId();
    index(adapter.projection);
    return adapter.projection.edges.some(edge=>edge.relationId===relationId&&edge.endpointRenderIds.some(renderId=>{
      const layer=layerByNode.get(renderId);
      return layer!==undefined&&isHitFocusEligible(layer,focusLayerId);
    }));
  };
  function probe(x:number,y:number){
    const hit=resolveTap({x,y});
    const {raw,focused}=focusEdgesAt({x,y},null);
    return {...hit,lines:raw.map(line=>line.renderId),focusedLines:focused.map(line=>line.renderId)};
  }
  return {resolveTap,hitFocusLayerId,focusPeer,focusEdgesAt,threadAt,relationHasFocusBranch,probe};
}
