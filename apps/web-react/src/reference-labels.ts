import {finish,type Work} from '../../../packages/core-model/src/work-steps.js';

export interface ReferenceOption {id:string;label:string;context?:string;}

export function disambiguateOptions<T extends ReferenceOption>(list:readonly T[]):T[]{
  return finish(labelOptions(list));
}

// Preserve the order of the complete list. A contextual label may collide
// with an ordinary one, so count again before assigning occurrence numbers.
export function* labelOptions<T extends ReferenceOption>(list:readonly T[]):Work<T[]>{
  const counts=new Map<string,number>();
  function* count(rows:readonly T[]){
    for(let i=0;i<rows.length;i++){
      const {label}=rows[i]!;
      counts.set(label,(counts.get(label)??0)+1);
      if((i&1023)===1023)yield;
    }
  }
  yield* count(list);
  const result=list.slice();
  if(counts.size===list.length)return result;
  for(let i=0;i<list.length;i++){
    const item=list[i]!;
    if(counts.get(item.label)!>1&&item.context)result[i]={...item,label:`${item.label} · ${item.context}`};
    if((i&1023)===1023)yield;
  }
  counts.clear();
  yield* count(result);
  const positions=new Map<string,number>();
  for(let i=0;i<result.length;i++){
    const item=result[i]!;
    if(counts.get(item.label)!>1){
      const position=(positions.get(item.label)??0)+1;
      positions.set(item.label,position);
      result[i]={...item,label:`${item.label} · 同名第 ${position} 条`};
    }
    if((i&1023)===1023)yield;
  }
  return result;
}
