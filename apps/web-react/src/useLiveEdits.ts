import {useRef,useState} from 'react';
import {EntityInputChannel,PositionInputChannel,LiveInputCoordinator,type LiveInputReceipt} from './live-input-coordinator';

// One frame at most for a burst of keystrokes. Hidden tabs can suspend
// animation frames, so navigation must also have a timer-backed flush.
function nextInputFrame(){
  return new Promise<void>(resolve=>{
    if(document.hidden){resolve();return;}
    // A promise resolved directly in rAF would run the projection in a
    // microtask before the new text reaches the screen.
    const frame=requestAnimationFrame(()=>{clearTimeout(timer);setTimeout(resolve,0);});
    const timer=setTimeout(()=>{cancelAnimationFrame(frame);resolve();},32);
  });
}

function createChannels(){
  const liveInputs=new LiveInputCoordinator(nextInputFrame);
  return {
    liveInputs,
    invalidSearchBatchValues:new EntityInputChannel(liveInputs,'batch-field'),
    batchPositionDrafts:new EntityInputChannel(liveInputs,'batch-position'),
    pinInputs:new EntityInputChannel(liveInputs,'context-pin'),
    invalidRecordValues:new EntityInputChannel(liveInputs,'record'),
    invalidRelationValues:new EntityInputChannel(liveInputs,'relation'),
    invalidSourceValues:new EntityInputChannel(liveInputs,'source'),
    invalidLayerNames:new EntityInputChannel(liveInputs,'layer'),
    contextInputs:new EntityInputChannel(liveInputs,'context'),
    canvasInputs:new EntityInputChannel(liveInputs,'canvas'),
    invalidPositionValues:new PositionInputChannel(liveInputs),
  };
}

type InputTask={
  input?:LiveInputReceipt;
  execute:()=>Promise<void>;
  report:(error:unknown)=>void;
  latest?:boolean;
  finished?:()=>void;
};

/** One input coordinator per mounted workspace. The queue tail can be awaited
 * by navigation even on failure. Callers awaiting the edit itself see rejection. */
export function useLiveEdits(){
  const [channels]=useState(createChannels);
  const {liveInputs}=channels;
  const [livePending,setBusy]=useState(false);
  const [liveInputRevision,setRevision]=useState(0);
  const livePendingRef=useRef(0),liveFailures=useRef(0);
  const liveQueue=useRef<Promise<void>>(Promise.resolve());

  function track(start:()=>Promise<void>,report:(error:unknown)=>void,finished?:()=>void){
    if(livePendingRef.current++===0)setBusy(true);
    let pending:Promise<void>;
    try{pending=start();}catch(error){pending=Promise.reject(error);}
    liveQueue.current=pending.catch(report).finally(()=>{
      if(--livePendingRef.current===0)setBusy(false);
      finished?.();
    });
    return pending;
  }

  function scheduleInput({input,execute,latest,report,finished}:InputTask){
    return track(()=>!input?execute():latest?liveInputs.scheduleLatest(input,execute,report):
      liveInputs.schedule(input,execute,report),report,finished);
  }
  function scheduleField(input:LiveInputReceipt,latest:boolean,execute:()=>Promise<void>,report:InputTask['report']){
    // Register the receipt before reading the workspace. Previous publications
    // install their result synchronously, even before React paints.
    return scheduleInput({input,latest,report,execute:()=>Promise.resolve().then(execute)});
  }
  return {...channels,livePending,livePendingRef,liveQueue,liveFailures,liveInputRevision,
    refreshLiveInputs:()=>setRevision(value=>value+1),
    trackPublication:(pending:Promise<void>)=>track(()=>pending,()=>{}),
    trackResume:()=>track(()=>liveInputs.idle(),()=>{}),
    scheduleInput,scheduleField};
}
