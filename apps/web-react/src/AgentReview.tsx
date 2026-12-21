import {useLayoutEffect,useRef,useState} from 'react';
import type {ChangeReview,ProjectService} from './project-service';
import './agent-review.css';

const labels:Record<string,string>={record:'记录',relation:'关系',source:'来源',view:'视图',schema:'类型',relationType:'关系类型'};
function Diff({change}:{change:ChangeReview['changes'][number]}){
  const {label,lines,before,after,kind}=change;
  const note=kind==='record'&&before?.mailuoNote!==after?.mailuoNote;
  return <article>
    <h3>{before?'修改':'新增'}{labels[kind]??'类型'}　{label}</h3>
    {lines.map((line,i)=><p key={i}>{line}</p>)}
    {note&&<div className="review-notes">
      <span>原笔记</span><span>新笔记</span>
      <pre>{String(before?.mailuoNote||'—')}</pre><pre>{String(after?.mailuoNote||'—')}</pre>
    </div>}
    <details><summary>详细变更</summary>
      {before&&<pre>改前　{JSON.stringify(before,null,2)}</pre>}
      <pre>改后　{JSON.stringify(after,null,2)}</pre>
    </details>
  </article>;
}

export function AgentReview({id,service,blocked,accept,finish}:{
  id:string;service:ProjectService;blocked:boolean;accept:(review:ChangeReview)=>Promise<unknown>;finish:(message:string)=>void;
}){
  const ref=useRef<HTMLDialogElement>(null);
  const [open,setOpen]=useState(false),[review,setReview]=useState<ChangeReview>();
  const [pending,setPending]=useState(false),[error,setError]=useState('');
  useLayoutEffect(()=>{
    if(!open)return;
    const dialog=ref.current!;dialog.showModal();
    let active=true;
    service.inspectReview(id).then(value=>{if(active)setReview(value);},e=>{if(active)setError(String(e));});
    return ()=>{active=false;dialog.close();};
  },[open,id,service]);
  async function decide(apply:boolean){
    if(!review||pending||apply&&blocked)return;
    setPending(true);
    try{
      if(apply)await accept(review);
      else await service.declineReview(id);
      finish(apply?'已接受整批修改，可撤销':'已拒绝提案');
    }catch(e){setError(e instanceof Error?e.message:String(e));setPending(false);}
  }
  return <div className="review-slot">
    <button type="button" onClick={()=>{setReview(undefined);setError('');setOpen(true);}}>审阅 Agent 提案</button>
    {open&&<dialog className="agent-review" ref={ref} aria-labelledby="agent-title"
      onCancel={e=>{e.preventDefault();if(!pending)setOpen(false);}}>
      <h2 id="agent-title">{review?.title??'审阅 Agent 提案'}</h2>
      <section>{review?.changes.map((change,index)=><Diff key={index} change={change}/>)}</section>
      {error?<p role="alert">{error}</p>:blocked&&<p role="status">请先完成当前编辑。</p>}
      <footer>
        <button type="button" disabled={pending} onClick={()=>setOpen(false)}>稍后</button>
        <button type="button" disabled={!review||pending} onClick={()=>void decide(false)}>拒绝</button>
        <button type="button" className="primary" disabled={!review||pending||blocked||!!error} onClick={()=>void decide(true)}>接受全部修改</button>
      </footer>
    </dialog>}
  </div>;
}
