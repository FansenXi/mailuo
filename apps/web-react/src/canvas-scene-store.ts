import {reviseFixedPlacement,solveAuthoredLayout} from '../../../packages/spatial-engine/src/authored-layout-task.js';
import type {AuthoredDisplayLayout} from '../../../packages/layout-engine/src/index.js';
import {readAuthoredDisplay} from '../../../packages/view-engine/src/index.js';
import {readExchange,type Workspace} from './workspace.js';
import {stableSceneTargets} from './workspace-changes.js';
import {measureAuthoredLayoutLabels} from './authored-layout-measurement.js';
import {layoutWorkerUrl} from './layout-worker-url.js';
import {CanvasLayoutChannel,canvasIdentity,layoutSource,type PreparedLayout} from './canvas-layout-channel.js';
import {retainArrangement,retainedSettings,rememberArrangement,placedArrangement,type PlacedCanvas} from './canvas-arrangement.js';
import {planCanvas,type CanvasPlan} from './visibility-plan.js';
import {canvasFrame,previewOrder,sameVisibility,type Visibility} from './canvas-frame.js';
import {localPlacementBudget,localProjectionLimit,requiresLayoutWorker,yieldCanvasTask} from './canvas-schedule.js';

export type SceneInput=Pick<CanvasPlan,'scope'|'data'>&{
  workspace:Workspace;localSession?:string;restoring:boolean;usePreviewOrder:boolean;
};
type Geometry={canvas:CanvasPlan;layout:AuthoredDisplayLayout;order?:ReturnType<typeof previewOrder>;retained:boolean};
type Publication={input:SceneInput;mask:Visibility;geometry?:Geometry;frame?:ReturnType<typeof canvasFrame>;error?:string};

// A single scope owns the last published geometry and the newest request.
// Document revisions are never cancelled here. Only derived work can expire.
export class CanvasSceneStore {
  private listeners=new Set<()=>void>();
  private current?:Publication;
  private desired?:SceneInput;
  private mask?:Visibility;
  private channel?:CanvasLayoutChannel;
  private committed?:PlacedCanvas;
  private previousAutomatic?:ReturnType<typeof placedArrangement>;
  private preview?:PreparedLayout;
  private generation=0;

  constructor(private readonly makeChannel=()=>typeof Worker==='undefined'?undefined:
    new CanvasLayoutChannel(()=>new Worker(layoutWorkerUrl(),{type:'module'})),
    private readonly nextTask=yieldCanvasTask){}

  subscribe=(listener:()=>void)=>{
    this.listeners.add(listener);
    return ()=>{this.listeners.delete(listener);};
  };
  snapshot=()=>this.current;

  reset(){
    this.generation++;
    this.channel?.close();
    this.channel=undefined;
    this.preview=undefined;
    this.committed=undefined;
    this.previousAutomatic=undefined;
    this.desired=undefined;
    this.mask=undefined;
    this.current=undefined;
  }

  request(input:SceneInput|undefined,mask:Visibility){
    if(this.desired===input&&(!input||this.mask&&sameVisibility(this.mask,mask)))return;
    if(this.desired?.scope!==input?.scope){
      this.reset();
      if(!input)return;
      this.channel=this.makeChannel();
    }
    if(!input)return;
    this.mask=mask;
    if(this.desired===input){
      // A reveal or a fold never cancels running placement. A pending
      // geometry pass consumes the latest mask at its publication boundary.
      if(this.current?.input===input&&this.current.geometry)this.publish(input,this.current.geometry);
      return;
    }
    this.desired=input;
    const generation=++this.generation;
    this.channel?.cancelWaiting();
    const preview=this.preview;
    this.preview=undefined;
    void this.prepare(input,generation,preview).catch(error=>{
      if(generation===this.generation)this.publish(input,undefined,String(error));
    });
  }

  private async prepare(input:SceneInput,generation:number,preview?:PreparedLayout){
    const {scope,workspace,data,localSession,restoring,usePreviewOrder}=input;
    const config=readAuthoredDisplay(workspace.view);
    const heavy=config&&requiresLayoutWorker(config);
    if(heavy)await this.nextTask();
    if(generation!==this.generation)return;
    const started=performance.now();
    const prior=this.committed;
    const canvas=planCanvas(scope,workspace,data,measureAuthoredLayoutLabels,prior,canvasIdentity(prior,preview));
    if(!canvas)throw Error('当前视图没有可用的图层');
    const {plan}=canvas,key=plan.base.layoutKey;
    const same=prior?.plan.base.layoutKey===key;
    // Rebind a bounded change on a fixed grid. A large projection, any
    // automatic placement or a crowded changed layer still uses the worker.
    const revised=prior&&!same&&!prior.retained&&!usePreviewOrder&&
      Math.max(prior.plan.registry.projection.nodes.length,plan.registry.projection.nodes.length)<=localProjectionLimit?
      reviseFixedPlacement(layoutSource(prior),layoutSource(canvas),prior.placed,localPlacementBudget):undefined;
    // An unchanged layout has no task to send or result to collect. Avoid
    // scheduling two empty turns between a field edit and its painted frame.
    if(prior&&(same||revised)&&!usePreviewOrder){
      if(heavy&&performance.now()-started>=5)await this.nextTask();
      if(generation===this.generation)this.publish(input,{canvas,layout:revised??prior.placed,retained:prior.retained});
      return;
    }
    const prepared=preview?.key===key?preview:undefined;
    if(heavy)await this.nextTask();
    if(generation!==this.generation)return;
    const order=usePreviewOrder?previewOrder(plan):undefined;
    const restore=restoring?this.previousAutomatic:undefined;
    const fixed=heavy&&!order&&!same?retainedSettings(canvas,prior,localSession,restore):undefined;
    const retained=order||same||heavy?undefined:retainArrangement(canvas,prior,localSession,restore);
    let layout=order?.layout??(same?prior.placed:retained??prepared?.layout);
    if(!layout&&!heavy)layout=plan.layoutNow(prior?.placed);
    if(!layout){
      const makeTask=()=>layoutSource(canvas,fixed);
      const value=await (fixed?this.channel?.run('retained:'+key,makeTask,true):
        prepared?.result??this.channel?.run(key,makeTask,true));
      if(generation!==this.generation)return;
      layout=value??(fixed?await solveAuthoredLayout(makeTask(),prior?.placed):
        await plan.layout(prior&&{status:'authored',layoutKey:prior.plan.base.layoutKey,layout:prior.placed}));
    }
    if(heavy)await this.nextTask();
    if(generation!==this.generation)return;
    this.publish(input,{canvas,layout,order,retained:same?prior.retained:!!(retained||fixed)});
  }

  private publish(input:SceneInput,geometry?:Geometry,error?:string){
    const mask=this.mask!;
    try{
      if(geometry){
        const {canvas,layout,order,retained}=geometry;
        const frame=canvasFrame(canvas.plan,layout,mask,readExchange(input.workspace.exchangeState).formatVersion==='0.5.3',order);
        // Reading order is a disposable view. Never save its synthetic
        // coordinates, even if it finished after an automatic arrangement.
        if(!order){
          if(this.committed?.retained&&!retained)this.previousAutomatic=placedArrangement(this.committed);
          this.committed={...canvas,placed:layout,retained};
        }
        this.current={input,mask,geometry,frame};
      }else this.current={input,mask,error};
    }catch(reason){this.current={input,mask,error:String(reason)};}
    for(const listener of this.listeners)listener();
  }

  editArrangement(input:SceneInput|undefined,current:Workspace,unplacedLayer?:string){
    const source=this.committed;
    if(!input||current!==input.workspace||!source?.retained||this.current?.input!==input||
      this.current.geometry?.order||source.plan!==this.current.geometry?.canvas.plan)return;
    if(unplacedLayer){
      const layer=source.plan.base.config.layers.find(item=>item.id===unplacedLayer);
      if(!layer||layer.mailuoLayoutMode==='auto'||Object.hasOwn(layer,'mailuoLayerSpace'))return;
    }
    return placedArrangement(source,current.view.id);
  }
  saveArrangement(input?:SceneInput){
    if(input?.localSession&&this.committed?.scope===input.scope)rememberArrangement(input.localSession,this.committed);
  }
  prepareAutomatic(input:SceneInput|undefined,layerId:string){
    const source=this.committed,owner=this.channel;
    if(!owner||!window.requestIdleCallback||!source||!input||this.current?.input!==input||
      this.current.geometry?.canvas.plan!==source.plan)return;
    let entry:PreparedLayout|undefined;
    const idle=window.requestIdleCallback(()=>{
      if(this.committed!==source||this.channel!==owner||this.desired!==input)return;
      entry=owner.prepareAutomatic(source,layerId,canvasIdentity(source));
      if(entry)this.preview=entry;
    },{timeout:32});
    return ()=>{
      window.cancelIdleCallback(idle);
      if(this.preview===entry)this.preview=undefined;
    };
  }
}

// Keep a usable, intact frame while new displays are represented by the
// editor's pending markers. No selection, deletion or view switch can
// accidentally borrow geometry from another scope.
export function readableScene(last:Publication|undefined,input:SceneInput|undefined,mask:Visibility){
  if(!input||!last||last.input.scope!==input.scope)return;
  // A camera can consume its one-shot entry frame before the layout effect
  // publishes the next mask. The same document does not imply the same
  // visible scene. Errors without geometry still belong to this input.
  if(last.geometry&&!sameVisibility(last.mask,mask))return;
  if(last.input===input)return last;
  if(input.usePreviewOrder||last.geometry?.order||input.restoring||!last.frame)return;
  if(stableSceneTargets(last.input.workspace,input.workspace))return last;
}
