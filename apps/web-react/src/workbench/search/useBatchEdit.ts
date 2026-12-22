import {parseLiveField} from '../../useFieldEdits';
import type {SearchBatchOption, SearchBatchGroup} from '../../edit-request';
import {useEffect} from 'react';
import type {RecordEntity} from '../../../../../packages/core-model/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {LiveInputValidationError, type LiveInputReceipt} from '../../live-input-coordinator';
import {ProjectEditOutcomeError} from '../../project-service';
import {editFailureMessage} from '../project/failures';
import {batchDraftKey} from './batch-key';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {PublishInput} from '../drafts/createPublishInput';

type Inputs =
  Pick<WorkbenchState, 'session' | 'searchForm' | 'selection' | 'live' | 'drafts' | 'feedback' | 'catalog'> &
  Pick<WorkspaceModel, 'history' | 'views'> &
  {publishInput: PublishInput};

export function useBatchEdit({
  session: {ws, draftSession, latestWorkspace, currentSession},
  searchForm: {
    search, searchBatchGroup, batchGroups, setActiveBatch, recoveredBatchGroup, setBatchFieldRaw,
    setBatchFieldKeys, activeBatch, searchPicked
  },
  selection: {canvasSelectionRef, canvasSelection},
  live: {liveInputs, invalidSearchBatchValues, liveQueue, refreshLiveInputs, scheduleInput},
  drafts: {touchEditorDraft},
  feedback: {setNotice},
  catalog: {editorData},
  history: {projectService, submitEdit},
  views: {viewScopeId},
  publishInput: {publishFieldInput},
}: Inputs) {
  function beginSearchBatch(options: SearchBatchOption[], focused = true) {
    if (!ws) return;
    const group: SearchBatchGroup = {
      id: crypto.randomUUID(),
      session: draftSession,
      viewId: ws.view.id,
      query: search,
      options: structuredClone(options),
      selection: structuredClone(canvasSelectionRef.current),
      committed: false,
      composing: false,
      focused,
      pending: 0,
      invalid: false,
    };
    searchBatchGroup.current = group;
    batchGroups.current.set(group.id, group);
    setActiveBatch(group);
  }
  function finishSearchBatch(group: SearchBatchGroup) {
    group.focused = false;
    liveInputs.close(group.id);
    if (searchBatchGroup.current === group) searchBatchGroup.current = undefined;
    if (!group.pending && !group.invalid) {
      batchGroups.current.delete(group.id);
      setActiveBatch((current) => (current === group ? undefined : current));
    }
  }
  function queueSearchBatch(
    options: SearchBatchOption[],
    raw: string,
    discrete = false,
    listAction?: {kind: 'add' | 'remove'; sourceId: string},
    retry?: LiveInputReceipt<string>,
  ) {
    let group = retry && recoveredBatchGroup.current?.id === retry.groupId ? recoveredBatchGroup.current : searchBatchGroup.current;
    if (
      discrete ||
      !group ||
      !sameValue(
        group.options.map((item) => item.key),
        options.map((item) => item.key),
      ) ||
      group.session !== draftSession ||
      group.viewId !== ws?.view.id
    ) {
      beginSearchBatch(options, !discrete);
      group = searchBatchGroup.current;
    }
    if (!group) return;
    const captured = group,
      key = batchDraftKey(captured.session, captured.viewId, captured.options),
      input = !listAction ? (retry ?? invalidSearchBatchValues.accept(key, captured.id, raw, captured.composing)) : undefined;
    if (!listAction) setBatchFieldRaw(raw);
    touchEditorDraft();
    if (captured.composing) return;
    captured.pending++;
    const prior = liveQueue.current;
    let reported: unknown;
    const report = (error: unknown) => {
      if (reported === error) return;
      reported = error;
      captured.invalid = true;
      if (input) {
        liveInputs.settle(input, error instanceof ProjectEditOutcomeError ? 'unknown' : 'failed');
        refreshLiveInputs();
      }
      setNotice(editFailureMessage(error, `输入尚未生效：${error instanceof Error ? error.message : String(error)}`));
    };
    const execute = async () => {
      try {
        if (!input) await prior;
        await new Promise((resolve) => setTimeout(resolve, 0));
        const current = latestWorkspace.current;
        if (!current || captured.session !== currentSession() || !current.viewEditors.some((item) => item.view.id === captured.viewId))
          throw Error('项目或视图已变化，请重新选择');
        const {snapshot: graph, recordTypes, schema} = editorData(current);
        const updates = new Map<string, Map<string, unknown>>();
        for (const option of captured.options) {
          const type = recordTypes.get(option.typeId),
            field = type?.fields.find((item) => item.id === option.field.id);
          if (!field || !sameValue(field, option.field)) throw Error('字段定义已变化，请重新选择');
          if (field.required && !raw.trim()) throw new LiveInputValidationError('必填字段尚未填写');
          for (const id of option.recordIds) {
            const record = graph.records.get(id);
            if (!record || record.typeId !== option.typeId) throw Error('所选对象已变化，请重新选择');
            let value: unknown;
            if (listAction) {
              const original = Object.hasOwn(record.fields, field.id) ? record.fields[field.id] : undefined;
              if (
                field.dataType !== 'source-reference-list' ||
                (original != null && (!Array.isArray(original) || original.some((item) => typeof item !== 'string')))
              )
                throw Error('来源列表格式无效，请先检查所选对象');
              const sources = (original ?? []) as string[];
              value =
                listAction.kind === 'add'
                  ? sources.includes(listAction.sourceId)
                    ? original
                    : [...sources, listAction.sourceId]
                  : sources.includes(listAction.sourceId)
                    ? sources.filter((sourceId) => sourceId !== listAction.sourceId)
                    : original;
            } else value = parseLiveField(field, raw);
            const fields = updates.get(id) ?? new Map<string, unknown>();
            fields.set(field.id, value);
            updates.set(id, fields);
          }
        }
        const records = [...updates.keys()].map((id) => graph.records.get(id)!);
        for (const record of records) {
          const fields = {...record.fields},
            changed = updates.get(record.id)!;
          for (const [id, value] of changed)
            if (value === undefined) delete fields[id];
            else fields[id] = value;
          const errors = schema
            .validateRecord({...record, fields})
            .errors.filter((error) => [...changed.keys()].some((id) => error.startsWith(`${id}:`)));
          if (errors.length) throw new LiveInputValidationError('输入不符合字段约束。');
        }
        let historyId = captured.historyId ?? captured.id;
        if (captured.committed && !(await projectService.canCancelGroup(historyId))) {
          captured.bases = undefined;
          captured.committed = false;
          historyId = crypto.randomUUID();
          captured.historyId = historyId;
        }
        if (!captured.bases) captured.bases = records.map((record) => structuredClone(record));
        const nextFields = (record: RecordEntity) => {
          const fields = {...record.fields};
          for (const [id, value] of updates.get(record.id) ?? [])
            if (value === undefined) delete fields[id];
            else fields[id] = value;
          return fields;
        };
        const unchanged = captured.bases.every((record) => sameValue(record.fields, nextFields(record)));
        if (unchanged) {
          projectService.requireResolvedEdit();
          if (captured.committed) {
            await submitEdit(current, {
              action: {kind: 'edit', groupId: historyId, cancelGroup: true, operations: []},
              batch: captured,
              input,
            });
            captured.committed = false;
          }
        } else if (records.some((record) => !sameValue(record.fields, nextFields(record)))) {
          const edits = records.flatMap((record) =>
            [...(updates.get(record.id) ?? [])].map(([field, value]) => ({
              kind: 'record' as const,
              id: record.id,
              typeId: record.typeId,
              field,
              definition: recordTypes.get(record.typeId)!.fields.find((item) => item.id === field)!,
              ...(listAction
                ? {op: listAction.kind === 'add' ? ('add-source' as const) : ('remove-source' as const), value: listAction.sourceId}
                : value === undefined
                  ? {op: 'remove' as const}
                  : {op: 'set' as const, value}),
            })),
          );
          await publishFieldInput(current, input, {groupId: historyId, edits}, captured);
          captured.committed = true;
        }
        if (!input || liveInputs.settle(input, 'applied')) captured.invalid = false;
        if (input) refreshLiveInputs();
        setNotice('');
      } catch (error) {
        report(error);
        throw error;
      }
    };
    scheduleInput({
      input,
      execute,
      report,
      finished: () => {
        captured.pending--;
        if (!captured.pending && !captured.focused && !captured.invalid) {
          batchGroups.current.delete(captured.id);
          setActiveBatch((current) => (current === captured ? undefined : current));
        }
      },
    });
  }
  useEffect(() => {
    setActiveBatch(undefined);
    setBatchFieldKeys([]);
    searchBatchGroup.current = undefined;
  }, [viewScopeId]);
  useEffect(() => {
    setBatchFieldKeys([]);
  }, [search]);
  useEffect(() => {
    if (!activeBatch) return;
    const ids = new Set(
      canvasSelection.filter((item) => item.renderId && searchPicked.includes(item.renderId)).map((item) => item.recordId),
    );
    if (
      activeBatch.session !== draftSession ||
      activeBatch.viewId !== ws?.view.id ||
      activeBatch.query !== search ||
      activeBatch.options.some((option) => option.recordIds.some((id) => !ids.has(id)))
    ) {
      setActiveBatch(undefined);
      searchBatchGroup.current = undefined;
      setBatchFieldKeys([]);
    }
  }, [activeBatch, canvasSelection, searchPicked, search, draftSession, ws?.view.id]);

  return {beginSearchBatch, finishSearchBatch, queueSearchBatch};
}
