import type {OutlineItem} from './outline-parser';
import type {TopicOutline} from '../../../packages/workspace-commands/src/topic-outline.js';

export type MatchMode='new'|'reuse';
export type Candidate={id:string;label:string};
export type OutlineRow=OutlineItem&{target?:string|number};
export type OutlineMatches=ReadonlyMap<string,readonly Candidate[]>;

// Names are suggestions, never identities. A repeated new name can refer to
// its first occurrence. Multiple existing names always need an explicit ID.
export function matchOutline(items:OutlineItem[],existing:OutlineMatches){
  const first=new Map<string,number>();
  return items.map(({name},index)=>{
    const candidates=existing.get(name);
    if(candidates?.length)return candidates;
    const at=first.get(name);
    if(at===undefined){first.set(name,index);return [];}
    return [{id:at,label:'大纲第 '+(at+1)+' 项'}];
  });
}

export function prepareOutline(rows:OutlineRow[],seed:string){
  const width=String(rows.length-1).length;
  const result:TopicOutline['items']=[];
  rows.forEach(({target,...item},index)=>{
    const suffix=seed+':'+String(index).padStart(width,'0');
    const recordId=target===undefined?'user:'+suffix:typeof target==='number'?result[target]!.recordId:target;
    result.push({...item,recordId,nodeId:'node-display:'+suffix,...(target===undefined?{}:{reuse:true as const})});
  });
  return result;
}

const key=(id:string)=>'mailuo:outline-match:v1:'+id;
export function projectDefault(id?:string):MatchMode|undefined{
  if(!id)return;
  try{
    const mode=localStorage.getItem(key(id));
    if(mode==='new'||mode==='reuse')return mode;
  }catch{/* Without local storage, ask again. */}
}
export function saveDefault(id:string,mode?:MatchMode){
  try{
    if(mode)localStorage.setItem(key(id),mode);
    else localStorage.removeItem(key(id));
    return true;
  }catch{return false;}
}
