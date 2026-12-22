import {useEffect} from 'react';
import type {RecordEntity} from '../../../../../packages/core-model/src/index.js';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {Finder} from './useFinder';
import type {ContextNavigation} from '../context/useContextNavigation';

type Inputs = Pick<
  WorkbenchState,
  'searchForm' | 'feedback' | 'session' | 'selection' | 'viewport' | 'lineSelection' | 'research'
> &
  Pick<WorkspaceModel, 'authoredScene' | 'scene'> &
  Pick<EditOperations, 'inspectLine'> & {finder: Finder; contextNavigation: ContextNavigation};

export function useSearchReveal({
  searchForm: {search, reveal, setSearch, pendingRevealFocus, setReveal, pendingRevealRestore},
  feedback: {setNotice},
  session: {ws},
  selection: {selected, selectRecordId},
  viewport: {spatialReady, spatialControls, zoom, setZoom},
  lineSelection: {selectedRelationId, selectedRelationRenderId, relationPanelSide, clearRelationSelection, setRelationPanelSide},
  research: {
    contextId,
    contextView,
    unitScope,
    unitTrail,
    entryAnchor,
    setContextId,
    setContextView,
    setUnitScope,
    setUnitTrail,
    setEntryAnchor,
  },
  authoredScene: {authoredCanvas},
  scene: {projection, renderView},
  inspectLine: {openRelationLine},
  finder: {searchVisibility, searchAdapters},
  contextNavigation: {focusContextRecord},
}: Inputs) {
  function revealRecord(record: RecordEntity) {
    const status = searchVisibility(record);
    if (status.locatable === false) return;
    if (!reveal && status.visible) {
      // Preserve the existing search selection behavior for semantic views; topic entry owns its camera move.
      if (ws?.view.semanticProjection !== undefined) selectRecordId(record.id);
      else focusContextRecord(record.id);
      setSearch('');
      return;
    }
    if (!spatialReady || !spatialControls.current || (!authoredCanvas.scene && !searchAdapters)) {
      setNotice('画布尚未就绪，请稍后重试');
      return;
    }
    const camera = {mode: '3d' as const, state: spatialControls.current!.cameraState()};
    const previous = reveal ?? {
      recordId: record.id,
      selected,
      selectedRelationId,
      selectedRelationRenderId,
      relationPanelSide,
      contextId,
      contextView,
      unitScope,
      zoom,
      unitTrail: [...unitTrail],
      entryAnchor,
      camera,
    };
    pendingRevealFocus.current = record.id;
    setReveal({...previous, recordId: record.id, layerId: status.layerId});
    selectRecordId(record.id);
    clearRelationSelection();
    setSearch('');
  }
  function endReveal() {
    if (!reveal) return;
    pendingRevealFocus.current = undefined;
    spatialControls.current?.restoreCamera(reveal.camera.state);
    pendingRevealRestore.current = reveal;
    setReveal(undefined);
    selectRecordId(reveal.selected);
    setContextId(reveal.contextId);
    setContextView(reveal.contextView);
    setUnitScope(reveal.unitScope);
    setUnitTrail(reveal.unitTrail);
    setEntryAnchor(reveal.entryAnchor);
    setRelationPanelSide(reveal.relationPanelSide);
    setZoom(reveal.zoom);
  }
  useEffect(() => {
    const id = pendingRevealFocus.current;
    if (!id || !reveal || reveal.recordId !== id || selected !== id || !spatialReady) return;
    pendingRevealFocus.current = undefined;
    if (!spatialControls.current?.locate(id)) {
      setNotice('无法在当前画布定位该对象，已返回原视图');
      endReveal();
    }
  }, [reveal, selected, spatialReady, projection, renderView]);
  useEffect(() => {
    const previous = pendingRevealRestore.current;
    if (!previous || reveal || selected !== previous.selected || contextId !== previous.contextId) return;
    pendingRevealRestore.current = undefined;
    spatialControls.current?.restoreCamera(previous.camera.state);
    openRelationLine(previous.selectedRelationId, previous.selectedRelationRenderId);
  }, [reveal, selected, contextId, renderView]);
  return {revealRecord, endReveal};
}

export type SearchReveal = ReturnType<typeof useSearchReveal>;
