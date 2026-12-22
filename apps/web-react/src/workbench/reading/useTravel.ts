import {useMemo} from 'react';
import {disambiguateOptions} from '../../ReferenceSelect';
import {canUseLayerNavigation} from '../../layer-input-mode';
import {authoredNodeDisplayName} from '../../AuthoredLayerEditor';
import {authoredReadingRoutes} from '../../../../../packages/view-engine/src/index.js';
import {nextReadingRoute, nodeDisplayRenderId} from '../../preview-reading';
import type {WorkbenchState} from '../useWorkbenchState';
import type {Views} from '../layers/useViews';
import type {SelectedItems} from '../canvas/useSelectedItems';
import type {ReadingPlan} from './useReadingPlan';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {Tools} from '../canvas/useTools';
import type {History} from '../project/useHistory';
import type {DraftStatus} from '../drafts/createDraftStatus';

type Inputs =
  Pick<WorkbenchState,
    'session' | 'catalog' | 'searchForm' | 'reader' | 'layers' | 'transitions' | 'styles' | 'clipboard' |
    'creation' | 'fusion' | 'lineSelection' | 'deletion' | 'drafts' | 'files' | 'live' | 'selection'
  > &
  {
    views: Views; selectedItems: SelectedItems; readingPlan: ReadingPlan; catalogLabels: CatalogLabels;
    tools: Tools; history: History; draftStatus: DraftStatus;
  };

export function useTravel({
  session: {ws},
  catalog: {snapshot, panelData},
  searchForm: {reveal},
  reader: {previewReading},
  layers: {layerWorkspaceMode, layerEditorOpen},
  transitions: {mode},
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen, cutPanelOpen},
  creation: {canvasCreateDraft},
  fusion: {fusionSelection},
  lineSelection: {relationLineChoices},
  deletion: {deletePrompt, selectionDelete},
  drafts: {pendingDraftAction},
  files: {projectPreparing},
  live: {livePendingRef},
  selection: {selectedNodeRenderId},
  views: {authoredConfig, viewScopeId},
  selectedItems: {selectedNodeDisplay},
  readingPlan: {pendingReadingFocus, readingSelectedDisplay, readingRoutes, previousLayerVisit, heldPlane},
  catalogLabels: {referenceRecordNames, selectedRelation},
  tools: {canvasLinkMode, canvasMoveMode, canvasCreateMode},
  history: {historyOutcome, writingWorkspace},
  draftStatus: {selectionDraftBlocked},
}: Inputs) {
  const routes = useMemo(() => {
    if (!authoredConfig || !ws || !snapshot || !selectedNodeDisplay || reveal) return [];
    const nodeDisplayId = selectedNodeDisplay.nodeDisplayId;
    // Navigation may still target an incoming selection. Reuse its routes
    // only when both panels are describing the same occurrence.
    if (nodeDisplayId === (pendingReadingFocus?.nodeDisplayId ?? readingSelectedDisplay?.id)) return readingRoutes;
    return authoredReadingRoutes({
      config: authoredConfig,
      viewId: ws.view.id,
      nodeDisplayId,
      graph: snapshot,
      schema: panelData!.schema,
      allowIncompleteRelations: true,
    });
  }, [
    authoredConfig,
    ws,
    snapshot,
    selectedNodeDisplay?.nodeDisplayId,
    !!reveal,
    pendingReadingFocus?.nodeDisplayId,
    readingSelectedDisplay?.id,
    readingRoutes,
    panelData,
  ]);
  const routeOptions = useMemo(
    () =>
      disambiguateOptions(
        routes.map((item) => {
          const name = authoredNodeDisplayName(
            item.node,
            authoredConfig!.nodeDisplays,
            (id) => referenceRecordNames.get(id) ?? '未命名记录',
          );
          const prefix = `${item.direction === 'enter' ? '进入' : '缩回到'} ${item.layer.name} · `;
          return {
            ...item,
            id: JSON.stringify([item.node.id, item.direction]),
            renderId: nodeDisplayRenderId(ws!.view.id, item.node.id),
            prefix,
            label: prefix + name,
          };
        }),
      ),
    [routes, authoredConfig, referenceRecordNames, ws?.view.id],
  );
  const showLayerReturn =
    !!previousLayerVisit && !reveal && (previousLayerVisit.viewScope === viewScopeId || !!(previewReading && previousLayerVisit.reader));
  const layerNavigationAllowed = canUseLayerNavigation({
    mode: layerWorkspaceMode,
    tool: canvasLinkMode ? 'link' : canvasMoveMode ? 'move' : 'select',
    dialogOpen: mode !== 'explore' || layerEditorOpen || stylePanelOpen || nodeStyleOpen || copyPanelOpen || !!selectedRelation,
    temporaryReveal: !!reveal,
  });

  function canTravelLayer(replace?: 'relation' | 'reading-selection') {
    return (
      mode === 'explore' &&
      !canvasLinkMode &&
      !canvasMoveMode &&
      !canvasCreateMode &&
      !canvasCreateDraft &&
      !reveal &&
      !layerEditorOpen &&
      !stylePanelOpen &&
      !nodeStyleOpen &&
      !copyPanelOpen &&
      !cutPanelOpen &&
      !fusionSelection &&
      (!!replace || !selectedRelation) &&
      (replace === 'reading-selection' || !relationLineChoices.length) &&
      !deletePrompt &&
      !selectionDelete &&
      !pendingDraftAction &&
      !projectPreparing &&
      !historyOutcome &&
      !selectionDraftBlocked &&
      !writingWorkspace.current &&
      !livePendingRef.current
    );
  }
  // A single click can inspect the exposed landing without moving the camera.
  // Finish that step before offering any of the landing's own destinations.
  const nextNode = heldPlane
    ? heldPlane.nextRenderId === selectedNodeRenderId
      ? readingSelectedDisplay
      : undefined
    : authoredConfig && selectedNodeDisplay && nextReadingRoute(authoredConfig, selectedNodeDisplay.layerId, routes)?.node;

  return {routes, routeOptions, showLayerReturn, layerNavigationAllowed, canTravelLayer, nextNode};
}

export type Travel = ReturnType<typeof useTravel>;
