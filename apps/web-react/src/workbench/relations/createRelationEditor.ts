import type {RelationEntity} from '../../../../../packages/core-model/src/index.js';
import {StructuralDependencyError} from '../../../../../packages/workspace-commands/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {workspaceRelation, type Workspace} from '../../workspace';
import {roleLabel} from '../../../../../packages/presentation-engine/src/role-label.js';
import {formBindings} from '../../relation-form-bindings';
import {fieldText, applyFieldDraft} from '../../EditorFields';
import {getName} from '../../record-labels';
import type {ProjectParticipantPreview} from '../../project-service';
import {relationFailureMessage} from '../project/failures';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {LinkDrawing} from './createLinkDrawing';

type Inputs =
  Pick<WorkbenchState, 'catalog' | 'feedback' | 'session' | 'relations' | 'drafts' | 'live' | 'transitions'> &
  Pick<WorkspaceModel, 'catalogLabels' | 'tools' | 'views' | 'history'> &
  Pick<EditOperations, 'fields' | 'draftActions' | 'nodeCreation' | 'choicePrompt'> &
  {linkDrawing: LinkDrawing};

export function createRelationEditor({
  catalog: {snapshot},
  feedback: {setNotice},
  session: {ws, draftSession, currentSession, latestWorkspace, cacheKeyRef},
  relations: {
    relRoles, setRelRoles, setRelationError, setRelationParticipantNotice, setEditingRelation,
    setParticipantReview, setActiveRelationRole, setRelationDisplayChoices, setRelationValues, setRelationType,
    editingRelation, relationValues, relationDisplayChoices, relationTypeRef, participantReview,
    activeParticipantReview, savingRelationRef, setSavingRelation, relationType
  },
  drafts: {markEditorDraft, editorDraftDirtyRef, requestDraftAction, draftClock},
  live: {invalidRelationValues, livePending, liveQueue, liveInputs},
  transitions: {setMode},
  catalogLabels: {relationDraftType, relationTypes, chosenRelation},
  tools: {
    canvasLinkCompletion, relationChoiceGeneration, setCanvasLinkCompletion, setCanvasLinkStart,
    setCanvasLinkReveal, selectTool
  },
  views: {authoredConfig},
  history: {projectService, submitEdit, writingWorkspace, historyOutcome},
  fields: {liveRelationGroup},
  draftActions: {clearEditorDraft},
  nodeCreation: {layerForCreation},
  choicePrompt: {offerRelationChoice},
  linkDrawing: {checkCanvasPending, nameNewLink, canvasRelationNotice},
}: Inputs) {
  function addRelationParticipant(role: string, id: string) {
    const rule = relationDraftType?.roles[role];
    const record = snapshot?.records.get(id);
    if (!record || !rule) {
      setNotice('请选择一个知识记录作为关系端点');
      return;
    }
    const label = getName(record, ws?.presentation) || id;
    if (rule.allowedTypes?.length && !rule.allowedTypes.includes(record.typeId)) {
      setNotice(`「${label}」的类型不符合「${roleLabel(role, rule.label)}」角色要求`);
      return;
    }
    const ids = relRoles[role] ?? [];
    if (ids.includes(id)) return;
    if (rule.max !== undefined && ids.length >= rule.max && rule.max !== 1) {
      setNotice(`「${roleLabel(role, rule.label)}」角色最多可选 ${rule.max} 个记录`);
      return;
    }
    setRelRoles((previous) => ({...previous, [role]: rule.max === 1 ? [id] : [...ids, id]}));
    markEditorDraft();
    setRelationError('');
    setNotice('');
    setRelationParticipantNotice(`已为「${roleLabel(role, rule.label)}」选择「${label}」`);
  }
  function loadRelationDraft(relation: RelationEntity | undefined) {
    setEditingRelation(relation);
    setParticipantReview(undefined);
    setRelationError('');
    setRelationParticipantNotice('');
    setActiveRelationRole(null);
    setRelRoles(relation?.roles ?? {});
    setRelationDisplayChoices({});
    const loaded = Object.fromEntries(Object.entries(relation?.fields ?? {}).map(([key, value]) => [key, fieldText(value)]));
    if (relation)
      for (const field of relationTypes.find((type) => type.id === relation.typeId)?.fields ?? []) {
        const pending = invalidRelationValues.get(JSON.stringify([draftSession, relation.id, field.id]));
        if (pending !== undefined) loaded[field.id] = pending;
      }
    liveRelationGroup.current = undefined;
    setRelationValues(loaded);
    if (relation) setRelationType(relation.typeId);
  }
  function showRelation(id: string, afterLive = false, discardDraft = false) {
    if (!afterLive && livePending) {
      const session = draftSession;
      void liveQueue.current.then(() => {
        if (session === currentSession()) showRelation(id, true, discardDraft);
      });
      return;
    }
    if (!discardDraft && id !== (editingRelation?.id ?? '') && editorDraftDirtyRef.current) {
      requestDraftAction({kind: 'other', session: draftSession}, true, 'target', () => showRelation(id, true, true));
      return;
    }
    loadRelationDraft(snapshot?.relations.get(id));
    clearEditorDraft();
  }
  function buildRelationDraft(original?: RelationEntity): RelationEntity {
    if (!chosenRelation) throw Error('先选择关系类型');
    const roles: Record<string, string[]> = {};
    for (const [role, rule] of Object.entries(chosenRelation.roles)) {
      const refs = relRoles[role] ?? [];
      if (refs.length < rule.min || (rule.max !== undefined && refs.length > rule.max))
        throw Error(`${roleLabel(role, rule.label)}的参与者数量不符合要求`);
      if (!original || refs.length || Object.hasOwn(original.roles, role)) roles[role] = refs;
    }
    const fields = applyFieldDraft(chosenRelation.fields ?? [], relationValues, original?.fields);
    return {
      ...original,
      id: original?.id ?? `user-relation:${crypto.randomUUID()}`,
      typeId: chosenRelation.id,
      schemaVersion: chosenRelation.version,
      roles,
      fields,
    };
  }
  async function commitNewRelation(current: Workspace, draft: RelationEntity, defaultType: boolean) {
    const canvas = canvasLinkCompletion;
    if (canvas) await checkCanvasPending(canvas);
    const intent = {
      viewId: current.view.id,
      draft,
      defaultType,
      bindings: formBindings(draft.roles, relationDisplayChoices),
      ...(authoredConfig && !canvas ? {layerId: layerForCreation()} : {}),
      ...(canvas
        ? {
            canvas: {
              layerId: canvas.layerId,
              sourceRecordId: canvas.sourceRecordId,
              targetRecordId: canvas.targetRecordId,
              sourceDisplayId: canvas.sourceDisplayId,
              targetDisplayId: canvas.targetDisplayId,
            },
          }
        : {}),
    };
    const plan = await projectService.previewRelationCreation(intent);
    if (latestWorkspace.current !== current) throw Error('工作区已变化，请重新操作。');
    const canCommit = canvas
      ? () =>
          canvas.session === currentSession() &&
          canvas.generation === relationChoiceGeneration.current &&
          latestWorkspace.current === current &&
          latestWorkspace.current?.view.id === canvas.viewId
      : undefined;
    const committed = await submitEdit(current, {
      commit: () => projectService.commitRelationCreation(plan),
      canCommit,
      origin: {
        kind: 'relation',
        id: plan.relation.id,
        typeId: relationTypeRef.current,
        fieldIds: Object.keys(plan.relation.fields),
        wasNew: true,
      },
    });
    if (defaultType) setRelationType(plan.typeId);
    showRelation('', true, true);
    clearEditorDraft();
    if (canvas) {
      setCanvasLinkCompletion(undefined);
      setCanvasLinkStart(undefined);
      setCanvasLinkReveal(undefined);
      setMode('explore');
      selectTool('link');
    }
    const naming =
      plan.relation.typeId.startsWith('relation.default.') && nameNewLink(committed, workspaceRelation(committed, plan.relation.id));
    setNotice(
      canvas
        ? canvasRelationNotice(current, canvas.sourceDisplayId, canvas.targetDisplayId, false, naming)
        : naming
          ? '已建立关系，尚未命名'
          : '已建立关系',
    );
  }
  async function confirmParticipantEdit() {
    const review = participantReview;
    if (!review || review.saving || activeParticipantReview.current !== review || writingWorkspace.current) return;
    const pending = {...review, saving: true, error: undefined};
    setParticipantReview(pending);
    try {
      const current = review.workspace;
      const unchanged = () =>
        activeParticipantReview.current === pending &&
        latestWorkspace.current === current &&
        cacheKeyRef.current === review.key &&
        draftClock.current === review.draftRevision &&
        sameValue(buildRelationDraft(editingRelation), review.draft);
      if (!unchanged()) throw Error('工作区已变化，请取消后重新操作；输入仍然保留。');
      // Older authorities need a new preview to bind the user's choices.
      const plan =
        review.plan.ready || review.plan.resolveOnCommit
          ? review.plan
          : await projectService.previewParticipants(review.draft, review.choices);
      if (!plan.ready && !plan.resolveOnCommit) throw Error('请为每一处受影响的分支选择显示位置或暂不显示。');
      await commitParticipantPlan(current, plan, plan.resolveOnCommit ? review.choices : undefined, unchanged);
      if (activeParticipantReview.current !== pending) return;
      setParticipantReview(undefined);
      showRelation('', true, true);
      clearEditorDraft();
      setNotice('已保存关系');
    } catch (error) {
      if (activeParticipantReview.current !== pending) return;
      const message = error instanceof Error ? error.message : String(error);
      setParticipantReview({
        ...review,
        error: /stale|baseline changed|其他标签页|缓存已变化|预览已失效/i.test(message)
          ? '工作区已变化，请取消后重新操作；输入仍然保留。'
          : error instanceof StructuralDependencyError
            ? relationFailureMessage(error, true)
            : message,
      });
    }
  }
  async function commitParticipantPlan(
    current: Workspace,
    plan: ProjectParticipantPreview,
    resolutions?: Record<string, string>,
    unchanged?: () => boolean,
  ) {
    await liveInputs.idle();
    const session = currentSession();
    if (liveInputs.hasUnprocessed(session)) throw Error('请先核对并处理已接受的输入。');
    if (writingWorkspace.current || latestWorkspace.current !== current || (unchanged && !unchanged()))
      throw Error('工作区已变化，请重新预览。');
    await submitEdit(current, {commit: () => projectService.commitParticipants(plan, resolutions), canCommit: unchanged});
  }
  const createRelation = async () => {
    if (historyOutcome?.session === draftSession) {
      setNotice(historyOutcome.message);
      return;
    }
    if (!ws || writingWorkspace.current || savingRelationRef.current) return;
    savingRelationRef.current = true;
    setSavingRelation(true);
    setRelationError('');
    const updating = !!editingRelation;
    try {
      const original = editingRelation && snapshot?.relations.get(editingRelation.id);
      if (editingRelation && !original) throw Error('此关系已被撤销或移除，请重新选择');
      let draft: RelationEntity,
        defaultType = false;
      if (!chosenRelation && !editingRelation) {
        if (relationType) throw Error('所选关系类型已不存在，请重新选择。');
        const sourceId = relRoles.source?.[0],
          targetId = relRoles.target?.[0];
        if (!sourceId || !targetId) throw Error('请选择关系的起点和终点。');
        defaultType = true;
        draft = {
          id: `user-relation:${crypto.randomUUID()}`,
          typeId: '',
          schemaVersion: 1,
          roles: {source: [sourceId], target: [targetId]},
          fields: {},
        };
      } else draft = buildRelationDraft(original);
      if (editingRelation) {
        if ((draft.revision ?? 0) !== (editingRelation.revision ?? 0)) throw Error('关系已变化，请保留输入并重新选择。');
        const key = cacheKeyRef.current,
          draftRevision = draftClock.current,
          plan = await projectService.previewParticipants(draft);
        if (latestWorkspace.current !== ws || cacheKeyRef.current !== key || draftClock.current !== draftRevision)
          throw Error('工作区已变化，请重新操作；输入仍然保留。');
        if (plan.impacts.length) {
          setParticipantReview({workspace: ws, key, draftRevision, draft, plan, choices: {}});
          return;
        }
        if (!plan.ready) throw Error('请处理受影响的关系显示。');
        await commitParticipantPlan(ws, plan);
        showRelation('', true, true);
        clearEditorDraft();
        setNotice('已保存关系');
        return;
      }
      if (authoredConfig && !canvasLinkCompletion) {
        const candidates = await projectService.relationCandidates(Object.values(draft.roles).flat(), false);
        if (candidates.length) {
          await offerRelationChoice(ws, layerForCreation(), candidates, {form: {draft, defaultType}});
          return;
        }
      }
      await commitNewRelation(ws, draft, defaultType);
    } catch (error) {
      setRelationError(relationFailureMessage(error, updating));
    } finally {
      savingRelationRef.current = false;
      setSavingRelation(false);
    }
  };

  return {
    addRelationParticipant, loadRelationDraft, showRelation, commitNewRelation, confirmParticipantEdit,
    createRelation
  };
}

export type RelationEditor = ReturnType<typeof createRelationEditor>;
