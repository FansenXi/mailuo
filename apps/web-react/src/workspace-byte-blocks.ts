// Worker-private JSON, from JSON.parse and copy-on-write applyJsonDelta only.
// Reuse encoded rows from the preceding document, never a digest. Each
// revision still hashes the exact complete JSON.stringify byte stream.
const stride=128;
const byteLimit=32*1024*1024;
type Block={rows:unknown[];bytes:Uint8Array<ArrayBuffer>};

export function createWorkspaceByteBlocks(){
  const encoder=new TextEncoder();
  let previous:Block[]=[];
  function parts(root:unknown){
    const blocks:Block[]=[],pieces:Uint8Array<ArrayBuffer>[]=[];
    let pending='',retained=0;
    function flush(){
      if(pending)pieces.push(encoder.encode(pending));
      pending='';
    }
    function sequence(array:unknown[]){
      for(let i=0;i<array.length;i+=stride){
        if(i)pending+=',';
        flush();
        const old=previous[blocks.length],count=Math.min(stride,array.length-i);
        let block:Block;
        if(old&&old.rows.length===count&&old.rows.every((row,j)=>row===array[i+j]))block=old;
        else{
          const rows=array.slice(i,i+count);
          // Only remove the two ASCII array delimiters. Native JSON handles
          // escapes, number formatting, extension keys and nested objects.
          block={rows,bytes:encoder.encode(JSON.stringify(rows).slice(1,-1))};
        }
        pieces.push(block.bytes);
        retained+=block.bytes.length;
        if(retained<=byteLimit)blocks.push(block);
      }
    }
    function append(value:unknown,depth:number){
      if(Array.isArray(value)&&value.length>=stride){
        pending+='[';sequence(value);pending+=']';
      }else if(depth<4&&value&&typeof value==='object'){
        const list=Array.isArray(value);
        pending+=list?'[':'{';
        let first=true;
        for(const key of Object.keys(value)){
          if(!first)pending+=',';
          first=false;
          if(!list)pending+=JSON.stringify(key)+':';
          append((value as Record<string,unknown>)[key],depth+1);
        }
        pending+=list?']':'}';
      }else pending+=JSON.stringify(value);
    }
    append(root,0);
    flush();
    previous=blocks;
    return pieces;
  }
  return {
    prime(root:unknown){parts(root);},
    encode(root:unknown){
      const pieces=parts(root);
      const bytes=new Uint8Array(pieces.reduce((sum,p)=>sum+p.length,0));
      let offset=0;
      for(const piece of pieces){bytes.set(piece,offset);offset+=piece.length;}
      return bytes;
    },
  };
}
