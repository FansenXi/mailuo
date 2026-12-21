import {useEffect,useRef,useState} from 'react';
import type {AuthoredDisplayConfig,ViewDefinition} from '../../../packages/core-model/src/index.js';
import {AUTHORED_DISPLAY_KEY,type CanvasSelectionItem} from '../../../packages/view-engine/src/index.js';
import {readRecordSeparation} from '../../../packages/workspace-commands/src/record-separation.js';
import {sameValue} from '../../../packages/workspace-commands/src/value-equality.js';
import {materializeWorkspace,readExchange,type Workspace} from './workspace';
import {layerHistoryNotice} from './AuthoringLayerListState';
import {ProjectEditOutcomeError,type ProjectService} from './project-service';
import {captureRecovery,type DraftContext,type EditRequest,type Publication,type Recovery} from './edit-request';
import type {LiveInputCoordinator} from './live-input-coordinator';

interface Comparison {
  items:CanvasSelectionItem[];
  current:()=>boolean;
  update:(separated:boolean)=>void;
}

interface HistoryHost {
  service:ProjectService;
  inputs:LiveInputCoordinator;
  workspace:Workspace|null;
  latest:()=>Workspace|null;
  install:(workspace:Workspace)=>void;
  key:string;
  session:()=>string;
  readOnly:boolean;
  drafts:()=>DraftContext;
  comparison:(current:Workspace)=>Comparison|undefined;
  confirm:(notice:string)=>void;
}

export function sessionKey(key:string,id?:string){return JSON.stringify([key,id]);}
type PublishedPack=Awaited<ReturnType<typeof materializeWorkspace>>;

export function separationAfterRestore(before:PublishedPack,after:PublishedPack,items:CanvasSelectionItem[]){
  const {mailuoRecordSeparation:_,...oldContent}=before as PublishedPack&{mailuoRecordSeparation?:unknown};
  const {mailuoRecordSeparation,...newContent}=after as PublishedPack&{mailuoRecordSeparation?:unknown};
  if(items.length!==2||!sameValue(oldContent,newContent))return;
  const pairs=readRecordSeparation(mailuoRecordSeparation,new Set(after.records.map(record=>record.id)))??[];
  return pairs.some(pair=>items.every(item=>pair.includes(item.recordId)));
}

export function useWorkspaceHistory(host:HistoryHost){
  const {service,workspace,key,readOnly,inputs}=host;
  const [historyState,setState]=useState<Pick<Publication['state'],'key'|'canUndo'|'canRedo'>>();
  const [historyError,setError]=useState('');
  const [retry,setHistoryRetry]=useState(0);
  const [historyOutcome,setHistoryOutcome]=useState<{session:string;message:string;writerId?:string}>();
  const writingWorkspace=useRef(false);
  const historyRestores=useRef(new WeakSet<Workspace>());
  const recovery=useRef<Recovery>({});

  const format=readExchange(workspace?.exchangeState)?.formatVersion;
  useEffect(()=>{
    setState(undefined);
    if(!workspace||readOnly)return;
    const session=host.session();
    let active=true;
    setError('');
    void service.activateHistory().then(state=>{
      if(active&&session===host.session())setState({key,canUndo:state.canUndo,canRedo:state.canRedo});
    }).catch(error=>{
      if(active&&session===host.session())setError(`无法准备操作历史：${error instanceof Error?error.message:String(error)}`);
    });
    return ()=>{active=false;};
  },[key,workspace?.id,format,readOnly,retry,service]);

  function publish({workspace,state:{key,canUndo,canRedo}}:Publication){
    host.install(workspace);
    setState({key,canUndo,canRedo});
  }
  function resetOutcome(pending?:{session:string;message:string}){
    recovery.current={};
    setHistoryOutcome(pending);
  }

  async function submitEdit(current:Workspace,request:EditRequest){
    const session=host.session();
    if(!request.input){
      await inputs.idle();
      if(inputs.hasUnprocessed(session))throw Error('请先核对并处理已接受的输入。');
    }
    if(readOnly)throw Error('当前工作区不能使用统一操作历史');
    if(writingWorkspace.current)throw Error('请等待当前工作区操作完成');
    if(current!==host.latest()||session!==host.session())throw Error('工作区已变化，请保留输入并重新操作');
    const {action,origin,canCommit}=request;
    const restore=action?.kind==='undo'||action?.kind==='redo'?action.kind:undefined;
    const comparison=restore?host.comparison(current):undefined;
    const recover=captureRecovery(current,session,request,host.drafts());
    writingWorkspace.current=true;
    try{
      const before=comparison?await materializeWorkspace(current):undefined;
      if(current!==host.latest()||session!==host.session()||canCommit&&!canCommit())
        throw Error('项目或输入已变化，草稿仍然保留，请重新操作。');
      const result=request.commit?await request.commit():await service.edit(request.action,canCommit);
      if(session!==host.session())throw Error('项目会话已变化');
      if(restore){
        historyRestores.current.add(result.workspace);
        const next=result.workspace.view;
        const layers=(view:ViewDefinition)=>(view[AUTHORED_DISPLAY_KEY] as Partial<AuthoredDisplayConfig>|undefined)?.layers;
        host.confirm(layerHistoryNotice(restore,current.view.id===next.id?layers(current.view):undefined,layers(next)));
      }
      publish(result);
      if(comparison&&before){
        // Only a separation-only change can rebase an existing comparison.
        // A failed comparison must not turn an acknowledged write into a retry.
        try{
          const after=await materializeWorkspace(result.workspace);
          if(host.latest()===result.workspace&&session===host.session()&&comparison.current()){
            const separated=separationAfterRestore(before,after,comparison.items);
            if(separated!==undefined)comparison.update(separated);
          }
        }catch{/* Keep the stale preview guard. */}
      }
      return result.workspace;
    }catch(error){
      if(error instanceof ProjectEditOutcomeError&&session===host.session()){
        if(error.originating)recovery.current=recover();
        setHistoryOutcome(previous=>!error.originating&&previous?.session===session?previous:
          {session,message:error.message,writerId:origin?.kind==='writer'?origin.id:undefined});
      }
      throw error;
    }finally{writingWorkspace.current=false;}
  }
  return {historyState,historyError,setHistoryRetry,historyOutcome,setHistoryOutcome,historyRestores,
    recovery,resetOutcome,writingWorkspace,publish,submitEdit};
}
