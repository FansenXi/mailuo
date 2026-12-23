import {useLayoutEffect, useMemo} from 'react';
import {visibleFocusLayer} from '../../spatial/focus-layer';
import {getName, referenceText} from '../../record-labels';
import {useAuthoredCanvas, useVersionedAuthoredCanvas} from '../../useAuthoredCanvas';
import {resolveAuthoredNodePaint} from '../../authored-node-styles';
import type {CanvasSelectionItem} from '../../../../../packages/view-engine/src/index.js';
import {scopedReading} from '../../preview-reading';
import type {WorkbenchState} from '../useWorkbenchState';
import type {Views} from '../layers/useViews';
import type {ReadingPlan} from '../reading/useReadingPlan';
import type {History} from '../project/useHistory';
import type {Tools} from './useTools';

type Inputs =
  Pick<WorkbenchState, 'catalog' | 'selection' | 'session' | 'layers'> &
  {views: Views; readingPlan: ReadingPlan; history: History; tools: Tools};

export function useAuthoredScene({
  catalog: {panelData, snapshot, sceneStore},
  selection: {canvasSelection, selected, selectedNodeRenderId},
  session: {ws, revision, projectReadOnly, workspaceCacheKey, projectSessionId},
  layers: {layerWorkspaceMode},
  views: {authoredConfig, viewScopeId, authoringLayer},
  readingPlan: {
    pendingReadingFocus, versionedDepth, canvasReveal, authoredSessionLayers, scopedDisplays, displayedPlan
  },
  history: {historyRestores, projectService},
  tools: {dragQueue},
}: Inputs) {
  const canvasSchema = panelData?.definitions;
  // Search and reading navigation can reveal a folded path without editing the view.
  const revealedTopics = useMemo(() => {
    if (!authoredConfig?.nodeDisplays.some((n) => n.mailuoCollapsed)) return;
    const ids = new Set(canvasSelection.flatMap((item) => (item.nodeDisplayId ? [item.nodeDisplayId] : [])));
    if (pendingReadingFocus?.nodeDisplayId) ids.add(pendingReadingFocus.nodeDisplayId);
    return ids;
  }, [authoredConfig, canvasSelection, pendingReadingFocus?.nodeDisplayId]);
  const legacyCanvas = useAuthoredCanvas(
    authoredConfig && !versionedDepth ? viewScopeId : undefined,
    ws?.view,
    snapshot,
    ws?.presentation,
    selected,
    canvasReveal,
    authoredSessionLayers,
    canvasSchema,
    scopedDisplays,
    displayedPlan?.relationDisplayIds,
    revealedTopics,
  );
  const versionedCanvas = useVersionedAuthoredCanvas(
    authoredConfig && versionedDepth ? viewScopeId : undefined,
    ws ?? undefined,
    revision,
    panelData,
    selected,
    canvasReveal,
    authoredSessionLayers,
    scopedDisplays,
    displayedPlan?.relationDisplayIds,
    revealedTopics,
    layerWorkspaceMode === 'preview' && scopedReading(displayedPlan?.scope) && !!displayedPlan?.subjectRenderId,
    !projectReadOnly && workspaceCacheKey === 'remote:' + projectSessionId ? projectSessionId : undefined,
    !!ws && historyRestores.current.has(ws),
    sceneStore,
  );

  const authoredCanvas = versionedDepth ? versionedCanvas : legacyCanvas;
  const spatialProjectionPending = !!(versionedDepth && authoredConfig && !versionedCanvas.scene);
  const projectRevision = projectService.historyState()?.revision;
  useLayoutEffect(() => {
    dragQueue.reconcile(viewScopeId, projectRevision, authoredCanvas.scene?.positions, !!authoredCanvas.error);
  }, [dragQueue, viewScopeId, projectRevision, authoredCanvas.scene, authoredCanvas.error]);
  const currentSpatialProjection = authoredCanvas.scene?.projection;
  const canvasLayerId =
    layerWorkspaceMode === 'edit' && currentSpatialProjection
      ? visibleFocusLayer(currentSpatialProjection.layers, authoringLayer?.id)
      : null;
  const renderIdForSelection = (item: CanvasSelectionItem) =>
    item.renderId ??
    authoredCanvas.scene?.graph.nodes.find((node) => node.entityId === item.recordId && node.layerId === authoringLayer?.id)?.renderId ??
    authoredCanvas.scene?.graph.nodes.find((node) => node.entityId === item.recordId)?.renderId ??
    `record:${item.recordId}`;
  const selectedCanvasRenderIds = useMemo(
    () => new Set(canvasSelection.flatMap((item) => (item.renderId ? [item.renderId] : []))),
    [canvasSelection],
  );
  const focusedNodeRenderId = authoredCanvas.scene?.graph.nodes.some(
    (node) => node.renderId === selectedNodeRenderId && node.entityId === selected,
  )
    ? selectedNodeRenderId
    : undefined;
  // planCanvas shares these two objects only after checking the published
  // graph, presentation, style inputs and display identities. Moving a node
  // or renaming a layer changes the view but not its field values or paint.
  const canvasRegistry = versionedCanvas.registry;
  const paintRegistry = useMemo(() => canvasRegistry && versionedCanvas.scene
    ? {styles:canvasRegistry.styles,projection:versionedCanvas.scene.graph} : undefined,
    [canvasRegistry?.styles,versionedCanvas.scene?.graph]);
  const authoredNodeStyles = useMemo(() => {
    if (!ws || !snapshot || !authoredConfig) return undefined;
    try {
      return {
        value: resolveAuthoredNodePaint(
          ws.view,
          snapshot,
          canvasSchema!,
          {
            recordName: (id) => getName(snapshot.records.get(id), ws.presentation) || '找不到原记录',
            sourceName: (id) => referenceText(snapshot.sources.get(id)?.title) || '找不到原来源',
          },
          canvasRegistry,
        ),
      };
    } catch (error) {
      return {error: String(error)};
    }
  }, [canvasRegistry?.projection ?? ws?.view, canvasRegistry?.styles ?? ws?.presentation, snapshot, canvasSchema, !!authoredConfig]);

  return {
    canvasSchema, revealedTopics, versionedCanvas, authoredCanvas, spatialProjectionPending, projectRevision,
    currentSpatialProjection, canvasLayerId, renderIdForSelection, selectedCanvasRenderIds,
    focusedNodeRenderId, canvasRegistry, paintRegistry, authoredNodeStyles
  };
}

export type AuthoredScene = ReturnType<typeof useAuthoredScene>;
