import {useEffect, useState} from 'react';
import {readExchange} from '../../workspace';
import {completeFields} from '../../FieldDefinitionEditor';
import {parseFieldValue} from '../../EditorFields';
import type {SchemaStyleImpact} from '../../../../../packages/workspace-commands/src/schema-style-impact.js';
import {editFailureMessage} from '../project/failures';
import {defaultRecordTypeFields} from './initial-fields';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {DraftActions} from '../drafts/createDraftActions';

type Inputs =
  Pick<WorkbenchState, 'schemaForm' | 'session' | 'drafts' | 'feedback' | 'records' | 'transitions'> &
  Pick<WorkspaceModel, 'catalogLabels' | 'authoredScene' | 'history'> &
  {draftActions: DraftActions};

export function useSchemaEditor({
  schemaForm: {
    schemaTargetId, recordTypeFields, setSchemaTargetId, setNewLabel, setRecordTypeFields,
    setMigrationDefaults, setConfirmSchemaDrop, setSuppressSchemaReminder, confirmSchemaDrop, schemaReview,
    newLabel, migrationDefaults, suppressSchemaReminder
  },
  session: {draftSession, ws, projectReadOnly, cacheKeyRef, latestWorkspace},
  drafts: {editorDraftRevision, draftClock},
  feedback: {setNotice},
  records: {setTypeId},
  transitions: {setMode},
  catalogLabels: {types},
  authoredScene: {projectRevision},
  history: {projectService, submitEdit},
  draftActions: {clearEditorDraft},
}: Inputs) {
  const existingDraftType = types.find((type) => type.id === schemaTargetId);
  const retainedFieldIds = new Set(recordTypeFields.map((field) => field.id));
  const originalFieldIds = new Set(existingDraftType?.fields.map((field) => field.id));
  const removedSchemaFields = existingDraftType?.fields.filter((field) => !retainedFieldIds.has(field.id)) ?? [];
  const addedSchemaFields = existingDraftType ? recordTypeFields.filter((field) => !originalFieldIds.has(field.id)) : [];
  const schemaImpactKey =
    existingDraftType && removedSchemaFields.length
      ? JSON.stringify([
          draftSession,
          projectRevision,
          editorDraftRevision,
          existingDraftType.id,
          removedSchemaFields.map((field) => field.id),
        ])
      : undefined;
  const [schemaImpactState, setSchemaImpactState] = useState<{
    key: string;
    impacts: SchemaStyleImpact[];
    uninspectable: string[];
    error?: string;
  }>();
  useEffect(() => {
    if (!ws || !existingDraftType || !schemaImpactKey) {
      setSchemaImpactState(undefined);
      return;
    }
    let active = true;
    const key = schemaImpactKey;
    void projectService
      .schemaImpact(
        existingDraftType.id,
        removedSchemaFields.map((field) => field.id),
      )
      .then(
        (result) => {
          if (active) setSchemaImpactState({key, ...result});
        },
        (error) => {
          if (active)
            setSchemaImpactState({key, impacts: [], uninspectable: [], error: error instanceof Error ? error.message : String(error)});
        },
      );
    return () => {
      active = false;
    };
  }, [schemaImpactKey]);
  const schemaImpact = schemaImpactState?.key === schemaImpactKey ? schemaImpactState : undefined;
  const schemaPreference = readExchange(ws?.exchangeState)?.mailuoEditorPreferences as Record<string, unknown> | undefined;
  const schemaReminderDisabled =
    !!schemaPreference &&
    typeof schemaPreference === 'object' &&
    !Array.isArray(schemaPreference) &&
    schemaPreference.format === 'mailuo-editor-preferences' &&
    schemaPreference.version === 1 &&
    schemaPreference.schemaDropReminderDisabled === true;
  function chooseSchemaTarget(id: string) {
    const existing = types.find((type) => type.id === id);
    setSchemaTargetId(existing?.id ?? '');
    setNewLabel(existing?.label ?? '');
    setRecordTypeFields(
      existing ? existing.fields.map((field, key) => ({...field, key, label: field.label ?? field.id})) : defaultRecordTypeFields(),
    );
    setMigrationDefaults({});
    setConfirmSchemaDrop(false);
    setSuppressSchemaReminder(false);
  }
  const publishSchema = async () => {
    if (schemaTargetId) {
      if (!ws || projectReadOnly) {
        setNotice('当前项目为只读，不能迁移类型；输入仍然保留。');
        return;
      }
      if (removedSchemaFields.length && !schemaReminderDisabled && !confirmSchemaDrop) {
        setNotice('请确认移除字段及其值。');
        return;
      }
      const review =
        !removedSchemaFields.length || schemaReminderDisabled
          ? {workspace: ws, key: cacheKeyRef.current, typeId: existingDraftType?.id, draftRevision: draftClock.current}
          : schemaReview.current;
      try {
        if (
          !review ||
          !ws ||
          review.workspace !== ws ||
          review.key !== cacheKeyRef.current ||
          review.typeId !== existingDraftType?.id ||
          review.draftRevision !== draftClock.current ||
          latestWorkspace.current !== ws ||
          cacheKeyRef.current !== review.key ||
          (!!removedSchemaFields.length && !schemaReminderDisabled && schemaReview.current !== review) ||
          review.draftRevision !== draftClock.current
        ) {
          setConfirmSchemaDrop(false);
          setNotice('工作区或确认状态已变化，请检查影响后重新确认；输入仍然保留。');
          return;
        }
        if (removedSchemaFields.length && !schemaImpact) throw Error('正在检查字段变更的影响，请稍后重试。');
        if (schemaImpact?.error) throw Error(schemaImpact.error);
        if (schemaImpact?.uninspectable.length) throw Error('部分视图的样式无法检查');
        const label = newLabel.trim();
        if (!label) throw Error('请填写记录类型名称。');
        const fields = completeFields(recordTypeFields),
          existing = ws.editor.schema.getRecordType(schemaTargetId);
        if (!existing) throw Error('该类型已不存在，请重新选择。');
        const defaults = Object.fromEntries(
          addedSchemaFields
            .filter((field) => Object.hasOwn(migrationDefaults, field.id) && migrationDefaults[field.id]?.trim())
            .map((field) => [field.id, parseFieldValue(field, migrationDefaults[field.id]!)]),
        );
        const plan = await projectService.previewSchemaMigration({
          next: {...existing, label, version: existing.version + 1, fields},
          drop: removedSchemaFields.map((field) => field.id),
          defaults,
          disableReminder: suppressSchemaReminder && !schemaReminderDisabled,
        });
        if (latestWorkspace.current !== ws || cacheKeyRef.current !== review.key || draftClock.current !== review.draftRevision)
          throw Error('工作区或输入已变化，请重新操作');
        await submitEdit(ws, {commit: () => projectService.commitSchemaMigration(plan)});
        setTypeId(existing.id);
        setMode('record');
        clearEditorDraft();
        setNotice('已更新工作区');
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setNotice(
          editFailureMessage(
            error,
            `操作未执行：${/cannot (?:remove|clear|preserve).*unknown/i.test(message) ? '受影响的样式含无法识别的数据，请检查后再操作。' : message}；输入仍然保留。`,
          ),
        );
        return;
      }
    }
    if (!ws || projectReadOnly) return;
    try {
      const label = newLabel.trim();
      if (!label) throw Error('请填写记录类型名称。');
      const revision = draftClock.current,
        plan = await projectService.previewSchemaMigration({
          mode: 'publish',
          target: 'record',
          value: {label, version: 1, fields: completeFields(recordTypeFields)},
        });
      if (latestWorkspace.current !== ws || draftClock.current !== revision) throw Error('工作区或输入已变化，请重新操作');
      await submitEdit(ws, {commit: () => projectService.commitSchemaMigration(plan)});
      setTypeId(plan.typeId ?? '');
      setMode('record');
      clearEditorDraft();
      setNotice('已更新工作区');
    } catch (error) {
      setNotice(editFailureMessage(error, `操作未执行：${String(error)}`));
    }
  };

  return {
    existingDraftType, removedSchemaFields, addedSchemaFields, schemaImpact, schemaReminderDisabled,
    chooseSchemaTarget, publishSchema
  };
}

export type SchemaEditor = ReturnType<typeof useSchemaEditor>;
