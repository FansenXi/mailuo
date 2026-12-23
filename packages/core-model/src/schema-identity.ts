import type {DomainSchema} from './index.js';
import {hasFrozenJsonProof} from './json-data.js';

// Registry order matters. A later version with an existing ID replaces
// its definition, even when every earlier item still has the same identity.
// Callers validate the new schema independently before using its types.
function retained(before:readonly {id:string}[],after:readonly {id:string}[]){
  if(before===after)return true;
  if(!Array.isArray(before)||!Array.isArray(after)||before.length>after.length||
     !before.every((type,i)=>after[i]===type))return false;
  const existing=new Set(before.map(type=>type.id));
  for(let i=before.length;i<after.length;i++)if(existing.has(after[i]!.id))return false;
  return true;
}

export function preservesTypeDefinitions(before:DomainSchema,after:DomainSchema){
  return hasFrozenJsonProof(before)&&hasFrozenJsonProof(after)&&
    retained(before.recordTypes,after.recordTypes)&&retained(before.relationTypes,after.relationTypes);
}
