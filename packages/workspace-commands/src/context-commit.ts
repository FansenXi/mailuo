import {parseResearchContextDocuments,parseResearchContextVersion,type ResearchContextDocument,type ContextReferenceContext} from '../../context-engine/src/index.js';
import {sameValue as same} from './value-equality.js';

export interface PreparedContextCommit {contexts:ResearchContextDocument[];contextVersions:ResearchContextDocument[];}

/** Optional properties returned by context parsers may be undefined; JSON omits them. */
export const sameContext=(left:unknown,right:unknown)=>same(left,right,true);

export function documents(raw:unknown,where:string):ResearchContextDocument[]{
  if(!Array.isArray(raw))throw Error(`${where} must be an array`);
  for(const document of raw)parseResearchContextVersion(document);
  return structuredClone(raw) as ResearchContextDocument[];
}
const contextKey=(document:ResearchContextDocument)=>JSON.stringify([document.context.id,document.context.version]);

/** Preserve every archived entry in order and reject conflicting content for the same version. */
export function mergeContextSnapshots(before:ResearchContextDocument[],after:ResearchContextDocument[],archives:ResearchContextDocument[]):ResearchContextDocument[]{
  const beforeById=new Map<string,ResearchContextDocument>();
  for(const document of before){
    if(beforeById.has(document.context.id))throw Error(`duplicate context id ${document.context.id}`);
    beforeById.set(document.context.id,document);
  }
  const afterById=new Map<string,ResearchContextDocument>();
  for(const document of after){
    if(afterById.has(document.context.id))throw Error(`duplicate context id ${document.context.id}`);
    afterById.set(document.context.id,document);
  }
  const versions=new Map<string,ResearchContextDocument>();
  function remember(document:ResearchContextDocument):boolean{
    const key=contextKey(document),existing=versions.get(key);
    if(existing&&!sameContext(existing,document))throw Error(`conflicting context version ${document.context.id}@${document.context.version}`);
    if(existing)return false;
    versions.set(key,document);return true;
  }
  for(const document of archives)remember(document);
  // Check all active identities too, including unchanged documents.
  for(const document of before)remember(document);
  for(const document of after)remember(document);
  const affected=new Set([...beforeById.keys(),...afterById.keys()].filter(id=>!sameContext(beforeById.get(id),afterById.get(id))));
  const result=structuredClone(archives);
  const stored=new Set(archives.map(contextKey));
  for(const document of [...before,...after]){
    const key=contextKey(document);
    if(affected.has(document.context.id)&&!stored.has(key)){
      result.push(structuredClone(document));stored.add(key);
    }
  }
  return result;
}

/** Validate a GUI's proposed full document set without changing its undo/redo state. */
export function prepareContextCommit(proposed:unknown,current:unknown,archived:unknown,refs:ContextReferenceContext):PreparedContextCommit{
  const next=documents(proposed,'proposed contexts');
  const previous=documents(current,'current contexts');
  const versions=documents(archived,'context versions');
  parseResearchContextDocuments(next,refs);
  return {contexts:next,contextVersions:mergeContextSnapshots(previous,next,versions)};
}
