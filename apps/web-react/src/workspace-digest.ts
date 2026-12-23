// Use the exact serialized workspace including property order, never the
// digest supplied by a receipt as a substitute for computing our own.
export async function workspaceSha256(text:string|Uint8Array<ArrayBuffer>):Promise<string>{
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',typeof text==='string'?new TextEncoder().encode(text):text));
  return Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('');
}

export type DigestJob={id:number;text:string}|{id:number;changes:unknown};
export type DigestReply={id:number;digest?:string};
