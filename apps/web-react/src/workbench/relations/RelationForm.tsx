import {EditButton} from '../../EditButton';
import {roleLabel} from '../../../../../packages/presentation-engine/src/role-label.js';
import {ReferenceSelect} from '../../ReferenceSelect';
import {RelationRolePicker} from '../../RelationRolePicker';
import {directPair} from '../../relation-semantic-form';
import {FieldInput} from '../../EditorFields';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState, 'transitions' | 'relations' | 'catalog' | 'drafts' | 'live' | 'session'> &
  Pick<WorkspaceModel, 'tools' | 'catalogLabels' | 'views' | 'history'> &
  Pick<EditOperations, 'fields' | 'modeSwitch'> &
  Pick<WorkspaceActions, 'relationEditor' | 'lineOptions' | 'lineDetails' | 'layerChanges' | 'recordEditor'>;

export function RelationForm({
  transitions: {mode},
  relations: {
    relationParticipantNotice, savingRelation, editingRelation, relationType, setRelationType,
    setActiveRelationRole, setRelRoles, setRelationDisplayChoices, setRelationValues, relRoles,
    activeRelationRole, setRelationError, setRelationParticipantNotice, relationDisplayChoices, relationValues,
    relationError
  },
  catalog: {snapshot},
  drafts: {markEditorDraft, editorDraftDirty},
  live: {liveInputs},
  session: {draftSession},
  tools: {canvasLinkCompletion},
  catalogLabels: {
    referenceRecordNames, relationTypeOptions, relationDraftType, fieldReferences, chosenRelation,
    referencesFor
  },
  views: {authoredConfig, authoringLayer},
  history: {historyOutcome},
  fields: {beginRelationField, liveRelationGroup, queueRelationField},
  modeSwitch: {changeMode},
  relationEditor: {showRelation, addRelationParticipant, loadRelationDraft, createRelation},
  lineOptions: {relationReferences},
  lineDetails: {relationDetails},
  layerChanges: {authoringLayerSelector},
  recordEditor: {resumeFieldOnEnter},
}: Inputs) {
  return (
    <>
      {mode === 'relation' && (
        <div className="form relation-editor">
          <span className="sr-only" role="status">
            {relationParticipantNotice}
          </span>
          {canvasLinkCompletion && (
            <div className="relation-endpoints" role="status">
              <span>
                起点 <strong>{referenceRecordNames.get(canvasLinkCompletion.sourceRecordId) ?? '未命名节点'}</strong>
              </span>
              <span>
                终点 <strong>{referenceRecordNames.get(canvasLinkCompletion.targetRecordId) ?? '未命名节点'}</strong>
              </span>
            </div>
          )}
          <fieldset className="relation-draft-fields" disabled={savingRelation} data-inspector-navigation>
            <ReferenceSelect
              label="现有关系"
              value={editingRelation?.id ?? ''}
              placeholder="新建关系"
              onChange={showRelation}
              options={relationReferences()}
            />
          </fieldset>
          {editingRelation && snapshot?.relations.get(editingRelation.id)?.mailuoSemantics && directPair(editingRelation) ? (
            relationDetails(snapshot.relations.get(editingRelation.id)!)
          ) : (
            <>
              <fieldset className="relation-draft-fields" disabled={savingRelation}>
                <label className="field">
                  关系类型
                  <select
                    value={relationType}
                    disabled={!!editingRelation}
                    onChange={(e) => {
                      setRelationType(e.target.value);
                      setActiveRelationRole(null);
                      setRelRoles({});
                      setRelationDisplayChoices({});
                      setRelationValues({});
                    }}
                  >
                    <option value="">待分类关系</option>
                    {relationTypeOptions.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </label>
                {!editingRelation && !canvasLinkCompletion && authoringLayerSelector()}
                {Object.entries(relationDraftType?.roles ?? {}).map(([role, rule]) => {
                  const participants = relRoles[role] ?? [],
                    title = roleLabel(role, rule.label);
                  const name = (id: string) => referenceRecordNames.get(id) ?? '找不到原记录';
                  const options = fieldReferences['record-reference'];
                  return (
                    <RelationRolePicker
                      key={role}
                      rule={rule}
                      title={title}
                      participants={participants}
                      name={name}
                      options={
                        rule.allowedTypes?.length
                          ? options.filter((record) => rule.allowedTypes!.includes(snapshot?.records.get(record.id)?.typeId ?? ''))
                          : options
                      }
                      picking={activeRelationRole === role}
                      onPick={() => setActiveRelationRole((current) => (current === role ? null : role))}
                      onAdd={(id) => addRelationParticipant(role, id)}
                      onRemove={(index) => {
                        const id = participants[index]!;
                        setRelRoles((old) => ({...old, [role]: participants.filter((_, position) => position !== index)}));
                        markEditorDraft();
                        setRelationError('');
                        setRelationParticipantNotice('已移除' + title + '「' + name(id) + '」');
                      }}
                    />
                  );
                })}
                {!editingRelation &&
                  authoredConfig &&
                  Object.entries(relationDraftType?.roles ?? {}).flatMap(([role, rule]) =>
                    (relRoles[role] ?? []).map((id) => {
                      if (id === canvasLinkCompletion?.sourceRecordId || id === canvasLinkCompletion?.targetRecordId) return null;
                      const displays = authoredConfig.nodeDisplays.filter(
                        (node) => (canvasLinkCompletion || node.layerId === authoringLayer?.id) && node.entityId === id,
                      );
                      if (displays.length <= 1) return null;
                      const key = JSON.stringify([role, id]),
                        name = referenceRecordNames.get(id) ?? '找不到原记录';
                      return (
                        <label key={key} className="field">
                          {roleLabel(role, rule.label)}「{name}」的显示位置
                          <select
                            value={relationDisplayChoices[key] ?? ''}
                            onChange={(event) => {
                              const display = event.currentTarget.value;
                              setRelationDisplayChoices((old) => ({...old, [key]: display}));
                              markEditorDraft();
                              setRelationError('');
                            }}
                          >
                            <option value="">请选择</option>
                            {displays.map((display, position) => (
                              <option key={display.id} value={display.id}>
                                第 {position + 1} 处{display.position ? `（${display.position.x}, ${display.position.y}）` : ''}
                              </option>
                            ))}
                          </select>
                        </label>
                      );
                    }),
                  )}
                {chosenRelation?.fields?.map((f) => {
                  const references = referencesFor(f),
                    discrete = !!references || f.dataType === 'boolean' || !!f.validation?.choices;
                  return (
                    <div
                      key={f.id}
                      data-live-property={editingRelation ? 'true' : undefined}
                      onKeyDownCapture={(event) => resumeFieldOnEnter(event, f, 'relation')}
                    >
                      <FieldInput
                        field={f}
                        references={references}
                        value={Object.hasOwn(relationValues, f.id) ? (relationValues[f.id] ?? '') : ''}
                        live={!!editingRelation}
                        onFocus={() => {
                          if (editingRelation && !discrete) beginRelationField(f);
                        }}
                        onBlur={() => {
                          if (liveRelationGroup.current?.fieldId === f.id) {
                            liveInputs.close(liveRelationGroup.current.id);
                            liveRelationGroup.current = undefined;
                          }
                        }}
                        onCompositionStart={() => {
                          if (liveRelationGroup.current?.fieldId === f.id) liveRelationGroup.current.composing = true;
                        }}
                        onCompositionEnd={(value) => {
                          if (liveRelationGroup.current?.fieldId === f.id) liveRelationGroup.current.composing = false;
                          if (editingRelation) queueRelationField(f, value);
                        }}
                        onChange={(value) => {
                          if (editingRelation) queueRelationField(f, value, discrete);
                          else {
                            setRelationValues((old) => ({...old, [f.id]: value}));
                          }
                        }}
                      />
                    </div>
                  );
                })}
              </fieldset>
              {(!editingRelation || editorDraftDirty) && (
                <footer className="relation-save-footer">
                  {relationError && <p role="alert">{relationError}</p>}
                  <button
                    type="button"
                    disabled={savingRelation}
                    onClick={() =>
                      changeMode('explore', false, () => {
                        loadRelationDraft(undefined);
                      })
                    }
                  >
                    取消
                  </button>
                  <EditButton
                    className="primary"
                    disabled={savingRelation || historyOutcome?.session === draftSession}
                    onAction={() => createRelation()}
                  >
                    {editingRelation ? '保存参与者' : '建立关系'}
                  </EditButton>
                </footer>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}
