import type {RelationSemantic, RelationTypeDefinition} from '../../../../../packages/core-model/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {workspaceRelation} from '../../workspace';
import {referenceDisplay, relationDisplayBindings} from '../../../../../packages/view-engine/src/relation-display-bindings.js';
import {changedAppearances, type VisibilityChoice} from '../../semantic-visibility';
import {relationDisplayRenderId} from '../../preview-reading';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {RelationEditor} from './createRelationEditor';

type Inputs =
  Pick<WorkbenchState, 'relations' | 'session' | 'layers' | 'transitions' | 'feedback'> &
  Pick<WorkspaceModel, 'tools' | 'views' | 'history'> &
  Pick<EditOperations, 'choicePrompt' | 'draftActions' | 'inspectLine'> &
  {relationEditor: RelationEditor};

export function createSemantics({
  relations: {semanticDraft, setSemanticDraft},
  session: {projectReadOnly, latestWorkspace},
  layers: {layerWorkspaceMode},
  transitions: {setMode},
  feedback: {setNotice},
  tools: {invalidateRelationChoice, setCanvasLinkReveal, resetCanvasLink},
  views: {authoredConfig, layerName},
  history: {submitEdit},
  choicePrompt: {checkRelationChoice, relationLocations, matchingDisplays},
  draftActions: {clearEditorDraft},
  inspectLine: {openRelationLine},
  relationEditor: {showRelation},
}: Inputs) {
  function cancelSemantic() {
    if (semanticDraft?.direct) {
      invalidateRelationChoice();
      setCanvasLinkReveal(undefined);
    }
    setSemanticDraft(undefined);
  }
  async function saveSemantic(
    value: RelationSemantic,
    publish?: RelationTypeDefinition,
    reference = false,
    visibility?: VisibilityChoice,
  ) {
    if (!semanticDraft || projectReadOnly || layerWorkspaceMode !== 'edit') throw Error('请切换到编辑模式。');
    const {workspace: current, relation, choice, remove, item} = semanticDraft;
    if (choice) await checkRelationChoice(choice);
    const guard = () => latestWorkspace.current === current && sameValue(workspaceRelation(current, relation.id), relation);
    if (!guard()) throw Error('关系已变化，请取消后重新打开。');
    const target = {relationId: relation.id, expectedRevision: relation.revision ?? 0};
    const operation = remove
      ? {type: 'relation.semantic.remove', ...target, semanticId: value.id}
      : {type: 'relation.semantic.upsert', ...target, value};
    const operations: unknown[] = publish ? [{type: 'schema.relation.publish', value: publish}, operation] : [operation];
    if (visibility?.toggled.size) {
      operations.push(...changedAppearances(relation, relationLocations(relation.id), value.id, visibility));
    }
    let addedDisplayId: string | undefined;
    if (reference) {
      if (!choice || !semanticDraft.reference || !authoredConfig) throw Error('目标图层已变化，请重新选择。');
      const display = referenceDisplay(relation.id, choice.layerId, relationDisplayBindings(authoredConfig, relation, choice), () =>
        crypto.randomUUID(),
      );
      const appearance = visibility?.onlyAdded ? {...display, semanticIds: [value.id]} : display;
      operations.push({type: 'view.edit', viewId: current.view.id, operations: [appearance]});
      addedDisplayId = display.id;
    }
    await submitEdit(current, {action: {kind: 'edit', operations}, canCommit: guard});
    setSemanticDraft(undefined);
    if (choice) {
      invalidateRelationChoice();
      if (choice.canvas) resetCanvasLink(true);
      if (choice.form) {
        showRelation('', true, true);
        clearEditorDraft();
        setMode('explore');
      }
      // The edit is shared. Keep the inspection local to the concrete
      // occurrence that the author used to start the operation.
      const occurrences = matchingDisplays(choice, relation);
      const displayId = addedDisplayId ?? (occurrences.length === 1 ? occurrences[0]!.id : undefined);
      openRelationLine(relation.id, displayId ? relationDisplayRenderId(current.view.id, displayId) : undefined);
    }
    setNotice(
      (remove
        ? '已移除这条判断'
        : item
          ? '已更新这条判断'
          : addedDisplayId && choice
            ? '已添加判断并引用到「' + layerName(choice.layerId) + '」'
            : '已在原关系上添加判断') + '，可撤销。',
      'confirmation',
    );
  }

  return {cancelSemantic, saveSemantic};
}
