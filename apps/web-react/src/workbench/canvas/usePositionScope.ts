import {batchPositionDraftKey} from '../../edit-recovery';
import {useEffect} from 'react';
import type {EditorDraftOwner} from '../../editor-draft-coordinator';
import type {WorkbenchState} from '../useWorkbenchState';
import type {Views} from '../layers/useViews';

type Inputs =
  Pick<WorkbenchState, 'session' | 'positions' | 'selection' | 'live' | 'transitions' | 'layers' | 'clipboard'> &
  {views: Views};

export function usePositionScope({
  session: {draftSession, ws, projectReadOnly},
  positions: {
    positionDisplayId, batchPositionGroup, batchOffsetX, setBatchOffsetX, batchOffsetY, setBatchOffsetY,
    batchPositionExpanded, setBatchPositionOpen
  },
  selection: {selected, canvasSelection},
  live: {batchPositionDrafts},
  transitions: {mode},
  layers: {layerEditorOpen},
  clipboard: {copyPanelOpen},
  views: {authoredConfig},
}: Inputs) {
  const positionOwner: EditorDraftOwner = {
    kind: 'position',
    session: draftSession,
    viewId: ws?.view.id ?? '',
    displayId: positionDisplayId,
    recordId: selected,
  };
  const batchPositionScope = JSON.stringify([
    draftSession,
    ws?.view.id,
    canvasSelection.map((item) => [item.recordId, item.nodeDisplayId, item.renderId]),
  ]);
  useEffect(() => {
    batchPositionGroup.current = undefined;
    const offset = (axis: 'x' | 'y') =>
      ws ? (batchPositionDrafts.get(batchPositionDraftKey(draftSession, ws.view.id, canvasSelection, axis)) ?? '') : '';
    const x = offset('x'),
      y = offset('y');
    if (x !== batchOffsetX) setBatchOffsetX(x);
    if (y !== batchOffsetY) setBatchOffsetY(y);
  }, [batchPositionScope]);
  // The disclosure belongs to a live multi-selection, not to the workspace.
  // In-progress coordinates live in the selection-keyed draft store.
  const canPositionBatch =
    canvasSelection.length > 1 && !!authoredConfig && mode === 'explore' && !projectReadOnly && !layerEditorOpen && !copyPanelOpen;
  const batchPositionOpen = canPositionBatch && batchPositionExpanded;
  useEffect(() => {
    if (!canPositionBatch) setBatchPositionOpen(false);
  }, [canPositionBatch]);

  return {positionOwner, canPositionBatch, batchPositionOpen};
}
