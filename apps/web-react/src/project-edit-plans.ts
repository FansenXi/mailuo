import {sameValue} from '../../../packages/workspace-commands/src/value-equality.js';
import type {Workspace} from './workspace.js';
import type {RemoteProjectSnapshot} from './project-client.js';
import type {ProjectChoice} from './project-edit-contracts';

type IntentPreview = {revision: number; requestId: string; intent: unknown};
type PlanOrigin = {snapshot: RemoteProjectSnapshot; workspace: Workspace; choice: ProjectChoice; ownsInput?: () => boolean};
type DirectRequest<Intent> = {
  direct: true;
  expectedRevision: number;
  requestId: string;
  expectedWorkspaceSha256: string;
  intent: Intent;
};

/** A preview belongs to one service and one kind of edit. The caller may
 * release or mutate its copy at any time. Only the unchanged original can
 * recover a request. Neither the workspace nor the snapshot is cloned. */
export class DirectPlans<P extends IntentPreview, Extra extends object = object> {
  readonly #plans = new WeakMap<
    P,
    PlanOrigin &
      Extra & {
        publicPlan: P;
        request: DirectRequest<P['intent']>;
      }
  >();

  bind(preview: P, expectedWorkspaceSha256: string, origin: PlanOrigin & Extra) {
    const request: DirectRequest<P['intent']> = {
      direct: true,
      expectedRevision: preview.revision,
      requestId: preview.requestId,
      expectedWorkspaceSha256,
      intent: structuredClone(preview.intent),
    };
    this.#plans.set(preview, {...origin, publicPlan: structuredClone(preview), request});
  }

  has(preview: P) {
    return this.#plans.has(preview);
  }

  match(preview: P) {
    const plan = this.#plans.get(preview);
    return plan && sameValue(preview, plan.publicPlan) ? plan : undefined;
  }
}

// Keep summaries, private bindings and UI confirmation state off the wire.
export function reviewedIntent({previewId, revision, requestId, intent}: IntentPreview & {previewId: string}) {
  return {previewId, expectedRevision: revision, requestId, intent};
}
