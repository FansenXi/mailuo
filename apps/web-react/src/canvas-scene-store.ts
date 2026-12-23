import {finish} from '../../../packages/core-model/src/work-steps.js';
import {reviseFixedPlacement,solveAuthoredLayout} from '../../../packages/spatial-engine/src/authored-layout-task.js';
import type {AuthoredDisplayLayout} from '../../../packages/layout-engine/src/index.js';
import {readAuthoredDisplay} from '../../../packages/view-engine/src/index.js';
import {readExchange,type Workspace} from './workspace.js';
import {publicationChanges,stableSceneTargets} from './workspace-changes.js';
import {measureAuthoredLayoutLabels} from './authored-layout-measurement.js';
import {layoutWorkerUrl} from './layout-worker-url.js';
import {CanvasLayoutChannel,canvasIdentity,layoutSource,type PreparedLayout} from './canvas-layout-channel.js';
import {retainArrangement,retainedSettings,rememberArrangement,placedArrangement,type PlacedCanvas} from './canvas-arrangement.js';
import {canvasPlanSteps,type CanvasPlan} from './visibility-plan.js';
import {canvasFrame,previewOrder,sameVisibility,type Visibility} from './canvas-frame.js';
import {localPlacementBudget,localProjectionLimit,requiresLayoutWorker,yieldCanvasTask} from './canvas-schedule.js';

export type SceneInput=Pick<CanvasPlan,'scope'|'data'>&{
  workspace:Workspace;localSession?:string;restoring:boolean;usePreviewOrder:boolean;
};
type Geometry={canvas:CanvasPlan;layout:AuthoredDisplayLayout;order?:ReturnType<typeof previewOrder>;retained:boolean};
type Publication={input:SceneInput;mask:Visibility;geometry?:Geometry;frame?:ReturnType<typeof canvasFrame>;error?:string};

// Layout identity and the placement budget are identical on both paths.
// The publication path can stop here. A worker is started only after the
// window actually adopts an input that still needs one.
function* captureScene({scope,workspace,data,usePreviewOrder}:SceneInput,prior?:PlacedCanvas,preview?:PreparedLayout){
  const canvas=yield* canvasPlanSteps(scope,workspace,data,measureAuthoredLayoutLabels,prior,canvasIdentity(prior,preview));
  return resolveScene(canvas,usePreviewOrder,prior);
}

function resolveScene(canvas:CanvasPlan|undefined,usePreviewOrder:boolean,prior?:PlacedCanvas){
  if(!canvas)throw Error('当前视图没有可用的图层');
  const {plan}=canvas,key=plan.base.layoutKey;
  const same=prior?.plan.base.layoutKey===key;
  const revised=prior&&!same&&!prior.retained&&!usePreviewOrder&&
    Math.max(prior.plan.registry.projection.nodes.length,plan.registry.projection.nodes.length)<=localProjectionLimit?
    reviseFixedPlacement(layoutSource(prior),layoutSource(canvas),prior.placed,localPlacementBudget):undefined;
  const geometry=prior&&(same||revised)&&!usePreviewOrder?
    {canvas,layout:revised??prior.placed,retained:prior.retained}:undefined;
  return {canvas,geometry};
}
type Staged={input:SceneInput;plan:ReturnType<typeof resolveScene>;ready?:Publication};

function compose(input:SceneInput,mask:Visibility,geometry:Geometry){
  const {canvas,layout,order}=geometry;
  const frame=canvasFrame(canvas.plan,layout,mask,readExchange(input.workspace.exchangeState).formatVersion==='0.5.3',order);
  return {input,mask,geometry,frame};
}

// A single scope owns the last published geometry and the newest request.
// Document revisions are never cancelled here. Only derived work can expire.
export class CanvasSceneStore {
  private listeners=new Set<()=>void>();
  private current?:Publication;
  private staged?:Staged;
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

  // Check ownership before resuming any private work, including scanning
  // the unchanged prefix of a previously projected graph.
  private async project(work:ReturnType<typeof captureScene>,started:number,live:()=>boolean){
    for(;;){
      if(performance.now()-started>=5){
        await this.nextTask();
        if(!live())return;
        started=performance.now();
      }
      const step=work.next();
      if(step.done)return {plan:step.value,started};
    }
  }

  // A service receipt can prepare the read model before installing it in
  // React. It never changes the displayed revision, hit targets or camera.
  // Keep only one candidate. A scope change or any intervening request
  // retires it. Never wait here for the solver or a worker response.
  async stage(workspace:Workspace,previous:Workspace,data:SceneInput['data'],started:number){
    this.staged=undefined;
    const last=this.current,prior=this.committed,mask=this.mask;
    if(!last?.frame||!mask||!prior||prior.retained||last.input!==this.desired||
       last.input.workspace!==previous||last.input.usePreviewOrder||this.preview||
       last.frame.projection.nodes.length>localPlacementBudget||
       prior.plan.registry.projection.nodes.length>localProjectionLimit||
       !publicationChanges(previous,workspace)?.stableTargets)return;
    const config=readAuthoredDisplay(workspace.view);
    if(!config||!requiresLayoutWorker(config)||
       config.nodeDisplays.length+config.relationDisplays.length>localProjectionLimit)return;
    const input={...last.input,workspace,data};
    const live=()=>last===this.current&&last.input===this.desired;
    const result=await this.project(captureScene(input,prior),started,live);
    if(!result||!live())return;
    if(performance.now()-result.started>=5)await this.nextTask();
    if(!live())return;
    const {plan}=result;
    const ready=plan.geometry?compose(input,mask,plan.geometry):undefined;
    this.staged={input,plan,ready};
  }

  private match(input?:SceneInput){
    const staged=this.staged,owner=staged?.input;
    // A same-key or fully fixed layout has no restoration dependency.
    // For other layouts reuse just its plan. Resolve restoration later.
    if(input&&owner&&owner.workspace===input.workspace&&owner.scope===input.scope&&owner.data===input.data&&
      owner.localSession===input.localSession&&!input.usePreviewOrder)return staged;
  }

  // Per-render snapshot reader. Bind a detached frame to the exact input
  // only when the actual selection/reveal mask agrees with the staged one.
  reader(input:SceneInput|undefined,mask:Visibility){
    const candidate=this.match(input)?.ready;
    if(!candidate||!input||!sameVisibility(candidate.mask,mask))return this.snapshot;
    const ready={...candidate,input,mask};
    return ()=>this.staged?.ready===candidate?ready:this.current;
  }

  reset(){
    this.staged=undefined;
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

  request(input:SceneInput|undefined,mask:Visibility,read=this.snapshot){
    if(this.desired===input&&(!input||this.mask&&sameVisibility(this.mask,mask)))return;
    if(this.desired?.scope!==input?.scope){
      this.reset();
      if(!input)return;
      this.channel=this.makeChannel();
    }
    if(!input)return;
    const staged=this.match(input),ready=staged?.ready&&read();
    this.staged=undefined;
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
    if(ready&&ready.input===input&&ready.frame===staged?.ready?.frame&&sameVisibility(ready.mask,mask)){
      this.adopt(ready);
      return;
    }
    void this.prepare(input,generation,preview,staged?.plan).catch(error=>{
      if(generation===this.generation)this.publish(input,undefined,String(error));
    });
  }

  private async prepare(input:SceneInput,generation:number,preview?:PreparedLayout,staged?:Staged['plan']){
    const {workspace,localSession,restoring,usePreviewOrder}=input;
    const config=readAuthoredDisplay(workspace.view);
    const heavy=config&&requiresLayoutWorker(config);
    // Overlap the first solver load with capture. No task or candidate
    // geometry crosses the channel until this request wins its generation.
    if(heavy&&!this.committed&&!usePreviewOrder)this.channel?.start();
    if(heavy)await this.nextTask();
    if(generation!==this.generation)return;
    let started=performance.now();
    const prior=this.committed;
    if(!staged){
      const work=captureScene(input,prior,preview);
      if(heavy){
        const result=await this.project(work,started,()=>generation===this.generation);
        if(!result||generation!==this.generation)return;
        staged=result.plan;
        started=result.started;
      }else staged=finish(work);
    }
    const {canvas,geometry}=staged;
    if(geometry){
      if(heavy&&performance.now()-started>=5)await this.nextTask();
      if(generation===this.generation)this.publish(input,geometry);
      return;
    }
    const {plan}=canvas,key=plan.base.layoutKey;
    const same=prior?.plan.base.layoutKey===key;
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
    let next:Publication;
    try{next=geometry?compose(input,mask,geometry):{input,mask,error};}
    catch(reason){next={input,mask,error:String(reason)};}
    this.adopt(next);
  }

  private adopt(next:Publication){
    const geometry=next.geometry;
    // Reading order is disposable. Never store its synthetic coordinates.
    if(geometry&&!geometry.order){
      const {canvas,layout,retained}=geometry;
      if(this.committed?.retained&&!retained)this.previousAutomatic=placedArrangement(this.committed);
      this.committed={...canvas,placed:layout,retained};
    }
    this.current=next;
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
