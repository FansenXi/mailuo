import {createWorkspaceByteBlocks} from './workspace-byte-blocks.ts';
import {applyJsonDelta} from '../../../packages/workspace-commands/src/history-json-delta.ts';
import {workspaceSha256,type DigestJob,type DigestReply} from './workspace-digest.ts';

// The channel sends a single seed and at most one outstanding job. Only the
// latest tree survives. No graph, editor or undo history crosses the port.
let current:unknown,blocks=createWorkspaceByteBlocks();
self.addEventListener('message',async({data}:MessageEvent<DigestJob>)=>{
  const reply:DigestReply={id:data.id};
  try{
    if('text' in data){
      current=JSON.parse(data.text);
      // Warm the row blocks on opening. The seed still authenticates the
      // exact input text, including whitespace if supplied by another client.
      const digest=workspaceSha256(data.text);
      blocks.prime(current);
      reply.digest=await digest;
    }else{
      current=applyJsonDelta(current,data.changes);
      reply.digest=await workspaceSha256(blocks.encode(current));
    }
  }catch{
    current=undefined;blocks=createWorkspaceByteBlocks();
  }
  self.postMessage(reply);
});
