import {useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {FormEvent} from 'react';
import {useEditOwner} from './EditButton';
import type {EditActivity} from './edit-activity';
import {parseOutline} from './outline-parser';
import {matchOutline,projectDefault,type MatchMode,type OutlineMatches,type OutlineRow} from './outline-reuse';
import './outline-dialog.css';

export function OutlineDialog({control,activity,targetName,existingNames,projectId,stale,blocked,error,recovery,cancel,recover,submit,clearError,returnFocus,focusCanvas}:{
  control:object;activity:EditActivity;targetName?:string;stale:boolean;blocked:boolean;error:string;
  returnFocus:React.MutableRefObject<boolean>;focusCanvas:()=>void;
  existingNames:OutlineMatches;projectId?:string;
  recovery?:{busy:boolean;message:string};cancel:()=>void;recover:()=>void;
  submit:(items:OutlineRow[],policy?:{mode?:MatchMode})=>void;clearError:()=>void;
}){
  const ref=useRef<HTMLDialogElement>(null);
  const [draft,setDraft]=useState('');
  const [composing,setComposing]=useState(false);
  const parsed=useMemo(()=>parseOutline(draft),[draft]);
  const [saved]=useState(()=>projectDefault(projectId));
  const [mode,setMode]=useState<MatchMode>(saved??'new');
  const [remember,setRemember]=useState(!!saved);
  const [expanded,setExpanded]=useState(!saved);
  const [choices,setChoices]=useState<Record<number,string>>({});
  const matches=useMemo(()=>matchOutline(parsed.items,existingNames),[parsed,existingNames]);
  const matched=matches.filter(list=>list.length).length;
  const selection=(index:number)=>choices[index]??(mode==='new'?'new':matches[index].length===1?'0':'');
  const unresolved=matches.some((list,index)=>list.length>1&&!selection(index));
  const rows=parsed.items.map((item,index)=>{
    const chosen=selection(index);
    const target=chosen&&chosen!=='new'?matches[index][Number(chosen)]?.id:undefined;
    return {...item,target};
  });
  const reused=rows.filter(row=>row.target!==undefined).length;
  const owner=useEditOwner(activity),busy=!!owner,saving=owner?.control===control;
  const alert=stale?'原位置已变化，请保留内容并返回画布重新选择。':error||recovery?.message||parsed.error;
  useLayoutEffect(()=>{
    const el=ref.current!;
    returnFocus.current=false;
    el.showModal();el.querySelector<HTMLTextAreaElement>('textarea')?.focus();
    return ()=>{const owned=el.contains(document.activeElement);el.close();if(owned&&returnFocus.current)focusCanvas();};
  },[]);
  function confirm(event:FormEvent){
    event.preventDefault();
    if(busy||composing||stale)return;
    if(recovery||parsed.items.length&&!parsed.error){
      ref.current?.querySelector<HTMLTextAreaElement>('textarea')?.focus();
      if(recovery)recover();
      else if(!unresolved)submit(rows,matched&&projectId?{mode:remember?mode:undefined}:undefined);
    }
  }
  return <dialog ref={ref} className="topic-dialog outline-dialog" role="dialog" aria-labelledby="outline-heading"
    onCancel={event=>{event.preventDefault();if(!busy)cancel();}}>
    <form onSubmit={confirm}>
      <h2 id="outline-heading">添加大纲</h2>
      {targetName&&<strong>添加到「{targetName}」下</strong>}
      <div className="outline-body">
        <div className="outline-input">
          <textarea aria-label="大纲内容" value={draft}
            placeholder={'- 主题一\n  - 子主题\n- 主题二'} readOnly={busy||stale||!!recovery}
            onCompositionStart={()=>setComposing(true)} onCompositionEnd={()=>setComposing(false)}
            onChange={event=>{setDraft(event.target.value);setChoices({});if(error)clearError();}}/>
          {!!matched&&(expanded||unresolved?<fieldset disabled={busy||stale||!!recovery} className="outline-policy">
            <legend>{matched} 项同名</legend>
            {(['new','reuse'] as const).map(value=><label key={value}>
              <input type="radio" name="outline-policy" checked={mode===value} onChange={()=>{setMode(value);setChoices({});}}/>
              {value==='new'?'分别新建':'复用记录'}
            </label>)}
            {projectId&&<label><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>此项目不再提示</label>}
          </fieldset>:<button type="button" className="outline-default" disabled={busy||stale||!!recovery}
            onClick={()=>setExpanded(true)}>同名默认{mode==='new'?'新建':'复用'} · 更改</button>)}
        </div>
        <section className="outline-result" aria-label="大纲预览">
          {!parsed.error&&<p>共 {parsed.items.length} 个主题</p>}
          {!!matched&&<p role="status">{unresolved?'同名记录有多条，请选择具体记录':('新建 '+(rows.length-reused)+' 条 · 复用 '+reused+' 处')}</p>}
          {!parsed.error&&<ol>{parsed.items.map((item,index)=><li key={index}
            aria-label={`第 ${item.depth+1} 级：${item.name}`} style={{paddingInlineStart:`${item.depth*18}px`}}>
            <span aria-hidden="true">·</span>{item.name}
            {!!matches[index].length&&(expanded||unresolved)&&<select aria-label={'第 '+(index+1)+' 项「'+item.name+'」同名处理'}
              disabled={busy||stale||!!recovery} value={selection(index)}
              onChange={e=>setChoices({...choices,[index]:e.target.value})}>
              <option value="new">新建</option>
              {matches[index].length>1&&<option value="" disabled>选择记录</option>}
              {matches[index].map(({label,id},i)=><option key={i} value={String(i)}>
                复用{typeof id==='number'||matches[index].length>1?' · '+label:''}
              </option>)}
            </select>}
          </li>)}</ol>}
        </section>
      </div>
      {alert&&<p role="alert">{alert}</p>}
      <footer><button type="button" disabled={busy} onClick={cancel}>{recovery||stale?'关闭':'取消'}</button>
        {!stale&&<button className="primary" type="submit" disabled={busy||composing||(recovery?recovery.busy:blocked||unresolved||!parsed.items.length||!!parsed.error)}
          aria-busy={saving||undefined} data-edit-pending={saving||undefined}>
          {recovery?(saving?'正在核对…':'重新读取项目'):saving?'正在保存…':'添加'}</button>}</footer>
    </form>
  </dialog>;
}
