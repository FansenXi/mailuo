import type {WorkbenchState} from './useWorkbenchState';
import type {WorkspaceModel} from './useWorkspaceModel';
import {createPublishInput} from './drafts/createPublishInput';
import {createDraftActions} from './drafts/createDraftActions';
import {createViewEntry} from './navigation/createViewEntry';
import {createViewInput} from './layers/createViewInput';
import {createContextInput} from './context/createContextInput';
import {createChoicePrompt} from './relations/createChoicePrompt';
import {useBatchEdit} from './search/useBatchEdit';
import {createLayerFocus} from './layers/createLayerFocus';
import {createPositionInput} from './canvas/createPositionInput';
import {createRecordSelection} from './records/createRecordSelection';
import {useFields} from './drafts/useFields';
import {createNodeCreation} from './canvas/createNodeCreation';
import {useCitations} from './project/useCitations';
import {createRemoveSelection} from './canvas/createRemoveSelection';
import {usePreview} from './reading/usePreview';
import {usePositionEditor} from './canvas/usePositionEditor';
import {createBatchPosition} from './canvas/createBatchPosition';
import {createDrag} from './canvas/createDrag';
import {useActiveLayer} from './layers/useActiveLayer';
import {useSchemaEditor} from './schema/useSchemaEditor';
import {createSourceEditor} from './sources/createSourceEditor';
import {createModeSwitch} from './navigation/createModeSwitch';
import {useInspectLine} from './relations/useInspectLine';
import {useOpenProject} from './project/useOpenProject';
import {createProjectBinding} from './project/createProjectBinding';

export function useEditOperations(state: WorkbenchState, model: WorkspaceModel){
  const {
    session, dock, files, drafts, transitions, selection, creation, clipboard, positions, viewport, searchForm,
    layers, styles, reader, records, relations, lineSelection, schemaForm, sources, research, deletion,
    feedback, fusion, live, catalog
  } = state;
  const {
    history, tools, views, positionScope, readingPlan, authoredScene, catalogLabels, scene, selectedItems,
    travel
  } = model;

  const publishInput = createPublishInput({session, live, history});
  const draftActions = createDraftActions({drafts, creation, records, history});
  const viewEntry = createViewEntry({
    selection, searchForm, deletion, transitions, research, lineSelection, viewport, session, tools
  });
  const viewInput = createViewInput({
    session, live, drafts, feedback, catalog, transitions, history, publishInput, draftActions
  });
  const contextInput = createContextInput({session, live, catalog, research, feedback, history, viewInput, publishInput});
  const choicePrompt = createChoicePrompt({session, drafts, layers, relations, tools, history, views});
  const batchEdit = useBatchEdit({
    session, searchForm, selection, live, drafts, feedback, catalog, history, views, publishInput
  });
  const layerFocus = createLayerFocus({layers, reader, authoredScene, views});
  const positionInput = createPositionInput({
    live, session, selection, positions, feedback, layers, authoredScene, history, publishInput
  });
  const recordSelection = createRecordSelection({selection, viewport, session, reader, searchForm, layers, views, catalogLabels});
  const fields = useFields({
    live, session, catalog, feedback, drafts, records, relations, sources, transitions, selection, history,
    catalogLabels, publishInput, draftActions
  });
  const nodeCreation = createNodeCreation({
    catalog, layers, creation, session, feedback, live, transitions, records, readingPlan, views, history,
    tools, authoredScene, draftActions, recordSelection
  });
  const citations = useCitations({session, live, feedback, layers, files, history, draftActions});
  const removeSelection = createRemoveSelection({
    deletion, session, selection, live, catalog, feedback, lineSelection, views, authoredScene, history
  });
  const preview = usePreview({
    session, selection, viewport, layers, reader, research, transitions, searchForm, clipboard, dock,
    lineSelection, travel, tools, views, readingPlan, authoredScene, viewEntry, layerFocus
  });
  const positionEditor = usePositionEditor({
    selection, viewport, styles, reader, positions, transitions, feedback, session, layers, selectedItems,
    authoredScene, catalogLabels, views, history, viewInput
  });
  const batchPosition = createBatchPosition({
    positions, session, selection, live, feedback, layers, authoredScene, history, publishInput
  });
  const drag = createDrag({
    selection, session, feedback, layers, transitions, files, research, creation, styles, clipboard, fusion,
    live, searchForm, authoredScene, views, history, tools
  });
  const activeLayer = useActiveLayer({
    layers, selection, searchForm, viewport, lineSelection, deletion, transitions, live, session, creation,
    feedback, drafts, tools, views, authoredScene, readingPlan, draftActions
  });
  const schemaEditor = useSchemaEditor({
    schemaForm, session, drafts, feedback, records, transitions, catalogLabels, authoredScene, history,
    draftActions
  });
  const sourceEditor = createSourceEditor({
    sources, drafts, session, feedback, live, transitions, dock, history, draftActions, fields
  });
  const modeSwitch = createModeSwitch({
    research, feedback, session, transitions, live, selection, layers, files, creation, styles, clipboard,
    relations, drafts, positions, records, lineSelection, deletion, schemaForm, dock, tools, positionScope,
    history, positionInput, draftActions, schemaEditor, sourceEditor
  });
  const inspectLine = useInspectLine({
    reader, dock, transitions, layers, lineSelection, deletion, selection, catalog, session, scene,
    catalogLabels, modeSwitch, layerFocus
  });
  const openProject = useOpenProject({
    session, catalog, reader, dock, drafts, transitions, layers, styles, clipboard, deletion, relations,
    lineSelection, searchForm, research, viewport, selection, records, positions, history, tools, draftActions,
    sourceEditor
  });
  const projectBinding = createProjectBinding({
    drafts, session, dock, live, positions, research, layers, styles, fusion, creation, selection, history,
    authoredScene, openProject
  });

  return {
    draftActions, viewEntry, viewInput, contextInput, choicePrompt, batchEdit, layerFocus, positionInput,
    recordSelection, fields, nodeCreation, citations, removeSelection, preview, positionEditor, batchPosition,
    drag, activeLayer, schemaEditor, sourceEditor, modeSwitch, inspectLine, openProject, projectBinding
  };
}

export type EditOperations = ReturnType<typeof useEditOperations>;
