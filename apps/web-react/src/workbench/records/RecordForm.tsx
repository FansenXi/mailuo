import {EditButton} from '../../EditButton';
import {InstanceImportPanel} from '../../InstanceImportPanel';
import {FieldLiterature} from '../../FieldLiterature';
import {RecordSources} from '../../RecordReading';
import {RecordPositionPanel} from '../../RecordPositionPanel';
import {FieldInput} from '../../EditorFields';
import {getName} from '../../record-labels';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState,
    'transitions' | 'records' | 'catalog' | 'session' | 'live' | 'drafts' | 'positions' | 'feedback'
  > &
  Pick<WorkspaceModel, 'selectedItems' | 'views' | 'catalogLabels' | 'history' | 'readingPlan'> &
  Pick<EditOperations, 'citations' | 'draftActions' | 'fields' | 'positionInput' | 'viewInput'> &
  Pick<WorkspaceActions, 'topicCommands' | 'availability' | 'layerChanges' | 'writerActions' | 'recordEditor'>;

export function RecordForm({
  transitions: {mode},
  records: {recordDraftTarget, typeId, setTypeId, setValues, values, firstNodeName, createRecordButton},
  catalog: {snapshot},
  session: {projectReadOnly, ws, draftSession, latestWorkspace, currentSession},
  live: {liveInputs, invalidPositionValues, liveInputRevision},
  drafts: {
    literatureDrafts, confirmedLiterature, setConfirmedLiterature, changeLiteratureDraft, requestDraftAction,
    editorDraftDirty, touchEditorDraft
  },
  positions: {setPositionHistoryDraft},
  feedback: {setNotice},
  selectedItems: {selectedNodeDisplay, semanticConfig},
  views: {appearances, layerName, viewScopeId, authoredConfig},
  catalogLabels: {
    editedRecord, workspaceCitations, chosenType, referenceSourceNames, types, typeOptions, referencesFor,
    literature, fieldReferences, empty, firstNodeForm, selectedRecord, selectedName
  },
  history: {historyOutcome, canPanelUndo, canPanelRedo, writingWorkspace, projectService, submitEdit},
  readingPlan: {revealedEditingLayer},
  citations: {citationActions},
  draftActions: {clearEditorDraft, changeRecordValues},
  fields: {beginRecordField, liveRecordGroup, queueRecordField, editFieldLiterature},
  positionInput: {queuePosition},
  viewInput: {persistViewChange},
  topicCommands: {topicTools, leaveRecordForTopic},
  availability: {recordLayerId, explicitRecordLayer},
  layerChanges: {authoringLayerSelector},
  writerActions: {writer},
  recordEditor: {resumeFieldOnEnter, createRecordOnEnter, createRecord, startNewRecord},
}: Inputs) {
  return (
    <>
      {mode === 'record' && (
        <div className="form">
          {recordDraftTarget &&
            selectedNodeDisplay &&
            snapshot?.records.size === 1 &&
            !projectReadOnly &&
            topicTools.addActions(leaveRecordForTopic)}
          {recordDraftTarget ? (
            <p className="help">
              正在编辑：{getName(snapshot?.records.get(recordDraftTarget.record.id), ws?.presentation)}
              {(appearances.get(recordDraftTarget.record.id) ?? 0) > 1 &&
                ' · 同步更新 ' + appearances.get(recordDraftTarget.record.id) + ' 处显示'}
            </p>
          ) : recordLayerId ? (
            <p className="help" role="status">
              目标图层：{explicitRecordLayer?.name ?? '原图层已不存在'}
              {explicitRecordLayer && !explicitRecordLayer.visible ? '（临时显示，保存后仍隐藏）' : ''}
            </p>
          ) : (
            authoringLayerSelector()
          )}
          {editedRecord && snapshot && citationActions && workspaceCitations?.evidence && (
            <RecordSources
              key={JSON.stringify([draftSession, editedRecord.id])}
              editing
              writer={writer}
              record={editedRecord}
              type={chosenType}
              snapshot={snapshot}
              citations={workspaceCitations.evidence}
              citationActions={citationActions}
              title={getName(editedRecord, ws?.presentation) || '未命名记录'}
              sourceName={(id) => referenceSourceNames.get(id) ?? '未命名来源'}
            />
          )}
          {!recordDraftTarget && types.length > 0 && (
            <label className="field">
              记录类型
              <select
                value={typeId}
                onChange={(e) => {
                  setTypeId(e.target.value);
                  setValues({});
                  clearEditorDraft();
                }}
              >
                <option value="">默认空类型</option>
                {typeOptions.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {chosenType ? (
            chosenType.fields.map((f) => {
              const references = referencesFor(f),
                discrete = !!references || f.dataType === 'boolean' || !!f.validation?.choices;
              const currentRecord = editedRecord;
              const literatureKey = JSON.stringify([draftSession, currentRecord?.id, f.id]);
              return (
                <div
                  key={f.id}
                  data-live-property={recordDraftTarget ? 'true' : undefined}
                  onKeyDownCapture={(event) => resumeFieldOnEnter(event, f, 'record')}
                  onKeyDown={createRecordOnEnter}
                >
                  <FieldInput
                    field={f}
                    references={references}
                    value={Object.hasOwn(values, f.id) ? (values[f.id] ?? '') : ''}
                    live={!!recordDraftTarget}
                    onFocus={() => {
                      if (recordDraftTarget && !discrete) beginRecordField(f);
                    }}
                    onBlur={() => {
                      if (liveRecordGroup.current?.fieldId === f.id) {
                        liveInputs.close(liveRecordGroup.current.id);
                        liveRecordGroup.current = undefined;
                      }
                    }}
                    onCompositionStart={() => {
                      if (liveRecordGroup.current?.fieldId === f.id) liveRecordGroup.current.composing = true;
                    }}
                    onCompositionEnd={(value) => {
                      if (liveRecordGroup.current?.fieldId === f.id) liveRecordGroup.current.composing = false;
                      queueRecordField(f, value);
                    }}
                    onChange={(value) =>
                      recordDraftTarget ? queueRecordField(f, value, discrete) : changeRecordValues({...values, [f.id]: value})
                    }
                  />
                  {currentRecord &&
                    (literature ? (
                      <FieldLiterature
                        key={literatureKey}
                        fieldLabel={f.label ?? f.id}
                        sourceIds={literature.fields.find((item) => item.fieldId === f.id)?.sourceIds ?? []}
                        options={fieldReferences['source-reference']}
                        disabled={projectReadOnly}
                        title={literatureDrafts[literatureKey] ?? ''}
                        confirmedTitle={confirmedLiterature[literatureKey]}
                        outcomePending={historyOutcome?.session === draftSession}
                        onTitleChange={(value) => {
                          if (confirmedLiterature[literatureKey] !== undefined && value !== confirmedLiterature[literatureKey])
                            setConfirmedLiterature((previous) => {
                              const next = {...previous};
                              delete next[literatureKey];
                              return next;
                            });
                          changeLiteratureDraft(literatureKey, value);
                        }}
                        onRequestClose={(close) => {
                          requestDraftAction(
                            {kind: 'record', session: draftSession, recordId: currentRecord.id},
                            !!literatureDrafts[literatureKey]?.trim(),
                            'close',
                            () => {
                              changeLiteratureDraft(literatureKey, '');
                              close();
                            },
                          );
                        }}
                        onChange={(action) => editFieldLiterature(currentRecord.id, f.id, action)}
                      />
                    ) : (
                      <p role="alert">资料文献关联包含无法识别的数据，不能修改关联。</p>
                    ))}
                </div>
              );
            })
          ) : (
            <label className="field">
              名称
              <input
                ref={firstNodeName}
                autoFocus={empty && !types.length}
                value={values.name ?? ''}
                onKeyDown={createRecordOnEnter}
                onChange={(event) => changeRecordValues({...values, name: event.target.value})}
                placeholder="未命名节点"
              />
            </label>
          )}
          {!recordDraftTarget && (
            <EditButton
              className="primary"
              disabled={
                historyOutcome?.session === draftSession ||
                (!!recordLayerId && !(explicitRecordLayer?.visible || recordLayerId === revealedEditingLayer))
              }
              ref={createRecordButton}
              onAction={createRecord}
            >
              {firstNodeForm ? '创建节点' : '创建新记录'}
            </EditButton>
          )}
          {recordDraftTarget && selectedRecord && !semanticConfig && selectedNodeDisplay && (
            <p className="help">下方坐标仅影响「{layerName(selectedNodeDisplay.layerId)}」中的此处显示。</p>
          )}
          {ws && selectedRecord && !semanticConfig && (
            <RecordPositionPanel
              key={JSON.stringify([viewScopeId, selectedRecord.id])}
              recordId={selectedRecord.id}
              name={selectedName}
              position={
                selectedNodeDisplay && authoredConfig
                  ? authoredConfig.nodeDisplays.find((node) => node.id === selectedNodeDisplay.nodeDisplayId)?.position
                  : ws.view.positions[selectedRecord.id]
              }
              canUndo={canPanelUndo}
              canRedo={canPanelRedo}
              historyBlocked={editorDraftDirty}
              onDraftChange={setPositionHistoryDraft}
              onDraftInput={touchEditorDraft}
              draftCache={invalidPositionValues}
              draftKey={JSON.stringify([draftSession, ws.view.id, selectedRecord.id, selectedNodeDisplay?.nodeDisplayId])}
              outcomePending={historyOutcome?.session === draftSession}
              inputRevision={liveInputRevision}
              onLivePosition={(value, group, cancel, axis, input) =>
                queuePosition(value, group, cancel, ws.view.id, selectedRecord.id, selectedNodeDisplay?.nodeDisplayId, axis, input)
              }
              onEdit={persistViewChange}
            />
          )}
          {recordDraftTarget && (
            <button type="button" className="zoom-chip" onClick={() => startNewRecord()}>
              新建记录
            </button>
          )}
          {ws && (
            <div data-record-import>
              <InstanceImportPanel
                onPreview={async (content) => {
                  await liveInputs.idle();
                  const current = latestWorkspace.current,
                    session = currentSession();
                  if (!current || writingWorkspace.current || projectReadOnly || liveInputs.hasUnprocessed(session))
                    throw Error('请先处理当前输入，再预览实例导入。');
                  const plan = await projectService.previewInstanceImport(content);
                  if (latestWorkspace.current !== current) throw Error('工作区已变化，请重新预览实例导入');
                  return plan;
                }}
                onImport={async (plan) => {
                  const current = latestWorkspace.current;
                  await liveInputs.idle();
                  const session = currentSession();
                  if (
                    !current ||
                    writingWorkspace.current ||
                    projectReadOnly ||
                    latestWorkspace.current !== current ||
                    liveInputs.hasUnprocessed(session)
                  )
                    throw Error('工作区已变化，请重新预览实例导入');
                  try {
                    await submitEdit(current, {commit: () => projectService.commitInstanceImport(plan)});
                  } catch (error) {
                    if (error instanceof Error && /stale|baseline|缓存|其他标签页|changed/i.test(error.message))
                      throw Error('工作区已变化，请重新预览实例导入');
                    throw error;
                  }
                  touchEditorDraft();
                  setNotice('实例已导入，可撤销本次导入');
                }}
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}
