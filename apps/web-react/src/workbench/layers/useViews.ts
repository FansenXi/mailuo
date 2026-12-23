import {hasFrozenJsonProof} from '../../../../../packages/core-model/src/json-data.js';
import {useEffect, useMemo, useState} from 'react';
import {groupLayerDisplays} from '../../editor-panel-data';
import {readExchange} from '../../workspace';
import {readingViews} from '../../reading-views';
import {writePinnedWindows} from '../../pinned-window-storage';
import {recordAppearances} from '../../edit-display-focus';
import {authoredLayerLayoutMode, readAuthoredDisplay, inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import {emptyVisits} from '../../visit-stack';
import {workspaceViewScope} from '../project/view-scope';
import type {WorkbenchState} from '../useWorkbenchState';

type Inputs =
  Pick<WorkbenchState,
    'session' | 'layers' | 'research' | 'reader' | 'catalog' | 'selection' | 'dock' | 'searchForm'
  >;

export function useViews({
  session: {ws, draftSession, workspaceCacheKey, projectSessionId, projectReadOnly},
  layers: {
    authoringLayerId, pendingLayerFocus, pendingLayerReturn, setLayerWorkspaceMode, setLayerVisits,
    setFocusContextRenderIds, authoringLayerRef
  },
  research: {queuedRestoreChoice},
  reader: {previewReading, previewEditSnapshot, setPreviewReading},
  catalog: {snapshot},
  selection: {selected},
  dock: {restoredPinsSession, editors},
  searchForm: {lookupOrigin, setPendingSearchEnter},
}: Inputs) {
  const authoredView = useMemo(() => {
    if (!ws) return;
    const config = readAuthoredDisplay(ws.view);
    if (config && hasFrozenJsonProof(config)) return {status: 'authored' as const, config};
    return inspectAuthoredDisplay(ws.view);
  }, [ws?.view]);
  const authoredConfig = authoredView?.status === 'authored' ? authoredView.config : undefined;
  const layerGroups = useMemo(() => groupLayerDisplays(authoredConfig), [authoredConfig]);
  const authoringLayer =
    authoredConfig?.layers.find((layer) => layer.id === authoringLayerId) ??
    authoredConfig?.layers.find((layer) => layer.visible) ??
    authoredConfig?.layers[0];
  const autoCanvasCreation = (() => {
    if (!authoringLayer) return undefined;
    try {
      return authoredLayerLayoutMode(authoringLayer, layerGroups.get(authoringLayer.id)?.nodes) === 'auto';
    } catch {
      return undefined;
    }
  })();
  const [manageViews, setManageViews] = useState(false);
  const availableViews = useMemo(() => ws?.viewEditors.map((editor) => editor.view) ?? [], [ws]);
  const selectedViewId =
    queuedRestoreChoice?.session === draftSession && queuedRestoreChoice.kind === 'view' ? queuedRestoreChoice.id : ws?.view.id;
  const projectViews = readExchange(ws?.exchangeState)?.views;
  const appearances = useMemo(() => recordAppearances(projectViews?.map(readAuthoredDisplay) ?? []), [projectViews]);
  const selectedViewIndex = availableViews.findIndex((view) => view.id === selectedViewId);
  const readerViews = useMemo(
    () => (previewReading && snapshot ? readingViews(availableViews, snapshot, selected) : []),
    [!!previewReading, availableViews, snapshot, selected],
  );
  const viewScopeId = ws ? workspaceViewScope(workspaceCacheKey, projectSessionId, ws) : undefined;
  useEffect(() => {
    if (
      !projectSessionId ||
      projectReadOnly ||
      restoredPinsSession.current !== projectSessionId ||
      workspaceCacheKey !== `remote:${projectSessionId}`
    )
      return;
    writePinnedWindows(
      projectSessionId,
      editors.pinned.flatMap((item) =>
        item.session.parentId
          ? [
              {
                viewId: item.session.viewId,
                displayId: item.session.parentId,
                placement: item.placement as 'floating' | 'docked' | 'folded',
                frame: item.frame,
              },
            ]
          : [],
      ),
    );
  }, [projectSessionId, projectReadOnly, workspaceCacheKey, editors.windows]);
  useEffect(() => {
    if (!previewReading || previewReading.viewScope === viewScopeId) return;
    lookupOrigin.current = undefined;
    setPendingSearchEnter(undefined);
    previewEditSnapshot.current = undefined;
    pendingLayerFocus.current = undefined;
    pendingLayerReturn.current = undefined;
    setLayerWorkspaceMode('edit');
    setPreviewReading(undefined);
    setLayerVisits(emptyVisits());
    setFocusContextRenderIds(undefined);
  }, [viewScopeId, previewReading]);
  authoringLayerRef.current = authoringLayer?.id;
  function layerName(id: string) {
    return authoredConfig?.layers.find((layer) => layer.id === id)?.name ?? id;
  }

  return {
    authoredView, authoredConfig, layerGroups, authoringLayer, autoCanvasCreation, manageViews, setManageViews,
    availableViews, selectedViewId, appearances, selectedViewIndex, readerViews, viewScopeId, layerName
  };
}

export type Views = ReturnType<typeof useViews>;
