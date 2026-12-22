import type {ViewDefinition} from '../../../../../packages/core-model/src/index.js';
import type {Workspace, WorkspaceViewEdit} from '../../workspace';
import {applyLiveStyle, inspectLiveStyle, mergeLiveStyle, type LiveStyleAnchor, type LiveStyleOperation} from '../../../../../packages/workspace-commands/src/live-style-intent.js';
import {prepareViewInput} from '../../live-view-input';
import type {LiveContextPin} from '../../live-context-pin';
import {ProjectEditOutcomeError} from '../../project-service';
import {inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {editFailureMessage} from '../project/failures';
import type {ViewEdit} from '../canvas/coordinates';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {PublishInput} from '../drafts/createPublishInput';
import type {DraftActions} from '../drafts/createDraftActions';

type Inputs =
  Pick<WorkbenchState, 'session' | 'live' | 'drafts' | 'feedback' | 'catalog' | 'transitions'> &
  Pick<WorkspaceModel, 'history'> &
  {publishInput: PublishInput; draftActions: DraftActions};

export function createViewInput({
  session: {draftSession, latestWorkspace, currentSession, ws},
  live: {liveQueue, liveFailures, liveInputs, refreshLiveInputs, scheduleInput},
  drafts: {advanceDraftClock, touchEditorDraft, lastNonStyleDraft},
  feedback: {setNotice},
  catalog: {editorData},
  transitions: {mode},
  history: {submitEdit, projectService},
  publishInput: {publishingInput},
  draftActions: {clearEditorDraft},
}: Inputs) {
  function queueViewEdit(change: ViewEdit): Promise<void> {
    const {input} = change;
    const session = draftSession,
      prior = liveQueue.current;
    if (input?.target.kind === 'style') advanceDraftClock();
    else touchEditorDraft();
    let reported: unknown;
    const report = (error: unknown) => {
      if (reported === error) return;
      reported = error;
      liveFailures.current++;
      if (input) liveInputs.settle(input, error instanceof ProjectEditOutcomeError ? 'unknown' : 'failed');
      refreshLiveInputs();
      setNotice(editFailureMessage(error, `输入尚未生效：${error instanceof Error ? error.message : String(error)}`));
    };
    const execute = async () => {
      try {
        if (!change.input) await prior;
        await new Promise((resolve) => setTimeout(resolve, 0));
        const current = latestWorkspace.current;
        if (!current || session !== currentSession()) throw Error('项目已切换，请重新选择编辑目标');
        const viewId = change.input ? change.input.target.path[0] : change.viewId;
        const view = current.viewEditors.find((item) => item.view.id === viewId)?.view;
        if (!view || typeof viewId !== 'string') throw Error('原视图已不存在');
        if (!change.input) {
          await submitEdit(current, {action: {kind: 'edit', groupId: crypto.randomUUID(), operations: change.operations}});
          return;
        }
        const {input, cancel: requestedCancel, onApplied} = change;
        const {historyId, committed, cancel} = await prepareViewInput(liveInputs, input, requestedCancel, (id) =>
          projectService.canCancelGroup(id),
        );
        const finish = (published: boolean) => {
          liveInputs.markCommitted(input.groupId, published);
          liveInputs.settle(input, 'applied');
          onApplied?.();
          refreshLiveInputs();
        };
        if (cancel) {
          projectService.requireResolvedEdit();
          if (committed)
            await submitEdit(current, {action: {kind: 'edit', groupId: historyId, cancelGroup: true, operations: []}, input});
          finish(false);
          return;
        }
        if (input.target.kind === 'layer') {
          const layerId = input.target.path[1];
          const inspected = inspectAuthoredDisplay(view),
            layer = inspected.status === 'authored' ? inspected.config.layers.find((item) => item.id === layerId) : undefined;
          if (!layer) throw Error('图层已不存在');
          if (layer.name === input.value) {
            projectService.requireResolvedEdit();
            finish(committed);
            return;
          }
          const plan = await projectService.previewLayerAction(
            viewId,
            undefined,
            {type: 'rename-layer', id: layer.id, name: input.value},
            historyId,
            publishingInput(current, input),
          );
          if (latestWorkspace.current !== current) throw Error('工作区已变化，请保留输入。');
          await submitEdit(current, {commit: () => projectService.commitLayerAction(plan), groupId: historyId, input});
        } else if (input.target.kind === 'style') {
          const value = JSON.parse(input.value) as {
            operation: LiveStyleOperation;
            before: unknown;
            anchor: LiveStyleAnchor;
            effectiveBefore?: unknown;
          };
          const otherDraft = lastNonStyleDraft.current;
          const ownsInput = () =>
            liveInputs.isPublishing(input) && lastNonStyleDraft.current === otherDraft && latestWorkspace.current === current;
          const plan = await projectService.previewLiveStyle(
            {
              operation: value.operation,
              before: value.before,
              anchor: value.anchor,
              ...(value.effectiveBefore !== undefined ? {effectiveBefore: value.effectiveBefore} : {}),
            },
            historyId,
            ownsInput,
          );
          if (plan.unchanged) {
            projectService.requireResolvedEdit();
            finish(committed);
            return;
          }
          if (latestWorkspace.current !== current) throw Error('工作区已变化，请保留输入。');
          await submitEdit(current, {
            commit: () => projectService.commitLiveStyle(plan),
            groupId: historyId,
            changes: [value.operation],
            input,
          });
        } else if (input.target.kind === 'context-pin') {
          const value = JSON.parse(input.value) as {pin: LiveContextPin; before: unknown};
          const plan = await projectService.previewContext(
            {kind: 'pin', pin: value.pin},
            historyId,
            value.before,
            publishingInput(current, input),
          );
          if (plan.unchanged) {
            projectService.requireResolvedEdit();
            finish(committed);
            return;
          }
          if (latestWorkspace.current !== current) throw Error('工作区已变化，请保留输入。');
          await submitEdit(current, {commit: () => projectService.commitContext(plan), groupId: historyId, input});
        } else throw Error('输入与视图编辑目标不一致。');
        finish(true);
      } catch (error) {
        report(error);
        throw error;
      }
    };
    return scheduleInput({input, execute, report, latest: input?.target.kind === 'layer'});
  }
  function styleWorkspace(current: Workspace, view: ViewDefinition) {
    const {snapshot, definitions} = editorData(current);
    return {views: [view], records: [...snapshot.records.values()], relations: [...snapshot.relations.values()], schema: definitions};
  }
  function queueStyleEdit(
    operation: LiveStyleOperation,
    groupId: string,
    cancel: boolean,
    baseline: ViewDefinition,
    anchor: LiveStyleAnchor,
    effectiveBefore?: unknown,
  ): Promise<void> {
    const current = latestWorkspace.current;
    if (!current) return Promise.reject(Error('工作区不可用，请保留输入。'));
    const identity =
      operation.type === 'view.style.rule.set' || operation.type === 'view.style.rule.remove'
        ? [operation.viewId, 'node', 'rule', operation.ruleId]
        : [operation.viewId, operation.kind ?? 'edge', operation.target, operation.property];
    const raw = styleWorkspace(current, baseline);
    let before: unknown;
    try {
      before = inspectLiveStyle(raw, operation, anchor);
    } catch (error) {
      const input = liveInputs.accept(
        {session: draftSession, kind: 'style', path: identity},
        groupId,
        JSON.stringify({operation, cancel, before: null, anchor, effectiveBefore}),
      );
      liveInputs.settle(input, 'failed');
      refreshLiveInputs();
      return Promise.reject(error);
    }
    const input = liveInputs.accept(
      {session: draftSession, kind: 'style', path: identity},
      groupId,
      JSON.stringify({operation, cancel, before, anchor, effectiveBefore}),
    );
    liveInputs.captureBaseline(input, before);
    refreshLiveInputs();
    return queueViewEdit({input, cancel});
  }
  function queueStyleRaw(
    operation: LiveStyleOperation,
    groupId: string,
    baseline: ViewDefinition,
    anchor: LiveStyleAnchor,
    rawValue: string,
    composing: boolean,
    effectiveBefore?: unknown,
  ): void {
    const current = latestWorkspace.current;
    if (!current || operation.type !== 'view.style.set') return;
    const path = [operation.viewId, operation.kind ?? 'edge', operation.target, operation.property],
      raw = styleWorkspace(current, baseline);
    let before: unknown;
    try {
      before = inspectLiveStyle(raw, operation, anchor);
    } catch (error) {
      const input = liveInputs.accept(
        {session: draftSession, kind: 'style', path},
        groupId,
        JSON.stringify({operation, before: null, anchor, raw: rawValue, invalid: true, effectiveBefore}),
        composing,
      );
      if (!composing) liveInputs.settle(input, 'failed');
      advanceDraftClock();
      refreshLiveInputs();
      setNotice(error instanceof Error ? error.message : String(error));
      return;
    }
    const input = liveInputs.accept(
      {session: draftSession, kind: 'style', path},
      groupId,
      JSON.stringify({operation, before, anchor, raw: rawValue, invalid: true, effectiveBefore}),
      composing,
    );
    liveInputs.captureBaseline(input, before);
    if (!composing) liveInputs.settle(input, 'failed');
    advanceDraftClock();
    refreshLiveInputs();
  }
  function styleRawDrafts(): Map<string, string> {
    const result = new Map<string, string>();
    for (const item of liveInputs.pending(draftSession))
      if (item.target.kind === 'style')
        try {
          const value = JSON.parse(String(item.value)) as {operation: LiveStyleOperation; raw?: string; invalid?: boolean};
          if (
            value.invalid &&
            typeof value.raw === 'string' &&
            value.operation.type === 'view.style.set' &&
            value.operation.kind !== 'node'
          )
            result.set(
              JSON.stringify([draftSession, value.operation.viewId, value.operation.target, value.operation.property]),
              value.raw,
            );
        } catch {
          /* Preserve unparseable input in the shared draft list. */
        }
    return result;
  }
  function styleDraftView(view: ViewDefinition): ViewDefinition {
    let result = view;
    const current = latestWorkspace.current;
    if (!current) return result;
    for (const item of liveInputs.pending(draftSession))
      if (item.target.kind === 'style' && item.target.path[0] === view.id) {
        try {
          const value = JSON.parse(String(item.value)) as {
            operation: LiveStyleOperation;
            before: unknown;
            anchor: LiveStyleAnchor;
            invalid?: boolean;
            effectiveBefore?: unknown;
          };
          if (!value.invalid || (value.operation.type === 'view.style.set' && value.operation.value !== undefined)) {
            const raw = styleWorkspace(current, result);
            try {
              result = applyLiveStyle(
                result,
                mergeLiveStyle(
                  value.operation,
                  value.before,
                  inspectLiveStyle(raw, value.operation, value.anchor),
                  value.effectiveBefore,
                ),
              );
            } catch {
              result = applyLiveStyle(result, value.operation); /* Preview only; publication still checks the original baseline. */
            }
          }
        } catch {
          /* Keep the pending input visible in the shared draft list. */
        }
      }
    return result;
  }
  async function persistViewChange(edit: WorkspaceViewEdit) {
    if (!ws) return;
    await submitEdit(ws, {
      action:
        edit === 'undo' || edit === 'redo'
          ? {kind: edit}
          : {kind: 'edit', operations: [{type: 'view.edit', viewId: ws.view.id, operations: [edit]}]},
    });
    if (mode === 'position') clearEditorDraft();
    if (edit !== 'undo' && edit !== 'redo') setNotice('已保存布局', 'confirmation');
  }

  return {queueViewEdit, queueStyleEdit, queueStyleRaw, styleRawDrafts, styleDraftView, persistViewChange};
}

export type ViewInput = ReturnType<typeof createViewInput>;
