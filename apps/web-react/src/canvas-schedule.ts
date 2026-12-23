import type {AuthoredDisplayConfig} from '../../../packages/core-model/src/index.js';

export const localPlacementBudget=384;
// Bound the cost of copying position maps even when one small layer changes.
export const localProjectionLimit=8192;

// Count actual placement inputs, including hidden branches. Stored
// coordinates only remove the solver, not validation and hub placement.
export function requiresLayoutWorker(config:AuthoredDisplayConfig){
  let remaining=localPlacementBudget-config.layers.length-config.nodeDisplays.length-config.relationDisplays.length;
  if(remaining<0)return true;
  for(const line of config.relationDisplays)if((remaining-=line.branches.length)<0)return true;
  return false;
}

// A task boundary lets input and paint run before another independent stage.
// Never wait for an idle frame (background tabs can stop producing frames).
export function yieldCanvasTask(){
  const scheduler=(globalThis as {scheduler?:{postTask:(fn:()=>void)=>Promise<void>}}).scheduler;
  return scheduler?.postTask(()=>{})??new Promise<void>(done=>setTimeout(done,0));
}
