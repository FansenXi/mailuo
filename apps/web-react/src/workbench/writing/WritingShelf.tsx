import {EditorShelf} from '../../WorkspacePanels';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState, 'dock' | 'selection' | 'layers'> &
  Pick<WorkspaceModel, 'catalogLabels'> &
  Pick<EditOperations, 'inspectLine'> &
  Pick<WorkspaceActions, 'topicCommands' | 'writerWindows' | 'panels' | 'connectionStyle'>;

export function WritingShelf({
  dock: {editors},
  selection: {canvasSelection},
  layers: {layoutDialog},
  catalogLabels: {selectedRelation, selectedName},
  inspectLine: {relationName},
  topicCommands: {topicTools},
  writerWindows: {renderWriter},
  panels: {shelfOpen, visibleDock, editorTitle},
  connectionStyle: {pinned},
}: Inputs) {
  return (
    <>
      {topicTools.prompt}
      {editors.windows.map(renderWriter)}
      {shelfOpen && (
        <EditorShelf
          windows={editors.shelf}
          visible={visibleDock}
          title={editorTitle}
          selection={
            canvasSelection.length > 1
              ? canvasSelection.length + ' 个节点'
              : selectedRelation
                ? relationName(selectedRelation.id, pinned)
                : selectedName
          }
          follow={editors.showSelection}
          reveal={(item) => editors.reveal(item)}
        />
      )}
      {layoutDialog}
    </>
  );
}
