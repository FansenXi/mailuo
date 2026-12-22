import type {SearchBatchGroup} from '../../edit-request';
import {prepareEditRecovery} from '../../edit-recovery';
import {useLayoutEffect} from 'react';
import type {AuthoredDisplayConfig} from '../../../../../packages/core-model/src/index.js';
import {workspaceRecord, workspaceRelation, workspaceSource, workspaceHas} from '../../workspace';
import type {LiveInputReceipt} from '../../live-input-coordinator';
import type {LiveStyleAnchor, LiveStyleOperation} from '../../../../../packages/workspace-commands/src/live-style-intent.js';
import {recoverViewInput} from '../../live-view-input';
import {fieldText} from '../../EditorFields';
import {AUTHORED_DISPLAY_KEY, inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {relationDisplayRenderId} from '../../preview-reading';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {ViewNavigation} from '../navigation/createViewNavigation';
import type {RelationEditor} from '../relations/createRelationEditor';

type Inputs =
  Pick<WorkbenchState,
    'feedback' | 'live' | 'session' | 'positions' | 'selection' | 'searchForm' | 'research' | 'creation' |
    'records' | 'relations' | 'sources' | 'drafts' | 'layers' | 'styles' | 'transitions' | 'viewport' |
    'lineSelection'
  > &
  Pick<WorkspaceModel, 'history' | 'tools'> &
  Pick<EditOperations,
    'draftActions' | 'fields' | 'contextInput' | 'positionInput' | 'modeSwitch' | 'sourceEditor'
  > &
  {viewNavigation: ViewNavigation; relationEditor: RelationEditor};

export function useRecoveryActions({
  feedback: {setNotice},
  live: {
    livePendingRef, liveInputs, invalidRecordValues, invalidRelationValues, invalidSourceValues,
    invalidPositionValues, refreshLiveInputs, inputResume, trackResume, batchPositionDrafts
  },
  session: {
    draftSession, latestWorkspace, currentSession, setExternalRevision, setServiceUnavailable, revisionClock,
    ws
  },
  positions: {
    blockedPositionGroups, recoveredPositionGroups, batchPositionGroup, livePositionGroups,
    positionHistoryDraft, setBatchPositionOpen, setBatchPositionDraftRevision
  },
  selection: {canvasSelectionRef, selectRecordId, replaceSelection, selected},
  searchForm: {
    currentSearch, activeBatchRef, searchBatchGroup, recoveredBatchGroup, batchGroups, setSearchPicked,
    setSearch, setBatchFieldKeys, setActiveBatch, setBatchFieldRaw
  },
  research: {
    contextRestoreTarget, liveContextGroups, resumedContext, contextDraftTarget, contextId,
    contextHistoryDraft, contextDraftDirtyRef, setContextId, setRequestedPin
  },
  creation: {setCanvasCreateConfirmed},
  records: {preserveRecoveredRecordDraft, setRecordDraftTarget, setTypeId, setValues, recordDraftTargetRef},
  relations: {setEditingRelation, setRelationType, editingRelationRef, setRelationValues},
  sources: {setEditingSource, editingSourceRef, setSourceTitle, setSourceUri},
  drafts: {setConfirmedLiterature, editorDraftDirtyRef, requestDraftAction},
  layers: {layerUntrackedDraft, setLayerEditor, setFocusContextRenderIds, setAuthoringLayerId},
  styles: {nodeHistoryDraft, edgeHistoryDraft, setStylePanelOpen, setNodeStyleOpen, setRequestedStyle},
  transitions: {setMode},
  viewport: {latestNodeDisplay},
  lineSelection: {latestLine, setRelationSelection},
  history: {recovery, currentDraft, recoveryOtherDraftRef, projectService, publish, resetOutcome},
  tools: {
    invalidateRelationChoice, setCanvasTypeChoice, setCanvasLinkCompletion, setCanvasLinkStart,
    setCanvasLinkRetry, setCanvasLinkReveal
  },
  draftActions: {clearEditorDraft},
  fields: {liveRecordGroup, liveRelationGroup, liveSourceGroup},
  contextInput: {contextChangedPaths},
  positionInput: {hasActiveCoordinateInput},
  modeSwitch: {discardEditorDraft},
  sourceEditor: {loadSource},
  viewNavigation: {changeWorkspaceView},
  relationEditor: {loadRelationDraft},
}: Inputs) {
  async function recoverHistoryOutcome(fail: (message: string) => void = setNotice) {
    if (livePendingRef.current) {
      fail('请等待当前输入处理完成。');
      return;
    }
    const session = draftSession,
      current = latestWorkspace.current;
    if (!current) return;
    try {
      const outcome = recovery.current;
      const {
        batch,
        view: viewDraft,
        style: styleDraft,
        pin: pinDraft,
        position: positionDraft,
        singlePosition,
        context: contextDraft,
        literature,
      } = outcome;
      const {scope, relatedPositions, pending, tracked, draftRevision, canAdopt, original} = prepareEditRecovery(
        current,
        session,
        outcome,
        liveInputs,
        blockedPositionGroups.current.values(),
        () => ({
          session: currentSession(),
          workspace: latestWorkspace.current,
          editor: currentDraft(),
          selection: canvasSelectionRef.current,
          query: currentSearch.current,
          options: activeBatchRef.current?.options,
          contextKey: contextRestoreTarget.current,
          other: recoveryOtherDraftRef.current,
        }),
      );
      const refreshed = await projectService.recoverEditOutcome(canAdopt, {protectRevision: scope.protectRevision});
      if (!canAdopt()) throw Error('项目或输入已变化，请重新操作。');
      if (pending?.groupId) liveInputs.recoverHistory(pending.groupId, refreshed.outcome === 'committed' && refreshed.focusContinues);
      if (pending?.input && refreshed.outcome === 'committed') liveInputs.settle(pending.input, 'applied');
      if (tracked && pending && refreshed.outcome === 'committed') {
        if (pending.draftRevision === draftRevision) {
          const invalid =
            pending.kind === 'record' ? invalidRecordValues : pending.kind === 'relation' ? invalidRelationValues : invalidSourceValues;
          for (const id of pending.fieldIds) invalid.delete(JSON.stringify([session, pending.id, id]));
        }
        if (pending.kind === 'record') {
          const record = workspaceRecord(refreshed.workspace, pending.id);
          if (!record) throw Error('已提交节点已变化，请保留输入并检查历史。');
          if (pending.canvasDraft) {
            setCanvasCreateConfirmed(true);
            selectRecordId(record.id);
          } else {
            const loaded = Object.fromEntries(Object.entries(record.fields).map(([key, value]) => [key, fieldText(value)]));
            if (pending.draftRevision !== draftRevision) preserveRecoveredRecordDraft.current = {session, id: record.id};
            setRecordDraftTarget({session, record: structuredClone(record), values: loaded});
            setTypeId(record.typeId);
            selectRecordId(record.id);
          }
        } else if (pending.kind === 'relation') {
          const relation = workspaceRelation(refreshed.workspace, pending.id);
          if (!relation) throw Error('已提交关系已变化，请保留输入并检查历史。');
          setEditingRelation(structuredClone(relation));
          setRelationType(relation.typeId);
        } else if (pending.kind === 'source' && pending.wasNew) {
          const source = workspaceSource(refreshed.workspace, pending.id);
          if (!source) throw Error('已提交来源已变化，请保留输入并检查历史。');
          // A newer creation draft must not start editing the source
          // whose earlier receipt was lost.
          if (pending.draftRevision === draftRevision) {
            const locator = typeof source.url === 'string' ? 'url' : typeof source.uri === 'string' ? 'uri' : 'archive_id';
            setEditingSource({id: pending.id, locator});
            clearEditorDraft();
          }
        }
        if (!pending.canvasDraft && pending.kind !== 'source' && pending.draftRevision === draftRevision) clearEditorDraft();
      }
      if (tracked && pending) {
        if (pending.kind === 'record') liveRecordGroup.current = undefined;
        else if (pending.kind === 'relation') liveRelationGroup.current = undefined;
        else liveSourceGroup.current = undefined;
      }
      if (positionDraft) {
        if (refreshed.outcome === 'committed' && positionDraft.input) liveInputs.settle(positionDraft.input, 'applied');
        const group = positionDraft.group,
          view = refreshed.workspace.viewEditors.find((item) => item.view.id === group.viewId)?.view,
          inspection = view && inspectAuthoredDisplay(view);
        if (!view || !inspection || inspection.status !== 'authored' || !group.positions) throw Error('位移目标无法核对，请保留输入。');
        const selected = group.selection.map((item) =>
          inspection.config.nodeDisplays.find((node) => node.id === item.nodeDisplayId && node.entityId === item.recordId),
        );
        if (selected.some((item) => !item)) throw Error('位移目标已变化，请保留输入。');
        const first = selected[0]!,
          base = group.positions.get(first.id),
          latest = first.position ?? (refreshed.outcome === 'not-committed' ? base : undefined);
        if (!base || !latest) throw Error('位移位置无法核对，请保留输入。');
        const offset = group.axis === 'x' ? latest.x - base.x : latest.y - base.y;
        group.baseView = structuredClone(view);
        group.expected = selected.map((item) => structuredClone(item));
        group.signature = undefined;
        group.baselineAmount = refreshed.outcome === 'committed' && !refreshed.focusContinues ? offset : 0;
        group.committed = refreshed.outcome === 'committed' && refreshed.focusContinues;
        group.invalid = true;
        group.focused = false;
        group.pending = 0;
        recoveredPositionGroups.current.clear();
        for (const [key, other] of relatedPositions) {
          if (other !== group) {
            other.baseView = structuredClone(view);
            other.expected = selected.map((item) => structuredClone(item));
            other.positions = new Map(
              selected.map((item) => {
                const node = item!,
                  seen = other.scenePositions.get(node.id) ?? node.position,
                  point = node.position ?? seen;
                if (!seen || !point) throw Error('位移位置无法核对，请保留输入。');
                return [node.id, other.axis === 'x' ? {x: seen.x, y: point.y} : {x: point.x, y: seen.y}];
              }),
            );
            other.baselineAmount = 0;
            other.committed = false;
            other.signature = undefined;
            other.invalid = true;
            other.focused = false;
            other.pending = 0;
          }
          recoveredPositionGroups.current.set(key, other);
          blockedPositionGroups.current.delete(key);
        }
        batchPositionGroup.current = group;
      }
      if (contextDraft) {
        liveContextGroups.current.clear();
        resumedContext.current = undefined;
        if (refreshed.outcome === 'committed' && contextDraft.input) liveInputs.settle(contextDraft.input, 'applied');
        if (refreshed.outcome === 'committed' && refreshed.focusContinues) {
          const latest = refreshed.workspace.contexts?.find((item) => item.context.id === contextDraft.id),
            base = contextDraft.group.base;
          if (!latest || !base) throw Error('专题目标无法核对，请保留输入。');
          contextDraft.group.committed = true;
          if (contextDraft.input)
            liveInputs.bindFocus(contextDraft.input.groupId, liveContextGroups.current, contextDraft.groupId, contextDraft.group);
          else liveContextGroups.current.set(contextDraft.groupId, contextDraft.group);
          if (!contextDraft.input)
            resumedContext.current = {
              session,
              id: contextDraft.id,
              groupId: contextDraft.groupId,
              latest: structuredClone(latest),
              paths: contextChangedPaths(base, latest),
            };
        }
      }
      if (scope.record) liveRecordGroup.current = undefined;
      if (scope.relation) liveRelationGroup.current = undefined;
      livePositionGroups.current.clear();
      if (singlePosition) {
        if (refreshed.outcome === 'committed' && singlePosition.input) {
          const view = refreshed.workspace.viewEditors.find((item) => item.view.id === singlePosition.viewId)?.view,
            inspection = view && inspectAuthoredDisplay(view),
            published =
              singlePosition.displayId && inspection?.status === 'authored'
                ? inspection.config.nodeDisplays.find(
                    (item) => item.id === singlePosition.displayId && item.entityId === singlePosition.recordId,
                  )?.position
                : view?.positions[singlePosition.recordId];
          if (published) invalidPositionValues.confirmIncluded(singlePosition.input, published);
          liveInputs.settle(singlePosition.input, 'applied');
        }
        if (refreshed.outcome === 'committed' && refreshed.focusContinues) {
          singlePosition.group.committed = true;
          if (singlePosition.input)
            liveInputs.bindFocus(singlePosition.input.groupId, livePositionGroups.current, singlePosition.groupId, singlePosition.group);
          else livePositionGroups.current.set(singlePosition.groupId, singlePosition.group);
        } else liveInputs.rebase(singlePosition.groupId);
      }
      if (viewDraft) recoverViewInput(liveInputs, viewDraft, refreshed);
      if (styleDraft) recoverViewInput(liveInputs, styleDraft, refreshed);
      if (pinDraft) recoverViewInput(liveInputs, pinDraft, refreshed);
      if (batch) {
        searchBatchGroup.current = undefined;
        if (refreshed.outcome === 'committed' && batch.input) liveInputs.settle(batch.input, 'applied');
        if (refreshed.outcome === 'committed' && refreshed.focusContinues) batch.group.committed = true;
        else {
          batch.group.bases = undefined;
          batch.group.committed = false;
        }
        recoveredBatchGroup.current = batch.group;
      }
      if (
        tracked &&
        pending &&
        literature &&
        literature.session === session &&
        pending.kind === 'record' &&
        literature.recordId === pending.id &&
        refreshed.outcome === 'committed'
      ) {
        const key = JSON.stringify([session, literature.recordId, literature.fieldId]);
        setConfirmedLiterature((previous) => ({...previous, [key]: literature.title}));
      }
      publish(refreshed);
      setExternalRevision(false);
      setServiceUnavailable(false);
      resetOutcome();
      invalidateRelationChoice();
      setCanvasTypeChoice(undefined);
      if (!tracked || refreshed.outcome === 'committed') {
        setCanvasLinkCompletion(undefined);
        setCanvasLinkStart(undefined);
        setCanvasLinkRetry(undefined);
        setCanvasLinkReveal(undefined);
      }
      setNotice(
        (refreshed.outcome === 'committed' ? '已确认操作提交' : '已确认操作未提交') +
          (refreshed.previewExpired
            ? '；原预览已失效，请重新预览。'
            : liveInputs.pending(session).length
              ? '；正在按顺序处理保留的输入。'
              : '，可以继续操作。'),
      );
      refreshLiveInputs();
      inputResume.current = {session, workspace: refreshed.workspace, original, outcome: refreshed.outcome};
      return {
        outcome: refreshed.outcome,
        revision: revisionClock.current,
        superseded: refreshed.superseded,
        graphEmpty: refreshed.workspace.editor.snapshot.records.size === 0 && refreshed.workspace.editor.snapshot.relations.size === 0,
        config: refreshed.workspace.view[AUTHORED_DISPLAY_KEY] as AuthoredDisplayConfig | undefined,
      };
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error));
    }
  }
  useLayoutEffect(() => {
    const resume = inputResume.current;
    if (!resume || ws !== resume.workspace) return;
    if (resume.session !== currentSession()) return;
    inputResume.current = undefined;
    liveInputs.resume(resume.session, resume.original, resume.outcome);
    trackResume();
  }, [ws]);
  function showPendingEntity(input: LiveInputReceipt, discardDraft = false) {
    if (input.target.session !== draftSession || !ws) return;
    const currentContextHasInput = liveInputs
      .pending(draftSession)
      .some(
        (item) =>
          (item.target.kind === 'context' && item.target.path[0] === (contextDraftTarget ?? contextId)) ||
          (item.target.kind === 'context-pin' && item.target.path[1] === (contextDraftTarget ?? contextId)),
      );
    const untrackedContext = (contextHistoryDraft || contextDraftDirtyRef.current) && !currentContextHasInput;
    const untrackedPosition = positionHistoryDraft && !hasActiveCoordinateInput();
    if (
      !discardDraft &&
      (editorDraftDirtyRef.current ||
        untrackedContext ||
        untrackedPosition ||
        layerUntrackedDraft ||
        nodeHistoryDraft ||
        edgeHistoryDraft)
    ) {
      requestDraftAction({kind: 'other', session: draftSession}, true, 'target', () => {
        discardEditorDraft();
        setLayerEditor(undefined);
        setStylePanelOpen(false);
        setNodeStyleOpen(false);
        showPendingEntity(input, true);
      });
      return;
    }
    if (input.target.kind === 'context') {
      const id = input.target.path[0];
      if (typeof id === 'string' && ws.contexts?.some((item) => item.context.id === id)) {
        setContextId(id);
        setMode('context');
      } else setNotice('原专题已不存在，请保留输入并检查项目。');
      return;
    }
    if (input.target.kind === 'context-pin') {
      const [viewId, id, recordId, axis] = input.target.path;
      if (typeof viewId !== 'string' || typeof id !== 'string' || typeof recordId !== 'string' || (axis !== 'x' && axis !== 'y')) return;
      if (viewId !== ws.view.id) {
        changeWorkspaceView(viewId);
        setNotice('已请求切换到原视图，请再次选择待处理输入。');
        return;
      }
      if (!ws.contexts?.some((item) => item.context.id === id) || !workspaceHas(ws, 'records', recordId)) {
        setNotice('原专题或成员已不存在，请保留输入并检查项目。');
        return;
      }
      setContextId(id);
      setRequestedPin({contextId: id, recordId, axis, nonce: crypto.randomUUID()});
      setMode('context');
      return;
    }
    if (input.target.kind === 'style') {
      const viewId = input.target.path[0];
      if (typeof viewId !== 'string') return;
      if (viewId !== ws.view.id) {
        changeWorkspaceView(viewId);
        setNotice('已请求切换到原视图，请再次选择待处理输入。');
        return;
      }
      try {
        const {anchor, operation} = JSON.parse(String(input.value)) as {anchor: LiveStyleAnchor; operation: LiveStyleOperation},
          display = inspectAuthoredDisplay(ws.view);
        if (display.status !== 'authored') throw Error('原视图显示已变化。');
        const target =
          operation.type === 'view.style.rule.set' || operation.type === 'view.style.rule.remove'
            ? {scope: 'rule' as const, ruleId: operation.ruleId}
            : operation.target;
        if (anchor.kind === 'node') {
          const node = display.config.nodeDisplays.find((value) => value.id === anchor.nodeDisplayId);
          if (!node) throw Error('原节点显示已不存在。');
          if (target.scope !== 'view' && target.scope !== 'layer' && target.scope !== 'rule' && target.scope !== 'node-display')
            throw Error('原节点样式范围已变化。');
          const renderId = JSON.stringify(['node-display', viewId, node.id]),
            selection = [{recordId: node.entityId, nodeDisplayId: node.id, renderId}];
          replaceSelection(selection);
          latestNodeDisplay.current = node.id;
          setRequestedStyle({kind: 'node', scope: target.scope, ruleId: target.ruleId, nonce: crypto.randomUUID()});
          setNodeStyleOpen(true);
          setMode('explore');
        } else {
          const line = display.config.relationDisplays.find((value) => value.id === anchor.displayId);
          if (!line || (anchor.branchId && !line.branches.some((value) => value.id === anchor.branchId)))
            throw Error('原关系显示或分支已不存在。');
          if (target.scope === 'node-display') throw Error('原关系样式范围已变化。');
          latestLine.current = {displayId: line.id, branchId: anchor.branchId};
          const renderId = anchor.branchId
            ? JSON.stringify(['relation-branch', viewId, line.id, anchor.branchId])
            : relationDisplayRenderId(viewId, line.id);
          setRelationSelection({id: line.relationId, renderId, subject: selected});
          setRequestedStyle({kind: 'edge', scope: target.scope, ruleId: target.ruleId, nonce: crypto.randomUUID()});
          setStylePanelOpen(true);
          setMode('explore');
        }
      } catch (error) {
        setNotice(`${error instanceof Error ? error.message : String(error)} 请保留输入。`);
      }
      return;
    }
    if (['position', 'layer', 'batch-position', 'batch-field'].includes(input.target.kind)) {
      const viewId = input.target.path[0];
      if (typeof viewId !== 'string') return;
      if (viewId !== ws.view.id) {
        changeWorkspaceView(viewId);
        setNotice('已请求切换到原视图，请再次选择待处理输入。');
        return;
      }
      if (input.target.kind === 'layer') {
        const layerId = input.target.path[1],
          config = inspectAuthoredDisplay(ws.view);
        if (typeof layerId !== 'string' || config.status !== 'authored' || !config.config.layers.some((item) => item.id === layerId)) {
          setNotice('原图层已不存在，请保留输入。');
          return;
        }
        setFocusContextRenderIds(undefined);
        setAuthoringLayerId(layerId);
        setMode('explore');
        setLayerEditor({});
        return;
      }
      if (input.target.kind === 'position') {
        const recordId = input.target.path[1],
          displayId = input.target.path[2],
          record = typeof recordId === 'string' ? workspaceRecord(ws, recordId) : undefined,
          config = inspectAuthoredDisplay(ws.view);
        if (
          !record ||
          (typeof displayId === 'string' &&
            (config.status !== 'authored' ||
              !config.config.nodeDisplays.some((item) => item.id === displayId && item.entityId === recordId)))
        ) {
          setNotice('原节点显示已不存在，请保留输入。');
          return;
        }
        const renderId = typeof displayId === 'string' ? JSON.stringify(['node-display', viewId, displayId]) : undefined,
          selection = [{recordId: record.id, ...(typeof displayId === 'string' ? {nodeDisplayId: displayId, renderId} : {})}];
        replaceSelection(selection);
        setRecordDraftTarget(undefined);
        setMode('record');
        return;
      }
      const key = JSON.stringify([draftSession, ...input.target.path]),
        group =
          input.target.kind === 'batch-position'
            ? (recoveredPositionGroups.current.get(key) ?? blockedPositionGroups.current.get(key))
            : batchGroups.current.get(input.groupId);
      if (!group) {
        setNotice('原批量选择暂不可恢复，请保留输入并重新选择具体显示。');
        return;
      }
      const config = inspectAuthoredDisplay(ws.view);
      if (
        config.status !== 'authored' ||
        group.selection.some(
          (item) => !config.config.nodeDisplays.some((node) => node.id === item.nodeDisplayId && node.entityId === item.recordId),
        )
      ) {
        setNotice('原批量选择已变化，请保留输入并重新选择。');
        return;
      }
      const selection = structuredClone(group.selection);
      replaceSelection(selection);
      setSearchPicked(selection.flatMap((item) => (item.renderId ? [item.renderId] : [])));
      setMode('explore');
      if (input.target.kind === 'batch-position') {
        setBatchPositionOpen(true);
      } else {
        const batch = group as SearchBatchGroup;
        setSearch(batch.query);
        setBatchFieldKeys(batch.options.map((item) => item.key));
        setActiveBatch(batch);
        setBatchFieldRaw(String(input.value));
      }
      return;
    }
    const id = input.target.path[0];
    if (typeof id !== 'string') return;
    const show = () => {
      if (input.target.kind === 'record') {
        const record = workspaceRecord(ws, id);
        if (!record) {
          setNotice('原对象已不存在，请保留输入并检查项目。');
          return;
        }
        const loaded = Object.fromEntries(Object.entries(record.fields).map(([key, value]) => [key, fieldText(value)]));
        for (const field of ws.editor.schema.getRecordType(record.typeId)?.fields ?? []) {
          const value = invalidRecordValues.get(JSON.stringify([draftSession, id, field.id]));
          if (value !== undefined) loaded[field.id] = value;
        }
        selectRecordId(id);
        setRecordDraftTarget({session: draftSession, record: structuredClone(record), values: loaded});
        setTypeId(record.typeId);
        setValues(loaded);
        liveRecordGroup.current = undefined;
        setMode('record');
      } else if (input.target.kind === 'relation') {
        const relation = workspaceRelation(ws, id);
        if (!relation) {
          setNotice('原关系已不存在，请保留输入并检查项目。');
          return;
        }
        loadRelationDraft(relation);
        setMode('relation');
      } else if (input.target.kind === 'source') {
        if (!workspaceHas(ws, 'sources', id)) {
          setNotice('原来源已不存在，请保留输入并检查项目。');
          return;
        }
        loadSource(id, true, discardDraft);
        setMode('source');
      }
    };
    show();
  }
  function discardPendingEntity(input: LiveInputReceipt) {
    if (
      input.target.session !== draftSession ||
      livePendingRef.current > 0 ||
      liveInputs.uncertain(draftSession)?.sequence === input.sequence
    )
      return;
    if (input.target.kind === 'context' || input.target.kind === 'canvas') return;
    liveInputs.discardReceipt(input);
    trackResume();
    if (
      input.target.kind === 'position' ||
      input.target.kind === 'layer' ||
      input.target.kind === 'style' ||
      input.target.kind === 'context-pin'
    ) {
      refreshLiveInputs();
      return;
    }
    if (input.target.kind === 'batch-position') {
      const key = JSON.stringify([draftSession, ...input.target.path]);
      if (!batchPositionDrafts.has(key)) {
        blockedPositionGroups.current.delete(key);
        recoveredPositionGroups.current.delete(key);
      }
      setBatchPositionDraftRevision((value) => value + 1);
      refreshLiveInputs();
      return;
    }
    if (input.target.kind === 'batch-field') {
      batchGroups.current.delete(input.groupId);
      if (activeBatchRef.current?.id === input.groupId) setActiveBatch(undefined);
      refreshLiveInputs();
      return;
    }
    const [id, field] = input.target.path;
    if (typeof id !== 'string' || typeof field !== 'string') return;
    const current = latestWorkspace.current,
      remaining = liveInputs.latest<string>(input.target)?.value;
    if (input.target.kind === 'record' && recordDraftTargetRef.current?.record.id === id) {
      const value = workspaceRecord(current, id)?.fields[field];
      setValues((previous) => ({...previous, [field]: remaining ?? fieldText(value)}));
      liveRecordGroup.current = undefined;
    } else if (input.target.kind === 'relation' && editingRelationRef.current?.id === id) {
      const value = workspaceRelation(current, id)?.fields[field];
      setRelationValues((previous) => ({...previous, [field]: remaining ?? fieldText(value)}));
      liveRelationGroup.current = undefined;
    } else if (input.target.kind === 'source' && editingSourceRef.current?.id === id) {
      const source = workspaceSource(current, id);
      if (field === 'title') setSourceTitle(remaining ?? String(source?.title ?? ''));
      else setSourceUri(remaining ?? String(source?.[field] ?? ''));
      liveSourceGroup.current = undefined;
    }
    refreshLiveInputs();
  }

  return {recoverHistoryOutcome, showPendingEntity, discardPendingEntity};
}

export type RecoveryActions = ReturnType<typeof useRecoveryActions>;
