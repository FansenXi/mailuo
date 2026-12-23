import {createHash} from 'node:crypto';
import {checkedWorkspaceFingerprint} from '../dist/workspace-commands/src/workspace-validation.js';
import {publishedWorkspaceText} from '../dist/workspace-commands/src/workspace-history.js';
import {diffJson} from './history-json-delta.mjs';

// The compact writer owns the only complete history image. Retain only
// the exact digest and JS string length after taking its workspace slice.
const receipts=new WeakMap();
function fingerprint(workspace){
  const known=checkedWorkspaceFingerprint(workspace);
  if(known||'toJSON' in Object.prototype||'toJSON' in Array.prototype)return known;
  const reused=receipts.get(workspace);
  if(reused)return reused;
  const text=publishedWorkspaceText(workspace);
  if(text===undefined)return;
  const value={length:text.length,sha256:createHash('sha256').update(text).digest('hex')};
  receipts.set(workspace,value);
  return value;
}
export function workspaceDigest(workspace){
  return fingerprint(workspace)?.sha256??createHash('sha256').update(JSON.stringify(workspace)).digest('hex');
}

// Only the HTTP response negotiates a representation. The action, persisted
// receipt, current session and CLI/MCP contracts are independent of it.
// Both snapshots are private, verified, immutable sessions. diffJson can
// skip every unchanged subtree by reference; it never edits either snapshot.
export function committedWorkspace(current,result,format,copyWorkspace=structuredClone){
  const next=result.session;
  if(format==='delta-v1'&&!result.receipt.replayed&&current.workspaceId===next.workspaceId&&
      current.revision+1===next.revision&&result.receipt.committedRevision===next.revision){
    try{
      const changes=diffJson(current.workspace,next.workspace);
      const checked=fingerprint(next.workspace);
      const text=checked?undefined:JSON.stringify(next.workspace);
      // A large import can have a delta bigger than the workspace itself.
      // Keep the plain reply when there is no useful reduction.
      if(JSON.stringify(changes).length+160<(checked?.length??text.length)){
        return {workspaceDelta:{version:1,baseRevision:current.revision,changes,
          sha256:checked?.sha256??createHash('sha256').update(text).digest('hex')}};
      }
    }catch{
      // Publication succeeded. A transport optimization must not turn that
      // into a rejected edit, even when inputs exceed the diff recursion limit.
    }
  }
  return {workspace:copyWorkspace(next.workspace)};
}
