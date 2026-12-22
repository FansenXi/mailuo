import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {workspaceRelation} from '../../workspace';
import {ProjectEditOutcomeError} from '../../project-service';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {LinkDrawing} from './createLinkDrawing';
import type {RelationEditor} from './createRelationEditor';

type Inputs =
  Pick<WorkbenchState, 'live' | 'session' | 'feedback'> &
  Pick<WorkspaceModel, 'tools' | 'history'> &
  Pick<EditOperations, 'choicePrompt' | 'draftActions'> &
  {linkDrawing: LinkDrawing; relationEditor: RelationEditor};

export function createAcceptChoice({
  live: {liveInputs},
  session: {currentSession, cacheKeyRef, latestWorkspace},
  feedback: {setNotice},
  tools: {
    relationChoice, referenceActivity, invalidateRelationChoice, setCanvasLinkStart, setCanvasLinkReveal,
    setRelationChoice
  },
  history: {writingWorkspace, projectService, submitEdit},
  choicePrompt: {checkRelationChoice},
  draftActions: {clearEditorDraft},
  linkDrawing: {beginCanvasNew, canvasRelationNotice},
  relationEditor: {commitNewRelation, showRelation},
}: Inputs) {
  async function acceptRelationChoice(kind: 'reference' | 'new') {
    const choice = relationChoice;
    if (!choice || writingWorkspace.current) return;
    const release = referenceActivity.acquire();
    if (!release) return;
    try {
      const current = await checkRelationChoice(choice);
      if (kind === 'new') {
        if (choice.canvas) {
          const endpoints = choice.canvas;
          invalidateRelationChoice();
          await beginCanvasNew(current, endpoints.sourceDisplayId, endpoints.targetDisplayId, {previous: choice.baseline});
          return;
        } else if (choice.form) {
          await commitNewRelation(current, choice.form.draft, choice.form.defaultType);
        }
      } else {
        const relation = choice.candidates.find((item) => item.id === choice.selected),
          live = relation && workspaceRelation(current, relation.id);
        if (!relation || !live || !sameValue(live, relation)) throw Error('候选关系已变化，请重新选择。');
        await liveInputs.idle();
        if (liveInputs.hasUnprocessed(currentSession())) throw Error('请先核对并处理已接受的输入。');
        const preview = await projectService.previewRelationReference({
          viewId: current.view.id,
          relationId: relation.id,
          layerId: choice.layerId,
          bindings: choice.bindings,
          ...(choice.canvas ? {canvas: choice.canvas} : {}),
        });
        await checkRelationChoice(choice);
        if (writingWorkspace.current) throw Error('请等待当前工作区操作完成。');
        await submitEdit(current, {commit: () => projectService.commitRelationReference(preview)});
        if (choice.canvas) {
          setCanvasLinkStart(undefined);
          setCanvasLinkReveal(undefined);
        } else {
          showRelation('', true, true);
          clearEditorDraft();
        }
      }
      invalidateRelationChoice();
      setNotice(
        choice.canvas
          ? canvasRelationNotice(current, choice.canvas.sourceDisplayId, choice.canvas.targetDisplayId, kind === 'reference')
          : kind === 'reference'
            ? '已引用已有关系'
            : '已建立关系',
      );
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (cacheKeyRef.current === choice.key && latestWorkspace.current?.view.id === choice.workspace.view.id)
        setRelationChoice({
          ...choice,
          error: /stale|baseline changed|其他标签页|缓存已变化/i.test(message)
            ? '工作区已变化，请取消后重新选择；输入仍然保留。'
            : message,
          ...(error instanceof ProjectEditOutcomeError ? {outcome: error.outcome} : {}),
        });
    } finally {
      release();
    }
  }

  return {acceptRelationChoice};
}
