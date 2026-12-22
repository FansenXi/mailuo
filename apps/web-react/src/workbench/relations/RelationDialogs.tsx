import {EditButton} from '../../EditButton';
import {roleLabel} from '../../../../../packages/presentation-engine/src/role-label.js';
import {referenceBindingsFor} from '../../relation-form-bindings';
import {SemanticEditor, RelationChoiceDialog} from '../../SemanticEditor';
import {applyFieldDraft, FieldInput} from '../../EditorFields';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState, 'relations' | 'catalog'> &
  Pick<WorkspaceModel, 'tools' | 'catalogLabels' | 'views'> &
  Pick<EditOperations, 'choicePrompt' | 'inspectLine'> &
  Pick<WorkspaceActions, 'linkDrawing' | 'lineDetails' | 'semantics' | 'acceptChoice' | 'relationEditor'>;

export function RelationDialogs({
  relations: {semanticDraft, relationDisplayChoices, participantReview, setParticipantReview},
  catalog: {snapshot},
  tools: {
    canvasTypeChoice, canvasTypeBusy, setCanvasTypeChoice, setCanvasLinkReveal, resetCanvasLink,
    relationChoice, relationChoiceBusy, setRelationChoice, invalidateRelationChoice
  },
  catalogLabels: {relationTypeOptions, relationTypes, referenceRecordNames, referencesFor, relationDraftType},
  views: {layerName},
  choicePrompt: {
    relationLocations, referenceBindings, choiceTarget, alreadyShown, referenceUnready, referenceCandidate,
    directChoices, editCandidate
  },
  inspectLine: {relationName},
  linkDrawing: {runCanvasTyped},
  lineDetails: {candidateMeanings},
  semantics: {cancelSemantic, saveSemantic},
  acceptChoice: {acceptRelationChoice},
  relationEditor: {confirmParticipantEdit},
}: Inputs) {
  return (
    <>
      {canvasTypeChoice && (
        <RelationChoiceDialog title="选择连线关系类型">
          <h2>选择连线关系类型</h2>
          <p>请选择本项目以后连线使用的关系类型，或创建通用关系。</p>
          <div inert={canvasTypeBusy || !!canvasTypeChoice.outcome ? true : undefined}>
            {relationTypeOptions.map((type) => (
              <label key={type.id} className="field">
                <input
                  type="radio"
                  name="canvas-link-type"
                  checked={canvasTypeChoice.selection?.kind === 'type' && canvasTypeChoice.selection.id === type.id}
                  onChange={() => setCanvasTypeChoice({...canvasTypeChoice, selection: {kind: 'type', id: type.id}, error: undefined})}
                />
                {type.label}
              </label>
            ))}
            <label className="field">
              <input
                type="radio"
                name="canvas-link-type"
                checked={canvasTypeChoice.selection?.kind === 'new'}
                onChange={() => setCanvasTypeChoice({...canvasTypeChoice, selection: {kind: 'new'}, error: undefined})}
              />
              创建通用关系
            </label>
          </div>
          {canvasTypeChoice.error && <p role="alert">{canvasTypeChoice.error}</p>}
          <footer>
            <button
              type="button"
              disabled={canvasTypeBusy || !!canvasTypeChoice.outcome || !canvasTypeChoice.selection}
              onClick={() => {
                if (canvasTypeChoice.selection) void runCanvasTyped(canvasTypeChoice.pending, canvasTypeChoice.selection);
              }}
            >
              继续
            </button>{' '}
            <button
              type="button"
              disabled={canvasTypeBusy}
              onClick={() => {
                setCanvasTypeChoice(undefined);
                setCanvasLinkReveal(undefined);
              }}
            >
              取消
            </button>{' '}
            <button type="button" disabled={canvasTypeBusy || !!canvasTypeChoice.outcome} onClick={() => resetCanvasLink(true)}>
              退出连线
            </button>
          </footer>
        </RelationChoiceDialog>
      )}
      {semanticDraft && snapshot && (
        <SemanticEditor
          layers={relationLocations(semanticDraft.relation.id)}
          draft={semanticDraft}
          types={relationTypes}
          snapshot={snapshot}
          name={(id) => referenceRecordNames.get(id) ?? '未命名节点'}
          parseFields={applyFieldDraft}
          fieldInput={(field, value, onChange) => (
            <FieldInput idPrefix="semantic-" field={field} references={referencesFor(field)} value={value} onChange={onChange} />
          )}
          previous={semanticDraft.direct ? candidateMeanings(semanticDraft.relation) : undefined}
          onCancel={cancelSemantic}
          onSave={saveSemantic}
        />
      )}
      {relationChoice && !semanticDraft && (
        <RelationChoiceDialog title="选择关系">
          <h2>选择关系</h2>
          <div inert={relationChoiceBusy || !!relationChoice.outcome ? true : undefined}>
            {relationChoice.candidates.map((candidate) => {
              const type = relationTypes.find((t) => t.id === candidate.typeId),
                count = candidate.mailuoSemantics?.items.length ?? 1;
              const name = relationName(candidate.id);
              const layers = relationLocations(candidate.id).map((item) => item.name);
              return (
                <div className="semantic-candidate" key={candidate.id}>
                  <label>
                    <input
                      type="radio"
                      name="relation-reference"
                      checked={relationChoice.selected === candidate.id}
                      onChange={() =>
                        setRelationChoice({
                          ...relationChoice,
                          selected: candidate.id,
                          bindings: relationChoice.form
                            ? referenceBindingsFor(relationChoice.form.draft.roles, relationDisplayChoices, candidate.roles)
                            : {},
                          error: undefined,
                        })
                      }
                    />
                    {count > 1 ? `${count} 条判断` : [...new Set([name, type?.label].filter(Boolean))].join(' · ')}
                  </label>
                  {candidateMeanings(candidate, false)}
                  {!!layers.length && <p>已有图层：{layers.join('、')}</p>}
                  {relationChoice.selected === candidate.id &&
                    !relationChoice.canvas &&
                    referenceBindings.map(({role, participantId: id, key, matches}) => {
                      return matches.length > 1 ? (
                        <label className="field" key={key}>
                          {roleLabel(role, type?.roles[role]?.label)}「{referenceRecordNames.get(id) ?? '未命名节点'}」的显示位置
                          <select
                            value={relationChoice.bindings[key] ?? ''}
                            onChange={(event) =>
                              setRelationChoice({...relationChoice, bindings: {...relationChoice.bindings, [key]: event.target.value}})
                            }
                          >
                            <option value="">请选择</option>
                            {matches.map((node, position) => (
                              <option key={node.id} value={node.id}>
                                第 {position + 1} 处{node.position ? `（${node.position.x}, ${node.position.y}）` : ''}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : matches.length === 0 ? (
                        <p key={key}>
                          {roleLabel(role, type?.roles[role]?.label)}「{referenceRecordNames.get(id) ?? '未命名节点'}
                          」不在目标图层，请先添加显示。
                        </p>
                      ) : null;
                    })}
                </div>
              );
            })}
          </div>
          {choiceTarget && (
            <p className="semantic-target">
              {layerName(relationChoice.layerId)} · {alreadyShown ? '已引用' : '未引用'}
            </p>
          )}
          {!!referenceUnready.length && (
            <p role="status">
              请先处理以下角色：
              {referenceUnready
                .map(
                  ({role, participantId: id}) =>
                    `${roleLabel(role, relationTypes.find((item) => item.id === referenceCandidate?.typeId)?.roles[role]?.label)} · ${referenceRecordNames.get(id) ?? '未命名节点'}`,
                )
                .join('、')}
              。
            </p>
          )}
          {relationChoice.error && <p role="alert">{relationChoice.error}</p>}
          <footer>
            <EditButton
              type="button"
              disabled={
                relationChoiceBusy || !!relationChoice.outcome || !relationChoice.selected || alreadyShown || !!referenceUnready.length
              }
              onAction={() => acceptRelationChoice('reference')}
            >
              引用已有关系
            </EditButton>{' '}
            {directChoices.length ? (
              <button
                type="button"
                className="primary"
                disabled={relationChoiceBusy || !!relationChoice.outcome || !choiceTarget}
                onClick={() => choiceTarget && editCandidate(relationChoice, choiceTarget)}
              >
                再加一种关系
              </button>
            ) : (
              <EditButton
                type="button"
                disabled={relationChoiceBusy || !!relationChoice.outcome}
                onAction={() => acceptRelationChoice('new')}
              >
                新建独立关系
              </EditButton>
            )}{' '}
            <button
              type="button"
              disabled={relationChoiceBusy}
              onClick={() => {
                invalidateRelationChoice();
                if (relationChoice.canvas) setCanvasLinkReveal(undefined);
              }}
            >
              取消
            </button>
          </footer>
        </RelationChoiceDialog>
      )}
      {participantReview && (
        <RelationChoiceDialog title="关系参与者影响">
          <h2>关系参与者影响</h2>
          <p>关系内容会在各处同步。请确认每处显示的变化。</p>
          {participantReview.plan.impacts.map((impact) => {
            const role = roleLabel(impact.role, relationDraftType?.roles[impact.role]?.label),
              person = referenceRecordNames.get(impact.participantId) ?? impact.participantId;
            return (
              <div key={impact.key}>
                <p>
                  {impact.viewName} · {impact.layerName} · {role} · {person}
                </p>
                {impact.kind === 'remove' ? (
                  <p>移除该处的分支及其专属样式和附加内容。</p>
                ) : (
                  <label className="field">
                    选择显示位置
                    <select
                      disabled={participantReview.saving}
                      aria-label={`${impact.layerName} · ${role} · ${person}`}
                      value={participantReview.choices[impact.key] ?? ''}
                      onChange={(event) =>
                        setParticipantReview({
                          ...participantReview,
                          choices: {...participantReview.choices, [impact.key]: event.target.value},
                          error: undefined,
                        })
                      }
                    >
                      <option value="">请选择</option>
                      <option value="__hide__">此处暂不显示</option>
                      {impact.targets.map((target, index) => (
                        <option key={target.nodeDisplayId} value={target.nodeDisplayId}>
                          {referenceRecordNames.get(target.participantId) ?? target.participantId} · 第 {index + 1} 处
                          {target.position ? `（${target.position.x}, ${target.position.y}）` : ''}
                        </option>
                      ))}
                    </select>
                    <span>选择此处暂不显示时，将移除该分支及其专属样式和附加内容。</span>
                  </label>
                )}
              </div>
            );
          })}
          {participantReview.error && <p role="alert">{participantReview.error}</p>}
          <footer>
            <button type="button" disabled={participantReview.saving} onClick={() => setParticipantReview(undefined)}>
              取消
            </button>
            <EditButton
              type="button"
              className="primary"
              disabled={participantReview.plan.impacts.some((i) => i.kind === 'choice' && !participantReview.choices[i.key])}
              onAction={confirmParticipantEdit}
            >
              确认修改
            </EditButton>
          </footer>
        </RelationChoiceDialog>
      )}
    </>
  );
}
