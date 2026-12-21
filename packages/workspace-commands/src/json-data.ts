import {checkJsonData} from '../../package-io/src/json-data.js';
import {sameValue} from './value-equality.js';
export {checkJsonData};

export function strictJsonText(value:unknown,label:string):string{
  checkJsonData(value,label,new Set(),true);
  let text;
  try{text=JSON.stringify(value);}catch(error){throw Error(`${label} is not a JSON value: ${error instanceof Error?error.message:String(error)}`);}
  if(typeof text!=='string')throw Error(`${label} contains values that cannot be preserved as JSON`);
  return text;
}
// The round-trip check already produced an independent copy. Preserve it
// for the transaction instead of cloning the same input again before await.
export function captureJson<T>(value:T,label:string):{text:string;captured:T}{
  const text=strictJsonText(value,label);
  const captured=JSON.parse(text);
  if(!sameValue(captured,value))throw Error(`${label} contains values that cannot be preserved as JSON`);
  return {text,captured};
}

/** Reject JS values which stringify would otherwise silently change. */
export function requireJsonValue(value:unknown,label='workspace'):string{
  return captureJson(value,label).text;
}
