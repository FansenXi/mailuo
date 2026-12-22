import {type Workspace} from '../../workspace';
import type {Tools} from '../canvas/useTools';
import type {Selection} from '../canvas/useSelectionState';
import type {SearchForm} from '../search/useSearchFormState';
import type {Deletion} from '../canvas/useDeletionState';
import type {Transitions} from './useTransitionsState';
import type {Research} from '../context/useResearchState';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {Viewport} from '../canvas/useViewportState';
import type {Session} from '../project/useSessionState';

type Inputs = {
  tools: Tools; selection: Selection; searchForm: SearchForm; deletion: Deletion; transitions: Transitions;
  research: Research; lineSelection: LineSelection; viewport: Viewport; session: Session;
};

export function createViewEntry({
  tools: {invalidateRelationChoice},
  selection: {replaceSelection},
  searchForm: {setSearchPicked, setActiveBatch, setBatchFieldKeys, searchBatchGroup},
  deletion: {setDeletePrompt},
  transitions: {mode, setMode},
  research: {setContextId, setContextView, setUnitScope, setUnitTrail, setEntryAnchor},
  lineSelection: {clearRelationSelection},
  viewport: {setZoom},
  session: {setWorkspace},
}: Inputs){
  function enterEditorView(next:Workspace){
    invalidateRelationChoice();
    replaceSelection([]);
    setSearchPicked([]);setActiveBatch(undefined);setBatchFieldKeys([]);searchBatchGroup.current=undefined;
    setDeletePrompt(undefined);
    if(mode==='position')setMode('explore');
    setContextId('');setContextView(undefined);setUnitScope(undefined);setUnitTrail([]);
    setEntryAnchor('');clearRelationSelection();setZoom(.62);
    setWorkspace(next);
  }

  return {enterEditorView};
}

export type ViewEntry = ReturnType<typeof createViewEntry>;
