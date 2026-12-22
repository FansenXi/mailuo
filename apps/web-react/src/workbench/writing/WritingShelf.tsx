import {EditorShelf} from '../../WorkspacePanels';
import type {TopicCommands} from '../canvas/useTopicCommands';
import type {Dock} from '../panels/useDockState';
import type {WriterWindows} from './useWriterWindows';
import type {Panels} from '../panels/usePanels';
import type {Selection} from '../canvas/useSelectionState';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {InspectLine} from '../relations/useInspectLine';
import type {ConnectionStyle} from '../layers/useConnectionStyle';
import type {Layers} from '../layers/useLayersState';

type Inputs = {
  topicCommands: TopicCommands; dock: Dock; writerWindows: WriterWindows; panels: Panels; selection: Selection;
  catalogLabels: CatalogLabels; inspectLine: InspectLine; connectionStyle: ConnectionStyle; layers: Layers;
};

export function WritingShelf({
  topicCommands: {topicTools},
  dock: {editors},
  writerWindows: {renderWriter},
  panels: {shelfOpen, visibleDock, editorTitle},
  selection: {canvasSelection},
  catalogLabels: {selectedRelation, selectedName},
  inspectLine: {relationName},
  connectionStyle: {pinned},
  layers: {layoutDialog},
}: Inputs){
  return <>
    {topicTools.prompt}
    {editors.windows.map(renderWriter)}
    {shelfOpen&&<EditorShelf windows={editors.shelf} visible={visibleDock} title={editorTitle}
      selection={canvasSelection.length>1?canvasSelection.length+' 个节点':selectedRelation?relationName(selectedRelation.id,pinned):selectedName}
      follow={editors.showSelection} reveal={item=>editors.reveal(item)}/>}
    {layoutDialog}
  </>;
}
