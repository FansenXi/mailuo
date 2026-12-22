import {useRef, useEffect, useLayoutEffect} from 'react';
import type {RecordEntity} from '../../../../../packages/core-model/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {workspaceRecord, workspaceHas} from '../../workspace';
import {layerAfterTemporaryExit} from '../../AuthoringLayerListState';
import {inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {Finder} from './useFinder';
import type {SelectNode} from '../canvas/useSelectNode';
import type {SelectionProgress} from '../navigation/selection-types';
import type {SelectionGuard} from '../navigation/createSelectionGuard';
import type {SearchReveal} from './useSearchReveal';

type Inputs = Pick<
  WorkbenchState,
  | 'searchForm'
  | 'reader'
  | 'dock'
  | 'transitions'
  | 'feedback'
  | 'live'
  | 'session'
  | 'selection'
  | 'viewport'
  | 'creation'
  | 'layers'
  | 'catalog'
> &
  Pick<WorkspaceModel, 'views' | 'catalogLabels' | 'authoredScene' | 'tools' | 'history' | 'readingPlan' | 'scene'> &
  Pick<EditOperations, 'layerFocus'> & {
    finder: Finder;
    selectNode: SelectNode;
    selectionGuard: SelectionGuard;
    searchReveal: SearchReveal;
  };

export function useSearchSelection({
  searchForm: {
    focusSearchOnOpen,
    knowledgeSearch,
    setRelationsOnly,
    search,
    lookupOrigin,
    setPendingSearchEnter,
    pendingSearchEnter,
  },
  reader: {hierarchyOpen, previewReading, showReadingDock},
  dock: {dockTab, setDockTab, editorHierarchy, setHierarchyPlace},
  transitions: {transitionIntent, modeRef, setMode},
  feedback: {setNotice},
  live: {livePending},
  session: {draftSession, ws, latestWorkspace},
  selection: {canvasSelectionRef, selectedNodeRenderId},
  viewport: {spatialControls},
  creation: {canvasCreateDraftRef},
  layers: {authoringLayerRef, layerWorkspaceMode, setAuthoringLayerId},
  catalog: {snapshot},
  views: {authoredConfig, viewScopeId},
  catalogLabels: {referenceRecordNames},
  authoredScene: {authoredCanvas},
  tools: {canvasLinkMode, targetActivity, canvasTypeLocked},
  history: {writingWorkspace},
  readingPlan: {wholeEditingLayerId, lastVisibleLayer},
  scene: {projection},
  layerFocus: {focusLayerForTarget},
  finder: {searchDisplayHits, searchIndex, searchVisibility, searchAdapters, canLocateDisplay, foldedDisplays, searchMatches},
  selectNode: {pickingRelationRole, selectCanvasRecord},
  selectionGuard,
  searchReveal,
}: Inputs) {
  useLayoutEffect(() => {
    if (!focusSearchOnOpen.current) return;
    focusSearchOnOpen.current = false;
    if (hierarchyOpen && dockTab === 'search') knowledgeSearch.current?.select();
  }, [hierarchyOpen, dockTab, !!previewReading]);
  function openKnowledgeSearch() {
    setRelationsOnly(false);
    rememberLookupOrigin();
    if (hierarchyOpen && dockTab === 'search') {
      knowledgeSearch.current?.select();
      return;
    }
    focusSearchOnOpen.current = true;
    setDockTab('search');
    if (previewReading) showReadingDock('hierarchy', true);
    else if (!editorHierarchy) setHierarchyPlace('docked');
  }
  const {endReveal} = searchReveal;
  const latest = useRef(selectResult);
  latest.current = selectResult;
  function chooseSearchResult(record: RecordEntity) {
    selectResult(record);
  }
  function chooseSearchDisplay(record: RecordEntity, displayId: string, additive: boolean) {
    selectResult(record, displayId, additive);
  }

  function selectResult(record: RecordEntity, displayId?: string, additive = false, progress: SelectionProgress = {}) {
    if (displayId === undefined && authoredConfig) {
      const displays = authoredConfig.nodeDisplays.filter((node) => node.entityId === record.id);
      if (displays.length > 1) {
        const hits = searchDisplayHits.get(record.id);
        const ownName = referenceRecordNames.get(record.id)?.toLocaleLowerCase();
        const matching =
          hits && !ownName?.includes(search.trim().toLocaleLowerCase())
            ? (searchIndex?.byRecord.get(record.id)?.filter((item) => hits.has(item.id)) ?? [])
            : [];
        const destination = matching.length === 1 ? matching[0]?.node : undefined;
        if (!destination) {
          ++transitionIntent.current;
          setNotice('请选择搜索结果中的具体显示。');
          return;
        }
        displayId = destination.id;
      } else if (displays.length === 1) displayId = displays[0]!.id;
    }
    if (displayId !== undefined && canvasLinkMode && (targetActivity.pending() || canvasTypeLocked || writingWorkspace.current))
      return;
    if (
      selectionGuard.defer(
        record.id,
        progress,
        (next) => {
          const latestRecord = workspaceRecord(latestWorkspace.current, record.id);
          if (latestRecord) latest.current(latestRecord, displayId, additive, next);
        },
        search,
      )
    )
      return;
    if (displayId === undefined) {
      if (progress.discardPosition && modeRef.current === 'position') setMode('explore');
      searchReveal.revealRecord(record);
      return;
    }
    const current = latestWorkspace.current,
      inspected = current && inspectAuthoredDisplay(current.view),
      config = inspected?.status === 'authored' ? inspected.config : undefined;
    if (!current || !config || !workspaceHas(current, 'records', record.id)) return;
    const viewId = current.view.id;
    const display = config.nodeDisplays.find((item) => item.id === displayId && item.entityId === record.id);
    const layer = display && config.layers.find((item) => item.id === display.layerId);
    if (!display || !layer) return;
    const renderId = JSON.stringify(['node-display', viewId, display.id]);
    if (!canLocateDisplay(layer.visible, renderId, display.id)) {
      setNotice('该显示当前不可见。');
      return;
    }
    if (canvasCreateDraftRef.current && layer.id !== authoringLayerRef.current) {
      setNotice('请先完成当前的画布建点命名，或按 Esc 取消后再切换目标图层。');
      return;
    }
    const unchecking =
      additive &&
      layerWorkspaceMode === 'edit' &&
      !canvasLinkMode &&
      !pickingRelationRole &&
      canvasSelectionRef.current.some((item) => item.renderId === renderId);
    if (!unchecking && layerWorkspaceMode !== 'preview') focusLayerForTarget(layer.id);
    // The old renderer cannot locate a folded descendant. Use the same
    // deferred centering intent as double-click, keyed by the new occurrence.
    const centerAfterReveal = !additive && layerWorkspaceMode === 'edit' && foldedDisplays?.has(display.id);
    selectCanvasRecord(record.id, renderId, additive, {
      discardPosition: true,
      afterLive: true,
      discardLiterature: true,
      fromSearch: true,
      ...(centerAfterReveal ? {pick: 'center' as const} : {}),
    });
    if (unchecking && viewScopeId) {
      const lead = canvasSelectionRef.current.at(-1);
      const remaining = config.nodeDisplays.find((node) => node.id === lead?.nodeDisplayId)?.layerId;
      const target = layerAfterTemporaryExit(
        config.layers,
        remaining ?? wholeEditingLayerId,
        lastVisibleLayer.current?.scope === viewScopeId ? lastVisibleLayer.current.id : undefined,
      );
      if (target) focusLayerForTarget(target);
      else setAuthoringLayerId('');
    }
    if (!additive && !centerAfterReveal && layer.visible && layerWorkspaceMode === 'edit') {
      spatialControls.current?.locate(record.id, renderId, undefined, {visibleOnly: true});
    }
  }
  // Save the dock before typing changes its tab or query. Typing alone never adds history.
  function rememberLookupOrigin() {
    if (layerWorkspaceMode !== 'preview' || !viewScopeId) return;
    const origin = lookupOrigin.current;
    if (origin?.viewScope === viewScopeId && origin.renderId === selectedNodeRenderId) return;
    lookupOrigin.current = {viewScope: viewScopeId, renderId: selectedNodeRenderId, dock: {search, dockTab}};
  }
  function queueSearchResult(recordId: string, requireUnique = false) {
    if (!ws) return;
    const intent = ++transitionIntent.current;
    setPendingSearchEnter({
      query: search,
      session: draftSession,
      viewId: ws.view.id,
      recordId,
      intent,
      requireUnique,
      ...(authoredConfig
        ? {displayIds: authoredConfig.nodeDisplays.filter((node) => node.entityId === recordId).map((node) => node.id)}
        : {}),
    });
  }
  useEffect(() => {
    if (!pendingSearchEnter) return;
    const record = searchMatches.find((item) => item.id === pendingSearchEnter.recordId);
    const currentDisplays = authoredConfig?.nodeDisplays
      .filter((node) => node.entityId === pendingSearchEnter.recordId)
      .map((node) => node.id);
    if (
      pendingSearchEnter.intent !== transitionIntent.current ||
      pendingSearchEnter.session !== draftSession ||
      pendingSearchEnter.viewId !== ws?.view.id ||
      pendingSearchEnter.query !== search ||
      !record ||
      !sameValue(pendingSearchEnter.displayIds, currentDisplays) ||
      (pendingSearchEnter.requireUnique && searchMatches.length !== 1)
    ) {
      setPendingSearchEnter(undefined);
      return;
    }
    const status = searchVisibility(record);
    if (livePending || status.label === '画布状态尚未就绪') return;
    setPendingSearchEnter(undefined);
    if (status.locatable !== false) chooseSearchResult(record);
  }, [
    pendingSearchEnter,
    draftSession,
    search,
    snapshot,
    authoredConfig,
    ws?.view.id,
    authoredCanvas.scene,
    projection,
    searchAdapters,
    livePending,
  ]);

  return {
    openKnowledgeSearch,
    chooseSearchResult,
    chooseSearchDisplay,
    endReveal,
    rememberLookupOrigin,
    queueSearchResult,
  };
}

export type SearchSelection = ReturnType<typeof useSearchSelection>;
