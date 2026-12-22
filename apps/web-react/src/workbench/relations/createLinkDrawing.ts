import type {RelationEntity} from '../../../../../packages/core-model/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {canvasLinkRequestIds} from '../../../../../packages/workspace-commands/src/canvas-link.js';
import {addedWorkspaceRelation, readExchange, type Workspace} from '../../workspace';
import type {CanvasLinkPending} from '../../useCanvasTools';
import {isBlankCanvasLink} from '../../relation-semantic-form';
import {ProjectEditOutcomeError} from '../../project-service';
import {readAuthoredDisplay, inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';

type Inputs =
  Pick<WorkbenchState, 'selection' | 'session' | 'relations' | 'live' | 'drafts' | 'transitions' | 'feedback'> &
  Pick<WorkspaceModel, 'tools' | 'selectedItems' | 'views' | 'catalogLabels' | 'history'> &
  Pick<EditOperations, 'modeSwitch' | 'choicePrompt'>;

export function createLinkDrawing({
  selection: {setLinkPick, canvasSelectionRef, canvasSelection, canvasSelectionScope},
  session: {
    ws, revisionClock, revision, draftSession, latestWorkspace, currentSession, projectReadOnly,
    projectWriteContext
  },
  relations: {
    setSemanticDraft, setRelationType, setEditingRelation, setRelRoles, setRelationValues,
    setRelationDisplayChoices
  },
  live: {liveInputs},
  drafts: {draftClock},
  transitions: {modeRef, setMode},
  feedback: {setNotice},
  tools: {
    canvasLinkMode, selectTool, resetCanvasLink, setCanvasLinkStart, relationChoiceGeneration,
    canvasLinkStartRef, setCanvasTypeChoice, setCanvasLinkCompletion, leaveTool, setCanvasCommitPending,
    setCanvasLinkReveal, typeActivity, targetActivity, setCanvasLinkRetry, canvasLinkRetry, canvasLinkStart
  },
  selectedItems: {pickedOrigin},
  views: {viewScopeId},
  catalogLabels: {referenceRecordNames},
  history: {projectService, writingWorkspace, submitEdit},
  modeSwitch: {changeMode},
  choicePrompt: {offerRelationChoice},
}: Inputs) {
  function startCanvasLink() {
    if (canvasLinkMode) return;
    changeMode('explore', false, () => {
      selectTool('link');
      setLinkPick(undefined);
      // Changing mode can wait for a write or a draft dialog. Recheck the
      // original click against the live selection before adopting either end.
      if (
        !pickedOrigin?.nodeDisplayId ||
        !ws ||
        canvasSelectionRef.current !== canvasSelection ||
        canvasSelectionScope.current !== viewScopeId ||
        revisionClock.current !== revision
      ) {
        resetCanvasLink(false);
        return;
      }
      setCanvasLinkStart({
        session: draftSession,
        viewId: ws.view.id,
        recordId: pickedOrigin.recordId,
        nodeDisplayId: pickedOrigin.nodeDisplayId,
        name: referenceRecordNames.get(pickedOrigin.recordId) ?? '未命名节点',
      });
    });
  }
  // Naming always works on the committed placeholder. A failed write must
  // leave the participant draft alone, and a typed relation needs no prompt.
  function nameNewLink(workspace: Workspace, relation: RelationEntity | undefined) {
    if (!relation || !isBlankCanvasLink(relation, workspace.editor.schema.getRelationType(relation.typeId))) return false;
    setSemanticDraft({workspace, relation, pair: [relation.roles.source![0]!, relation.roles.target![0]!], replacePlaceholder: true});
    return true;
  }
  function canvasRelationNotice(
    current: Workspace,
    sourceDisplayId: string,
    targetDisplayId: string,
    reference: boolean,
    naming = false,
  ) {
    const inspection = inspectAuthoredDisplay(current.view);
    if (inspection.status === 'authored') {
      const hidden = [sourceDisplayId, targetDisplayId].some((id) => {
        const node = inspection.config.nodeDisplays.find((item) => item.id === id);
        return node && inspection.config.layers.some((layer) => layer.id === node.layerId && !layer.visible);
      });
      if (hidden) return `${reference ? '已引用已有关系' : '已建立关系'}；端点所在图层已隐藏，显示该图层后可查看完整连线。`;
    }
    return reference ? '已引用已有关系' : naming ? '已建立关系，尚未命名' : '已建立关系，可继续选择下一条线的起点。';
  }
  async function checkCanvasPending(pending: CanvasLinkPending, verified?: Readonly<Record<string, unknown>>) {
    const current = latestWorkspace.current;
    if (
      !current ||
      pending.session !== currentSession() ||
      current.view.id !== pending.viewId ||
      pending.generation !== relationChoiceGeneration.current ||
      projectReadOnly
    )
      throw Error('项目或视图已变化，请重新选择两端。');
    const inspected = inspectAuthoredDisplay(current.view);
    if (
      inspected.status !== 'authored' ||
      !inspected.config.nodeDisplays.some(
        (node) => node.id === pending.sourceDisplayId && node.entityId === pending.sourceRecordId && node.layerId === pending.layerId,
      ) ||
      !inspected.config.nodeDisplays.some((node) => node.id === pending.targetDisplayId && node.entityId === pending.targetRecordId)
    )
      throw Error('选中的节点显示已变化，请重新选择两端。');
    // Only the uninterrupted default selection can use the verified target
    // read. Retries, explicit choices and detail forms always read again.
    const baseline = verified ?? (await projectService.verifiedSnapshot());
    if (
      pending.generation !== relationChoiceGeneration.current ||
      pending.session !== currentSession() ||
      latestWorkspace.current !== current ||
      !sameValue(baseline, pending.baseline)
    )
      throw Error('工作区已变化，请保留输入并重新选择两端。');
    return current;
  }
  async function commitCanvasTyped(
    current: Workspace,
    pending: CanvasLinkPending,
    selection: {kind: 'type'; id: string} | {kind: 'new'},
    automatic = false,
  ) {
    await liveInputs.idle();
    if (liveInputs.hasUnprocessed(pending.session)) throw Error('请先核对并处理已接受的输入。');
    const draftRevision = draftClock.current;
    const ownsInput = () =>
      pending.session === currentSession() &&
      !projectWriteContext.current.readOnly &&
      pending.generation === relationChoiceGeneration.current &&
      latestWorkspace.current === current &&
      current.view.id === pending.viewId &&
      modeRef.current === 'explore' &&
      draftClock.current === draftRevision &&
      !liveInputs.hasUnprocessed(pending.session) &&
      canvasLinkStartRef.current?.nodeDisplayId === pending.sourceDisplayId &&
      canvasLinkStartRef.current?.recordId === pending.sourceRecordId;
    if (!ownsInput()) throw Error('项目或输入已变化，请重新选择两端。');
    const preview = await projectService.previewCanvasLink(
      {viewId: pending.viewId, sourceDisplayId: pending.sourceDisplayId, targetDisplayId: pending.targetDisplayId, selection},
      automatic ? {ownsInput} : undefined,
    );
    if (!ownsInput()) throw Error('项目或输入已变化，请重新选择两端。');
    if (preview.requiresDetails) {
      if (selection.kind !== 'type') throw Error('关系类型尚未准备好');
      setCanvasTypeChoice(undefined);
      setCanvasLinkCompletion(pending);
      leaveTool('link');
      setRelationType(selection.id);
      setEditingRelation(undefined);
      setRelRoles(preview.roles);
      setRelationValues({});
      setRelationDisplayChoices({});
      setMode('relation');
      setNotice('');
      return;
    }
    if (writingWorkspace.current) throw Error('请等待当前工作区操作完成。');
    setCanvasCommitPending(true);
    let naming = false;
    try {
      const linked = await submitEdit(current, {
        commit: () => projectService.commitCanvasLink(preview),
        canCommit: () => pending.generation === relationChoiceGeneration.current,
      });
      if (selection.kind === 'new' || selection.id.startsWith('relation.default.')) {
        const id = preview.direct ? canvasLinkRequestIds(preview.requestId).relationId : undefined;
        naming = nameNewLink(linked, addedWorkspaceRelation(current, linked, id));
      }
    } finally {
      setCanvasCommitPending(false);
    }
    if (pending.generation === relationChoiceGeneration.current) {
      setCanvasTypeChoice(undefined);
      setCanvasLinkStart(undefined);
      setCanvasLinkReveal(undefined);
      setNotice(canvasRelationNotice(current, pending.sourceDisplayId, pending.targetDisplayId, false, naming));
    }
  }
  async function runCanvasTyped(
    pending: CanvasLinkPending,
    selection: {kind: 'type'; id: string} | {kind: 'new'},
    verified?: Readonly<Record<string, unknown>>,
  ) {
    const release = typeActivity.acquire();
    if (!release) return;
    try {
      const current = await checkCanvasPending(pending, verified);
      await commitCanvasTyped(current, pending, selection, verified !== undefined);
    } catch (error) {
      if (
        pending.generation === relationChoiceGeneration.current &&
        pending.session === currentSession() &&
        latestWorkspace.current?.view.id === pending.viewId
      )
        setCanvasTypeChoice({
          pending,
          selection,
          error: error instanceof Error ? error.message : String(error),
          ...(error instanceof ProjectEditOutcomeError ? {outcome: error.outcome} : {}),
        });
    } finally {
      release();
    }
  }
  async function beginCanvasNew(
    current: Workspace,
    sourceDisplayId: string,
    targetDisplayId: string,
    targetRead: {previous: unknown} | {verified: Readonly<Record<string, unknown>>},
  ) {
    const config = readAuthoredDisplay(current.view);
    if (!config) throw Error('当前图层不可用');
    const source = config.nodeDisplays.find((node) => node.id === sourceDisplayId),
      target = config.nodeDisplays.find((node) => node.id === targetDisplayId);
    if (!source || !target) throw Error('节点显示已变化，请重新选择。');
    const session = currentSession(),
      viewId = current.view.id,
      generation = relationChoiceGeneration.current;
    const captured = 'verified' in targetRead ? targetRead.verified : targetRead.previous;
    if (
      latestWorkspace.current !== current ||
      session !== currentSession() ||
      current.view.id !== viewId ||
      generation !== relationChoiceGeneration.current
    )
      throw Error('项目或视图已变化，请重新选择。');
    const pending: CanvasLinkPending = {
      session,
      viewId,
      generation,
      sourceDisplayId,
      targetDisplayId,
      sourceRecordId: source.entityId,
      targetRecordId: target.entityId,
      layerId: source.layerId,
      baseline: captured,
    };
    const pref = readExchange(current.exchangeState)?.mailuoEditorPreferences;
    const preference = pref && typeof pref === 'object' && !Array.isArray(pref) ? (pref as Record<string, unknown>) : undefined;
    if (
      pref !== undefined &&
      (!preference ||
        preference.format !== 'mailuo-editor-preferences' ||
        preference.version !== 1 ||
        (preference.defaultCanvasRelationTypeId !== undefined &&
          (typeof preference.defaultCanvasRelationTypeId !== 'string' || !preference.defaultCanvasRelationTypeId.trim())))
    ) {
      setCanvasTypeChoice({pending, selection: null, error: '项目连线设置包含无法识别的数据，请先检查。'});
      return;
    }
    const saved = typeof preference?.defaultCanvasRelationTypeId === 'string' ? preference.defaultCanvasRelationTypeId : undefined;
    const selected = saved;
    if (selected && !current.editor.schema.getRelationType(selected)) {
      setCanvasTypeChoice({pending, selection: null, error: '项目原来的默认关系类型已不存在，请明确选择类型。'});
      return;
    }
    const selection = selected ? {kind: 'type' as const, id: selected} : {kind: 'new' as const};
    // The project has a valid default, or this is an unnamed new link.
    // Only ask for a choice when the saved preference cannot be used.
    await runCanvasTyped(pending, selection, 'verified' in targetRead ? targetRead.verified : undefined);
  }
  async function finishCanvasLink(current: Workspace, sourceDisplayId: string, targetDisplayId: string) {
    const release = targetActivity.acquire();
    if (!release) return;
    const session = currentSession(),
      viewId = current.view.id,
      generation = relationChoiceGeneration.current;
    let sourceRecordId: string | undefined, targetRecordId: string | undefined;
    try {
      const config = readAuthoredDisplay(current.view);
      if (!config) throw Error('当前图层不可用');
      const source = config.nodeDisplays.find((node) => node.id === sourceDisplayId),
        target = config.nodeDisplays.find((node) => node.id === targetDisplayId);
      if (!source || !target) throw Error('节点显示已变化，请重新选择。');
      const sourceLayerId = source.layerId;
      sourceRecordId = source.entityId;
      targetRecordId = target.entityId;
      setCanvasLinkRetry(undefined);
      const {candidates, baseline} = await projectService.verifiedCanvasTarget(source.entityId, target.entityId);
      if (generation !== relationChoiceGeneration.current) return;
      if (candidates.length) {
        await offerRelationChoice(current, sourceLayerId, candidates, {canvas: {sourceDisplayId, targetDisplayId}}, baseline);
        return;
      }
      await beginCanvasNew(current, sourceDisplayId, targetDisplayId, {verified: baseline});
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (
        session === currentSession() &&
        latestWorkspace.current?.view.id === viewId &&
        generation === relationChoiceGeneration.current
      ) {
        if (sourceRecordId && targetRecordId)
          setCanvasLinkRetry({session, viewId, sourceDisplayId, targetDisplayId, sourceRecordId, targetRecordId, error: message});
        setNotice(`关系未建立：${message}`);
      }
    } finally {
      release();
    }
  }
  function retryCanvasLink() {
    const pending = canvasLinkRetry,
      current = latestWorkspace.current,
      inspection = current && inspectAuthoredDisplay(current.view);
    if (
      !pending ||
      !current ||
      pending.session !== currentSession() ||
      pending.viewId !== current.view.id ||
      canvasLinkStart?.nodeDisplayId !== pending.sourceDisplayId ||
      canvasLinkStart.recordId !== pending.sourceRecordId ||
      inspection?.status !== 'authored' ||
      !inspection.config.nodeDisplays.some((node) => node.id === pending.sourceDisplayId && node.entityId === pending.sourceRecordId) ||
      !inspection.config.nodeDisplays.some((node) => node.id === pending.targetDisplayId && node.entityId === pending.targetRecordId)
    ) {
      setNotice('原来的节点显示已变化，请重新选择两端。');
      return;
    }
    void finishCanvasLink(current, pending.sourceDisplayId, pending.targetDisplayId);
  }

  return {
    startCanvasLink, nameNewLink, canvasRelationNotice, checkCanvasPending, runCanvasTyped, beginCanvasNew,
    finishCanvasLink, retryCanvasLink
  };
}

export type LinkDrawing = ReturnType<typeof createLinkDrawing>;
