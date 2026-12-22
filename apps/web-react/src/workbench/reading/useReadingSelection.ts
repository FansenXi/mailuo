import {useReadingInspection} from '../../useReadingInspection';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {Transitions} from '../navigation/useTransitionsState';
import type {Layers} from '../layers/useLayersState';
import type {Clipboard} from '../canvas/useClipboardState';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {SearchForm} from '../search/useSearchFormState';
import type {Selection} from '../canvas/useSelectionState';
import type {Session} from '../project/useSessionState';
import type {Catalog} from '../project/useCatalogState';
import type {Views} from '../layers/useViews';
import type {SelectedItems} from '../canvas/useSelectedItems';
import type {ReadingRoutesModel} from './useReadingRoutesModel';

type Inputs = {
  catalogLabels: CatalogLabels; transitions: Transitions; layers: Layers; clipboard: Clipboard;
  lineSelection: LineSelection; searchForm: SearchForm; selection: Selection; session: Session;
  catalog: Catalog; views: Views; selectedItems: SelectedItems; readingRoutesModel: ReadingRoutesModel;
};

export function useReadingSelection({
  catalogLabels: {selectedRecord, selectedRelation},
  transitions: {mode},
  layers: {layerEditorOpen, layerWorkspaceMode},
  clipboard: {copyPanelOpen},
  lineSelection: {relationLineChoices},
  searchForm: {reveal},
  selection: {canvasSelection, selected, selectedNodeRenderId},
  session: {projectReadOnly, ws},
  catalog: {snapshot},
  views: {viewScopeId},
  selectedItems: {selectedNodeDisplay},
  readingRoutesModel: {routeOptions},
}: Inputs){
  const readingRecord=!!selectedRecord&&mode==='explore'&&!layerEditorOpen&&!copyPanelOpen&&!selectedRelation&&!relationLineChoices.length&&!reveal;
  const singleReader=readingRecord&&(canvasSelection.length<=1||projectReadOnly||layerWorkspaceMode==='preview')&&!!ws&&!!snapshot;
  const inspection=useReadingInspection(JSON.stringify([viewScopeId,layerWorkspaceMode,selectedNodeDisplay?.renderId]),singleReader);
  const panel=inspection.panel;
  const activeRoute=panel?.kind==='connection'?routeOptions.find(item=>item.renderId===panel.renderId):undefined;
  const observation=panel&&panel.kind!=='connection'?panel.kind:undefined;
  const partner=panel?.kind==='compare'?panel.partner:undefined;
  const firstPicked=canvasSelection.length===2&&canvasSelection[0];
  const selectedPeer=firstPicked&&firstPicked.renderId&&firstPicked.nodeDisplayId&&
    firstPicked.recordId!==selected&&selectedNodeRenderId&&snapshot?.records.has(firstPicked.recordId)
    ?{recordId:firstPicked.recordId,renderId:firstPicked.renderId}:undefined;

  return {readingRecord, singleReader, inspection, panel, activeRoute, observation, partner, selectedPeer};
}

export type ReadingSelection = ReturnType<typeof useReadingSelection>;
