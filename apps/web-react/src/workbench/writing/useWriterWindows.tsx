import {useLayoutEffect, useRef} from 'react';
import type {AuthoredDisplayConfig} from '../../../../../packages/core-model/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {readExchange, workspaceRecord} from '../../workspace';
import {ComparisonBodies} from '../../ReadingObservations';
import type {WritingWindow} from '../../useWritingWindows';
import {WritingDialog} from '../../WritingDialog';
import type {WritingSession} from '../../topic-writing';
import {fieldText, FieldInput} from '../../EditorFields';
import {AUTHORED_DISPLAY_KEY} from '../../../../../packages/view-engine/src/index.js';
import {workspaceViewScope} from '../project/view-scope';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {TopicCommands} from '../canvas/useTopicCommands';
import type {WriterActions} from './createWriterActions';
import type {Panels} from '../panels/usePanels';
import type {RecoveryActions} from '../drafts/useRecoveryActions';

type Inputs =
  Pick<WorkbenchState, 'layers' | 'transitions' | 'session' | 'selection' | 'dock' | 'catalog' | 'drafts'> &
  Pick<WorkspaceModel, 'views' | 'catalogLabels' | 'selectedItems' | 'history'> &
  {
    topicCommands: TopicCommands; writerActions: WriterActions; panels: Panels;
    recoveryActions: RecoveryActions;
  };

export function useWriterWindows({
  layers: {layerWorkspaceMode},
  transitions: {mode},
  session: {
    projectReadOnly, ws, revision, externalRevision, draftSession, latestWorkspace, cacheKeyRef,
    projectWriteContext
  },
  selection: {canvasSelection},
  dock: {editors},
  catalog: {panelData, snapshot},
  drafts: {draftClock},
  views: {viewScopeId, authoredConfig},
  catalogLabels: {selectedRecord, workspaceCitations, referenceRecordNames, referenceSourceNames, referencesFor},
  selectedItems: {selectedNodeDisplay},
  history: {historyOutcome},
  topicCommands: {focusTopicCanvas},
  writerActions: {writingRecord, noteWritingBlocked, writingBlocked, saveWriting, finishWriting},
  panels: {editorTitle, visibleDock},
  recoveryActions: {recoverHistoryOutcome},
}: Inputs) {
  // Native dialog.close() restores the launcher. After writing on the
  // selected canvas node, Enter must continue the map, not reopen that note.
  const closingWriter = useRef<WritingSession | undefined>(undefined);
  useLayoutEffect(() => {
    const closed = closingWriter.current;
    closingWriter.current = undefined;
    if (
      !closed ||
      closed.scope !== viewScopeId ||
      layerWorkspaceMode !== 'edit' ||
      mode !== 'explore' ||
      projectReadOnly ||
      !closed.record ||
      closed.record.id !== selectedRecord?.id ||
      closed.parentId !== selectedNodeDisplay?.nodeDisplayId ||
      canvasSelection.length !== 1 ||
      document.querySelector('dialog:modal')
    )
      return;
    focusTopicCanvas();
  }, [editors.windows]);
  const autoFloating = editors.floating.filter((item) => !item.frame);
  function renderWriter(item: WritingWindow) {
    if (!ws || !workspaceCitations?.evidence) return null;
    const pinned = item.placement !== 'modal',
      base = item.session;
    const current = base.record && workspaceRecord(ws, base.record.id);
    // Clean inspectors follow undo and redo. A dirty editor keeps its own
    // immutable record basis while edits to unrelated records may proceed.
    const writing =
      pinned && current && !item.dirty && base.record !== current
        ? {...base, ...writingRecord(current, editorTitle(item)), revision}
        : base;
    const stale =
      item.conflict || !!externalRevision || (pinned ? !current || !sameValue(current, writing.record) : writing.revision !== revision);
    const type = pinned && writing.record && panelData?.recordTypes.get(writing.record.typeId);
    const canCreate =
      !pinned ||
      (writing.scope === viewScopeId &&
        !!authoredConfig?.nodeDisplays.some(
          (node) => node.id === writing.parentId && node.entityId === writing.record?.id && node.layerId === writing.layerId,
        ));
    const compared = writing.noteOnly && writing.comparedRecordId && snapshot?.records.get(writing.comparedRecordId);
    return (
      <WritingDialog
        key={item.id}
        item={item}
        slot={autoFloating.indexOf(item)}
        count={autoFloating.length}
        session={writing}
        stale={stale}
        blocked={!!(writing.noteOnly ? noteWritingBlocked : writingBlocked)}
        canCreate={canCreate}
        readingReference={
          compared && writing.record && panelData ? (
            <ComparisonBodies
              primary={writing.record}
              other={compared}
              p={{
                presentation: ws.presentation,
                schema: panelData.schema,
                labelField: ws.presentation.fieldRoles.label,
                dateField: ws.presentation.fieldRoles.date,
                citations: workspaceCitations.evidence,
                recordName: (id) => referenceRecordNames.get(id) ?? '未命名记录',
                sourceName: (id) => referenceSourceNames.get(id) ?? '未命名来源',
              }}
            />
          ) : undefined
        }
        visible={item.placement === 'modal' || item.placement === 'floating' || item === visibleDock}
        level={item.id === editors.stack.at(-1) ? 38 : Math.min(37, 22 + editors.stack.indexOf(item.id))}
        onRaise={() => editors.raise(item.id)}
        onPlace={(where) => editors.place(item.id, where)}
        onFrame={(frame) => editors.patch(item.id, {frame})}
        onDirty={(dirty) => editors.patch(item.id, {dirty, session: writing})}
        onInputChange={() => {
          draftClock.current++;
        }}
        properties={
          type
            ? (values, change, prefix) =>
                type.fields.map((field) => (
                  <FieldInput
                    key={field.id}
                    idPrefix={prefix}
                    field={field}
                    references={referencesFor(field)}
                    value={Object.hasOwn(values, field.id) ? values[field.id] : fieldText(writing.record!.fields[field.id])}
                    onChange={(value) => change(field.id, value)}
                  />
                ))
            : undefined
        }
        snapshot={workspaceCitations.evidence}
        sourceTitle={(id) => referenceSourceNames.get(id) ?? '未命名来源'}
        config={authoredConfig}
        recordName={(id) => referenceRecordNames.get(id) ?? '未命名记录'}
        onClose={() => {
          if (!pinned && !writing.noteOnly && writing.parentId) closingWriter.current = writing;
          editors.close(item.id);
        }}
        onSave={(edit, fields) => saveWriting(item, writing, edit, fields)}
        onRecover={
          historyOutcome?.session === draftSession && historyOutcome.writerId === item.id
            ? async (edit) => {
                const result = await recoverHistoryOutcome((message) => {
                  throw Error(message);
                });
                if (result?.outcome !== 'committed') {
                  const next = latestWorkspace.current;
                  if (
                    result &&
                    next &&
                    writing.scope === workspaceViewScope(cacheKeyRef.current, projectWriteContext.current.sessionId, next) &&
                    sameValue(readExchange(ws?.exchangeState), readExchange(next.exchangeState))
                  )
                    editors.patch(item.id, {session: {...writing, revision: result.revision}});
                  return false;
                }
                if (result.superseded) {
                  // The receipt proves publication, even if a later operation changed
                  // the project. Do not generate new IDs for a committed child.
                  const next = latestWorkspace.current,
                    created = edit.created;
                  const display = next?.view[AUTHORED_DISPLAY_KEY] as AuthoredDisplayConfig | undefined;
                  if (
                    !created ||
                    !next ||
                    next.view.id !== created.viewId ||
                    !workspaceRecord(next, created.recordId) ||
                    !display?.nodeDisplays.some((n) => n.id === created.nodeId && n.entityId === created.recordId)
                  ) {
                    editors.patch(item.id, {conflict: true});
                    throw Error('操作已提交，项目已有后续修改。请保留草稿并核对最新内容。');
                  }
                }
                finishWriting(item.id, writing, edit);
                return true;
              }
            : undefined
        }
      />
    );
  }

  return {renderWriter};
}
