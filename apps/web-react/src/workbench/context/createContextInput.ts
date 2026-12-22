import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {contextSaveProposal} from '../../workspace';
import {changedInputPaths, mergeLiveInput, type LiveInputReceipt} from '../../live-input-coordinator';
import {inspectLiveContextPin, type LiveContextPin} from '../../live-context-pin';
import {ProjectEditOutcomeError} from '../../project-service';
import type {ResearchContextDocument} from '../../../../../packages/context-engine/src/index.js';
import {editFailureMessage} from '../project/failures';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {ViewInput} from '../layers/createViewInput';
import type {PublishInput} from '../drafts/createPublishInput';

type Inputs =
  Pick<WorkbenchState, 'session' | 'live' | 'catalog' | 'research' | 'feedback'> &
  Pick<WorkspaceModel, 'history'> &
  {viewInput: ViewInput; publishInput: PublishInput};

export function createContextInput({
  session: {latestWorkspace, draftSession, currentSession},
  live: {pinInputs, refreshLiveInputs, liveInputs, liveQueue, liveFailures, scheduleInput},
  catalog: {editorData},
  research: {resumedContext, liveContextGroups},
  feedback: {setNotice},
  history: {projectService, submitEdit},
  viewInput: {queueViewEdit},
  publishInput: {publishingInput},
}: Inputs) {
  function queueContextPin(pin: LiveContextPin, groupId: string, cancel: boolean, composing: boolean): Promise<void> {
    const current = latestWorkspace.current;
    if (!current) return Promise.reject(Error('工作区不可用，请保留输入。'));
    const key = JSON.stringify([draftSession, pin.viewId, pin.contextId, pin.recordId, pin.axis]);
    const view = current.viewEditors.find((item) => item.view.id === pin.viewId)?.view;
    if (!view) {
      const input = pinInputs.accept(key, groupId, JSON.stringify({pin, before: null}), composing);
      if (!composing) pinInputs.settle(input, 'failed');
      refreshLiveInputs();
      return Promise.reject(Error('专题所在视图已不存在，输入已保留。'));
    }
    const raw = {views: [view], contexts: current.contexts, records: [...editorData(current).snapshot.records.values()]};
    let before: unknown;
    try {
      before = inspectLiveContextPin(raw, pin);
      const prior = pinInputs.receipt(key);
      if (prior && prior.groupId !== groupId && pin.focusInitial.trim() && Number.isFinite(Number(pin.focusInitial))) {
        const previous = (JSON.parse(prior.value) as {pin: LiveContextPin}).pin;
        if (
          previous.rawX.trim() &&
          previous.rawY.trim() &&
          Number.isFinite(Number(previous.rawX)) &&
          Number.isFinite(Number(previous.rawY))
        )
          before = {...(before as Record<string, unknown>), present: true, value: Number(pin.focusInitial)};
      }
    } catch (error) {
      const input = pinInputs.accept(key, groupId, JSON.stringify({pin, before: null}), composing);
      if (!composing) pinInputs.settle(input, 'failed');
      refreshLiveInputs();
      return Promise.reject(error);
    }
    const input = pinInputs.accept(key, groupId, JSON.stringify({pin, before}), composing);
    pinInputs.captureBaseline(input, before);
    refreshLiveInputs();
    const valid =
      pin.rawX.trim() !== '' && pin.rawY.trim() !== '' && Number.isFinite(Number(pin.rawX)) && Number.isFinite(Number(pin.rawY));
    if (composing) return Promise.resolve();
    if (!valid) {
      pinInputs.settle(input, 'failed');
      refreshLiveInputs();
      return Promise.resolve();
    }
    return queueViewEdit({
      input,
      cancel,
      onApplied: () => {
        const latest = latestWorkspace.current,
          view = latest?.viewEditors.find((item) => item.view.id === pin.viewId)?.view;
        const point = (view?.contextLayouts as Record<string, {fixed?: Record<string, {x: number; y: number}>}> | undefined)?.[
          pin.contextId
        ]?.fixed?.[pin.recordId];
        if (!point) return;
        for (const axis of ['x', 'y'] as const) {
          if (axis === pin.axis) continue;
          const otherKey = JSON.stringify([draftSession, pin.viewId, pin.contextId, pin.recordId, axis]),
            other = pinInputs.receipt(otherKey);
          if (!other || other.sequence >= input.sequence || pinInputs.state(otherKey) !== 'failed') continue;
          try {
            const old = (JSON.parse(other.value) as {pin: LiveContextPin}).pin,
              raw = axis === 'x' ? old.rawX : old.rawY;
            if (raw.trim() && Number.isFinite(Number(raw)) && Number(raw) === point[axis]) pinInputs.settle(other, 'applied');
          } catch {
            /* Preserve malformed input. */
          }
        }
      },
    });
  }
  function contextChangedPaths(before: ResearchContextDocument, after: ResearchContextDocument): string[] {
    const clean = (value: ResearchContextDocument) => {
      const copy = structuredClone(value);
      delete (copy.context as unknown as Record<string, unknown>).version;
      delete (copy.context as unknown as Record<string, unknown>).updatedAt;
      delete (copy.context as unknown as Record<string, unknown>).revisionHistory;
      return copy;
    };
    return changedInputPaths(clean(before), clean(after), sameValue);
  }
  function queueContextEdit(document: ResearchContextDocument, groupId: string, input?: LiveInputReceipt<string>): Promise<void> {
    document = structuredClone(document);
    const resumed = resumedContext.current;
    if (!input && resumed && resumed.session === draftSession && resumed.id === document.context.id) {
      if (resumed.incoming === undefined) {
        if (sameValue(contextChangedPaths(resumed.latest, document), resumed.paths)) resumed.incoming = groupId;
        else resumedContext.current = undefined;
      }
      if (resumedContext.current === resumed && resumed.incoming === groupId) groupId = resumed.groupId;
      else resumedContext.current = undefined;
    } else if (resumed) resumedContext.current = undefined;
    let group = liveContextGroups.current.get(groupId);
    if (!group) {
      group = {session: draftSession, committed: false};
      if (input) liveInputs.bindFocus(input.groupId, liveContextGroups.current, groupId, group);
      else liveContextGroups.current.set(groupId, group);
    }
    const captured = group;
    const prior = liveQueue.current;
    let reported: unknown;
    const report = (error: unknown) => {
      if (reported === error) return;
      reported = error;
      liveFailures.current++;
      if (input) liveInputs.settle(input, error instanceof ProjectEditOutcomeError ? 'unknown' : 'failed');
      refreshLiveInputs();
      setNotice(editFailureMessage(error, `专题输入尚未生效：${error instanceof Error ? error.message : String(error)}`));
    };
    const execute = async () => {
      try {
        if (!input) await prior;
        await new Promise((resolve) => setTimeout(resolve, 0));
        const current = latestWorkspace.current;
        if (!current || captured.session !== currentSession()) throw Error('项目已切换，请重新选择专题');
        const existing = current.contexts?.find((item) => item.context.id === document.context.id);
        if (!existing) throw Error('专题已不存在');
        let historyId = captured.historyId ?? groupId;
        if (captured.committed && !(await projectService.canCancelGroup(historyId))) {
          captured.base = undefined;
          captured.version = undefined;
          captured.at = undefined;
          captured.committed = false;
          historyId = crypto.randomUUID();
          captured.historyId = historyId;
          if (input) liveInputs.bindFocus(input.groupId, liveContextGroups.current, historyId, captured);
          else liveContextGroups.current.set(historyId, captured);
        }
        if (!captured.base) {
          captured.base = structuredClone(existing);
          captured.at = new Date().toISOString();
          captured.version =
            Math.max(
              existing.context.version,
              ...(current.contextVersions ?? [])
                .filter((item) => item.context.id === document.context.id)
                .map((item) => item.context.version),
            ) + 1;
        }
        if (existing.context.version !== (captured.committed ? captured.version : captured.base.context.version))
          throw Error('专题已变化，请重新选择后编辑');
        const original = structuredClone(captured.base);
        const normalize = (value: ResearchContextDocument) => {
          value.context.version = original.context.version;
          value.context.updatedAt = original.context.updatedAt;
          value.context.createdAt = original.context.createdAt;
          value.context.revisionHistory = structuredClone(original.context.revisionHistory);
          return value;
        };
        const submitted = normalize(structuredClone(document)),
          previous = input?.previous ? normalize(JSON.parse(input.previous) as ResearchContextDocument) : undefined;
        const candidate = previous
          ? (mergeLiveInput(previous, submitted, normalize(structuredClone(existing)), sameValue) as ResearchContextDocument)
          : submitted;
        if (sameValue(normalize(structuredClone(candidate)), original, true)) {
          projectService.requireResolvedEdit();
          if (captured.committed) {
            await submitEdit(current, {action: {kind: 'edit', groupId: historyId, cancelGroup: true, operations: []}, input});
            captured.committed = false;
          }
          if (input) liveInputs.settle(input, 'applied');
          refreshLiveInputs();
          return;
        }
        if (sameValue(normalize(structuredClone(candidate)), normalize(structuredClone(existing)), true)) {
          projectService.requireResolvedEdit();
          if (input) liveInputs.settle(input, 'applied');
          refreshLiveInputs();
          return;
        }
        Object.assign(candidate.context, {
          version: captured.version,
          updatedAt: captured.at,
          createdAt: original.context.createdAt,
          revisionHistory: [
            ...original.context.revisionHistory,
            {revision: captured.version, author: candidate.context.author, at: captured.at, summary: '编辑研究语境', ops: 1},
          ],
        });
        const encoded = JSON.parse(JSON.stringify(candidate)) as ResearchContextDocument;
        const proposed = contextSaveProposal(current, encoded);
        const plan = await projectService.previewContext({kind: 'save', proposed}, historyId, undefined, publishingInput(current, input));
        if (plan.unchanged) {
          if (input) liveInputs.settle(input, 'applied');
          refreshLiveInputs();
          return;
        }
        if (latestWorkspace.current !== current) throw Error('工作区已变化，请保留输入。');
        await submitEdit(current, {
          commit: () => projectService.commitContext(plan),
          groupId: historyId,
          changes: [{type: 'context.upsert', document: encoded, expectedVersion: original.context.version}],
          input,
        });
        captured.committed = true;
        if (input) liveInputs.settle(input, 'applied');
        refreshLiveInputs();
      } catch (error) {
        report(error);
        throw error;
      }
    };
    return scheduleInput({input, execute, report});
  }

  return {queueContextPin, contextChangedPaths, queueContextEdit};
}
