import {createFieldRecovery} from './drafts/createFieldRecovery';
import {createBatchRecovery} from './search/createBatchRecovery';
import {createPositionRecovery} from './canvas/createPositionRecovery';
import {createContextRecovery} from './context/createContextRecovery';
import {createLayerRecovery} from './layers/createLayerRecovery';
import {createSelectionGuard} from './navigation/createSelectionGuard';
import {useSearchReveal} from './search/useSearchReveal';
import type {WorkbenchState} from './useWorkbenchState';
import type {WorkspaceModel} from './useWorkspaceModel';
import type {EditOperations} from './useEditOperations';
import {createUndoRedo} from './project/createUndoRedo';
import {createLinkDrawing} from './relations/createLinkDrawing';
import {useConnectionStyle} from './layers/useConnectionStyle';
import {useResume} from './reading/useResume';
import {createNavigation} from './project/createNavigation';
import {useLineOptions} from './relations/useLineOptions';
import {useFinder} from './search/useFinder';
import {createLayerChanges} from './layers/createLayerChanges';
import {createRemoval} from './records/createRemoval';
import {createRelationEditor} from './relations/createRelationEditor';
import {createAcceptChoice} from './relations/createAcceptChoice';
import {createSemantics} from './relations/createSemantics';
import {createAvailability} from './project/createAvailability';
import {createVisits} from './reading/createVisits';
import {useSelectNode} from './canvas/useSelectNode';
import {createZoomTravel} from './reading/createZoomTravel';
import {createVisibility} from './layers/createVisibility';
import {createRecordEditor} from './records/createRecordEditor';
import {createViewNavigation} from './navigation/createViewNavigation';
import {useRecoveryActions} from './drafts/useRecoveryActions';
import {useContextNavigation} from './context/useContextNavigation';
import {useSearchSelection} from './search/useSearchSelection';
import {useReadingActions} from './reading/useReadingActions';
import {createLineDetails} from './relations/createLineDetails';
import {useSessionSync} from './project/useSessionSync';
import {createBatchFields} from './search/createBatchFields';
import {createCompare} from './records/createCompare';
import {useContents} from './layers/useContents';
import {usePanels} from './panels/usePanels';
import {createWriterActions} from './writing/createWriterActions';
import {useTopicCommands} from './canvas/useTopicCommands';
import {createBranchTransfer} from './canvas/createBranchTransfer';
import {useWriterWindows} from './writing/useWriterWindows';
import {createCanvasAccess} from './canvas/createCanvasAccess';
import {createCanvasCommands} from './canvas/createCanvasCommands';
import {createCanvasRename} from './records/createCanvasRename';
import {useCanvasFocus} from './canvas/useCanvasFocus';

export function useWorkspaceActions(state: WorkbenchState, model: WorkspaceModel, edits: EditOperations){
  const {
    session, dock, files, drafts, transitions, selection, creation, clipboard, positions, viewport, searchForm,
    layers, styles, reader, records, relations, lineSelection, sources, research, deletion, feedback, fusion,
    live, catalog
  } = state;
  const {
    draftStatus, history, tools, projectMenu, views, positionScope, readingPlan, authoredScene, catalogLabels,
    contextProjection, scene, selectedItems, travel, readingSelection
  } = model;
  const {
    draftActions, viewEntry, viewInput, contextInput, choicePrompt, layerFocus, positionInput, recordSelection,
    fields, nodeCreation, citations, removeSelection, preview, positionEditor, activeLayer, sourceEditor,
    modeSwitch, inspectLine, openProject
  } = edits;

  const undoRedo = createUndoRedo({layers, session, live, feedback, history, draftStatus, viewEntry});
  const linkDrawing = createLinkDrawing({
    selection, session, relations, live, drafts, transitions, feedback, tools, selectedItems, views,
    catalogLabels, history, modeSwitch, choicePrompt
  });
  const connectionStyle = useConnectionStyle({
    lineSelection, session, layers, reader, catalog, styles, views, catalogLabels, history, travel,
    authoredScene, inspectLine, modeSwitch, preview
  });
  const resume = useResume({
    reader, dock, layers, session, selection, searchForm, viewport, views, readingPlan, readingSelection,
    tools, history, authoredScene, connectionStyle
  });
  const navigation = createNavigation({
    sources, session, feedback, files, drafts, live, transitions, selection, dock, positions, research, fusion,
    history, projectMenu, tools, draftActions, openProject, resume
  });
  const lineOptions = useLineOptions({
    catalog, lineSelection, viewport, session, reader, catalogLabels, views, scene, authoredScene, inspectLine
  });
  const finder = useFinder({
    searchForm, session, catalog, selection, viewport, reader, research, dock, transitions, layers, scene,
    views, catalogLabels, authoredScene, readingPlan, contextProjection, lineOptions
  });
  const layerChanges = createLayerChanges({
    session, layers, live, catalog, feedback, lineSelection, relations, transitions, creation, selection,
    searchForm, records, history, authoredScene, views, readingPlan, viewInput, recordSelection, activeLayer,
    modeSwitch, draftActions
  });
  const removal = createRemoval({
    deletion, session, catalog, live, selection, lineSelection, feedback, history, catalogLabels, views,
    inspectLine, connectionStyle, layerChanges
  });
  const relationEditor = createRelationEditor({
    catalog, feedback, session, relations, drafts, live, transitions, catalogLabels, tools, views, history,
    fields, draftActions, nodeCreation, choicePrompt, linkDrawing
  });
  const acceptChoice = createAcceptChoice({
    live, session, feedback, tools, history, choicePrompt, draftActions, linkDrawing, relationEditor
  });
  const semantics = createSemantics({
    relations, session, layers, transitions, feedback, tools, views, history, choicePrompt, draftActions,
    inspectLine, relationEditor
  });
  const availability = createAvailability({
    reader, layers, research, relations, creation, session, files, styles, clipboard, fusion, searchForm, dock,
    live, travel, readingSelection, views, readingPlan, history, tools, draftStatus
  });
  const visits = createVisits({
    selection, searchForm, dock, reader, session, layers, viewport, catalog, feedback, lineSelection, deletion,
    authoredScene, selectedItems, views, readingPlan, travel, layerFocus, openProject, availability
  });
  const selectionGuard = createSelectionGuard({
    searchForm, transitions, live, session, selection, drafts, positions, positionScope, positionInput
  });
  const selectNode = useSelectNode({
    transitions, relations, session, selection, positions, feedback, searchForm, layers, reader, viewport,
    lineSelection, deletion, catalogLabels, tools, history, views, authoredScene, readingPlan, layerFocus,
    linkDrawing, visits, relationEditor, selectionGuard
  });
  const zoomTravel = createZoomTravel({
    layers, viewport, readingSelection, views, travel, selectedItems, readingPlan, authoredScene, visits,
    availability
  });
  const visibility = createVisibility({
    session, layers, selection, viewport, positions, searchForm, lineSelection, feedback, research, views,
    tools, readingPlan, travel, selectedItems, history, activeLayer, connectionStyle, availability, visits,
    layerChanges
  });
  const recordEditor = createRecordEditor({
    session, feedback, drafts, transitions, creation, records, layers, selection, dock, relations, live,
    history, views, catalogLabels, readingPlan, nodeCreation, recordSelection, draftActions, fields, preview,
    availability
  });
  const viewNavigation = createViewNavigation({
    session, reader, catalog, viewport, layers, selection, searchForm, dock, lineSelection, deletion, research,
    feedback, transitions, live, drafts, positions, records, views, readingPlan, authoredScene, travel,
    readingSelection, history, tools, positionScope, positionInput, modeSwitch, viewEntry, visits
  });
  const fieldRecovery = createFieldRecovery({
    feedback, live, session, selection, creation, records, relations, sources, drafts, transitions,
    draftActions, fields, sourceEditor, relationEditor
  });
  const batchRecovery = createBatchRecovery({
    feedback, live, selection, searchForm, transitions
  });
  const positionRecovery = createPositionRecovery({
    feedback, live, session, positions, selection, records, transitions, positionInput, batchRecovery
  });
  const contextRecovery = createContextRecovery({
    feedback, live, session, research, transitions, contextInput
  });
  const layerRecovery = createLayerRecovery({
    feedback, selection, layers, styles, transitions, viewport, lineSelection
  });
  const recoveryActions = useRecoveryActions({
    feedback, live, session, selection, drafts, history, tools, modeSwitch, viewNavigation, fieldRecovery,
    batchRecovery, positionRecovery, contextRecovery, layerRecovery
  });
  const contextNavigation = useContextNavigation({
    research, viewport, selection, session, live, feedback, drafts, contextProjection, views, scene,
    authoredScene, modeSwitch, selectNode, viewNavigation
  });
  const searchReveal = useSearchReveal({
    searchForm, feedback, session, selection, viewport, lineSelection, research, authoredScene, scene,
    inspectLine, finder, contextNavigation
  });
  const searchSelection = useSearchSelection({
    searchForm, reader, dock, transitions, feedback, live, session, selection, viewport, creation, layers,
    catalog, views, catalogLabels, authoredScene, tools, history, readingPlan, scene, layerFocus, finder,
    selectNode, selectionGuard, searchReveal
  });
  const readingActions = useReadingActions({
    session, catalog, selection, research, viewport, reader, lineSelection, layers, feedback, searchForm, dock,
    scene, catalogLabels, selectedItems, views, authoredScene, history, readingSelection, readingPlan, travel,
    inspectLine, connectionStyle, selectNode, searchSelection
  });
  const lineDetails = createLineDetails({
    transitions, layers, session, catalog, searchForm, styles, relations, reader, catalogLabels, travel, views,
    modeSwitch, connectionStyle, readingActions, contextNavigation, relationEditor
  });
  const sessionSync = useSessionSync({session, layers, live, authoredScene, history, availability, navigation});
  const batchFields = createBatchFields({selection, searchForm, catalog, session, live, catalogLabels, finder});
  const compare = createCompare({session, catalog, feedback, fusion});
  const contents = useContents({
    catalog, reader, session, selection, live, feedback, views, catalogLabels, contextProjection, inspectLine,
    availability, compare
  });
  const panels = usePanels({
    styles, clipboard, fusion, transitions, layers, deletion, drafts, searchForm, relations, dock, reader,
    tools, positionScope, draftStatus, catalogLabels
  });
  const writerActions = createWriterActions({
    live, drafts, session, layers, catalog, dock, selection, feedback, clipboard, draftStatus, history,
    authoredScene, tools, catalogLabels, views, selectedItems, readingPlan, readingSelection, citations,
    positionEditor, modeSwitch, recordSelection, availability, panels
  });
  const canvasAccess = createCanvasAccess({
    session, transitions, layers, files, lineSelection, relations, deletion, drafts, live, selection,
    viewport, views, tools, catalogLabels, readingSelection, history, draftStatus, authoredScene,
    availability
  });
  const topicCommands = useTopicCommands({
    transitions, drafts, live, session, viewport, clipboard, selection, catalog, feedback, layers, history,
    catalogLabels, views, readingPlan, draftStatus, modeSwitch, recordSelection, inspectLine,
    recoveryActions, canvasAccess
  });
  const branchTransfer = createBranchTransfer({
    session, selection, clipboard, feedback, files, layers, live, catalog, views, history, authoredScene,
    tools, topicCommands
  });
  const writerWindows = useWriterWindows({
    layers, transitions, session, selection, dock, catalog, drafts, views, catalogLabels, selectedItems,
    history, topicCommands, writerActions, panels, recoveryActions
  });
  const canvasRename = createCanvasRename({
    session, layers, clipboard, selection, feedback, catalog, views, history
  });
  const canvasCommands = createCanvasCommands({
    transitions, layers, searchForm, clipboard, lineSelection, selection, viewport, reader, authoredScene,
    layerFocus, removeSelection, topicCommands, branchTransfer, canvasAccess, rename: canvasRename
  });
  useCanvasFocus({
    session, transitions, layers, files, selection, viewport, reader, views, history, authoredScene,

    canEditCanvasSelection: canvasCommands.canEditCanvasSelection,
    topicDialogOpen: canvasCommands.topicDialogOpen
  });

  return {
    undoRedo, linkDrawing, connectionStyle, navigation, lineOptions, finder, layerChanges, removal,
    relationEditor, acceptChoice, semantics, availability, visits, selectNode, zoomTravel, visibility,
    recordEditor, viewNavigation, recoveryActions, contextNavigation, searchSelection, readingActions,
    lineDetails, sessionSync, batchFields, compare, contents, panels, writerActions, topicCommands,
    branchTransfer, writerWindows, canvasCommands
  };
}

export type WorkspaceActions = ReturnType<typeof useWorkspaceActions>;
