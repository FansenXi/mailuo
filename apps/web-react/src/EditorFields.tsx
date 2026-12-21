import {useRef} from 'react';
import type {FieldDefinition} from '../../../packages/core-model/src/index.js';
import {ReferenceSelect,type ReferenceOption} from './ReferenceSelect';
import {isSubmitEnter} from './keyboard-submit';

export function parseFieldValue(field:FieldDefinition,raw:string):unknown{
  if(raw.trim()==='')return field.required?'':undefined;
  switch(field.dataType){
    case 'number':{const n=Number(raw);if(!Number.isFinite(n))throw Error(`${field.id} 必须为数字`);return n;}
    case 'boolean':return raw==='true';
    case 'source-reference-list':case 'array':case 'object':case 'quantity':case 'date-range':return JSON.parse(raw);
    default:return raw;
  }
}
export function fieldText(value:unknown):string{
  if(value===undefined||value===null)return '';
  return typeof value==='string'?value:JSON.stringify(value)??'';
}
export function applyFieldDraft(definitions:FieldDefinition[],draft:Record<string,string>,original:Record<string,unknown>={}){
  const fields={...original};
  for(const field of definitions){
    const raw=Object.hasOwn(draft,field.id)?draft[field.id]:undefined;
    if(raw===undefined||raw===fieldText(Object.hasOwn(original,field.id)?original[field.id]:undefined))continue;
    const value=parseFieldValue(field,raw);
    if(value===undefined)delete fields[field.id];
    else fields[field.id]=value;
  }
  return fields;
}
export function FieldInput({field,value,onChange,references,idPrefix,onFocus,onBlur,onCompositionStart,onCompositionEnd,live,mixed,batch}:{field:FieldDefinition;value:string;onChange:(value:string)=>void;live?:boolean;mixed?:boolean;batch?:boolean;
  idPrefix?:string;references?:readonly ReferenceOption[];onFocus?:()=>void;onBlur?:()=>void;onCompositionStart?:()=>void;onCompositionEnd?:(value:string)=>void}){
  const id=`${idPrefix??""}field-${field.id}`;
  const composing=useRef(false);
  if(field.dataType==='source-reference-list'){
    let selected:unknown;
    try{selected=value.trim()?JSON.parse(value):[];}catch{selected=undefined;}
    if(!Array.isArray(selected)||selected.some(item=>typeof item!=='string'||!item.trim()))
      return <div className="field"><span>{field.label??field.id}</span><p role="alert">来源列表格式无效，请先清空后重新选择。</p>
        <button type="button" onClick={()=>onChange('[]')}>清空无效列表</button></div>;
    const ids=selected as string[],options=references??[];
    return <fieldset className="field"><legend>{field.label??field.id}{field.required?' *':''}</legend>
      <ol>{ids.map((sourceId,index)=><li key={`${index}:${sourceId}`}>
        {options.find(option=>option.id===sourceId)?.label??`找不到来源：${sourceId}`}{' '}
        <button type="button" aria-label={`移除${field.label??field.id}第 ${index+1} 个来源`} onClick={()=>onChange(JSON.stringify(ids.filter((_,i)=>i!==index)))}>移除</button>
      </li>)}</ol>
      <ReferenceSelect id={id} label={`添加${field.label??field.id}`} value="" options={options} placeholder="选择来源" onChange={sourceId=>{if(sourceId)onChange(JSON.stringify([...ids,sourceId]));}}/>
    </fieldset>;
  }
  if(references)return <ReferenceSelect id={id} label={`${field.label??field.id}${field.required?' *':''}`} value={value} options={references} placeholder={mixed?'多个值':'未选择'} onChange={onChange}/>;
  return <label className="field" htmlFor={id}><span>{field.label??field.id}{field.required?' *':''}</span>
    {field.dataType==='boolean'?<select id={id} value={value} onChange={e=>onChange(e.target.value)}><option value="">{mixed?'多个值':'未设置'}</option><option value="true">是</option><option value="false">否</option></select>
    :field.validation?.choices?<select id={id} value={value} onChange={e=>onChange(e.target.value)}><option value="">{mixed?'多个值':'未设置'}</option>{field.validation.choices.map(c=><option key={String(c)} value={String(c)}>{String(c)}</option>)}</select>
    :field.dataType==='text'?<textarea id={id} value={value} rows={3} placeholder={mixed?'多个值':undefined} onFocus={onFocus} onBlur={onBlur} onCompositionStart={()=>{composing.current=true;onCompositionStart?.();}} onCompositionEnd={e=>{composing.current=false;onCompositionEnd?.(e.currentTarget.value);}} onKeyDown={e=>{if(live&&isSubmitEnter(e,composing.current,true)){e.preventDefault();e.stopPropagation();}}} onChange={e=>onChange(e.target.value)}/>
    :<input id={id} type={field.dataType==='number'&&!batch?'number':'text'} inputMode={field.dataType==='number'&&batch?'decimal':undefined} value={value} onFocus={onFocus} onBlur={onBlur} onCompositionStart={onCompositionStart} onCompositionEnd={e=>onCompositionEnd?.(e.currentTarget.value)} onChange={e=>onChange(e.target.value)} placeholder={mixed?'多个值':['array','object','quantity','date-range'].includes(field.dataType)?'JSON 格式':''}/>}
  </label>;
}
