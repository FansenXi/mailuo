import {useEffect,useRef,useState} from 'react';
import {readAuthoredDisplay} from '../../../packages/view-engine/src/index.js';
import type {ProjectPositionOffsetPreview} from './project-service';
import type {Workspace} from './workspace';
import {outsideChildren} from './topic-impact';
import {useCanvasDialogFocus} from './useCanvasDialogFocus';

export function useLayoutConfirmation(){
  const [manualLayoutPrompt,setManualLayoutPrompt]=useState<{layers:string[];auto:boolean;movement?:{count:number;children:number}}>();
  const manualLayoutPromptRef=useRef<{resolve:(confirmed:boolean)=>void}|undefined>(undefined);
  function confirmPositionChange(plan:ProjectPositionOffsetPreview,current:Workspace){
    if(!plan.requiresConfirmation.length)return Promise.resolve(true);
    const config=readAuthoredDisplay(current.view);
    const moving=new Set(plan.intent.items.map(item=>item.node.id));
    const children=config?outsideChildren(config,moving).length:0;
    return confirmManualLayout(plan.requiresConfirmation,false,undefined,{count:moving.size,children});
  }
  function confirmManualLayout(layers:{id:string;name:string}[],auto=false,signal?:AbortSignal,
    movement?:{count:number;children:number}):Promise<boolean>{
    if(!layers.length)return Promise.resolve(true);
    if(manualLayoutPromptRef.current)return Promise.reject(Error('请先处理当前图层排布确认'));
    return new Promise(resolve=>{
      signal?.addEventListener('abort',()=>{
        if(manualLayoutPromptRef.current?.resolve===resolve)finishManualLayoutPrompt(false);
      },{once:true});
      manualLayoutPromptRef.current={resolve};setManualLayoutPrompt({layers:layers.map(layer=>layer.name),auto,movement});
    });
  }
  function finishManualLayoutPrompt(confirmed:boolean){const pending=manualLayoutPromptRef.current;manualLayoutPromptRef.current=undefined;setManualLayoutPrompt(undefined);pending?.resolve(confirmed);}
  useEffect(()=>()=>{manualLayoutPromptRef.current?.resolve(false);manualLayoutPromptRef.current=undefined;},[]);
  const layoutConfirmation=useCanvasDialogFocus(!!manualLayoutPrompt);
  const layoutDialog=manualLayoutPrompt&&<section ref={layoutConfirmation} tabIndex={-1} className="project-file-confirm" role="dialog" aria-modal="true" aria-label={manualLayoutPrompt.auto?'启用自动排布':'切换为手动排布'} onKeyDown={event=>{if(event.key==='Escape'){event.stopPropagation();finishManualLayoutPrompt(false);}}}>
      <p>{manualLayoutPrompt.auto?'启用自动排布会删除本图层的作者坐标。':'移动节点后，本图层将转为手动排布。'}</p>
      {!!manualLayoutPrompt.movement?.children&&<p>移动 {manualLayoutPrompt.movement.count} 个节点，{manualLayoutPrompt.movement.children} 个子主题留在原位。</p>}
      <p>{manualLayoutPrompt.layers.join('、')}</p>
      <button type="button" onClick={()=>finishManualLayoutPrompt(false)}>取消</button>
      <button type="button" onClick={()=>finishManualLayoutPrompt(true)}>{manualLayoutPrompt.auto?'启用自动排布':'移动并转为手动排布'}</button>
    </section>;
  return {confirmPositionChange,confirmManualLayout,layoutDialog};
}
