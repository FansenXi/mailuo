import {useReadingInspection} from '../../useReadingInspection';
import type {WorkbenchState} from '../useWorkbenchState';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {Views} from '../layers/useViews';
import type {SelectedItems} from '../canvas/useSelectedItems';
import type {Travel} from './useTravel';

type Inputs =
  Pick<WorkbenchState,
    'transitions' | 'layers' | 'clipboard' | 'lineSelection' | 'searchForm' | 'selection' | 'session' |
    'catalog'
  > &
  {catalogLabels: CatalogLabels; views: Views; selectedItems: SelectedItems; travel: Travel};

export function useReadingSelection({
  transitions: {mode},
  layers: {layerEditorOpen, layerWorkspaceMode},
  clipboard: {copyPanelOpen},
  lineSelection: {relationLineChoices},
  searchForm: {reveal},
  selection: {canvasSelection, selected, selectedNodeRenderId},
  session: {projectReadOnly, ws},
  catalog: {snapshot},
  catalogLabels: {selectedRecord, selectedRelation},
  views: {viewScopeId},
  selectedItems: {selectedNodeDisplay},
  travel: {routeOptions},
}: Inputs) {
  const readingRecord =
    !!selectedRecord &&
    mode === 'explore' &&
    !layerEditorOpen &&
    !copyPanelOpen &&
    !selectedRelation &&
    !relationLineChoices.length &&
    !reveal;
  const singleReader =
    readingRecord && (canvasSelection.length <= 1 || projectReadOnly || layerWorkspaceMode === 'preview') && !!ws && !!snapshot;
  const inspection = useReadingInspection(JSON.stringify([viewScopeId, layerWorkspaceMode, selectedNodeDisplay?.renderId]), singleReader);
  const panel = inspection.panel;
  const activeRoute = panel?.kind === 'connection' ? routeOptions.find((item) => item.renderId === panel.renderId) : undefined;
  const observation = panel && panel.kind !== 'connection' ? panel.kind : undefined;
  const partner = panel?.kind === 'compare' ? panel.partner : undefined;
  const firstPicked = canvasSelection.length === 2 && canvasSelection[0];
  const selectedPeer =
    firstPicked &&
    firstPicked.renderId &&
    firstPicked.nodeDisplayId &&
    firstPicked.recordId !== selected &&
    selectedNodeRenderId &&
    snapshot?.records.has(firstPicked.recordId)
      ? {recordId: firstPicked.recordId, renderId: firstPicked.renderId}
      : undefined;

  return {readingRecord, singleReader, inspection, panel, activeRoute, observation, partner, selectedPeer};
}
