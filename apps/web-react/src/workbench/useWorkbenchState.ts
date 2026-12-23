import {useSessionState} from './project/useSessionState';
import {useDockState} from './panels/useDockState';
import {useFilesState} from './project/useFilesState';
import {useDraftsState} from './drafts/useDraftsState';
import {useTransitionsState} from './navigation/useTransitionsState';
import {useSelectionState} from './canvas/useSelectionState';
import {useCreationState} from './canvas/useCreationState';
import {useClipboardState} from './canvas/useClipboardState';
import {usePositionsState} from './canvas/usePositionsState';
import {useViewportState} from './canvas/useViewportState';
import {useSearchFormState} from './search/useSearchFormState';
import {useLayersState} from './layers/useLayersState';
import {useStylesState} from './layers/useStylesState';
import {useReaderState} from './reading/useReaderState';
import {useRecordsState} from './records/useRecordsState';
import {useRelationsState} from './relations/useRelationsState';
import {useLineSelectionState} from './relations/useLineSelectionState';
import {useSchemaFormState} from './schema/useSchemaFormState';
import {useSourcesState} from './sources/useSourcesState';
import {useResearchState} from './context/useResearchState';
import {useDeletionState} from './canvas/useDeletionState';
import {useFeedbackState} from './project/useFeedbackState';
import {useFusionState} from './records/useFusionState';
import {useLiveState} from './drafts/useLiveState';
import {useCatalogState} from './project/useCatalogState';

export function useWorkbenchState(){
  const session = useSessionState();
  const dock = useDockState({session});
  const files = useFilesState();
  const drafts = useDraftsState();
  const transitions = useTransitionsState();
  const selection = useSelectionState();
  const creation = useCreationState();
  const clipboard = useClipboardState();
  const positions = usePositionsState();
  const viewport = useViewportState();
  const searchForm = useSearchFormState();
  const layers = useLayersState();
  const styles = useStylesState();
  const reader = useReaderState({dock});
  const records = useRecordsState();
  const relations = useRelationsState();
  const lineSelection = useLineSelectionState();
  const schemaForm = useSchemaFormState();
  const sources = useSourcesState({session, transitions});
  const research = useResearchState({session, transitions});
  const deletion = useDeletionState();
  const feedback = useFeedbackState({session});
  const fusion = useFusionState({files});
  const live = useLiveState({session, dock});
  const catalog = useCatalogState({session, inputs: live.liveInputs});

  return {
    session, dock, files, drafts, transitions, selection, creation, clipboard, positions, viewport, searchForm,
    layers, styles, reader, records, relations, lineSelection, schemaForm, sources, research, deletion,
    feedback, fusion, live, catalog
  };
}

export type WorkbenchState = ReturnType<typeof useWorkbenchState>;
