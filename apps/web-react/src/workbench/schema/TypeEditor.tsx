import {readFieldSources} from '../../../../../packages/core-model/src/field-sources.js';
import {PublishedTypes} from '../../PublishedTypes';
import {SchemaImportPanel} from '../../SchemaImportPanel';
import {RelationSchemaPanel} from '../../RelationSchemaPanel';
import {FieldDefinitionEditor} from '../../FieldDefinitionEditor';
import {FieldInput} from '../../EditorFields';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';

type Inputs =
  Pick<WorkbenchState,
    'transitions' | 'session' | 'catalog' | 'schemaForm' | 'drafts' | 'files' | 'records' | 'relations' |
    'feedback'
  > &
  Pick<WorkspaceModel, 'authoredScene' | 'catalogLabels' | 'history'> &
  Pick<EditOperations, 'schemaEditor' | 'draftActions'>;

export function TypeEditor({
  transitions: {mode, modeRef, setMode},
  session: {ws, draftSession, projectReadOnly, cacheKeyRef},
  catalog: {snapshot},
  schemaForm: {
    typeTarget, schemaTargetId, newLabel, setNewLabel, recordTypeFields, setRecordTypeFields,
    setConfirmSchemaDrop, migrationDefaults, setMigrationDefaults, confirmSchemaDrop, schemaReview,
    suppressSchemaReminder, setSuppressSchemaReminder
  },
  drafts: {editorDraftDirty, editorDraftDirtyRef, markEditorDraft, draftClock},
  files: {projectPreparing},
  records: {typeId, setTypeId, setValues},
  relations: {
    relationType, setRelationType, setRelRoles, setRelationValues, setActiveRelationRole, setEditingRelation
  },
  feedback: {setNotice},
  authoredScene: {canvasSchema},
  catalogLabels: {typeOptions, relationTypeOptions, types, referencesFor},
  history: {historyOutcome, projectService, submitEdit, writingWorkspace},
  schemaEditor: {
    chooseSchemaTarget, existingDraftType, addedSchemaFields, removedSchemaFields, schemaReminderDisabled,
    schemaImpact, publishSchema
  },
  draftActions: {clearEditorDraft},
}: Inputs) {
  return (
    <>
      {mode === 'schema' && (
        <div className="form">
          {ws && snapshot && canvasSchema && (
            <PublishedTypes
              key={draftSession}
              first={typeTarget}
              schema={canvasSchema}
              snapshot={snapshot}
              recordNames={typeOptions}
              relationNames={relationTypeOptions}
              hasDraft={editorDraftDirty}
              disabled={projectReadOnly || projectPreparing || !!historyOutcome}
              review={({target, id, version}) =>
                projectService.previewSchemaMigration({mode: 'remove', target, id, expectedVersion: version})
              }
              commit={async (plan) => {
                const intent = plan.intent;
                if (!('mode' in intent) || intent.mode !== 'remove' || !plan.removal?.canCommit) throw Error('请重新检查类型用途。');
                const valid = () =>
                  modeRef.current === 'schema' &&
                  !editorDraftDirtyRef.current &&
                  projectService.historyState()?.revision === plan.revision;
                await submitEdit(ws, {commit: () => projectService.commitSchemaMigration(plan), canCommit: valid});
                if (intent.target === 'record') {
                  if (typeId === intent.id) {
                    setTypeId('');
                    setValues({});
                  }
                  if (schemaTargetId === intent.id) chooseSchemaTarget('');
                } else if (relationType === intent.id) {
                  setRelationType('');
                  setRelRoles({});
                  setRelationValues({});
                }
                setNotice('已删除类型，可撤销。');
              }}
            />
          )}
          {typeTarget === 'record' ? (
            <>
              {!!types.length && (
                <label className="field">
                  记录类型操作
                  <select data-inspector-navigation value={schemaTargetId} onChange={(event) => chooseSchemaTarget(event.target.value)}>
                    <option value="">新建记录类型</option>
                    {typeOptions.map((type) => (
                      <option key={type.id} value={type.id}>
                        修改「{type.label}」
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="field">
                类型名称
                <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} />
              </label>
              <FieldDefinitionEditor
                title="记录字段"
                addLabel="添加记录字段"
                fields={recordTypeFields}
                onChange={(fields) => {
                  if (fields.length !== recordTypeFields.length) markEditorDraft();
                  setRecordTypeFields(fields);
                  setConfirmSchemaDrop(false);
                }}
              />
              {existingDraftType && (
                <>
                  <p className="help">
                    迁移影响 {[...(snapshot?.records.values() ?? [])].filter((record) => record.typeId === existingDraftType.id).length}{' '}
                    条现有记录。修改字段名称会保留它的值。
                  </p>
                  {addedSchemaFields.map((field) => (
                    <FieldInput
                      key={field.id}
                      references={referencesFor(field)}
                      field={{...field, label: `为旧记录填写「${field.label || '新字段'}」默认值`, required: false}}
                      value={Object.hasOwn(migrationDefaults, field.id) ? (migrationDefaults[field.id] ?? '') : ''}
                      onChange={(value) => setMigrationDefaults((previous) => ({...previous, [field.id]: value}))}
                    />
                  ))}
                  {!!removedSchemaFields.length && !schemaReminderDisabled && !!schemaImpact?.impacts.length && (
                    <section aria-label="字段变更对样式和标签的影响">
                      <p>删除字段时会清理失效的专属样式规则和标签引用；其他类型仍使用的共享配置保留。相关节点的颜色或标签可能回退。</p>
                      <ul>
                        {schemaImpact.impacts.map((impact, index) => (
                          <li key={`${impact.viewId}:${impact.kind}:${impact.location}:${impact.fieldId}:${index}`}>
                            {impact.viewName} · {impact.location} ·{' '}
                            {removedSchemaFields.find((field) => field.id === impact.fieldId)?.label ?? impact.fieldId}（
                            {impact.scope === 'type' ? '仅此类型' : impact.scope === 'shared' ? '共享配置' : '此节点显示'}）
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                  {!!removedSchemaFields.length && !schemaReminderDisabled && (
                    <p>
                      删除字段时将同时解除该字段的文献关联，文献保留。受影响关联：
                      {[...(snapshot?.records.values() ?? [])]
                        .filter((record) => record.typeId === existingDraftType?.id)
                        .reduce(
                          (total, record) =>
                            total +
                            (readFieldSources(record.mailuoFieldSources, existingDraftType?.fields ?? [])
                              ?.fields.filter((entry) => removedSchemaFields.some((field) => field.id === entry.fieldId))
                              .reduce((count, entry) => count + entry.sourceIds.length, 0) ?? 0),
                          0,
                        )}{' '}
                      条。
                    </p>
                  )}
                  {!!removedSchemaFields.length && !!schemaImpact?.uninspectable.length && (
                    <p role="alert">无法检查这些视图的样式：{schemaImpact.uninspectable.join('、')}。请先检查，当前不能执行删除。</p>
                  )}
                  {!!removedSchemaFields.length && schemaImpact?.error && <p role="alert">无法检查字段影响：{schemaImpact.error}</p>}
                  {!!removedSchemaFields.length && !schemaReminderDisabled && (
                    <label className="field">
                      <input
                        type="checkbox"
                        checked={confirmSchemaDrop}
                        onChange={(event) => {
                          const checked = event.target.checked;
                          schemaReview.current =
                            checked && ws
                              ? {workspace: ws, key: cacheKeyRef.current, typeId: existingDraftType.id, draftRevision: draftClock.current}
                              : undefined;
                          setConfirmSchemaDrop(checked);
                        }}
                      />
                      确认移除字段「{removedSchemaFields.map((field) => field.label ?? field.id).join('、')}」及其值
                    </label>
                  )}
                  {!!removedSchemaFields.length && !schemaReminderDisabled && (
                    <label className="field">
                      <input
                        type="checkbox"
                        checked={suppressSchemaReminder}
                        onChange={(event) => {
                          setSuppressSchemaReminder(event.target.checked);
                          if (schemaReview.current) schemaReview.current = {...schemaReview.current, draftRevision: draftClock.current};
                        }}
                      />
                      本项目不再提醒
                    </label>
                  )}
                </>
              )}
              <button className="primary" onClick={publishSchema}>
                {existingDraftType ? '执行类型迁移' : '创建记录类型'}
              </button>
              {ws && (
                <SchemaImportPanel
                  onPublish={async (value) => {
                    if (writingWorkspace.current) throw Error('请等待当前工作区操作完成');
                    const plan = await projectService.previewSchemaMigration({mode: 'publish', target: 'record', value});
                    await submitEdit(ws, {commit: () => projectService.commitSchemaMigration(plan)});
                    setTypeId(value.id);
                    setValues({});
                    setMode('record');
                    clearEditorDraft();
                    setNotice('已导入记录类型');
                  }}
                />
              )}
            </>
          ) : (
            ws && (
              <RelationSchemaPanel
                recordTypes={typeOptions}
                onStructureChange={markEditorDraft}
                onPublish={async (value) => {
                  if (writingWorkspace.current) throw Error('请等待当前工作区操作完成');
                  const plan = await projectService.previewSchemaMigration({mode: 'publish', target: 'relation', value});
                  await submitEdit(ws, {commit: () => projectService.commitSchemaMigration(plan)});
                  setActiveRelationRole(null);
                  setRelationType(value.id);
                  setEditingRelation(undefined);
                  setRelRoles({});
                  setRelationValues({});
                  setMode('relation');
                  clearEditorDraft();
                  setNotice('已发布关系类型');
                }}
              />
            )
          )}
        </div>
      )}
    </>
  );
}
