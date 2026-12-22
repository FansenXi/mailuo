import {useEffect} from 'react';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {workspaceHas} from '../../workspace';
import {inspectAuthoredDisplay, updateCanvasSelection} from '../../../../../packages/view-engine/src/index.js';
import {nodeDisplayRenderId, readingContextOf} from '../../preview-reading';
import type {SelectOptions} from '../navigation/selection-types';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {LinkDrawing} from '../relations/createLinkDrawing';
import type {Visits} from '../reading/createVisits';
import type {RelationEditor} from '../relations/createRelationEditor';

type Inputs =
  Pick<WorkbenchState,
    'transitions' | 'relations' | 'live' | 'session' | 'selection' | 'drafts' | 'positions' | 'feedback' |
    'searchForm' | 'layers' | 'reader' | 'viewport' | 'lineSelection' | 'deletion'
  > &
  Pick<WorkspaceModel,
    'catalogLabels' | 'positionScope' | 'tools' | 'history' | 'views' | 'authoredScene' | 'readingPlan'
  > &
  Pick<EditOperations, 'positionInput' | 'layerFocus'> &
  {linkDrawing: LinkDrawing; visits: Visits; relationEditor: RelationEditor};

export function useSelectNode({
  transitions: {mode, transitionIntent, modeRef, selectCanvasRecordRef, setMode},
  relations: {activeRelationRole, setActiveRelationRole},
  live: {livePending, liveQueue},
  session: {draftSession, ws, currentSession, latestWorkspace, revisionClock},
  selection: {canvasSelectionRef, selected, replaceSelection, setLinkPick},
  drafts: {literatureDraftsRef, draftClock, requestDraftAction, clearLiteratureDrafts},
  positions: {positionHistoryDraft, setPositionHistoryDraft, setPlacingPosition, setPositionDisplayId},
  feedback: {setNotice},
  searchForm: {setSearchPicked},
  layers: {layerWorkspaceMode, pendingLayerFocus, pendingLayerReturn},
  reader: {setPick, previewReading},
  viewport: {latestNodeDisplay},
  lineSelection: {clearRelationSelection},
  deletion: {setDeletePrompt},
  catalogLabels: {relationDraftType, referenceRecordNames},
  positionScope: {positionOwner},
  tools: {
    canvasLinkMode, targetActivity, canvasTypeLocked, canvasLinkStart, setCanvasLinkStart,
    invalidateRelationChoice, setCanvasLinkRetry, setCanvasLinkReveal
  },
  history: {writingWorkspace},
  views: {viewScopeId, authoredConfig},
  authoredScene: {authoredCanvas, canvasLayerId},
  readingPlan: {displayedPlan},
  positionInput: {hasActiveCoordinateInput},
  layerFocus: {adoptCanvasLayer},
  linkDrawing: {finishCanvasLink},
  visits: {inspectReadingDisplay},
  relationEditor: {addRelationParticipant},
}: Inputs) {
  const relationRolePick = mode === 'relation' && activeRelationRole !== null ? relationDraftType?.roles[activeRelationRole] : undefined;
  const pickingRelationRole = !!relationRolePick;
  useEffect(() => {
    if (!pickingRelationRole) return;
    const cancelPick = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActiveRelationRole(null);
    };
    window.addEventListener('keydown', cancelPick);
    return () => window.removeEventListener('keydown', cancelPick);
  }, [pickingRelationRole]);
  function selectCanvasRecord(id: string | null, renderId?: string, additive = false, options: SelectOptions = {}) {
    const {discardPosition = false, afterLive = false, discardLiterature = false, fromSearch = false} = options;
    const intent = afterLive ? transitionIntent.current : ++transitionIntent.current;
    if (!afterLive && livePending) {
      const session = draftSession,
        viewId = ws?.view.id,
        selection = structuredClone(canvasSelectionRef.current),
        sourceMode = modeRef.current;
      void liveQueue.current.then(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (
          intent === transitionIntent.current &&
          session === currentSession() &&
          latestWorkspace.current?.view.id === viewId &&
          sameValue(selection, canvasSelectionRef.current) &&
          modeRef.current === sourceMode
        )
          selectCanvasRecordRef.current?.(id, renderId, additive, {...options, afterLive: true});
      });
      return;
    }
    if (
      !discardLiterature &&
      mode === 'record' &&
      Object.values(literatureDraftsRef.current).some((value) => !!value.trim()) &&
      id !== selected
    ) {
      const session = draftSession,
        viewId = ws?.view.id,
        selection = structuredClone(canvasSelectionRef.current),
        revision = draftClock.current;
      requestDraftAction({kind: 'record', session, recordId: selected}, true, 'target', () => {
        if (
          intent !== transitionIntent.current ||
          session !== currentSession() ||
          latestWorkspace.current?.view.id !== viewId ||
          !sameValue(selection, canvasSelectionRef.current) ||
          draftClock.current !== revision ||
          (id && !workspaceHas(latestWorkspace.current, 'records', id))
        )
          return;
        clearLiteratureDrafts();
        selectCanvasRecordRef.current?.(id, renderId, additive, {...options, afterLive: true, discardLiterature: true});
      });
      return;
    }
    if (!discardPosition && positionHistoryDraft && !hasActiveCoordinateInput() && id !== selected) {
      const session = draftSession,
        viewId = ws?.view.id,
        selection = structuredClone(canvasSelectionRef.current),
        revision = draftClock.current;
      requestDraftAction(positionOwner, true, 'target', () => {
        if (
          intent !== transitionIntent.current ||
          session !== currentSession() ||
          latestWorkspace.current?.view.id !== viewId ||
          !sameValue(selection, canvasSelectionRef.current) ||
          draftClock.current !== revision ||
          (id && !workspaceHas(latestWorkspace.current, 'records', id))
        )
          return;
        setPositionHistoryDraft(false);
        selectCanvasRecordRef.current?.(id, renderId, additive, {...options, afterLive: true, discardPosition: true});
      });
      return;
    }
    if (canvasLinkMode) {
      if (!id || !renderId || !ws || writingWorkspace.current || targetActivity.pending() || canvasTypeLocked) return;
      const current = latestWorkspace.current,
        inspected = current && inspectAuthoredDisplay(current.view);
      const node =
        inspected?.status === 'authored' && current?.view.id === ws.view.id
          ? inspected.config.nodeDisplays.find(
              (candidate) => candidate.entityId === id && JSON.stringify(['node-display', current.view.id, candidate.id]) === renderId,
            )
          : undefined;
      if (!node || !current) {
        setNotice('请点选当前视图中的具体节点显示。');
        return;
      }
      if (
        canvasLinkStart &&
        (canvasLinkStart.session !== draftSession ||
          canvasLinkStart.viewId !== current.view.id ||
          inspected?.status !== 'authored' ||
          !inspected.config.nodeDisplays.some(
            (candidate) => candidate.id === canvasLinkStart.nodeDisplayId && candidate.entityId === canvasLinkStart.recordId,
          ))
      ) {
        setCanvasLinkStart(undefined);
        setNotice('原起点已变化，请重新选择。');
        return;
      }
      if (canvasLinkStart?.recordId === id) {
        setNotice('请选择另一个节点作为终点。');
        return;
      }
      if (!canvasLinkStart || canvasLinkStart.recordId === id) {
        invalidateRelationChoice();
        setCanvasLinkRetry(undefined);
        setCanvasLinkReveal(undefined);
        setCanvasLinkStart({
          session: draftSession,
          viewId: current.view.id,
          recordId: id,
          nodeDisplayId: node.id,
          name: referenceRecordNames.get(id) ?? '未命名节点',
        });
        const next = [{recordId: id, renderId, nodeDisplayId: node.id}];
        replaceSelection(next);
        setSearchPicked(fromSearch ? [renderId] : []);
        setNotice('');
      } else {
        invalidateRelationChoice();
        setCanvasLinkRetry(undefined);
        if (
          viewScopeId &&
          fromSearch &&
          inspected?.status === 'authored' &&
          inspected.config.layers.some((layer) => layer.id === node.layerId && !layer.visible)
        )
          setCanvasLinkReveal({viewScope: viewScopeId, layerId: node.layerId, nodeDisplayId: node.id});
        void finishCanvasLink(current, canvasLinkStart.nodeDisplayId, node.id);
      }
      return;
    }
    if (!relationRolePick || activeRelationRole === null) {
      const current = canvasSelectionRef.current;
      const previous = authoredConfig ? current.filter((item) => !!item.renderId) : current;
      const selectedDisplay = renderId
        ? authoredCanvas.scene?.graph.nodes.find((node) => node.renderId === renderId && 'nodeDisplayId' in node)
        : undefined;
      const clicked =
        selectedDisplay && 'nodeDisplayId' in selectedDisplay && selectedDisplay.entityId === id
          ? {id: selectedDisplay.nodeDisplayId, layerId: selectedDisplay.layerId}
          : renderId && ws
            ? authoredConfig?.nodeDisplays.find((node) => node.entityId === id && nodeDisplayRenderId(ws.view.id, node.id) === renderId)
            : undefined;
      const next = updateCanvasSelection(
        previous,
        id ? {recordId: id, ...(renderId ? {renderId} : {}), ...(clicked ? {nodeDisplayId: clicked.id} : {})} : null,
        additive ? 'toggle' : 'replace',
      );
      const lead = next.at(-1),
        leadId = lead?.recordId ?? null,
        leadRenderId = lead?.renderId;
      if (layerWorkspaceMode === 'preview' && authoredConfig) {
        if (pendingLayerFocus.current || pendingLayerReturn.current) return;
        const target =
          lead && clicked && leadRenderId === renderId
            ? clicked
            : lead && authoredConfig.nodeDisplays.find((node) => node.id === lead.nodeDisplayId && node.entityId === lead.recordId);
        if (lead && !target) return;
        if (!inspectReadingDisplay(target, fromSearch, !!options.pick)) return;
      }
      if (!fromSearch && clicked && clicked.layerId === canvasLayerId && leadRenderId === renderId) adoptCanvasLayer();
      if (options.pick && leadRenderId) {
        // Picking a peer in focus mode must not rebuild its fan under the
        // pointer. In overhead, a preview on the rim is not a dive.
        const holdFocus = displayedPlan?.scope === 'focus' && authoredCanvas.scene?.graph.nodes.some((n) => n.renderId === leadRenderId);
        const holdPlane = displayedPlan?.scope === 'overhead' && displayedPlan.layerId !== clicked?.layerId;
        const held = options.pick === 'select' && (holdFocus || holdPlane) ? displayedPlan : undefined;
        setPick({
          view: viewScopeId,
          scope: previewReading?.scope,
          selection: next,
          held,
          intent: {
            renderId: leadRenderId,
            center: options.pick === 'center',
            layout: held?.scope === 'focus' ? readingContextOf(held) : undefined,
          },
        });
      } else setPick(undefined);
      setLinkPick(
        layerWorkspaceMode === 'edit' &&
          viewScopeId &&
          (options.pick || fromSearch) &&
          !additive &&
          next.length === 1 &&
          lead?.nodeDisplayId
          ? {selection: next, revision: revisionClock.current, scope: viewScopeId}
          : undefined,
      );
      replaceSelection(next);
      setSearchPicked((prior) =>
        fromSearch && renderId
          ? additive
            ? next.some((item) => item.renderId === renderId)
              ? [...new Set([...prior, renderId])]
              : prior.filter((item) => item !== renderId)
            : [renderId]
          : [],
      );
      const display =
        leadRenderId === renderId && selectedDisplay
          ? selectedDisplay
          : leadRenderId
            ? authoredCanvas.scene?.graph.nodes.find((node) => node.renderId === leadRenderId)
            : undefined;
      latestNodeDisplay.current = display && 'nodeDisplayId' in display ? display.nodeDisplayId : undefined;
      clearRelationSelection();
      setDeletePrompt(undefined);
      if (mode === 'position' && leadId !== selected) {
        setPlacingPosition(false);
        setPositionDisplayId(undefined);
        setMode('explore');
      }
      return;
    }
    if (!id) return;
    addRelationParticipant(activeRelationRole, id);
  }
  selectCanvasRecordRef.current = selectCanvasRecord;

  return {relationRolePick, pickingRelationRole, selectCanvasRecord};
}

export type SelectNode = ReturnType<typeof useSelectNode>;
