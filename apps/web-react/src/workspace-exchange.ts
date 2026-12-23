import type {Workspace} from './workspace.js';
import type {PortablePackV3} from '../../../packages/package-io/src/index.js';
import {hasFrozenJsonProof} from '../../../packages/core-model/src/json-data.js';

type ExchangeState=Workspace['exchangeState'];
const sealedSources=new WeakMap<ExchangeState,{document:PortablePackV3;getter:()=>PortablePackV3}>();

// Only the service's verified tree can be shared. Keep the original
// editable exchange API, but detach once, before the first public read.
export function sealedExchange(document:PortablePackV3):ExchangeState{
  if(!hasFrozenJsonProof(document))throw Error('项目投影缺少不可变工作区。');
  const state={
    get raw(){
      if(sealedSources.has(state)){
        document=structuredClone(document);
        sealedSources.delete(state);
      }
      return document;
    },
    set raw(value:PortablePackV3){
      sealedSources.delete(state);
      document=value;
    },
  };
  sealedSources.set(state,{document,getter:Object.getOwnPropertyDescriptor(state,'raw')!.get!});
  return state;
}

export function verifiedExchange(state:ExchangeState){
  const source=sealedSources.get(state);
  if(source&&Object.getOwnPropertyDescriptor(state,'raw')?.get===source.getter)return source.document;
}

/** Once raw has escaped, all checks must see that local copy, including
 * edits made through any view selection sharing this exchange state. */
export function readExchange(state:ExchangeState):Readonly<PortablePackV3>;
export function readExchange(state:ExchangeState|undefined):Readonly<PortablePackV3>|undefined;
export function readExchange(state:ExchangeState|undefined){
  if(!state)return;
  return verifiedExchange(state)??state.raw;
}
