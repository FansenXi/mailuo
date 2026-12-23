import {packLayout} from './canvas-layout-buffer.js';
import {solveAuthoredLayout} from '../../../packages/spatial-engine/src/authored-layout-task.js';
import {applyTaskChanges,layoutChanges,type LayoutBase,type LayoutRequest,type LayoutResponse} from './canvas-layout-transfer.js';

// ELK installs a global message handler. Keep the private port and the
// one successful task/layout pair alive for this canvas only.
self.addEventListener('message',({ports:[port]}:MessageEvent)=>{
  let base:LayoutBase|undefined;
  port.onmessage=async({data}:MessageEvent<LayoutRequest>)=>{
    const {id}=data;
    try{
      const prior='from' in data&&data.from===base?.id?base:undefined;
      if('from' in data&&!prior)throw Error('排布任务基线不匹配');
      const task='task' in data?data.task:applyTaskChanges(prior!.task,data.changes);
      const layout=await solveAuthoredLayout(task,base?.layout);
      const buffer=!prior&&task.graph.nodes.length>=4096?packLayout(task,layout):undefined;
      if(buffer)port.postMessage({id,buffer} satisfies LayoutResponse,[buffer.points.buffer,buffer.renderOrder.buffer]);
      else{
        const message:LayoutResponse=prior?{id,from:prior.id,changes:layoutChanges(prior.layout,layout)}:{id,layout};
        port.postMessage(message);
      }
      base={id,task,layout};
    }catch(error){
      port.postMessage({id,error:error instanceof Error?error.message:String(error)} satisfies LayoutResponse);
    }
  };
},{once:true});
