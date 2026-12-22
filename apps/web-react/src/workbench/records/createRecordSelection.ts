import type {AuthoredViewNodeDisplay} from '../../../../../packages/core-model/src/index.js';
import {nodeDisplayRenderId} from '../../preview-reading';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs =
  Pick<WorkbenchState, 'selection' | 'viewport' | 'session' | 'reader' | 'searchForm' | 'layers'> &
  Pick<WorkspaceModel, 'views' | 'catalogLabels'>;

export function createRecordSelection({
  selection: {replaceSelection, canvasSelectionRef},
  viewport: {latestNodeDisplay, displayReveal},
  session: {ws},
  reader: {setPick},
  searchForm: {setSearchPicked},
  layers: {setFocusContextRenderIds, setAuthoringLayerId},
  views: {viewScopeId},
  catalogLabels: {empty, types},
}: Inputs) {
  // Publish the lead and its concrete display together. Otherwise selection
  // reconciliation would project the new record with the old canvas selection.
  function selectSingleDisplay(viewId: string, recordId: string, nodeDisplayId: string) {
    const renderId = nodeDisplayRenderId(viewId, nodeDisplayId);
    const chosen = [{recordId, nodeDisplayId, renderId}];
    replaceSelection(chosen);
    latestNodeDisplay.current = nodeDisplayId;
    return renderId;
  }
  function selectAuthoredDisplay(node: AuthoredViewNodeDisplay, revealMode?: 'record' | 'explore', group?: ReadonlySet<string>) {
    if (!ws || !viewScopeId) return;
    setPick(undefined);
    setSearchPicked([]);
    setFocusContextRenderIds(undefined);
    setAuthoringLayerId(node.layerId);
    const previous = canvasSelectionRef.current.at(-1)?.renderId;
    const renderId = selectSingleDisplay(ws.view.id, node.entityId, node.id);
    displayReveal.current = revealMode
      ? {
          renderId,
          scope: viewScopeId,
          mode: revealMode,
          group,
          previous,
          focusCanvas: revealMode === 'explore' || (empty && !types.length),
        }
      : undefined;
  }

  return {selectSingleDisplay, selectAuthoredDisplay};
}

export type RecordSelection = ReturnType<typeof createRecordSelection>;
