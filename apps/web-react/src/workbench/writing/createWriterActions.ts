import type {AuthoredDisplayConfig, RecordEntity} from '../../../../../packages/core-model/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {workspaceRecord} from '../../workspace';
import {recordLinks} from '../../RecordReading';
import type {WritingWindow} from '../../useWritingWindows';
import type {SourcePage, WritingSession, WritingEdit} from '../../topic-writing';
import type {CitationLocator} from '../../../../../packages/citation-engine/src/index.js';
import {applyFieldDraft} from '../../EditorFields';
import {getName} from '../../record-labels';
import {AUTHORED_DISPLAY_KEY} from '../../../../../packages/view-engine/src/index.js';
import {nodeDisplayRenderId} from '../../preview-reading';
import {workspaceViewScope} from '../project/view-scope';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {Availability} from '../project/createAvailability';
import type {Panels} from '../panels/usePanels';

type Inputs =
  Pick<WorkbenchState,
    'live' | 'drafts' | 'session' | 'layers' | 'catalog' | 'dock' | 'selection' | 'feedback' | 'clipboard'
  > &
  Pick<WorkspaceModel,
    'draftStatus' | 'history' | 'authoredScene' | 'tools' | 'catalogLabels' | 'views' | 'selectedItems' |
    'readingPlan' | 'readingSelection'
  > &
  Pick<EditOperations, 'citations' | 'positionEditor' | 'modeSwitch' | 'recordSelection'> &
  {availability: Availability; panels: Panels};

export function createWriterActions({
  live: {livePending, hasBatchPositionDraft},
  drafts: {pendingDraftAction},
  session: {
    externalRevision, ws, revision, projectReadOnly, latestWorkspace, draftSession, currentSession,
    revisionClock, cacheKeyRef, projectWriteContext
  },
  layers: {layerWorkspaceMode, layerActivity},
  catalog: {panelData},
  dock: {editors},
  selection: {selectedRecordRef, canvasSelection},
  feedback: {setNotice},
  clipboard: {branchActivity},
  draftStatus: {historyDraftBlocked},
  history: {historyPending, writingWorkspace, submitEdit},
  authoredScene: {spatialProjectionPending},
  tools: {canvasCreateMode, canvasMoveMode},
  catalogLabels: {workspaceCitations, selectedRecord, empty},
  views: {viewScopeId, authoredConfig, authoringLayer},
  selectedItems: {selectedNodeDisplay},
  readingPlan: {readingSelectedDisplay},
  readingSelection: {partner},
  citations: {savingCitation, citationActions},
  positionEditor: {readingTitle},
  modeSwitch: {changeMode},
  recordSelection: {selectAuthoredDisplay},
  availability: {writerToolsDisabled},
  panels: {revealWindow},
}: Inputs) {
  const noteWritingBlocked =
    writerToolsDisabled ||
    historyDraftBlocked ||
    historyPending ||
    !!livePending ||
    !!pendingDraftAction ||
    !!externalRevision ||
    !!hasBatchPositionDraft ||
    !!savingCitation ||
    !!spatialProjectionPending ||
    canvasCreateMode ||
    canvasMoveMode;
  const writingBlocked = noteWritingBlocked || layerWorkspaceMode === 'preview';
  function writingRecord(record: RecordEntity, title: string) {
    const type = panelData?.recordTypes.get(record.typeId);
    const text = type?.fields.find((f) => f.dataType === 'text' && typeof record.fields[f.id] === 'string');
    const description = record.fields.description ?? (text && record.fields[text.id]);
    return {
      record,
      title,
      linked: recordLinks(record, type, workspaceCitations?.evidence).linked,
      summary: typeof description === 'string' ? description : undefined,
    };
  }
  const writer =
    ws && viewScopeId && citationActions && workspaceCitations?.evidence
      ? {
          disabled: !!writingBlocked,
          pinned: new Set(editors.pinned.map((item) => item.session.record!.id)),
          open(record: RecordEntity, title: string, pin = false) {
            const existing = editors.pinned.find((w) => w.session.record?.id === record.id);
            if (existing) {
              revealWindow(existing);
              return;
            }
            if (writingBlocked || writingWorkspace.current || record.id !== selectedRecordRef.current) return;
            const display = selectedNodeDisplay && canvasSelection.length <= 1 ? selectedNodeDisplay : undefined;
            editors.open(
              {
                scope: viewScopeId,
                viewId: ws.view.id,
                revision,
                ...writingRecord(record, title),
                parentId: display?.nodeDisplayId,
                layerId: display?.layerId,
              },
              pin,
            );
          },
        }
      : undefined;
  const readerWrite =
    ws && viewScopeId && workspaceCitations?.evidence && !projectReadOnly
      ? {
          disabled:
            layerWorkspaceMode === 'preview'
              ? !!noteWritingBlocked || editors.windows.some((item) => item.session.record?.id === selectedRecord?.id)
              : !!writingBlocked,
          open() {
            if (!selectedRecord || !ws || !viewScopeId) return;
            if (layerWorkspaceMode !== 'preview') {
              writer?.open(selectedRecord, readingTitle || '未命名记录');
              return;
            }
            if (
              noteWritingBlocked ||
              writingWorkspace.current ||
              editors.windows.some((item) => item.session.record?.id === selectedRecord.id) ||
              selectedRecord.id !== selectedRecordRef.current
            )
              return;
            const display = readingSelectedDisplay;
            if (!display || display.entityId !== selectedRecord.id) return;
            editors.open({
              scope: viewScopeId,
              viewId: ws.view.id,
              revision,
              ...writingRecord(selectedRecord, readingTitle || '未命名记录'),
              parentId: display.id,
              layerId: display.layerId,
              noteOnly: true,
              comparedRecordId: partner?.recordId,
            });
          },
        }
      : undefined;
  const extract =
    ws && viewScopeId && writer && (authoredConfig?.layers.length || (empty && !Object.hasOwn(ws.view, AUTHORED_DISPLAY_KEY)))
      ? {
          disabled: !!writingBlocked,
          open(initial: SourcePage, selection?: CitationLocator) {
            if (writingBlocked || writingWorkspace.current) return;
            const layerId = authoringLayer?.id ?? 'layer:' + crypto.randomUUID();
            const parentId =
              canvasSelection.length === 1 && selectedNodeDisplay?.layerId === layerId ? selectedNodeDisplay.nodeDisplayId : undefined;
            editors.open({scope: viewScopeId, viewId: ws.view.id, revision, initial, selection, layerId, parentId});
          },
        }
      : undefined;
  function finishWriting(id: string, writing: WritingSession, edit: WritingEdit) {
    const next = latestWorkspace.current;
    if (!next || draftSession !== currentSession()) return;
    const {created: op} = edit;
    if (op) {
      editors.close(id);
      const display = next.view[AUTHORED_DISPLAY_KEY] as AuthoredDisplayConfig | undefined;
      const node = display?.nodeDisplays.find((n) => n.id === op.nodeId && n.entityId === op.recordId);
      if (!node) return;
      const group = op.parentId
        ? new Set([nodeDisplayRenderId(op.viewId, op.parentId), nodeDisplayRenderId(op.viewId, op.nodeId)])
        : undefined;
      changeMode('explore', false, () => selectAuthoredDisplay(node, 'explore', group));
      const result = op.parentId ? '已创建子主题' : '已创建主题';
      setNotice(op.quoteCount ? result + '，已保存 ' + op.quoteCount + ' 条引文' : result, 'confirmation');
    } else if (writing.record) {
      const record = workspaceRecord(next, writing.record.id);
      if (record)
        editors.patch(id, {
          session: {...writing, ...writingRecord(record, getName(record, next.presentation)), revision: revisionClock.current},
          dirty: false,
        });
    }
  }
  async function saveWriting(item: WritingWindow, writing: WritingSession, edit: WritingEdit, fields: Record<string, string>) {
    if (
      !ws ||
      (writing.noteOnly ? noteWritingBlocked : writingBlocked) ||
      branchActivity.pending() ||
      layerActivity.pending() ||
      writingWorkspace.current
    )
      throw Error('当前编辑尚未完成，请稍后再保存。');
    const {record} = writing;
    if (writing.noteOnly) {
      const op = edit.operations[0] as {type?: unknown; expectedRevision?: unknown; value?: RecordEntity} | undefined;
      if (
        layerWorkspaceMode !== 'preview' ||
        !record ||
        edit.created ||
        Object.keys(fields).length ||
        edit.operations.length !== 1 ||
        op?.type !== 'record.upsert' ||
        op.expectedRevision !== (record.revision ?? 0) ||
        typeof op.value?.mailuoNote !== 'string' ||
        !sameValue(op.value, {...record, mailuoNote: op.value.mailuoNote})
      )
        throw Error('当前阅读仅可保存主题笔记。');
    }
    if (record && Object.keys(fields).length) {
      const type = panelData?.recordTypes.get(record.typeId);
      if (!type || Object.keys(fields).some((key) => !type.fields.some((f) => f.id === key))) throw Error('记录类型已变化，请核对属性。');
      const values = applyFieldDraft(type.fields, fields, record.fields);
      const update = edit.operations.find((op) => !!op && typeof op === 'object' && 'type' in op && op.type === 'record.upsert') as
        | {value: RecordEntity}
        | undefined;
      if (update) update.value = {...update.value, fields: values};
      else edit.operations.unshift({type: 'record.upsert', expectedRevision: record.revision ?? 0, value: {...record, fields: values}});
    }
    const stillCurrent = () =>
      ws === latestWorkspace.current &&
      revision === revisionClock.current &&
      draftSession === currentSession() &&
      (!record || sameValue(record, workspaceRecord(ws, record.id))) &&
      (!edit.created || writing.scope === workspaceViewScope(cacheKeyRef.current, projectWriteContext.current.sessionId, ws));
    await submitEdit(ws, {
      action: {kind: 'edit', operations: edit.operations},
      canCommit: stillCurrent,
      origin: {kind: 'writer', id: item.id},
    });
    finishWriting(item.id, writing, edit);
  }

  return {
    noteWritingBlocked, writingBlocked, writingRecord, writer, readerWrite, extract, finishWriting,
    saveWriting
  };
}

export type WriterActions = ReturnType<typeof createWriterActions>;
