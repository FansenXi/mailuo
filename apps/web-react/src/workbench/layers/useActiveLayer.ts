import {useEffect} from 'react';
import type {AuthoredDisplayConfig} from '../../../../../packages/core-model/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {planAuthoringLayerFocus} from '../../authoring-layer-focus';
import {filterVisits} from '../../visit-stack';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {DraftActions} from '../drafts/createDraftActions';

type Inputs =
  Pick<WorkbenchState,
    'layers' | 'selection' | 'searchForm' | 'viewport' | 'lineSelection' | 'deletion' | 'transitions' | 'live' |
    'session' | 'creation' | 'feedback' | 'drafts'
  > &
  Pick<WorkspaceModel, 'tools' | 'views' | 'authoredScene' | 'readingPlan'> &
  {draftActions: DraftActions};

export function useActiveLayer({
  layers: {
    setLayerVisits, layerSelectionCache, layerCameraCache, pendingAuthoringLayerFocus, setAuthoringLayerId,
    setEditingReveal, setRouteReveal, setFocusContextRenderIds, skipAuthoringFocus, layerWorkspaceMode,
    authoringLayerRef
  },
  selection: {canvasSelectionRef, replaceSelection, selectedRecordRef, selected},
  searchForm: {searchPicked, setSearchPicked},
  viewport: {spatialControls, spatialReady, latestNodeDisplay},
  lineSelection: {clearRelationSelection},
  deletion: {setDeletePrompt},
  transitions: {transitionIntent, modeRef, selectAuthoringLayerRef, mode},
  live: {livePending, liveQueue},
  session: {draftSession, ws, currentSession, latestWorkspace},
  creation: {canvasCreateDraftRef},
  feedback: {setNotice},
  drafts: {literatureDraftsRef, draftClock, requestDraftAction, clearLiteratureDrafts},
  tools: {canvasLinkMode, invalidateRelationChoice, selectTool, referenceActivity},
  views: {authoringLayer, viewScopeId, authoredConfig},
  authoredScene: {authoredCanvas},
  readingPlan: {versionedDepth},
  draftActions: {setCanvasCreateDraft},
}: Inputs) {
  // Creating a layer and switching through the layer list share one editing
  // context. Save the outgoing selection before changing the active layer.
  // An additive selection or an unfinished link can intentionally span layers.
  function applyAuthoringLayer(
    scope: string,
    config: AuthoredDisplayConfig,
    id: string,
    options: {additive: boolean; selectionOnly?: boolean; created?: boolean},
  ) {
    const created = options.created;
    setLayerVisits((previous) => filterVisits(previous, (visit) => visit.viewScope !== scope));
    if (!canvasLinkMode) invalidateRelationChoice();
    const cacheKey = (layerId: string) => JSON.stringify([scope, layerId]);
    if (authoringLayer) {
      const key = cacheKey(authoringLayer.id);
      layerSelectionCache.current.set(key, {
        selection: structuredClone(canvasSelectionRef.current),
        searchPicked: [...searchPicked],
      });
      if (spatialControls.current && spatialReady)
        layerCameraCache.current.set(key, {mode: '3d', state: spatialControls.current.cameraState()});
    }
    if (created) {
      // No previous camera or selection belongs to a newly allocated layer.
      pendingAuthoringLayerFocus.current = undefined;
    } else {
      const cached = layerCameraCache.current.get(cacheKey(id));
      const plan = planAuthoringLayerFocus(config, id, latestNodeDisplay.current, !!cached);
      pendingAuthoringLayerFocus.current = {viewScope: scope, layerId: id, plan, cached};
    }
    setAuthoringLayerId(id);
    setEditingReveal(created || options.selectionOnly ? undefined : {viewScope: scope, layerId: id});
    setRouteReveal(undefined);
    setFocusContextRenderIds(undefined);
    if (!canvasLinkMode) selectTool('select');
    setCanvasCreateDraft(undefined);
    if (!options.additive && !canvasLinkMode) {
      const restored = !created && layerSelectionCache.current.get(cacheKey(id));
      if (restored) {
        replaceSelection(restored.selection);
        setSearchPicked(restored.searchPicked);
      } else {
        const next = created
          ? []
          : canvasSelectionRef.current.filter(
              (item) => item.nodeDisplayId && config.nodeDisplays.some((node) => node.id === item.nodeDisplayId && node.layerId === id),
            );
        setSearchPicked([]);
        replaceSelection(next);
      }
      clearRelationSelection();
      setDeletePrompt(undefined);
    }
  }
  function selectAuthoringLayer(
    id: string,
    options: {additive: boolean; selectionOnly?: boolean},
    discardLiterature = false,
    afterLive = false,
  ) {
    const intent = afterLive ? transitionIntent.current : ++transitionIntent.current;
    skipAuthoringFocus.current = false;
    if (!afterLive && livePending) {
      const session = draftSession,
        viewId = ws?.view.id,
        selection = selectedRecordRef.current,
        canvas = structuredClone(canvasSelectionRef.current),
        sourceMode = modeRef.current;
      void liveQueue.current.then(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (
          intent === transitionIntent.current &&
          session === currentSession() &&
          latestWorkspace.current?.view.id === viewId &&
          selectedRecordRef.current === selection &&
          sameValue(canvas, canvasSelectionRef.current) &&
          modeRef.current === sourceMode
        )
          selectAuthoringLayerRef.current?.(id, options, discardLiterature, true);
      });
      return;
    }
    if (!viewScopeId || !authoredConfig || layerWorkspaceMode !== 'edit' || referenceActivity.pending()) return;
    const target = authoredConfig.layers.find((layer) => layer.id === id);
    if (!target) return;
    if (canvasCreateDraftRef.current && id !== authoringLayerRef.current) {
      setNotice('请先完成当前的画布建点命名，或按 Esc 取消后再切换目标图层。');
      return;
    }
    if (authoringLayer?.id === id) {
      if (!target.visible) setEditingReveal({viewScope: viewScopeId, layerId: id});
      return;
    }
    if (
      !discardLiterature &&
      !options.additive &&
      mode === 'record' &&
      Object.values(literatureDraftsRef.current).some((value) => !!value.trim())
    ) {
      const selection = structuredClone(canvasSelectionRef.current);
      const next = selection.filter(
        (item) => item.nodeDisplayId && authoredConfig.nodeDisplays.some((node) => node.id === item.nodeDisplayId && node.layerId === id),
      );
      if ((next.at(-1)?.recordId ?? '') !== selected) {
        const session = draftSession,
          baseline = ws,
          revision = draftClock.current;
        requestDraftAction({kind: 'record', session, recordId: selected}, true, 'target', () => {
          if (
            intent !== transitionIntent.current ||
            session !== currentSession() ||
            latestWorkspace.current !== baseline ||
            !sameValue(selection, canvasSelectionRef.current) ||
            draftClock.current !== revision
          )
            return;
          clearLiteratureDrafts();
          selectAuthoringLayerRef.current?.(id, options, true, true);
        });
        return;
      }
    }
    applyAuthoringLayer(viewScopeId, authoredConfig, id, options);
    setNotice(`当前编辑层：${target.name}`, 'confirmation');
  }
  selectAuthoringLayerRef.current = selectAuthoringLayer;
  useEffect(() => {
    if (skipAuthoringFocus.current) {
      skipAuthoringFocus.current = false;
      pendingAuthoringLayerFocus.current = undefined;
      return;
    }
    const pending = pendingAuthoringLayerFocus.current;
    if (!pending) return;
    if (pending.viewScope !== viewScopeId) {
      pendingAuthoringLayerFocus.current = undefined;
      return;
    }
    if (authoringLayer?.id !== pending.layerId) return;
    const camera = pending.cached;
    {
      const spatial = spatialControls.current;
      if (!spatialReady || !spatial) return;
      if (pending.plan.kind === 'cached-camera' && camera?.mode === '3d') spatial.restoreCamera(camera.state);
      else if (pending.plan.kind === 'node') {
        const nodeDisplayId = pending.plan.nodeDisplayId;
        const node = authoredCanvas.scene?.graph.nodes.find((item) => 'nodeDisplayId' in item && item.nodeDisplayId === nodeDisplayId);
        if (!node?.entityId || !spatial.locate(node.entityId, node.renderId)) return;
      } else {
        const depth = authoredCanvas.scene?.projection.layers.find((layer) => layer.id === pending.layerId)?.depth;
        if (versionedDepth && depth === undefined) return;
        const targetDepth = depth ?? 0;
        const state = spatial.cameraState(),
          [x, y, z] = state.target;
        spatial.restoreCamera({
          ...state,
          target: [0, 0, targetDepth],
          position: [state.position[0] - x, state.position[1] - y, state.position[2] - z + targetDepth],
        });
      }
    }
    pendingAuthoringLayerFocus.current = undefined;
  }, [viewScopeId, authoringLayer?.id, authoredCanvas.scene, spatialReady, versionedDepth]);

  return {applyAuthoringLayer, selectAuthoringLayer};
}
