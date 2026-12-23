import type {WorkbenchState} from './useWorkbenchState';
import {createDraftStatus} from './drafts/createDraftStatus';
import {useHistory} from './project/useHistory';
import {useTools} from './canvas/useTools';
import {useProjectMenu} from './project/useProjectMenu';
import {useViews} from './layers/useViews';
import {usePositionScope} from './canvas/usePositionScope';
import {useReadingPlan} from './reading/useReadingPlan';
import {useAuthoredScene} from './canvas/useAuthoredScene';
import {useCatalogLabels} from './records/useCatalogLabels';
import {useContextProjection} from './context/useContextProjection';
import {useScene} from './canvas/useScene';
import {useCamera} from './canvas/useCamera';
import {useSelectedItems} from './canvas/useSelectedItems';
import {useTravel} from './reading/useTravel';
import {useReadingSelection} from './reading/useReadingSelection';
import {useSourceIndex} from './sources/useSourceIndex';

export function useWorkspaceModel(state: WorkbenchState){
  const {
    session, dock, files, drafts, transitions, selection, creation, clipboard, positions, viewport, searchForm,
    layers, styles, reader, records, relations, lineSelection, sources, research, deletion, feedback, fusion,
    live, catalog
  } = state;

  const draftStatus = createDraftStatus({drafts, positions, layers, styles, research, live, fusion, dock, creation});
  const history = useHistory({
    positions, research, styles, layers, creation, drafts, session, transitions, records, relations, sources,
    searchForm, live, feedback, fusion, selection, clipboard, catalog
  });
  const tools = useTools({creation, relations, selection, searchForm, feedback, history});
  const projectMenu = useProjectMenu({transitions, layers, styles, clipboard, fusion, files, feedback, history});
  const views = useViews({session, layers, research, reader, catalog, selection, dock, searchForm});
  const positionScope = usePositionScope({session, positions, selection, live, transitions, layers, clipboard, views});
  const readingPlan = useReadingPlan({layers, selection, session, searchForm, catalog, reader, lineSelection, views, tools});
  const authoredScene = useAuthoredScene({catalog, selection, session, layers, views, readingPlan, history, tools});
  const catalogLabels = useCatalogLabels({catalog, session, lineSelection, selection, records, relations, authoredScene, views});
  const contextProjection = useContextProjection({research, transitions, session, catalog, selection, viewport, views, authoredScene});
  const scene = useScene({
    session, searchForm, catalog, viewport, selection, research, layers, feedback, contextProjection,
    catalogLabels, views, history, authoredScene
  });
  useCamera({viewport, layers, reader, selection, views, authoredScene, scene});
  const selectedItems = useSelectedItems({
    clipboard, session, feedback, selection, searchForm, viewport, history, views, authoredScene
  });
  const travel = useTravel({
    session, catalog, searchForm, reader, layers, transitions, styles, clipboard, creation, fusion,
    lineSelection, deletion, drafts, files, live, selection, views, selectedItems, readingPlan, catalogLabels,
    tools, history, draftStatus
  });
  const readingSelection = useReadingSelection({
    transitions, layers, clipboard, lineSelection, searchForm, selection, session, catalog, catalogLabels,
    views, selectedItems, travel
  });
  const sourceIndex = useSourceIndex({sources, session, transitions, catalog, catalogLabels});

  return {
    draftStatus, history, tools, projectMenu, views, positionScope, readingPlan, authoredScene, catalogLabels,
    contextProjection, scene, selectedItems, travel, readingSelection, sourceIndex
  };
}

export type WorkspaceModel = ReturnType<typeof useWorkspaceModel>;
