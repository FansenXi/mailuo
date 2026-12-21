import {useLayoutEffect,useMemo,useRef,useState} from 'react';
import {createReadingDocument,readingGroups,type ReadingInput} from '../../../../packages/projection-engine/src/reader';
import {readingHtml} from './document';
import './share.css';

function LayerCheck({name,count,total,toggle}:{name:string;count:number;total:number;toggle:(value:boolean)=>void}){
  return <label>
    <input type="checkbox" checked={count===total} ref={box=>{if(box)box.indeterminate=count!==0&&count<total;}}
      onChange={event=>toggle(event.target.checked)} aria-label={'分享图层「'+name+'」'}/>
    {name} <small>{count} / {total}</small>
  </label>;
}

function savePage(html:string,title:string){
  const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
  const link=document.createElement('a');
  link.download=(title.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').slice(0,90)||'脉络')+'.html';
  link.href=url;link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),30000);
}

export function ShareDialog({input,name,close,stale}:{input:ReadingInput;name:string;close:()=>void;stale:boolean}){
  const modal=useRef<HTMLDialogElement>(null);
  const groups=useMemo(()=>readingGroups(input),[input]);
  const [title,setTitle]=useState(name);
  const [selected,setSelected]=useState(()=>new Set(groups.flatMap(g=>g.layer.visible?g.nodes.map(n=>n.id):[])));
  const [notes,setNotes]=useState(false),[descriptions,setDescriptions]=useState(false),[relations,setRelations]=useState(true);
  const [preview,setPreview]=useState(''),[error,setError]=useState('');
  const [queries,setQueries]=useState<Record<string,string>>({});
  useLayoutEffect(()=>{
    const el=modal.current!;el.showModal();
    return ()=>el.close();
  },[]);
  function toggle(ids:string[],checked:boolean){
    const next=new Set(selected);
    for(const id of ids)if(checked)next.add(id);else next.delete(id);
    setSelected(next);setError('');
  }
  function build(){
    try{
      const data=createReadingDocument(input,{title,selected,notes,descriptions,relations});
      if(!data.layers.length)throw Error('请选择要分享的节点。');
      setPreview(readingHtml(data));
    }catch(e){setError(e instanceof Error?e.message:'无法生成阅读页');}
  }
  const total=groups.reduce((n,g)=>n+g.nodes.length,0);
  return <dialog ref={modal} aria-labelledby="share-heading" className={'share-page'+(preview?' preview':'')}
    onCancel={e=>{e.preventDefault();if(preview)setPreview('');else close();}}>
    <header><h2 id="share-heading">{preview?'阅读预览':'分享交互图'}</h2>
      <button type="button" aria-label="关闭分享" onClick={close}>×</button></header>
    {preview?<iframe title="离线阅读页" sandbox="allow-scripts" srcDoc={preview}/>:<>
      <label className="share-name">标题<input type="text" maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/></label>
      <div className="share-scope">
        <strong>公开节点　{selected.size} / {total}</strong>
        <button type="button" onClick={()=>toggle(groups.flatMap(g=>g.nodes.map(n=>n.id)),selected.size!==total)}>
          {selected.size===total?'清空选择':'全选'}</button>
      </div>
      <section aria-label="公开范围">
        {groups.map(({layer,nodes})=><div className="share-layer" key={layer.id}>
          <LayerCheck name={layer.name} count={nodes.filter(n=>selected.has(n.id)).length} total={nodes.length}
            toggle={checked=>toggle(nodes.map(n=>n.id),checked)}/>
          <details>
            <summary>选择节点</summary>
            {nodes.length>12&&<input type="search" aria-label={'在「'+layer.name+'」中查找'} placeholder="查找节点" value={queries[layer.id]??''} onChange={e=>setQueries({...queries,[layer.id]:e.target.value})}/>}
            {nodes.map(n=>{
              const label=input.recordName(n.entityId);
              return nodes.length>12&&queries[layer.id]&&!label.includes(queries[layer.id])?null:<label key={n.id}>
                <input type="checkbox" checked={selected.has(n.id)} onChange={e=>toggle([n.id],e.target.checked)}/>{label}
              </label>;
            })}
          </details>
        </div>)}
      </section>
      <div className="share-fields">
        <label><input type="checkbox" checked={relations} onChange={e=>setRelations(e.target.checked)}/>关系与角色</label>
        <label><input type="checkbox" checked={descriptions} onChange={e=>setDescriptions(e.target.checked)}/>记录说明</label>
        <label><input type="checkbox" checked={notes} onChange={e=>setNotes(e.target.checked)}/>笔记</label>
      </div>
    </>}
    {(stale||error)&&<p role="alert">{stale?'项目已变化，请关闭后重新选择。':error}</p>}
    <footer>
      {preview?<><button type="button" onClick={()=>setPreview('')}>修改范围</button>
        <button type="button" className="primary" disabled={stale} onClick={()=>savePage(preview,title)}>下载 HTML</button></>:
        <><span>单个 HTML 文件，浏览器可离线打开</span>
          <button type="button" className="primary" disabled={stale||!selected.size||!title.trim()} onClick={build}>预览分享</button></>}
    </footer>
  </dialog>;
}
