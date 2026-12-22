import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import type {RelationEntity} from '../../../packages/core-model/src/index.js';
import {createEditActivity} from './edit-activity';
import {createDragQueue} from './spatial/drag-queue.js';
import type {Workspace} from './workspace';

export type CanvasLinkPending={session:string;viewId:string;generation:number;sourceDisplayId:string;targetDisplayId:string;sourceRecordId:string;targetRecordId:string;layerId:string;baseline:unknown};
export type RelationChoiceState={workspace:Workspace;baseline:unknown;key:string;layerId:string;activeLayerId?:string;draftRevision:number;generation:number;candidates:RelationEntity[];
  canvas?:{sourceDisplayId:string;targetDisplayId:string};form?:{draft:RelationEntity;defaultType:boolean};
  selected:string;bindings:Record<string,string>;error?:string;outcome?:'committed'|'unknown'};

type Tool='select'|'move'|'create'|'link';
interface ToolHost {
  writing:{readonly current:boolean};
  creating:boolean;
  editingSemantic:boolean;
  clearSelection:()=>void;
  notice:(text:string,kind?:'confirmation')=>void;
}

function useActivity(){
  const [activity]=useState(createEditActivity);
  const busy=useSyncExternalStore(activity.subscribe,activity.pending);
  return [activity,busy] as const;
}

/** One active pointer tool. Dialogs temporarily own Escape, and a late
 * response cannot release a newer request after the author switched tools. */
export function useCanvasTools(host:ToolHost){
  const [tool,selectTool]=useState<Tool>('select');
  const [dragQueue]=useState(createDragQueue);
  const [referenceActivity,relationChoiceBusy]=useActivity();
  const [typeActivity,canvasTypeBusy]=useActivity();
  const [targetActivity,canvasTargetChecking]=useActivity();
  const [relationChoice,setRelationChoice]=useState<RelationChoiceState>();
  const relationChoiceGeneration=useRef(0);
  const [canvasLinkStart,setCanvasLinkStart]=useState<{session:string;viewId:string;recordId:string;nodeDisplayId:string;name:string}>();
  const canvasLinkStartRef=useRef(canvasLinkStart);canvasLinkStartRef.current=canvasLinkStart;
  const [canvasLinkRetry,setCanvasLinkRetry]=useState<{session:string;viewId:string;sourceDisplayId:string;targetDisplayId:string;sourceRecordId:string;targetRecordId:string;error:string}>();
  const [canvasLinkReveal,setCanvasLinkReveal]=useState<{viewScope:string;layerId:string;nodeDisplayId:string}>();
  const [canvasTypeChoice,setCanvasTypeChoice]=useState<{pending:CanvasLinkPending;selection:{kind:'type';id:string}|{kind:'new'}|null;error?:string;outcome?:'committed'|'unknown'}>();
  const [canvasCommitPending,setCanvasCommitPending]=useState(false);
  const [canvasLinkCompletion,setCanvasLinkCompletion]=useState<CanvasLinkPending>();
  const canvasTypeLocked=canvasTypeBusy||!!canvasTypeChoice;
  function leaveTool(owner:Tool){selectTool(current=>current===owner?'select':current);}
  function invalidateRelationChoice(){
    relationChoiceGeneration.current++;
    setRelationChoice(undefined);
  }
  function recoverCanvasLink(keepPending:boolean){
    invalidateRelationChoice();
    setCanvasTypeChoice(undefined);
    if(keepPending)return;
    setCanvasLinkCompletion(undefined);
    setCanvasLinkStart(undefined);
    setCanvasLinkRetry(undefined);
    setCanvasLinkReveal(undefined);
  }
  function cancelPendingCanvasLink(){
    invalidateRelationChoice();
    typeActivity.cancel();targetActivity.cancel();
    setCanvasTypeChoice(undefined);setCanvasLinkRetry(undefined);setCanvasLinkReveal(undefined);
    setCanvasLinkStart(undefined);
  }
  function resetTools(){
    cancelPendingCanvasLink();
    dragQueue.cancel();
    selectTool('select');
  }
  function resetCanvasLink(exit:boolean){
    if(host.writing.current||referenceActivity.pending())return;
    cancelPendingCanvasLink();
    if(exit){
      leaveTool('link');setCanvasLinkCompletion(undefined);
      host.notice('已退出连线');
    }else{
      host.clearSelection();host.notice('');
    }
  }
  function exitCanvasCreation(){
    leaveTool('create');
    host.notice('已退出画布建点','confirmation');
  }

  const latest=useRef(host);
  latest.current=host;
  const dialog=canvasTypeLocked?'type':relationChoice&&!host.editingSemantic?'relation':undefined;
  useEffect(()=>{
    if(!dialog&&tool==='select')return;
    const cancel=(event:KeyboardEvent)=>{
      if(event.key!=='Escape'||event.isComposing||event.defaultPrevented)return;
      if(dialog){
        event.preventDefault();event.stopImmediatePropagation();
        if(dialog==='type'){
          if(typeActivity.pending())return;
          setCanvasTypeChoice(undefined);setCanvasLinkReveal(undefined);
          latest.current.notice('已取消类型选择，可继续选择终点。');
        }else{
          if(referenceActivity.pending())return;
          invalidateRelationChoice();
          if(relationChoice?.canvas){setCanvasLinkReveal(undefined);latest.current.notice('已取消关系选择，可继续选择终点。');}
        }
        return;
      }
      if(tool==='move'&&!dragQueue.active){
        leaveTool('move');latest.current.notice('已退出移动工具');
      }else if(tool==='create'&&!latest.current.creating)exitCanvasCreation();
      else if(tool==='link'&&!(event.target instanceof HTMLElement&&event.target.closest('input,textarea,select,[contenteditable="true"]')))
        resetCanvasLink(true);
    };
    window.addEventListener('keydown',cancel,!!dialog);
    return ()=>window.removeEventListener('keydown',cancel,!!dialog);
  },[tool,dialog,relationChoice,referenceActivity,typeActivity,dragQueue]);

  return {
    canvasLinkMode:tool==='link',canvasMoveMode:tool==='move',canvasCreateMode:tool==='create',
    selectTool,leaveTool,resetTools,dragQueue,canvasLinkStart,canvasLinkStartRef,setCanvasLinkStart,
    canvasLinkRetry,setCanvasLinkRetry,canvasLinkReveal,setCanvasLinkReveal,canvasTypeChoice,setCanvasTypeChoice,
    canvasTypeBusy,canvasTypeLocked,canvasCommitPending,setCanvasCommitPending,canvasTargetChecking,
    canvasLinkCompletion,setCanvasLinkCompletion,relationChoice,setRelationChoice,relationChoiceGeneration,
    relationChoiceBusy,referenceActivity,typeActivity,targetActivity,invalidateRelationChoice, recoverCanvasLink,resetCanvasLink,exitCanvasCreation,
  };
}
