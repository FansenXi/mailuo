import {projectedLayerSelection} from '../../edit-display-focus';
import type {CanvasEdits} from '../../canvas-edit-shortcuts';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {TopicCommands} from './useTopicCommands';
import type {BranchTransfer} from './createBranchTransfer';
import type {CanvasAccess} from './createCanvasAccess';
import type {CanvasRename} from '../records/createCanvasRename';

type Inputs = Pick<
  WorkbenchState,
  'transitions' | 'layers' | 'searchForm' | 'clipboard' | 'lineSelection' | 'selection' | 'viewport' | 'reader'
> &
  Pick<WorkspaceModel, 'authoredScene'> &
  Pick<EditOperations, 'layerFocus' | 'removeSelection'> & {
    topicCommands: TopicCommands;
    branchTransfer: BranchTransfer;
    canvasAccess: Pick<CanvasAccess, 'canEditSelection'>;
    rename: CanvasRename;
  };

export function createCanvasCommands({
  transitions: {transitionIntent},
  layers: {layerWorkspaceMode},
  searchForm: {setSearchPicked},
  clipboard: {cutMark},
  lineSelection: {clearRelationSelection},
  selection: {selectedNodeRenderId, setLinkPick, replaceSelection, canvasSelection},
  viewport: {spatialControls, latestNodeDisplay, spatialReady},
  reader: {setPick},
  authoredScene: {authoredCanvas, canvasLayerId},
  layerFocus: {adoptCanvasLayer},
  removeSelection: {previewSelectionDelete},
  topicCommands: {topicTools, leaveRecordForTopic},
  branchTransfer: {openCutPaste, markSelectionForCut},
  canvasAccess,
  rename,
}: Inputs) {
  const topicDialogOpen = !!topicTools.prompt;
  const canEditCanvasSelection = canvasAccess.canEditSelection && !topicDialogOpen;
  function currentLayerSelection() {
    return projectedLayerSelection(
      layerWorkspaceMode === 'edit' ? authoredCanvas.scene?.graph.nodes : undefined,
      canvasLayerId ?? undefined,
    );
  }
  function fitView() {
    spatialControls.current?.fitMacro();
  }
  function selectLayerNodes() {
    if (!canEditCanvasSelection) return;
    const next = currentLayerSelection();
    if (!next.length) return;
    adoptCanvasLayer();
    // Keep the existing lead display when possible. Selection never fits the camera.
    const index = next.findIndex((item) => item.renderId === selectedNodeRenderId);
    if (index >= 0) next.push(...next.splice(index, 1));
    const lead = next.at(-1)!;
    ++transitionIntent.current;
    setPick(undefined);
    setLinkPick(undefined);
    setSearchPicked([]);
    clearRelationSelection();
    replaceSelection(next);
    latestNodeDisplay.current = lead.nodeDisplayId;
  }
  function topicCommand(action: (() => void) | undefined) {
    return action && leaveRecordForTopic ? () => leaveRecordForTopic(action) : action;
  }
  const hasSelection = canEditCanvasSelection && canvasSelection.length > 0;
  const canvasEdits: CanvasEdits = {
    child: topicCommand(topicTools.actions.child),
    sibling: topicCommand(topicTools.actions.sibling),
    duplicate: topicCommand(topicTools.actions.duplicate),
    reference: topicCommand(topicTools.actions.reference),
    paste: cutMark ? (canEditCanvasSelection ? openCutPaste : undefined) : topicCommand(topicTools.actions.paste),
    cut: hasSelection ? markSelectionForCut : undefined,
    remove: hasSelection ? () => void previewSelectionDelete('display') : undefined,
    rename: canEditCanvasSelection && canvasSelection.length === 1 ? rename.openCanvasRename : undefined,
    selectLayer: canEditCanvasSelection && spatialReady ? selectLayerNodes : undefined,
  };

  return {
    currentLayerSelection,
    fitView,
    canvasEdits,
    commitCanvasRename: rename.commitCanvasRename,
    topicDialogOpen,
    canEditCanvasSelection,
  };
}
