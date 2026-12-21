import {useRef,useState} from 'react';
import type {ProjectService} from './project-service';
import {projectTransferLabel,projectSaveAction} from './project-copy-state';

export function useProjectName(service:ProjectService,notice:(message:string)=>void){
  const [draft,edit]=useState<string>();
  const [busy,setBusy]=useState(false);
  const composing=useRef(false),saving=useRef(false);
  async function commit(){
    if(saving.current||composing.current||draft===undefined)return;
    const name=draft.trim();
    if(!name){notice('请输入项目名称');return;}
    saving.current=true;setBusy(true);
    try{await service.renameProject(name);edit(undefined);notice('');}
    catch(error){notice('项目名称未保存：'+(error instanceof Error?error.message:String(error)));}
    finally{saving.current=false;setBusy(false);}
  }
  return {draft,edit,busy,composing,commit,editing:draft!==undefined||busy};
}

export function ProjectTitle({editor,service,disabled,showStatus,unsaved,pending}:{
  editor:ReturnType<typeof useProjectName>;service:ProjectService;disabled:boolean;showStatus:boolean;unsaved:number;pending:boolean;
}){
  const {draft,edit,busy,composing,commit}=editor;
  const file=service.fileState(),name=file?.name??'未命名项目';
  const changed=busy||draft!==undefined&&draft.trim()!==file?.name;
  const status=unsaved?unsaved+' 个窗口未保存':
    pending||changed||service.hasUnconfirmedEdit()?'修改待确认':
    projectTransferLabel(service.requestedCopy(),file?.detached?'detached':!!file?.fileName,
      file?.issue,service.isDirty(),file?.visibilityOnly,projectSaveAction(file)==='write');
  return <div className="project-title">
    {draft!==undefined?<form onSubmit={event=>{event.preventDefault();void commit();}}>
      <input autoFocus aria-label="项目名称" maxLength={180} value={draft} disabled={busy}
        onChange={event=>edit(event.currentTarget.value)}
        onCompositionStart={()=>{composing.current=true;}} onCompositionEnd={()=>{composing.current=false;}}
        onBlur={()=>void commit()} onKeyDown={event=>{
          if(event.nativeEvent.isComposing||composing.current||event.nativeEvent.keyCode===229){
            if(event.key==='Enter')event.preventDefault();
            return;
          }
          if(event.key==='Escape'){event.preventDefault();edit(undefined);}
        }}/>
    </form>:<button type="button" title="修改项目名称" aria-label={'修改项目名称：'+name}
      disabled={!file||disabled} onClick={()=>edit(name)}>{name} <span aria-hidden="true">✎</span></button>}
    {showStatus&&<span className="project-unsaved-state" title={status}>{status}</span>}
  </div>;
}
