import type {AuthoredDisplayLayout} from '../../../packages/layout-engine/src/authored-layout.js';
import {authoredLayoutKey,sameLayoutInputs,type LayoutIdentity,type AuthoredLayoutTask} from '../../../packages/spatial-engine/src/authored-layout-task.js';
import {planAuthoredLayerSettings} from '../../../packages/view-engine/src/authored-layer-layout.js';
import type {CanvasPlan} from './visibility-plan.js';

import {applyLayoutChanges,taskChanges,type LayoutBase,type LayoutRequest,type LayoutResponse} from './canvas-layout-transfer.js';
type Outcome=AuthoredDisplayLayout|undefined;
type Pending={input?:AuthoredLayoutTask;incremental:boolean;id:number;key:string;result:Promise<Outcome>;resolve:(value:Outcome)=>void;reject:(error:Error)=>void};

/** The projection already contains complete hub membership. Drop workspace
 * data, label text, style metadata and opaque extension payloads at the port. */
export function canvasLayoutTask({plan:{base,registry},labels}:CanvasPlan,config:AuthoredLayoutTask['config']=base.config):AuthoredLayoutTask{
  const nodes=registry.projection.nodes.map(node=>{
    const {kind,renderId,layerId}=node;
    return kind==='record'?{kind,renderId,layerId,nodeDisplayId:node.nodeDisplayId}:
      {kind,renderId,layerId,displayId:node.displayId,memberRenderIds:node.memberRenderIds};
  });
  const edges=registry.projection.edges.map(({renderId,relationId,displayId,source,target})=>
    ({renderId,relationId,displayId,source,target}));
  const layers=config.layers.map(layer=>{
    const {id,name,visible,mailuoLayoutMode}=layer;
    const depth='mailuoLayerDepth' in layer?{mailuoLayerDepth:layer.mailuoLayerDepth}:{};
    return {id,name,visible,mailuoLayoutMode,...depth};
  });
  const nodeDisplays=config.nodeDisplays.map(({id,entityId,layerId,mailuoParentDisplayId,mailuoTopicSide,position})=>({
    id,entityId,layerId,mailuoParentDisplayId,mailuoTopicSide,position:position&&{x:position.x,y:position.y},
  }));
  return {viewId:base.view.id,unitScale:base.unitScale,config:{layers,nodeDisplays},graph:{nodes,edges},labels:{
    nodes:new Map([...labels.nodes].map(([id,{width,height}])=>[id,{width,height}])),
    edges:new Map([...labels.edges].map(([id,{width,height,scope}])=>[id,{width,height,scope}])),
  }};
}

// An opaque key is only used in the live canvas. Public/offline plans
// retain their portable key. No global graph registry or history of tasks.
let revision=0;
export function canvasIdentity(previous?:CanvasPlan,preview?:PreparedLayout):LayoutIdentity{
  return task=>{
    if(previous){
      const {plan:{base,registry},labels}=previous;
      if(sameLayoutInputs(task,{viewId:base.view.id,config:base.config,unitScale:base.unitScale,graph:registry.projection,labels}))
        return base.layoutKey;
    }
    if(preview&&sameLayoutInputs(task,preview.task))return preview.key;
    return 'canvas:'+ ++revision;
  };
}

export type PreparedLayout={key:string;task:AuthoredLayoutTask;result:Promise<Outcome>;layout?:AuthoredDisplayLayout};

/** A single owner per canvas scope. Keep at most one active computation and
 * one waiting input. Only the latest subscriber may publish the answer. */
export class CanvasLayoutChannel {
  private base?:LayoutBase;
  private worker?:Worker;
  private port?:MessagePort;
  private active?:Pending;
  private waiting?:{pending:Pending;task:()=>AuthoredLayoutTask};
  private serial=0;
  private closed=false;
  constructor(private readonly create:()=>Worker){}

  /** While a layout preview awaits confirmation, the idle solver can work on
   * its geometry. The job has no authority to publish a scene or an edit. */
  prepareAutomatic(canvas:CanvasPlan,layerId:string,identify:LayoutIdentity=authoredLayoutKey):PreparedLayout|undefined{
    if(this.closed||this.active||this.waiting)return;
    const task=canvasLayoutTask(canvas);
    task.config=planAuthoredLayerSettings(task.config,layerId,'auto');
    const key=identify(task);
    if(key===canvas.plan.base.layoutKey)return;
    const prepared:PreparedLayout={key,task,result:this.run(key,()=>task)};
    // A matching committed render consumes the original promise, including
    // errors. Rejection of an unaccepted preview cannot change the UI.
    void prepared.result.then(layout=>{prepared.layout=layout;},()=>{});
    return prepared;
  }

  run(key:string,task:()=>AuthoredLayoutTask,incremental=false):Promise<Outcome>{
    if(this.closed)return Promise.resolve(undefined);
    if(this.waiting?.pending.key===key)return this.waiting.pending.result;
    this.cancelWaiting();
    if(this.active?.key===key)return this.active.result;
    let resolve!:(value:Outcome)=>void,reject!:(error:Error)=>void;
    const result=new Promise<Outcome>((ok,fail)=>{resolve=ok;reject=fail;});
    this.waiting={pending:{id:++this.serial,key,result,resolve,reject,incremental},task};
    this.dispatch();
    return result;
  }
  cancelWaiting(){
    this.waiting?.pending.resolve(undefined);
    this.waiting=undefined;
  }
  private dispatch(){
    if(this.active||!this.waiting||this.closed)return;
    const {pending,task}=this.waiting;
    this.waiting=undefined;
    this.active=pending;
    try{
      if(!this.port){
        const worker=this.worker=this.create();
        // The bundled solver installs its own global worker message handler.
        // Transfer a private port once, before loading any solver code.
        const {port1,port2}=new MessageChannel();
        this.port=port1;
        port1.onmessage=({data}:MessageEvent<LayoutResponse>)=>{void this.receive(data);};
        // Script loading, CSP and clone failures fall back to the local solver.
        // A valid solver error is delivered above and is never retried.
        worker.onerror=event=>{event.preventDefault();this.close();};
        worker.onmessageerror=port1.onmessageerror=()=>this.close();
        worker.postMessage(null,[port2]);
      }
      const input=pending.input=task();
      const prior=pending.incremental?this.base:undefined;
      const message:LayoutRequest=prior?{id:pending.id,from:prior.id,changes:taskChanges(prior.task,input)}:
        {id:pending.id,task:input};
      this.port.postMessage(message);
    }catch{this.close();}
  }
  private async receive(data:LayoutResponse){
    const current=this.active;
    if(!current||current.id!==data.id)return;
    if('error' in data)current.reject(new Error(data.error));
    else try{
      if('from' in data&&(!this.base||this.base.id!==data.from)){this.close();return;}
      const layout='layout' in data?data.layout:await applyLayoutChanges(this.base!.layout,data.changes);
      if(this.active!==current)return;
      this.base=current.incremental?{id:data.id,task:current.input!,layout}:undefined;
      current.resolve(layout);
    }catch{this.close();return;}
    this.active=undefined;
    this.dispatch();
  }
  close(){
    this.base=undefined;
    this.closed=true;
    this.port?.close();
    this.port=undefined;
    this.worker?.terminate();
    this.worker=undefined;
    this.active?.resolve(undefined);
    this.active=undefined;
    this.cancelWaiting();
  }
}
