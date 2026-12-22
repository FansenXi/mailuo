import {digestWorkspaceSession} from '../dist/workspace-commands/src/workspace-history.js';

function workflowKey(preview) {
  // The schema editor compares removal previews for several types before
  // choosing one. A review for a different type does not supersede it.
  if (preview.kind === 'schema-migration' && preview.intent.mode === 'remove')
    return JSON.stringify([preview.kind, preview.intent.target, preview.intent.id]);
  return preview.kind;
}
export function registerPreview(session, id, preview) {
  for (const [key, item] of session.previews)
    if (item.revision !== preview.revision || (item.clientId === preview.clientId && workflowKey(item) === workflowKey(preview)))
      session.previews.delete(key);
  session.previews.set(id, preview);
}

// The action is private to the preview. Reuse its immutable plan if still
// available, without pinning a whole history while the user is deciding.
// The history API revalidates the exact baseline, and the store verifies CAS.
const preparedActions = new WeakMap();
export async function bindPreviewBaseline(api, current, action, prepared) {
  // A pending participant review has no complete history action yet.
  // Bind it to the same exact baseline as an already prepared preview.
  preparedActions.set(action, {digest: await digestWorkspaceSession(api, current), live: new WeakRef({api, current, prepared})});
}
export async function preparePreview(api, current, requestId, action) {
  const prepared = await api.prepareHistoryAction(current, {
    workspaceId: current.workspaceId,
    expectedRevision: current.revision,
    requestId,
    action,
  });
  // Keep the digest even if GC discards both objects. Replanning against a
  // different baseline with the same revision would silently apply stale edits.
  await bindPreviewBaseline(api, current, action, prepared);
  return prepared.changes;
}

export function preparedPreview(action) {
  return preparedActions.get(action);
}

export function requirePreviewId(id) {
  if (typeof id !== 'string' || !id.trim()) throw Error('请求身份无效');
}
