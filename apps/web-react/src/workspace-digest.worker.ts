import {applyJsonDelta} from '../../../packages/workspace-commands/src/history-json-delta.ts';
import {workspaceSha256,type DigestJob,type DigestReply} from './workspace-digest.ts';

// The channel sends a single seed and at most one outstanding job. Only the
// latest tree survives. No graph, editor or undo history crosses the port.
let current:unknown;
self.addEventListener('message',async({data}:MessageEvent<DigestJob>)=>{
  const reply:DigestReply={id:data.id};
  try{
    if('text' in data)current=JSON.parse(data.text);
    else current=applyJsonDelta(current,data.changes);
    reply.digest=await workspaceSha256('text' in data?data.text:JSON.stringify(current));
  }catch{
    current=undefined;
  }
  self.postMessage(reply);
});
