import type {Workspace} from '../../workspace';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';

type Inputs =
  Pick<WorkbenchState,
    'selection' | 'searchForm' | 'deletion' | 'transitions' | 'research' | 'lineSelection' | 'viewport' |
    'session'
  > &
  Pick<WorkspaceModel, 'tools'>;

export function createViewEntry({
  selection: {replaceSelection},
  searchForm: {setSearchPicked, setActiveBatch, setBatchFieldKeys, searchBatchGroup},
  deletion: {setDeletePrompt},
  transitions: {mode, setMode},
  research: {setContextId, setContextView, setUnitScope, setUnitTrail, setEntryAnchor},
  lineSelection: {clearRelationSelection},
  viewport: {setZoom},
  session: {setViewWorkspace},
  tools: {invalidateRelationChoice},
}: Inputs) {
  function enterEditorView(next: Workspace) {
    invalidateRelationChoice();
    replaceSelection([]);
    setSearchPicked([]);
    setActiveBatch(undefined);
    setBatchFieldKeys([]);
    searchBatchGroup.current = undefined;
    setDeletePrompt(undefined);
    if (mode === 'position') setMode('explore');
    setContextId('');
    setContextView(undefined);
    setUnitScope(undefined);
    setUnitTrail([]);
    setEntryAnchor('');
    clearRelationSelection();
    setZoom(0.62);
    setViewWorkspace(next);
  }

  return {enterEditorView};
}

export type ViewEntry = ReturnType<typeof createViewEntry>;
