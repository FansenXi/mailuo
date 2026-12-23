interface Digest {
  update(input:string|Uint8Array):unknown;
  digest(encoding:'hex'):string;
}

const batch=1024*1024;
const schedule=(globalThis as {setImmediate?:(fn:()=>void)=>unknown}).setImmediate;
const turn=()=>new Promise<void>(resume=>schedule?schedule(resume):setTimeout(resume,0));

/** Only an immutable session string or the canonical encoder's private
 * bytes may outlive a turn here. Node consumes each update synchronously. */
export async function digestOwnedHistory(hash:Digest,input:string|readonly (Uint8Array|number)[]){
  const parts=typeof input==='string'?[input]:input;
  const punctuation=new Uint8Array(1);
  let remaining=batch;
  for(const part of parts){
    const length=typeof part==='number'?1:part.length;
    for(let start=0;start<length;){
      if(remaining<=0){await turn();remaining=batch;}
      let end=Math.min(length,start+remaining);
      if(typeof part==='number'){
        punctuation[0]=part;
        hash.update(punctuation);
      }else if(typeof part==='string'){
        // Splitting a Unicode scalar across two UTF-8 updates would
        // encode two replacement characters. Keep the pair together.
        if(end<length&&(part.charCodeAt(end-1)&0xfc00)===0xd800&&
            (part.charCodeAt(end)&0xfc00)===0xdc00)end++;
        hash.update(part.slice(start,end));
      }else hash.update(part.subarray(start,end));
      remaining-=end-start;
      start=end;
    }
  }
  return hash.digest('hex');
}
