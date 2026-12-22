import type {Workspace} from '../../workspace';

export function workspaceViewScope(key:string,sessionId:string|undefined,workspace: Workspace,viewId=workspace.view.id) {
  return JSON.stringify([key, sessionId, workspace.id, viewId]);
}
