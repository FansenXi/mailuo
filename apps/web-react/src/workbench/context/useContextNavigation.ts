import {useEffect} from 'react';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import type {Mode} from '../navigation/selection-types';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {SelectNode} from '../canvas/useSelectNode';
import type {ViewNavigation} from '../navigation/createViewNavigation';

type Inputs =
  Pick<WorkbenchState, 'research' | 'viewport' | 'selection' | 'session' | 'live' | 'feedback' | 'drafts'> &
  Pick<WorkspaceModel, 'contextProjection' | 'views' | 'scene' | 'authoredScene'> &
  Pick<EditOperations, 'modeSwitch'> &
  {selectNode: SelectNode; viewNavigation: ViewNavigation};

export function useContextNavigation({
  research: {
    contextPolicy, contextId, contextHistoryDraft, contextDraftDirtyRef, contextDraftTarget, setContextEntry,
    setContextId, setUnitScope, setUnitTrail, setEntryAnchor, contextEntry, setContextView, context,
    contextView, scopedSection, unitTrail, restoringContext, contextRestoreTarget, setQueuedRestoreChoice,
    queuedRestoreChoice, restoreWriting
  },
  viewport: {spatialControls, pendingPanelFocus, zoom},
  selection: {selected, selectedNodeRenderId, canvasSelectionRef, replaceSelection, selectRecordId},
  session: {cacheKeyRef, projectWriteContext, latestWorkspace, draftSession, currentSession},
  live: {livePending, liveQueue},
  feedback: {setNotice},
  drafts: {requestDraftAction},
  contextProjection: {overviewLevel, anchorDisplayResolved, hasContextAnchor, contextState},
  views: {viewScopeId, authoredConfig},
  scene: {projection},
  authoredScene: {authoredCanvas},
  modeSwitch: {changeMode},
  selectNode: {selectCanvasRecord},
  viewNavigation: {changeWorkspaceView},
}: Inputs) {
  function openContextFromAnchor(id: string, discardDraft = false, afterLive = false) {
    if ((contextPolicy && !overviewLevel) || !viewScopeId || !spatialControls.current || !anchorDisplayResolved) return;
    const scope = viewScopeId,
      recordId = selected,
      renderId = selectedNodeRenderId,
      selection = structuredClone(canvasSelectionRef.current);
    const stillCurrent = () =>
      scope ===
        JSON.stringify([
          cacheKeyRef.current,
          projectWriteContext.current.sessionId,
          latestWorkspace.current?.id,
          latestWorkspace.current?.view.id,
        ]) &&
      sameValue(selection, canvasSelectionRef.current) &&
      !!latestWorkspace.current?.contexts?.some((item) => item.context.id === id && hasContextAnchor(item, recordId));
    if (!afterLive && livePending) {
      void liveQueue.current.then(() => {
        if (stillCurrent()) openContextFromAnchor(id, discardDraft, true);
        else setNotice('项目、视图或选择已变化，请重新进入专题。');
      });
      return;
    }
    if (!stillCurrent()) {
      setNotice('项目、视图或选择已变化，请重新进入专题。');
      return;
    }
    if (!discardDraft && id !== contextId && (contextHistoryDraft || contextDraftDirtyRef.current)) {
      requestDraftAction({kind: 'context', session: draftSession, contextId: contextDraftTarget ?? contextId}, true, 'target', () =>
        openContextFromAnchor(id, true),
      );
      return;
    }
    changeMode(
      'context',
      false,
      () => {
        const camera = spatialControls.current?.cameraState();
        if (!camera) return;
        setContextEntry({scope, recordId, renderId, selection, camera});
        setContextId(id);
        setUnitScope(undefined);
        setUnitTrail([]);
        setEntryAnchor(recordId);
        if (overviewLevel) spatialControls.current?.zoomTo((overviewLevel.minScale + overviewLevel.maxScale) / 2);
      },
      true,
    );
  }
  function returnToContextEntry(afterLive = false) {
    if (!contextEntry || contextEntry.scope !== viewScopeId) return;
    const stillCurrent = () =>
      contextEntry.scope ===
      JSON.stringify([
        cacheKeyRef.current,
        projectWriteContext.current.sessionId,
        latestWorkspace.current?.id,
        latestWorkspace.current?.view.id,
      ]);
    if (!afterLive && livePending) {
      void liveQueue.current.then(() => {
        if (stillCurrent()) returnToContextEntry(true);
        else setNotice('项目或视图已变化，无法返回原入口。');
      });
      return;
    }
    if (!stillCurrent()) {
      setNotice('项目或视图已变化，无法返回原入口。');
      return;
    }
    changeMode(
      'explore',
      false,
      () => {
        spatialControls.current?.restoreCamera(contextEntry.camera);
        replaceSelection(structuredClone(contextEntry.selection));
        setContextId('');
        setContextView(undefined);
        setUnitScope(undefined);
        setUnitTrail([]);
        setEntryAnchor('');
        setContextEntry(undefined);
      },
      true,
    );
  }
  function focusContextRecord(recordId: string) {
    selectRecordId(recordId);
    if (recordId === selected) spatialControls.current?.focus(recordId);
    else pendingPanelFocus.current = recordId;
  }
  function focusContextMember(recordId: string) {
    if (!authoredConfig) {
      const choices = projection?.nodes.filter((node) => node.entityId === recordId && node.kind === 'record') ?? [];
      if (choices.length !== 1 || !spatialControls.current?.locate(recordId, choices[0]?.renderId, undefined, {visibleOnly: true})) {
        setNotice('当前视图没有可定位的唯一显示，画布保持原位。');
        return;
      }
      selectRecordId(recordId);
      return;
    }
    const choices =
      authoredCanvas.scene?.graph.nodes.filter(
        (node) => node.entityId === recordId && authoredConfig.layers.some((layer) => layer.id === node.layerId && layer.visible),
      ) ?? [];
    if (choices.length !== 1) {
      setNotice(choices.length ? '请在研究单元中选择要定位的具体显示。' : '当前视图没有可定位的显示，画布保持原位。');
      return;
    }
    const target = choices[0]!;
    if (!spatialControls.current?.locate(recordId, target.renderId, undefined, {visibleOnly: true})) {
      setNotice('此显示当前无法定位，画布保持原位。');
      return;
    }
    selectCanvasRecord(recordId, target.renderId);
  }
  function exploreContextMember(recordId: string, activity: boolean) {
    selectRecordId(recordId);
    const level = contextPolicy?.levels.find((level) => level.memberships === (activity ? 'activities' : 'all'));
    if (!level || zoom >= level.minScale) return;
    const target = (level.minScale + Math.min(level.maxScale, level.minScale + 0.5)) / 2;
    spatialControls.current?.zoomTo(target);
  }
  function exploreSection(sectionId: string) {
    if (!context) return;
    const active =
      contextView && contextView.contextId === contextId ? context.views.find((view) => view.id === contextView.viewId) : undefined;
    if (active && !active.visibleSectionIds.includes(sectionId)) return;
    if (contextPolicy && (!contextState?.contextVisible || !contextState.sections.some((section) => section.id === sectionId))) return;
    const members = context.memberships.filter(
      (member) =>
        member.sectionId === sectionId &&
        member.status !== 'rejected' &&
        member.subject.kind !== 'claim' &&
        (!active?.visibleMembershipIds || active.visibleMembershipIds.includes(member.id)),
    );
    setUnitTrail([]);
    setUnitScope({contextId, sectionId});
    if (authoredConfig) {
      const ids = new Set(members.map((member) => member.subject.id));
      const visible = authoredCanvas.scene?.graph.nodes.some(
        (node) =>
          !!node.entityId && ids.has(node.entityId) && authoredConfig.layers.some((layer) => layer.id === node.layerId && layer.visible),
      );
      setNotice(visible ? '请选择要定位的成员显示。' : '此单元没有当前视图中可定位的成员，画布保持当前视角。');
      return;
    }
    if (!contextPolicy) {
      setNotice(members.length ? '请选择要定位的成员。' : '此单元没有可定位的成员，画布保持当前视角。');
      return;
    }
    const activity = members.find(
      (member) => member.subject.kind === 'activity' || context.context.activityRecordIds.includes(member.subject.id),
    );
    if (members.length === 1) exploreContextMember(members[0]!.subject.id, !!activity);
    else if (members.length > 1) {
      const level = contextPolicy?.levels.find((item) => item.memberships === (activity ? 'activities' : 'all'));
      if (level && zoom < level.minScale) spatialControls.current?.zoomTo((level.minScale + level.maxScale) / 2);
      setNotice('请选择要定位的成员。');
    } else setNotice('此单元没有可定位的成员，画布保持当前视角。');
  }
  function followSectionRecord(sectionId: string, recordId = selected) {
    if (!scopedSection) return;
    const active =
      contextView && contextView.contextId === contextId ? context?.views.find((view) => view.id === contextView.viewId) : undefined;
    if (active && !active.visibleSectionIds.includes(sectionId)) return;
    setUnitTrail((trail) => [
      ...trail,
      {
        sectionId: scopedSection.id,
        recordId: selected,
        scope: viewScopeId,
        renderId: selectedNodeRenderId,
        selection: structuredClone(canvasSelectionRef.current),
        camera: spatialControls.current?.cameraState(),
      },
    ]);
    if (recordId !== selected) {
      if (authoredConfig) focusContextMember(recordId);
      else if (!contextPolicy) focusContextMember(recordId);
      else {
        focusContextRecord(recordId);
        exploreContextMember(recordId, false);
      }
    }
    setUnitScope({contextId, sectionId});
  }
  function returnToPreviousSection() {
    const previous = unitTrail.at(-1);
    if (!previous || (previous.scope && previous.scope !== viewScopeId)) return;
    setUnitScope({contextId, sectionId: previous.sectionId});
    if (previous.camera) spatialControls.current?.restoreCamera(previous.camera);
    replaceSelection(
      previous.selection
        ? structuredClone(previous.selection)
        : previous.recordId
          ? [{recordId: previous.recordId, renderId: previous.renderId}]
          : [],
    );
    setUnitTrail((trail) => trail.slice(0, -1));
  }
  function chooseContext(id: string) {
    const restoring = restoringContext.current;
    if (restoring) {
      if (restoring.session === currentSession() && contextRestoreTarget.current === restoring.target)
        setQueuedRestoreChoice({session: restoring.session, target: restoring.target, kind: 'context', id, ready: false});
      else setNotice('项目或专题已变化，请重新选择专题。');
      return;
    }
    if (queuedRestoreChoice) setQueuedRestoreChoice(undefined);
    setContextId(id);
    if (id !== contextId) {
      setUnitScope(undefined);
      setUnitTrail([]);
      setEntryAnchor('');
      setContextEntry(undefined);
    }
  }
  useEffect(() => {
    if (!queuedRestoreChoice?.ready || restoreWriting) return;
    const queued = queuedRestoreChoice;
    setQueuedRestoreChoice(undefined);
    if (queued.session !== currentSession() || queued.target !== contextRestoreTarget.current) {
      setNotice(`项目或专题已变化，请重新选择${queued.kind === 'view' ? '视图' : queued.kind === 'context' ? '专题' : '工作模式'}。`);
      return;
    }
    if (queued.kind === 'view') changeWorkspaceView(queued.id);
    else if (queued.kind === 'mode') changeMode(queued.id as Mode);
    else
      requestDraftAction(
        {kind: 'context', session: draftSession, contextId: contextDraftTarget ?? contextId},
        contextHistoryDraft || contextDraftDirtyRef.current,
        'target',
        () => chooseContext(queued.id),
      );
  }, [queuedRestoreChoice, restoreWriting]);

  return {
    openContextFromAnchor, returnToContextEntry, focusContextRecord, focusContextMember, exploreContextMember,
    exploreSection, followSectionRecord, returnToPreviousSection, chooseContext
  };
}

export type ContextNavigation = ReturnType<typeof useContextNavigation>;
