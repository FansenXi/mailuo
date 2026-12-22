import {useLayoutEffect} from 'react';
import {useWorkspacePanel} from '../../WorkspacePanels';
import type {WritingWindow} from '../../useWritingWindows';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs =
  Pick<WorkbenchState,
    'styles' | 'clipboard' | 'fusion' | 'transitions' | 'layers' | 'deletion' | 'drafts' | 'searchForm' |
    'relations' | 'dock' | 'reader'
  > &
  Pick<WorkspaceModel, 'tools' | 'positionScope' | 'draftStatus' | 'catalogLabels'>;

export function usePanels({
  styles: {stylePanelOpen, nodeStyleOpen},
  clipboard: {copyPanelOpen, cutPanelOpen},
  fusion: {fusionSelection},
  transitions: {mode},
  layers: {layerEditorOpen},
  deletion: {selectionDelete, deletePrompt},
  drafts: {pendingDraftAction},
  searchForm: {reveal},
  relations: {activeRelationRole},
  dock: {editors, layout, hierarchyPlace, inspectorPlace, setInspectorPlace},
  reader: {previewReading},
  tools: {canvasLinkMode, canvasCreateMode},
  positionScope: {batchPositionOpen},
  draftStatus: {historyDraftBlocked},
  catalogLabels: {referenceRecordNames},
}: Inputs) {
  // A placement preference cannot cover an editing tool or a confirmation.
  // Return to the previous arrangement when that interaction finishes.
  const replacingPanel = stylePanelOpen || nodeStyleOpen || copyPanelOpen || cutPanelOpen || !!fusionSelection;
  const inspecting =
    mode !== 'explore' ||
    layerEditorOpen ||
    !!selectionDelete ||
    !!deletePrompt ||
    !!pendingDraftAction ||
    canvasLinkMode ||
    canvasCreateMode ||
    !!reveal ||
    batchPositionOpen ||
    !!activeRelationRole ||
    !!historyDraftBlocked;
  const shelfOpen = editors.shelf.length > 0 && !previewReading && !replacingPanel;
  useLayoutEffect(() => {
    if (inspecting) editors.showSelection();
  }, [mode, inspecting]);
  const visibleDock = shelfOpen ? editors.current : undefined;
  function revealWindow(item: WritingWindow) {
    if (item.placement === 'docked' && !shelfOpen) editors.place(item.id, 'floating');
    else editors.reveal(item);
  }
  const hierarchy = useWorkspacePanel(
    {...layout.hierarchy, name: '层级', side: 'left', place: previewReading ? 'docked' : hierarchyPlace, canHide: true},
    editors.stack.at(-1) === 'hierarchy',
    () => editors.raise('hierarchy'),
  );
  const panelPlace =
    previewReading || replacingPanel || shelfOpen || (inspecting && inspectorPlace === 'hidden') ? 'docked' : inspectorPlace;
  const inspector = useWorkspacePanel(
    {
      ...layout.inspector,
      name: '属性',
      side: 'right',
      place: panelPlace,
      canHide: !inspecting,
      move: (place) => {
        if (place === 'docked') editors.showSelection();
        else for (const window of editors.shelf) editors.place(window.id, 'floating');
        setInspectorPlace(place);
      },
    },
    editors.stack.at(-1) === 'inspector',
    () => editors.raise('inspector'),
  );
  function resetPanels() {
    layout.reset();
    for (const item of editors.pinned) editors.place(item.id, 'docked');
    editors.showSelection();
  }
  function editorTitle(item: WritingWindow) {
    return (!item.dirty && item.session.record && referenceRecordNames.get(item.session.record.id)) || item.session.title || '未命名记录';
  }

  return {
    replacingPanel, shelfOpen, visibleDock, revealWindow, hierarchy, panelPlace, inspector, resetPanels,
    editorTitle
  };
}

export type Panels = ReturnType<typeof usePanels>;
