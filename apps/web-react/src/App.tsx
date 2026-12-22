import './workbench/styles';
import {WorkspaceStart} from './WorkspaceStart';
import {useSessionState} from './workbench/project/useSessionState';
import {useDockState} from './workbench/panels/useDockState';
import {useFilesState} from './workbench/project/useFilesState';
import {useDraftsState} from './workbench/drafts/useDraftsState';
import {useTransitionsState} from './workbench/navigation/useTransitionsState';
import {useSelectionState} from './workbench/canvas/useSelectionState';
import {useCreationState} from './workbench/canvas/useCreationState';
import {useClipboardState} from './workbench/canvas/useClipboardState';
import {usePositionsState} from './workbench/canvas/usePositionsState';
import {useViewportState} from './workbench/canvas/useViewportState';
import {useSearchFormState} from './workbench/search/useSearchFormState';
import {useLayersState} from './workbench/layers/useLayersState';
import {useStylesState} from './workbench/layers/useStylesState';
import {useReaderState} from './workbench/reading/useReaderState';
import {useRecordsState} from './workbench/records/useRecordsState';
import {useRelationsState} from './workbench/relations/useRelationsState';
import {useLineSelectionState} from './workbench/relations/useLineSelectionState';
import {useSchemaFormState} from './workbench/schema/useSchemaFormState';
import {useSourcesState} from './workbench/sources/useSourcesState';
import {useResearchState} from './workbench/context/useResearchState';
import {useDeletionState} from './workbench/canvas/useDeletionState';
import {useFeedbackState} from './workbench/project/useFeedbackState';
import {useFusionState} from './workbench/records/useFusionState';
import {useLiveState} from './workbench/drafts/useLiveState';
import {useCatalogState} from './workbench/project/useCatalogState';
import {useHistory} from './workbench/project/useHistory';
import {createPublishInput} from './workbench/drafts/createPublishInput';
import {createDraftActions} from './workbench/drafts/createDraftActions';
import {createPersistView} from './workbench/layers/createPersistView';
import {useTools} from './workbench/canvas/useTools';
import {createViewEntry} from './workbench/navigation/createViewEntry';
import {useProjectMenu} from './workbench/project/useProjectMenu';
import {createViewInput} from './workbench/layers/createViewInput';
import {createContextInput} from './workbench/context/createContextInput';
import {useViews} from './workbench/layers/useViews';
import {createChoicePrompt} from './workbench/relations/createChoicePrompt';
import {usePositionScope} from './workbench/canvas/usePositionScope';
import {useBatchEdit} from './workbench/search/useBatchEdit';
import {useReadingPlan} from './workbench/reading/useReadingPlan';
import {useAuthoredScene} from './workbench/canvas/useAuthoredScene';
import {createLayerFocus} from './workbench/layers/createLayerFocus';
import {createPositionInput} from './workbench/canvas/createPositionInput';
import {useCatalogLabels} from './workbench/records/useCatalogLabels';
import {createEmptyState} from './workbench/canvas/createEmptyState';
import {createRecordSelection} from './workbench/records/createRecordSelection';
import {useFields} from './workbench/drafts/useFields';
import {useContextProjection} from './workbench/context/useContextProjection';
import {useScene} from './workbench/canvas/useScene';
import {useCamera} from './workbench/canvas/useCamera';
import {useSelectedItems} from './workbench/canvas/useSelectedItems';
import {createNodeCreation} from './workbench/canvas/createNodeCreation';
import {useCitations} from './workbench/project/useCitations';
import {createLiteratureActions} from './workbench/records/createLiteratureActions';
import {createRemoveSelection} from './workbench/canvas/createRemoveSelection';
import {createParticipants} from './workbench/relations/createParticipants';
import {useReadingRoutesModel} from './workbench/reading/useReadingRoutesModel';
import {useReadingSelection} from './workbench/reading/useReadingSelection';
import {usePreview} from './workbench/reading/usePreview';
import {usePositionEditor} from './workbench/canvas/usePositionEditor';
import {createBatchPosition} from './workbench/canvas/createBatchPosition';
import {createDrag} from './workbench/canvas/createDrag';
import {useSourceIndex} from './workbench/sources/useSourceIndex';
import {useActiveLayer} from './workbench/layers/useActiveLayer';
import {useSchemaEditor} from './workbench/schema/useSchemaEditor';
import {createSourceEditor} from './workbench/sources/createSourceEditor';
import {createModeSwitch} from './workbench/navigation/createModeSwitch';
import {useInspectLine} from './workbench/relations/useInspectLine';
import {useOpenProject} from './workbench/project/useOpenProject';
import {createProjectBinding} from './workbench/project/createProjectBinding';
import {createLinkDrawing} from './workbench/relations/createLinkDrawing';
import {useConnectionStyle} from './workbench/layers/useConnectionStyle';
import {useResume} from './workbench/reading/useResume';
import {createNavigation} from './workbench/project/createNavigation';
import {useLineOptions} from './workbench/relations/useLineOptions';
import {useFinder} from './workbench/search/useFinder';
import {createLayerChanges} from './workbench/layers/createLayerChanges';
import {createRemoval} from './workbench/records/createRemoval';
import {createRelationEditor} from './workbench/relations/createRelationEditor';
import {createAcceptChoice} from './workbench/relations/createAcceptChoice';
import {createSemantics} from './workbench/relations/createSemantics';
import {createAvailability} from './workbench/project/createAvailability';
import {createVisits} from './workbench/reading/createVisits';
import {useSelectNode} from './workbench/canvas/useSelectNode';
import {createZoomTravel} from './workbench/reading/createZoomTravel';
import {createVisibility} from './workbench/layers/createVisibility';
import {createRecordEditor} from './workbench/records/createRecordEditor';
import {createViewNavigation} from './workbench/navigation/createViewNavigation';
import {useRecoveryActions} from './workbench/drafts/useRecoveryActions';
import {useContextNavigation} from './workbench/context/useContextNavigation';
import {useSearchSelection} from './workbench/search/useSearchSelection';
import {useReadingActions} from './workbench/reading/useReadingActions';
import {createLineDetails} from './workbench/relations/createLineDetails';
import {useSessionSync} from './workbench/project/useSessionSync';
import {createBatchFields} from './workbench/search/createBatchFields';
import {createCompare} from './workbench/records/createCompare';
import {useContents} from './workbench/layers/useContents';
import {usePanels} from './workbench/panels/usePanels';
import {createWriterActions} from './workbench/writing/createWriterActions';
import {useTopicCommands} from './workbench/canvas/useTopicCommands';
import {createBranchTransfer} from './workbench/canvas/createBranchTransfer';
import {useWriterWindows} from './workbench/writing/useWriterWindows';
import {useCanvasCommands} from './workbench/canvas/useCanvasCommands';
import {createFileMenu} from './workbench/project/createFileMenu';
import {createReadingControls} from './workbench/reading/createReadingControls';
import {WorkspaceStatus} from './workbench/project/WorkspaceStatus';
import {WorkbenchFrame} from './workbench/panels/WorkbenchFrame';
import {WritingShelf} from './workbench/writing/WritingShelf';
import {WorkspaceHeader} from './workbench/panels/WorkspaceHeader';
import {WorkspaceMenus} from './workbench/panels/WorkspaceMenus';
import {ProjectDialogs} from './workbench/project/ProjectDialogs';
import {RelationDialogs} from './workbench/relations/RelationDialogs';
import {HierarchyDock} from './workbench/panels/HierarchyDock';
import {KnowledgeSearch} from './workbench/search/KnowledgeSearch';
import {LayersAndTopics} from './workbench/layers/LayersAndTopics';
import {CanvasFrame} from './workbench/canvas/CanvasFrame';
import {CanvasToolbar} from './workbench/canvas/CanvasToolbar';
import {WorkspaceScene} from './workbench/canvas/WorkspaceScene';
import {DeletionDialogs} from './workbench/canvas/DeletionDialogs';
import {CanvasCreation} from './workbench/canvas/CanvasCreation';
import {InspectorDock} from './workbench/panels/InspectorDock';
import {SelectionPanel} from './workbench/panels/SelectionPanel';
import {LayerSummary} from './workbench/layers/LayerSummary';
import {RelationInspector} from './workbench/relations/RelationInspector';
import {RecordInspector} from './workbench/reading/RecordInspector';
import {LayerProperties} from './workbench/layers/LayerProperties';
import {EditorForm} from './workbench/panels/EditorForm';
import {PositionFields} from './workbench/canvas/PositionFields';
import {ContextEditor} from './workbench/context/ContextEditor';
import {TypeEditor} from './workbench/schema/TypeEditor';
import {RecordForm} from './workbench/records/RecordForm';
import {RelationForm} from './workbench/relations/RelationForm';
import {SourceForm} from './workbench/sources/SourceForm';
import {FusionDialog} from './workbench/records/FusionDialog';
import {StyleDialogs} from './workbench/layers/StyleDialogs';
import {TransferDialogs} from './workbench/canvas/TransferDialogs';
import {Notice} from './workbench/panels/Notice';

function App(){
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
  const catalog = useCatalogState({session});

  const history = useHistory({
    positions, research, styles, layers, creation, drafts, session, transitions, records, relations, sources,
    searchForm, live, feedback, fusion, selection, clipboard
  });
  const publishInput = createPublishInput({session, live, history});
  const draftActions = createDraftActions({drafts, history, creation, records});
  const persistView = createPersistView({session, history, transitions, draftActions, feedback});
  const tools = useTools({history, creation, relations, selection, searchForm, feedback});
  const viewEntry = createViewEntry({
    tools, selection, searchForm, deletion, transitions, research, lineSelection, viewport, session
  });
  const projectMenu = useProjectMenu({transitions, layers, styles, clipboard, fusion, files, history, feedback});
  const viewInput = createViewInput({session, live, drafts, feedback, history, publishInput, catalog});
  const contextInput = createContextInput({session, live, catalog, viewInput, research, feedback, history, publishInput});
  const views = useViews({session, layers, research, reader, catalog, selection, dock, searchForm});
  const choicePrompt = createChoicePrompt({session, drafts, layers, tools, history, relations, views});
  const positionScope = usePositionScope({session, positions, selection, live, views, transitions, layers, clipboard});
  const batchEdit = useBatchEdit({
    session, searchForm, selection, live, drafts, feedback, catalog, history, publishInput, views
  });
  const readingPlan = useReadingPlan({layers, views, selection, tools, session, searchForm, catalog, reader, lineSelection});
  const authoredScene = useAuthoredScene({catalog, views, selection, readingPlan, session, layers, history, tools});
  const layerFocus = createLayerFocus({authoredScene, views, layers, reader});
  const positionInput = createPositionInput({
    live, session, selection, positions, feedback, authoredScene, history, publishInput, layers
  });
  const catalogLabels = useCatalogLabels({catalog, session, authoredScene, lineSelection, views, selection, records, relations});
  const emptyState = createEmptyState({catalog, catalogLabels, records});
  const recordSelection = createRecordSelection({
    selection, viewport, session, views, reader, searchForm, layers, emptyState, catalogLabels
  });
  const fields = useFields({
    live, session, catalog, history, publishInput, feedback, drafts, records, relations, sources, transitions,
    catalogLabels, draftActions, selection
  });
  const contextProjection = useContextProjection({research, transitions, session, catalog, selection, views, authoredScene, viewport});
  const scene = useScene({
    session, searchForm, contextProjection, catalog, viewport, selection, catalogLabels, research, layers,
    views, history, feedback, authoredScene
  });
  useCamera({viewport, views, layers, authoredScene, reader, selection, scene});
  const selectedItems = useSelectedItems({
    clipboard, session, history, feedback, selection, views, searchForm, viewport, authoredScene
  });
  const nodeCreation = createNodeCreation({
    catalog, layers, readingPlan, creation, views, history, tools, session, authoredScene, feedback,
    draftActions, live, transitions, records, recordSelection
  });
  const citations = useCitations({session, live, history, draftActions, feedback, layers, files});
  const literatureActions = createLiteratureActions({session, live, selection, history, fields, drafts});
  const removeSelection = createRemoveSelection({
    deletion, session, views, selection, authoredScene, live, history, catalog, feedback, lineSelection
  });
  const participants = createParticipants({catalogLabels, catalog, feedback, session, relations, drafts});
  const readingRoutesModel = useReadingRoutesModel({
    views, session, catalog, selectedItems, searchForm, readingPlan, catalogLabels, reader, layers, tools,
    transitions, styles, clipboard, creation, fusion, lineSelection, deletion, drafts, files, history, live,
    selection
  });
  const readingSelection = useReadingSelection({
    catalogLabels, transitions, layers, clipboard, lineSelection, searchForm, selection, session, catalog,
    views, selectedItems, readingRoutesModel
  });
  const preview = usePreview({
    session, selection, viewport, layers, reader, readingRoutesModel, tools, research, transitions, searchForm,
    viewEntry, views, layerFocus, clipboard, dock, readingPlan, lineSelection, authoredScene
  });
  const positionEditor = usePositionEditor({
    selectedItems, selection, viewport, styles, authoredScene, catalogLabels, reader, positions, views,
    transitions, feedback, persistView, session, history, layers
  });
  const batchPosition = createBatchPosition({
    positions, session, selection, authoredScene, live, feedback, history, publishInput, layers
  });
  const drag = createDrag({
    authoredScene, selection, views, history, tools, session, feedback, layers, transitions, files, research,
    creation, styles, clipboard, fusion, live, searchForm
  });
  const sourceIndex = useSourceIndex({sources, session, transitions, catalog, catalogLabels});
  const activeLayer = useActiveLayer({
    layers, tools, views, selection, searchForm, viewport, draftActions, lineSelection, deletion, transitions,
    live, session, creation, feedback, drafts, authoredScene, readingPlan
  });
  const schemaEditor = useSchemaEditor({
    catalogLabels, schemaForm, session, authoredScene, drafts, history, feedback, records, transitions,
    draftActions
  });
  const sourceEditor = createSourceEditor({
    sources, drafts, session, feedback, live, draftActions, fields, transitions, history, dock
  });
  const modeSwitch = createModeSwitch({
    research, feedback, session, transitions, live, selection, tools, layers, files, creation, styles,
    clipboard, relations, drafts, positions, positionInput, positionScope, records, history, draftActions,
    lineSelection, deletion, schemaForm, dock, schemaEditor, sourceEditor
  });
  const inspectLine = useInspectLine({
    reader, dock, transitions, layers, modeSwitch, lineSelection, deletion, selection, scene, layerFocus,
    catalog, session, catalogLabels
  });
  const openProject = useOpenProject({
    session, history, catalog, reader, dock, draftActions, drafts, transitions, layers, styles, clipboard,
    tools, deletion, relations, sourceEditor, lineSelection, searchForm, research, viewport, selection,
    records, positions
  });
  const projectBinding = createProjectBinding({
    history, drafts, session, dock, live, positions, research, layers, styles, fusion, creation, selection,
    openProject, authoredScene
  });
  const linkDrawing = createLinkDrawing({
    tools, modeSwitch, selection, selectedItems, session, views, catalogLabels, relations, history, live,
    drafts, transitions, feedback, choicePrompt
  });
  const connectionStyle = useConnectionStyle({
    lineSelection, inspectLine, session, views, catalogLabels, layers, history, reader, readingRoutesModel,
    modeSwitch, preview, catalog, authoredScene, styles
  });
  const resume = useResume({
    reader, dock, connectionStyle, views, readingPlan, layers, readingSelection, session, selection, tools,
    searchForm, history, authoredScene, viewport
  });
  const navigation = createNavigation({
    sources, session, feedback, history, draftActions, files, drafts, openProject, live, resume, projectMenu,
    transitions, selection, tools, dock, positions, research, fusion
  });
  const lineOptions = useLineOptions({
    catalogLabels, inspectLine, catalog, lineSelection, views, scene, viewport, session, reader, authoredScene
  });
  const finder = useFinder({
    searchForm, session, catalog, scene, views, catalogLabels, selection, viewport, reader, authoredScene,
    readingPlan, research, contextProjection, dock, transitions, layers, emptyState, lineOptions
  });
  const layerChanges = createLayerChanges({
    session, layers, persistView, live, catalog, history, feedback, authoredScene, lineSelection,
    recordSelection, views, activeLayer, relations, modeSwitch, transitions, readingPlan, creation, selection,
    searchForm, records, draftActions
  });
  const removal = createRemoval({
    deletion, session, history, catalogLabels, catalog, inspectLine, live, selection, lineSelection, feedback,
    views, connectionStyle, layerChanges
  });
  const relationEditor = createRelationEditor({
    relations, catalogLabels, live, session, fields, drafts, catalog, draftActions, tools, linkDrawing, views,
    nodeCreation, history, transitions, feedback, choicePrompt
  });
  const acceptChoice = createAcceptChoice({
    tools, history, choicePrompt, linkDrawing, relationEditor, live, session, draftActions, feedback
  });
  const semantics = createSemantics({
    relations, tools, session, layers, choicePrompt, views, history, relationEditor, draftActions, transitions,
    inspectLine, feedback
  });
  const availability = createAvailability({
    history, layers, session, live, drafts, positions, styles, research, feedback, viewEntry,
    readingRoutesModel, reader, readingSelection, views, readingPlan, relations, creation, files, clipboard,
    fusion, searchForm, tools, dock
  });
  const visits = createVisits({
    selection, authoredScene, searchForm, dock, reader, session, selectedItems, views, readingPlan, layers,
    viewport, readingRoutesModel, layerFocus, catalog, feedback, lineSelection, deletion, availability,
    openProject
  });
  const selectNode = useSelectNode({
    transitions, relations, catalogLabels, live, session, selection, drafts, positions, positionInput,
    positionScope, tools, history, feedback, searchForm, views, linkDrawing, authoredScene, layers, visits,
    layerFocus, readingPlan, reader, viewport, lineSelection, deletion, participants
  });
  const zoomTravel = createZoomTravel({
    readingSelection, views, readingRoutesModel, selectedItems, layers, readingPlan, visits, viewport,
    authoredScene, availability
  });
  const visibility = createVisibility({
    session, views, layers, selection, viewport, positions, tools, searchForm, connectionStyle, lineSelection,
    availability, readingPlan, readingRoutesModel, selectedItems, visits, feedback, activeLayer, research,
    layerChanges, history
  });
  const recordEditor = createRecordEditor({
    history, session, feedback, drafts, transitions, creation, views, records, layers, catalogLabels,
    nodeCreation, selection, recordSelection, draftActions, dock, fields, relations, live, availability,
    readingPlan, preview
  });
  const viewNavigation = createViewNavigation({
    views, session, reader, catalog, readingPlan, viewport, authoredScene, readingRoutesModel, layers, visits,
    selection, searchForm, dock, lineSelection, deletion, readingSelection, research, feedback, transitions,
    live, history, tools, drafts, positions, positionInput, positionScope, records, modeSwitch, viewEntry
  });
  const recoveryActions = useRecoveryActions({
    feedback, live, session, history, positions, selection, searchForm, research, creation, records, relations,
    sources, draftActions, fields, contextInput, drafts, tools, positionInput, layers, styles, modeSwitch,
    transitions, viewNavigation, viewport, lineSelection, relationEditor, sourceEditor
  });
  const contextNavigation = useContextNavigation({
    research, contextProjection, views, viewport, selection, session, live, feedback, drafts, modeSwitch,
    scene, authoredScene, selectNode, viewNavigation
  });
  const searchSelection = useSearchSelection({
    searchForm, reader, dock, transitions, views, finder, catalogLabels, feedback, live, session, selection,
    drafts, positions, positionInput, positionScope, contextNavigation, viewport, authoredScene, lineSelection,
    research, tools, history, creation, layers, selectNode, layerFocus, readingPlan, scene, inspectLine,
    catalog
  });
  const readingActions = useReadingActions({
    session, catalog, scene, catalogLabels, selectedItems, views, connectionStyle, selection, authoredScene,
    research, inspectLine, history, viewport, reader, readingSelection, readingPlan, readingRoutesModel,
    lineSelection, layers, selectNode, feedback, searchSelection, searchForm, dock
  });
  const lineDetails = createLineDetails({
    transitions, layers, catalogLabels, session, catalog, searchForm, styles, relations, connectionStyle,
    readingRoutesModel, views, reader, readingActions, contextNavigation, relationEditor, modeSwitch
  });
  const sessionSync = useSessionSync({session, authoredScene, history, layers, live, availability, navigation});
  const batchFields = createBatchFields({selection, searchForm, finder, catalog, session, live, catalogLabels});
  const compare = createCompare({session, catalog, feedback, fusion});
  const contents = useContents({
    views, catalogLabels, catalog, reader, session, inspectLine, contextProjection, selection, live,
    availability, feedback, compare
  });
  const panels = usePanels({
    styles, clipboard, fusion, transitions, layers, deletion, drafts, tools, searchForm, positionScope,
    relations, history, dock, reader, catalogLabels
  });
  const writerActions = createWriterActions({
    availability, history, live, drafts, session, citations, authoredScene, tools, layers, catalog,
    catalogLabels, views, dock, panels, selection, selectedItems, positionEditor, readingPlan,
    readingSelection, emptyState, modeSwitch, recordSelection, feedback, clipboard
  });
  const topicCommands = useTopicCommands({
    transitions, drafts, history, live, session, modeSwitch, viewport, authoredScene, files, tools, relations,
    recordSelection, clipboard, emptyState, views, readingPlan, selection, availability, catalogLabels,
    lineSelection, readingSelection, catalog, inspectLine, feedback, recoveryActions, layers
  });
  const branchTransfer = createBranchTransfer({
    session, views, history, selection, authoredScene, tools, clipboard, feedback, files, layers, live,
    catalog, topicCommands
  });
  const writerWindows = useWriterWindows({
    views, layers, transitions, session, catalogLabels, selectedItems, selection, topicCommands, dock,
    writerActions, panels, catalog, drafts, history, recoveryActions
  });
  const canvasCommands = useCanvasCommands({
    session, views, transitions, layers, files, tools, creation, searchForm, styles, clipboard, fusion,
    catalogLabels, lineSelection, readingSelection, relations, deletion, drafts, history, live, authoredScene,
    research, selection, topicCommands, viewport, layerFocus, reader, branchTransfer, removeSelection,
    feedback, catalog
  });

  const {startPage} = session;
  const {openProjectFromStart, newProjectFromStart, importWorkspaceFromStart} = navigation;

  if(startPage)return <WorkspaceStart onOpenProject={openProjectFromStart} onNewProject={newProjectFromStart} onImportWorkspace={importWorkspaceFromStart}/>;
  const fileMenu = createFileMenu({
    session, emptyState, viewport, authoredScene, files, feedback, layers, research, history, creation,
    clipboard
  });
  const readingControls = createReadingControls({
    readingPlan, reader, readingSelection, readingRoutesModel, selection, views, catalogLabels, availability,
    layers, visits
  });
  return <>
    <WorkspaceStatus {...{
      selection, canvasCommands, topicCommands, history, session, recoveryActions, live, sessionSync,
      availability, drafts, projectMenu, feedback, catalog, navigation
    }}/>
    <WorkbenchFrame {...{
      readingSelection, reader, panels, history, files, searchForm, topicCommands, layers, selection, viewport,
      dock, session, clipboard, styles, creation, canvasCommands
    }}>
      <WritingShelf {...{
        topicCommands, dock, writerWindows, panels, selection, catalogLabels, inspectLine, connectionStyle,
        layers
      }}/>
      <WorkspaceHeader {...{
        layers, views, tools, relations, files, creation, styles, clipboard, navigation, readingControls,
        availability, readingPlan, visits, dock, reader, session, fileMenu, history, drafts, transitions,
        projectMenu, live, emptyState, searchSelection, readingSelection, lineSelection, research, searchForm,
        modeSwitch, preview, connectionStyle, branchTransfer, feedback, viewNavigation
      }}>
        <WorkspaceMenus {...{
          session, files, creation, layers, styles, clipboard, relations, research, searchForm, tools, reader,
          live, canvasCommands, fileMenu, dock, topicCommands, selection, views, authoredScene, transitions,
          layerChanges, availability, catalog, emptyState, modeSwitch, recordEditor, searchSelection,
          schemaForm, relationEditor, lineOptions, inspectLine, catalogLabels, sourceEditor, contextNavigation,
          viewport, history, fusion, panels, writerActions, readingSelection
        }}/>
      </WorkspaceHeader>
      <ProjectDialogs {...{
        files, session, catalog, views, fileMenu, catalogLabels, live, viewNavigation, research, feedback,
        layers, history, navigation, dock, fusion, projectMenu, creation, styles, clipboard, drafts, reader,
        searchForm, transitions, modeSwitch, positions
      }}/>
      <RelationDialogs {...{
        tools, catalogLabels, linkDrawing, relations, catalog, choicePrompt, lineDetails, semantics,
        inspectLine, views, acceptChoice, relationEditor
      }}/>
      <HierarchyDock {...{
        panels, dock, reader, files, tools, relations, layers, availability, layerChanges, emptyState, views
      }}>
        <KnowledgeSearch {...{
          emptyState, files, tools, relations, searchForm, finder, searchSelection, dock, inspectLine,
          viewNavigation, feedback, live, authoredScene, selection, catalogLabels, readingPlan, catalog,
          readingRoutesModel, viewport, reader, session, views, availability, drafts, layerChanges, layers,
          clipboard, lineSelection, visits
        }}/>
        <LayersAndTopics {...{
          contextProjection, viewport, contextNavigation, selectedItems, selection, views, layers, contents,
          connectionStyle, session, reader, readingSelection, readingActions, layerFocus, selectNode,
          readingRoutesModel, authoredScene, files, creation, transitions, styles, clipboard, searchForm,
          relations, drafts, positions, activeLayer, viewNavigation, visibility, readingPlan, availability,
          layerChanges, emptyState
        }}/>
      </HierarchyDock>
      <CanvasFrame {...{
        viewport, files, tools, relations, authoredScene, transitions, layers, styles, selectNode,
        positionEditor
      }}>
        <CanvasToolbar {...{
          views, layers, transitions, tools, session, files, creation, styles, clipboard, searchForm,
          modeSwitch, research, selectedItems, catalogLabels, linkDrawing, readingPlan, relations, preview,
          visits, viewport, canvasCommands, readingControls, availability, readingSelection,
          readingRoutesModel, nodeCreation, feedback, selectNode, catalog, searchSelection
        }}/>
        <WorkspaceScene {...{
          session, scene, emptyState, tools, authoredScene, transitions, views, searchForm, viewport, research,
          contextProjection, reader, panels, catalogLabels, layers, readingSelection, selection, selectNode,
          dock, finder, readingPlan, catalog, lineSelection, readingActions, positionEditor, nodeCreation,
          drag, creation, drafts, relations, history, inspectLine, readingRoutesModel, zoomTravel
        }}/>
        <DeletionDialogs {...{
          deletion, removeSelection, catalogLabels, views, catalog, inspectLine, session, removal
        }}/>
        <CanvasCreation {...{
          emptyState, transitions, session, files, layers, styles, clipboard, modeSwitch, records,
          catalogLabels, topicCommands, availability, sources, writerActions, navigation, selectedItems, views,
          creation, viewport, live, drafts, history, nodeCreation, draftActions, dock
        }}/>
      </CanvasFrame>
      <InspectorDock {...{
        panels, transitions, layers, reader, files, tools, relations, authoredScene, linkDrawing, feedback,
        readingSelection, schemaForm, records, emptyState, catalogLabels, inspectLine, connectionStyle,
        positionEditor, catalog, views, lineDetails, dock, modeSwitch, relationEditor, recordEditor, selection,
        research, topicCommands
      }}>
        <SelectionPanel {...{transitions, layers}}>
          <LayerSummary {...{
            emptyState, catalogLabels, transitions, layers, topicCommands, lineSelection, views, readingPlan,
            contents, reader, session, files, research, creation, searchForm, layerChanges
          }}/>
          <RelationInspector {...{
            lineSelection, lineOptions, inspectLine, session, catalog, catalogLabels, styles, connectionStyle,
            views, reader, searchForm, layers, relations, lineDetails, dock, transitions, removal, citations
          }}/>
          <RecordInspector {...{
            session, layers, readingSelection, tools, views, branchTransfer, selection, clipboard,
            canvasCommands, catalogLabels, positionEditor, catalog, lineOptions, visits, readingActions,
            reader, selectedItems, writerActions, readingRoutesModel, preview, removal, citations, readingPlan,
            readingControls, availability, searchForm, topicCommands, recordEditor, viewNavigation, contents,
            fusion, live, feedback, compare, positionScope, positions, removeSelection, files, relations,
            batchPosition, transitions, lineSelection, batchFields, batchEdit, finder, modeSwitch, research,
            styles
          }}/>
        </SelectionPanel>
        <LayerProperties {...{
          layers, session, catalog, scene, views, layerChanges, history, live, positionInput, viewInput,
          catalogLabels, lineOptions, inspectLine, feedback, drafts
        }}/>
        <EditorForm {...{transitions, tools, relations, drafts}}>
          <PositionFields {...{
            transitions, session, catalogLabels, positionEditor, views, positions, history, drafts, live,
            positionInput
          }}/>
          <ContextEditor {...{
            transitions, session, views, reader, layers, clipboard, styles, fusion, dock, research, catalog,
            contextProjection, catalogLabels, lineOptions, contextNavigation, history, draftActions, live,
            drafts, availability, contextInput, selection, authoredScene, contents, viewport, feedback,
            selectNode
          }}/>
          <TypeEditor {...{
            transitions, session, catalog, authoredScene, schemaForm, catalogLabels, drafts, files, history,
            records, schemaEditor, relations, feedback, draftActions
          }}/>
          <RecordForm {...{
            transitions, records, selectedItems, catalog, session, topicCommands, views, availability,
            layerChanges, catalogLabels, citations, writerActions, draftActions, recordEditor, fields, live,
            drafts, history, literatureActions, emptyState, readingPlan, positions, positionInput, persistView,
            feedback
          }}/>
          <RelationForm {...{
            transitions, relations, tools, catalogLabels, relationEditor, lineOptions, catalog, lineDetails,
            layerChanges, participants, drafts, views, recordEditor, fields, live, modeSwitch, history,
            session
          }}/>
          <SourceForm {...{
            transitions, sources, session, sourceEditor, fields, live, drafts, catalog, catalogLabels,
            sourceIndex, writerActions, citations, navigation
          }}/>
        </EditorForm>
      </InspectorDock>
      <FusionDialog {...{fusion, session, selection, live, availability, history, searchForm, feedback}}/>
      <StyleDialogs {...{
        styles, session, catalog, viewInput, connectionStyle, lineSelection, history, catalogLabels,
        inspectLine, live, projectBinding, dock, readingActions, viewport, positionEditor
      }}/>
      <TransferDialogs {...{
        clipboard, session, catalog, views, catalogLabels, inspectLine, branchTransfer, layers, topicCommands,
        history, selection, live, feedback
      }}/>
      <Notice {...{feedback, research, session}}/>
    </WorkbenchFrame>
  </>;
}

export {App};
export default App;
