import './workbench/styles';
import {SourceLink} from './SourceLink';
import {SourceSearch} from './SourceSearch';
import {ShareDialog} from './share/ShareDialog';
import {AgentReview} from './AgentReview';
import {EditButton, GuardedButton} from './EditButton';
import {batchPositionDraftKey} from './edit-recovery';
import {evidenceStatusLabel} from './evidence-status';
import {readFieldSources} from '../../../packages/core-model/src/field-sources.js';
import {sameValue} from '../../../packages/workspace-commands/src/value-equality.js';
import {readExchange, materializeWorkspace} from './workspace';
import {otherLocations} from './reading-views';
import {ViewManager} from './ViewManager';
import {viewTitle} from '../../../packages/workspace-commands/src/view-collection.js';
import {ReadingHistory, ReadingHistoryEntry} from './ReadingHistoryEntry';
import {ReadingLocations} from './ReadingLocations';
import {ReadingStep, ReadingAngles, ReadingReturn, ReadingRange} from './ReadingToolbar';
import homeMark from './brand/micro.svg';
import {WorkspaceStart} from './WorkspaceStart';
import {roleLabel} from '../../../packages/presentation-engine/src/role-label.js';
import {SpatialWorkspace} from './spatial/SpatialWorkspace';
import {downloadCanvasPng} from './spatial/canvas-png';
import {ResearchContextPanel} from './ResearchContextPanel';
import {InstanceImportPanel} from './InstanceImportPanel';
import {PublishedTypes} from './PublishedTypes';
import {SchemaImportPanel} from './SchemaImportPanel';
import {RelationSchemaPanel} from './RelationSchemaPanel';
import {FieldDefinitionEditor} from './FieldDefinitionEditor';
import {ReferenceSelect} from './ReferenceSelect';
import {RelationRolePicker, roleAction} from './RelationRolePicker';
import {referenceBindingsFor} from './relation-form-bindings';
import {FieldLiterature} from './FieldLiterature';
import {directPair} from './relation-semantic-form';
import {SemanticEditor, RelationChoiceDialog} from './SemanticEditor';
import {DisplaySemantics} from './DisplaySemantics';
import {ReadingConnection} from './ReadingConnection';
import {ReadingObservations} from './ReadingObservations';
import {RecordReading, RecordSources} from './RecordReading';
import {ReadingDestinations} from './ReadingDestinations';
import {InspectPanel} from './InspectPanel';
import {CitationEvidence} from './CitationEvidence';
import {EditorShelf, WindowMenu} from './WorkspacePanels';
import {StartFromSource} from './SourceComparison';
import {SourceTextInput} from './SourceTextInput';
import {SourceVersionEditor} from './SourceVersionEditor';
import {RecordPositionPanel} from './RecordPositionPanel';
import {type LiveStyleOperation} from '../../../packages/workspace-commands/src/live-style-intent.js';
import {type LiveContextPin} from './live-context-pin';
import {LocalCheckpointMenu} from './LocalCheckpointMenu';
import {ProjectExitDialog} from './ProjectExitDialog';
import {ProjectFileControls} from './ProjectFileControls';
import {ProjectTitle} from './ProjectTitle';
import {parseFieldValue, fieldText, applyFieldDraft, FieldInput} from './EditorFields';
import {deletionCitationSummary, getName, referenceText} from './record-labels';
import {ContextRestoreConflict, isContextRestoreConflict} from './context-restore-conflict';
import {VisibleRelationFinder} from './VisibleRelationFinder';
import {moveRelationEvidence} from './move-evidence-preview';
import {AuthoredLayerEditor, authoredNodeDisplayName} from './AuthoredLayerEditor';
import {AuthoringLayerList} from './AuthoringLayerList';
import {CanvasCreationSession, CanvasCreationHandoff} from './CanvasCreationSession';
import {LayerCopyPanel} from './LayerCopyPanel';
import {RecordFusionPanel} from './RecordFusionPanel';
import {CutPastePanel} from './CutPastePanel';
import {AuthoredEdgeStylePanel} from './AuthoredEdgeStylePanel';
import {AuthoredNodeStylePanel} from './AuthoredNodeStylePanel';
import {SearchRecordGroup, OtherReadingResult} from './SearchRecordGroup';
import {inspectAuthoredDisplay} from '../../../packages/view-engine/src/index.js';
import {layeredReading, hasReadingStack, nodeDisplayRenderId} from './preview-reading';
import {visitsArray} from './visit-stack';
import {isSubmitEnter} from './keyboard-submit';
import {EditMenu} from './EditMenu';
import {canvasEditShortcut} from './canvas-edit-shortcuts';
import {DisplayRemovalSummary, RecordTopicImpact, RecordRelationImpact} from './DisplayRemovalSummary';
import {hasVisibleDialog} from './useCanvasDialogFocus';
import {CanvasRenameDialog} from './CanvasRenameDialog';
import {WorkbenchMenu} from './WorkbenchMenu';
import {ProjectMenus} from './ProjectMenus';
import {batchDraftKey} from './workbench/search/batch-key';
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

  const {
    startPage, ws, projectReadOnly, draftSession, serviceUnavailable, externalRevision, latestWorkspace,
    workspaceCacheKey, checkpointTarget, projectSessionId, revision, refreshFileState,
    readonlyCheckpointNotice, setReadonlyCheckpointNotice, startupError, currentSession, cacheKeyRef,
    projectWriteContext, revisionClock
  } = session;
  const {
    openProjectFromStart, newProjectFromStart, importWorkspaceFromStart, returnToWorkspaceStart,
    requestNavigation, refreshProjectFromService, chooseImport, selectImportFile, importFile,
    continueNavigation, importSources
  } = navigation;
  const {empty, firstNodeForm, emptyTitle} = emptyState;
  const {spatialReady, spatialControls, topicCanvas, setSpatialReady, zoom, latestNodeDisplay} = viewport;
  const {
    spatialProjectionPending, canvasLayerId, authoredCanvas, selectedCanvasRenderIds, currentSpatialProjection,
    versionedCanvas, authoredNodeStyles, focusedNodeRenderId, canvasSchema
  } = authoredScene;
  const {
    projectPreparing, setProjectPanelOpen, projectPanelAnchor, projectPanelOpen, fileKeys, sharing, setSharing,
    projectPanelRef, allowNavigation, fileInput, pendingImportFile, setPendingImportFile, pendingNavigation,
    setPendingNavigation
  } = files;
  const {setNotice, notice} = feedback;
  const {
    previewReadingPlan, heldPlane, previousLayerVisit, readingContext, readingSelectedDisplay, temporaryLayers,
    temporaryLabel, revealedEditingLayer, scopedDisplays, wholeEditingLayerId, activePick, editAttention
  } = readingPlan;
  const {
    canvasCreateDraft, creationHandoff, creationSession, canvasCreateConfirmed, setCanvasCreateConfirmed
  } = creation;
  const {
    layerEditorOpen, layerWorkspaceMode, layerVisits, layerActivity, layoutDialog, layerHistoryDraft,
    focusContextRenderIds, setLayerEditor, initialLayerPreview, layerEditor, confirmManualLayout,
    setLayerHistoryDraft, setLayerOtherHistoryDraft, setLayerPositionOtherDraft, setLayerUntrackedDraft
  } = layers;
  const {
    stylePanelOpen, nodeStyleOpen, setStylePanelOpen, setNodeStyleOpen, requestedStyle, setEdgeHistoryDraft,
    setRequestedStyle, setNodeHistoryDraft
  } = styles;
  const {
    copyPanelOpen, cutPanelOpen, branchActivity, cutMark, setCutMark, copyDisplayIds, copyPlanRef,
    setCopyDisplayIds, cutPreviewSelection, setCutPanelOpen
  } = clipboard;
  const {
    savingRelation, participantReview, semanticDraft, relationDisplayChoices, setParticipantReview,
    activeRelationRole, relRoles, setActiveRelationRole, editingRelation, setRelationError, relationType,
    setRelationType, setRelRoles, setRelationValues, setEditingRelation, relationParticipantNotice,
    setRelationDisplayChoices, setRelationParticipantNotice, relationValues, relationError
  } = relations;
  const {
    restoreWriting, queuedRestoreChoice, setQueuedRestoreChoice, contextHistoryDraft, context, entryAnchor,
    restoringContext, contextId, setContextView, setUnitScope, setUnitTrail, contextRestoreTarget,
    contextRestorePlans, setRestoreWriting, requestedPin, reportContextDraft, contextDraftDirtyRef,
    resumedContext, contextPolicy, scopedSection, unitTrail, contextEntry
  } = research;
  const {
    historyDraftBlocked, canPanelUndo, canPanelRedo, projectService, historyOutcome, historyPending,
    submitEdit, historyError, setHistoryRetry, writingWorkspace, publish, recovery
  } = history;
  const {
    reveal, pendingSearchEnter, setPendingSearchEnter, knowledgeSearch, search, setSearch, setRelationsOnly,
    searchBatchGroup, batchFieldKeys, currentSearch, setActiveBatch, setBatchFieldKeys, activeBatch,
    batchFieldRaw, setBatchFieldRaw, setSearchPicked
  } = searchForm;
  const {
    canvasTypeLocked, relationChoiceBusy, canvasLinkMode, canvasCreateMode, canvasMoveMode,
    setCanvasLinkCompletion, canvasTypeChoice, canvasTypeBusy, setCanvasTypeChoice, setCanvasLinkReveal,
    resetCanvasLink, relationChoice, setRelationChoice, invalidateRelationChoice, canvasTargetChecking,
    canvasCommitPending, selectTool, canvasLinkStart, exitCanvasCreation, dragQueue, canvasLinkRetry,
    setCanvasLinkRetry, canvasLinkCompletion
  } = tools;
  const {
    previewReading, detailsOpen, hierarchyOpen, showReadingDock, comparisonBody, expandedSummary,
    setExpandedSummary
  } = reader;
  const {singleReader, activeRoute, partner, inspection, observation, readingRecord, selectedPeer} = readingSelection;
  const {nextNode, routeOptions, canTravelLayer, layerNavigationAllowed, routes, showLayerReturn} = readingRoutesModel;
  const {
    selectedNodeRenderId, selected, canvasSelection, canvasRename, setCanvasRename, selectRecordId,
    canvasSelectionRef, replaceSelection
  } = selection;
  const {
    authoringLayer, authoredConfig, viewScopeId, readerViews, setManageViews, availableViews,
    selectedViewIndex, selectedViewId, manageViews, layerName, autoCanvasCreation, appearances, authoredView
  } = views;
  const {
    referenceRecordNames, selectedRelation, selectedName, fieldReferences, selectedRecord, relationTypes,
    relationTypeOptions, referencesFor, relationDraftType, contentRecordIds, relationsList, canvasRoleName,
    relationTypeName, referenceSourceNames, types, workspaceCitations, selectedAppearances, typeOptions,
    editedRecord, chosenType, literature, chosenRelation
  } = catalogLabels;
  const {
    canReturn, canRefreshSession, layerToolsDisabled, updateUndo, canExitTemporary, previewTools,
    hasContextRestoreDraft, recordLayerId, explicitRecordLayer
  } = availability;
  const {returnToVisit, returnToPreviousLayerVisit, followLayerRoute, chooseReadingScope} = visits;
  const {openLayerCopy, openCutPaste, previewLayerCopy, applyLayerCopy} = branchTransfer;
  const {canvasEdits, commitCanvasRename, topicDialogOpen, currentLayerSelection, fitView} = canvasCommands;
  const {focusTopicCanvas, topicMode, topicTools, leaveRecordForTopic} = topicCommands;
  const {recoverHistoryOutcome, showPendingEntity, discardPendingEntity} = recoveryActions;
  const {
    livePending, pendingBannerItems, liveInputs, trackResume, recoveredLiveDraft, hasBatchPositionDraft,
    canvasInputs, liveQueue, batchPositionDrafts, invalidSearchBatchValues, invalidLayerNames,
    invalidPositionValues, liveInputRevision, liveFailures, contextInputs, pinInputs, refreshLiveInputs,
    livePendingRef
  } = live;
  const {reviewId, setReviewId} = sessionSync;
  const {
    editorDraftDirty, pendingDraftAction, setPendingDraftAction, continueDraft, touchEditorDraft,
    markEditorDraft, draftClock, requestDraftAction, editorDraftDirtyRef, literatureDrafts,
    confirmedLiterature, setConfirmedLiterature, changeLiteratureDraft
  } = drafts;
  const {projectName} = projectMenu;
  const {snapshot, panelData, wsSnapshot} = catalog;
  const {
    shelfOpen, hierarchy, panelPlace, visibleDock, editorTitle, inspector, revealWindow, resetPanels,
    replacingPanel
  } = panels;
  const {
    composingInput, editors, shortcuts, setSaveHost, checkpointHost, dockTab, inspectOpen, setInspectOpen,
    saveHost, setCheckpointHost, setDockTab, setInspectorPlace, narrow, reducedMotion, setTopicHost,
    setSemanticEditHost, semanticEditHost, topicHost
  } = dock;
  const {renderWriter} = writerWindows;
  const {
    relationName, openRelationLine, openFinderRelation, inspectRelation, selectCanvasRelation, isGrouped,
    closeRelationDetails
  } = inspectLine;
  const {
    pinned, readingRelation, activeLine, selectedWholeDisplay, appearance, saveAppearance, lineStyleTarget
  } = connectionStyle;
  const {mode, modeRef, setMode} = transitions;
  const {
    openLayerEditor, createRecordOnLayer, commitLayerAction, restoreLayerHistory, authoringLayerSelector
  } = layerChanges;
  const {changeMode, editTypes, discardEditorDraft} = modeSwitch;
  const {
    resetRecordForm, editSelected, resumeFieldOnEnter, createRecordOnEnter, createRecord, startNewRecord
  } = recordEditor;
  const {
    openKnowledgeSearch, rememberLookupOrigin, queueSearchResult, chooseSearchResult, chooseSearchDisplay,
    endReveal
  } = searchSelection;
  const {
    typeTarget, schemaTargetId, newLabel, setNewLabel, recordTypeFields, setRecordTypeFields,
    setConfirmSchemaDrop, migrationDefaults, setMigrationDefaults, confirmSchemaDrop, schemaReview,
    suppressSchemaReminder, setSuppressSchemaReminder
  } = schemaForm;
  const {loadRelationDraft, confirmParticipantEdit, showRelation, createRelation} = relationEditor;
  const {relationReferences, describedChoices, nameOfRole} = lineOptions;
  const {loadSource, createSourceOnEnter, selectSourceText, saveSource} = sourceEditor;
  const {
    chooseContext, openContextFromAnchor, focusContextMember, exploreContextMember, exploreSection,
    followSectionRecord, returnToPreviousSection, returnToContextEntry
  } = contextNavigation;
  const {fusionSelection, fusionDraftDirty, setFusionSelection, setFusionDraftDirty} = fusion;
  const {writer, extract, readerWrite} = writerActions;
  const {
    clearRelationSelection, relationLineChoices, selectedRelationId, selectedRelationRenderId,
    relationPanelSide, relationInspector, setRemovingBranch, removingBranch, latestLine
  } = lineSelection;
  const {setPreviewMode, locateSharedRecord} = preview;
  const {changeWorkspaceView, applyViewOperation, readSearchTarget, readLayer, readInView} = viewNavigation;
  const {
    positionHistoryDraft, setBatchPositionOpen, batchOffsetX, batchOffsetY, batchPositionGroup,
    setPositionDisplayId, setPlacingPosition, positionDisplayId, setPositionHistoryDraft
  } = positions;
  const {runCanvasTyped, startCanvasLink, retryCanvasLink} = linkDrawing;
  const {
    relationLocations, referenceBindings, choiceTarget, alreadyShown, referenceUnready, referenceCandidate,
    directChoices, editCandidate
  } = choicePrompt;
  const {candidateMeanings, semanticInspector, relationDetails, relationEvidenceSummary} = lineDetails;
  const {cancelSemantic, saveSemantic} = semantics;
  const {acceptRelationChoice} = acceptChoice;
  const {
    filterRelations, searchMatches, relationResults, otherMatches, searchVisibility, finderActive,
    undisplayedMatches, displayMatches, searchMatchDetail, searchIndex, searchDisplayHits, searchSceneIds,
    foldedDisplays, canLocateDisplay, searchMatchRenderIds, visibleTypeName, visibleFieldName
  } = finder;
  const {
    entryContexts, anchorDisplayResolved, contextMacroTarget, onSpatialZoom, contextState, activeContextView
  } = contextProjection;
  const {semanticConfig, pickedOrigin, selectedNodeDisplay} = selectedItems;
  const {
    layerContents, layerSelectionCounts, layerRelationSummary, selectionSize, similarGroups,
    chooseSimilarDisplay, nodeLabels
  } = contents;
  const {
    compareWith, openDirectoryRelation, canvasContext, previewTarget, inspectRoute, locateParticipant,
    locateObservation, inspectSelection
  } = readingActions;
  const {focusLayerForTarget} = layerFocus;
  const {selectCanvasRecord, pickingRelationRole, relationRolePick} = selectNode;
  const {selectAuthoringLayer} = activeLayer;
  const {setLayerVisibility, exitTemporaryLayer, reorderAuthoringLayer} = visibility;
  const {
    placement, selectionTitle, readingTitle, selectedStyleNode, positionDisplay, positionRenderId,
    effectivePosition, changeNodePosition
  } = positionEditor;
  const {canvasCreationTarget, blankCreation, commitCanvasNode} = nodeCreation;
  const {projection, renderView} = scene;
  const {canvasNodeDrag} = drag;
  const {handleSpatialLayerZoomInput} = zoomTravel;
  const {
    selectionDelete, selectionConfirmation, deletePrompt, deletionConfirmation, deleteBusy, setDeletePrompt
  } = deletion;
  const {cancelSelectionDelete, confirmSelectionDelete, previewSelectionDelete} = removeSelection;
  const {confirmDeletion, optionallyDelete, removeSelectedBranch} = removal;
  const {firstNodeName, recordDraftTarget, typeId, setTypeId, setValues, values, createRecordButton} = records;
  const {
    sourceComposer, editingSource, newSourceOpen, sourceTitle, setSourceTitle, sourceUri, setSourceUri,
    sourceFile, sourceText, sourceFileRead, setSourceFile, setSourceText, createSourceButton, catalogEntry,
    sourceImport
  } = sources;
  const {setCanvasCreateDraft, clearEditorDraft, changeRecordValues} = draftActions;
  const {citationActions, savingCitation, commitCitation} = citations;
  const {captureFusionSelection} = compare;
  const {canPositionBatch, batchPositionOpen} = positionScope;
  const {beginBatchPosition, finishBatchPosition, queueBatchPosition} = batchPosition;
  const {
    shownBatchOptions, selectedBatchOptions, batchCompatible, listBatch, batchMixed, invalidBatchValue,
    invalidListBatch, listSources, listSourceLabel, batchValues
  } = batchFields;
  const {queueSearchBatch, beginSearchBatch, finishSearchBatch} = batchEdit;
  const {queuePosition} = positionInput;
  const {queueViewEdit, styleDraftView, styleRawDrafts, queueStyleEdit, queueStyleRaw} = viewInput;
  const {queueContextEdit, queueContextPin} = contextInput;
  const {
    chooseSchemaTarget, existingDraftType, addedSchemaFields, removedSchemaFields, schemaReminderDisabled,
    schemaImpact, publishSchema
  } = schemaEditor;
  const {
    beginRecordField, liveRecordGroup, queueRecordField, beginRelationField, liveRelationGroup,
    queueRelationField, beginSourceField, liveSourceGroup, queueSourceField
  } = fields;
  const {editFieldLiterature} = literatureActions;
  const {persistViewChange} = persistView;
  const {addRelationParticipant} = participants;
  const {sourceCatalog, catalogTarget, catalogVersions} = sourceIndex;
  const {styleHistoryReady, applyStyleHistory} = projectBinding;

  if(startPage)return <WorkspaceStart onOpenProject={openProjectFromStart} onNewProject={newProjectFromStart} onImportWorkspace={importWorkspaceFromStart}/>;
  const exportDisabled=!ws||empty||!spatialReady||spatialProjectionPending||projectPreparing;
  function exportCanvas(framing:'viewport'|'content'){
    const canvas=spatialControls.current;
    if(!canvas){setNotice('画布尚未准备好，请稍后重试');return;}
    void canvas.capturePng(framing).then(blob=>downloadCanvasPng(blob,projectFile?.name??'未命名项目'))
      .catch(error=>setNotice(`导出画布失败：${error instanceof Error?error.message:String(error)}`));
    setProjectPanelOpen(false);
  }
  const layeredSteps=layeredReading(previewReadingPlan?.scope);
  const editMenuDisabled=!ws||projectPreparing||!!canvasCreateDraft||projectReadOnly||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||savingRelation;
  const historyAvailable=layerWorkspaceMode!=='preview'&&!restoreWriting&&!historyDraftBlocked&&!canvasCreateDraft&&
    !projectReadOnly&&!projectPreparing&&!copyPanelOpen;
  const historyCommands={undo:historyAvailable&&canPanelUndo,redo:historyAvailable&&canPanelRedo};
  const resourceDisabled=!!restoreWriting||cutPanelOpen||!!reveal||!!participantReview||canvasTypeLocked||relationChoiceBusy;
  const historyInBar=!!previewReadingPlan||previewReading&&(previewReading.fromFile||!detailsOpen||!singleReader);
  const nextDestination=nextNode&&(heldPlane?{
    renderId:selectedNodeRenderId,context:authoringLayer?.name,prefix:'',
    label:authoredNodeDisplayName(nextNode,authoredConfig!.nodeDisplays,id=>referenceRecordNames.get(id)??'未命名记录')
  }:routeOptions.find(item=>item.node.id===nextNode.id&&item.direction==='enter'));
  const originName=previousLayerVisit&&referenceRecordNames.get(previousLayerVisit.recordId);
  const originView=previousLayerVisit&&previousLayerVisit.viewScope!==viewScopeId?
    readerViews.find(view=>view.id===previousLayerVisit.viewId)?.label:undefined;
  const originPrefix=[originView,previousLayerVisit?.location].filter(Boolean).join(' · ');
  const returnDestination=previousLayerVisit&&canReturn?{
    renderId:readingContext?.upRenderId,
    // The same record can have different occurrences. Name the view when
    // leaving this one, or the layer when the record alone is ambiguous.
    context:originView??(previousLayerVisit.recordId===selected||!originName?previousLayerVisit.location:undefined),
    label:(originPrefix?originPrefix+' · ':'')+(originName||'总览'),
    prefix:originPrefix?originPrefix+' · ':''
  }:undefined;
  const readingHistory=previewReading&&canReturn&&layerVisits.length>1&&
    <ReadingHistory key={layerVisits.length} count={layerVisits.length}>
      {()=>visitsArray(layerVisits).map((visit,i)=><ReadingHistoryEntry key={i} index={i+1}
        label={referenceRecordNames.get(visit.recordId)??'总览'}
        view={readerViews.find(v=>v.id===visit.viewId)?.label??''} layer={visit.location??''}
        onReturn={()=>returnToVisit(i)}/>).reverse()}
    </ReadingHistory>;
  const projectFile=projectService.fileState(),requestedCopy=projectService.requestedCopy();
  const showTopicActions=!projectReadOnly&&layerWorkspaceMode==='edit'&&!activeRoute&&!canvasLinkMode&&!canvasCreateMode&&!canvasMoveMode;
  const displayActions=authoredConfig&&<div className="display-commands">
    <button type="button" className="zoom-chip" onClick={openLayerCopy}>复制到图层</button>
    <GuardedButton control={canvasSelection} blockedBy={branchActivity} type="button" className="zoom-chip"
      disabled={!canvasEdits.cut} onClick={canvasEdits.cut}>{canvasSelection.length>1?'剪切选中显示':'剪切此显示'}</GuardedButton>
  </div>;
  const removeDisplay=authoredConfig&&<GuardedButton blockedBy={branchActivity} type="button" className="zoom-chip destructive-action"
      title="移除选中显示（Delete / Backspace）" aria-keyshortcuts="Delete Backspace"
      disabled={!canvasEdits.remove} onClick={canvasEdits.remove}>
      <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M5 8h6"/></svg>移除选中显示
    </GuardedButton>;
  const previewIncludesHidden=layerWorkspaceMode==='edit'&&authoredConfig?.layers.some(layer=>!layer.visible);
  return <>{canvasRename&&<CanvasRenameDialog renderId={canvasRename.selection[0]?.renderId} occurrences={canvasRename.occurrences} initial={canvasRename.initial} onCommit={commitCanvasRename} onCancel={()=>setCanvasRename(undefined)} onCommitted={focusTopicCanvas}
    pendingOutcome={historyOutcome?.session===draftSession} onRecover={async()=>{const result=await recoverHistoryOutcome(message=>{throw Error(message);});return result?.outcome;}}/>}
    {historyOutcome?.session===draftSession&&!topicDialogOpen&&!historyOutcome.writerId&&<div role="alert">{historyOutcome.message} <button type="button" disabled={livePending} onClick={()=>void recoverHistoryOutcome()}>重新读取项目</button></div>}
    {serviceUnavailable&&<div role="status">项目服务暂时不可用，当前输入仍然保留。</div>}
    {reviewId&&ws&&!historyOutcome&&<AgentReview key={reviewId} id={reviewId} service={projectService}
      blocked={!canRefreshSession||projectReadOnly||externalRevision||!!livePending||historyPending||editorDraftDirty||projectName.editing}
      finish={message=>{setReviewId(undefined);setNotice(message);}}
      accept={review=>submitEdit(ws,{
        commit:()=>projectService.commitReview(review),
        canCommit:()=>latestWorkspace.current===ws&&
        projectService.historyState()?.revision===review.expectedRevision
      })}/>}
    {externalRevision&&!historyOutcome&&<div role="status">当前会话有新修改。{canRefreshSession?'正在读取会话更新。':'请先处理当前输入，再读取会话更新。'}</div>}
    {pendingBannerItems.length>0&&<section role="status" aria-label="待处理输入"><p>有尚未生效的输入，请返回原位置后按回车或继续修改以应用。</p>
      {pendingBannerItems.map((item,index)=>{
        const id=typeof item.target.path[0]==='string'?item.target.path[0]:'',field=typeof item.target.path[1]==='string'?item.target.path[1]:'';
        const record=snapshot?.records.get(id),relation=snapshot?.relations.get(id),source=snapshot?.sources.get(id);
        const view=ws?.viewEditors.find(value=>value.view.id===id)?.view,viewLabel=typeof view?.label==='string'&&view.label?view.label:'未命名视图';
        const label=item.target.kind==='record'?getName(record,ws?.presentation):item.target.kind==='relation'?(relation&&panelData?.relationTypes.get(relation.typeId)?.label)||'未命名关系':item.target.kind==='source'?referenceText(source?.title)||'未命名来源':item.target.kind==='context'?ws?.contexts?.find(value=>value.context.id===id)?.context.label??'未命名专题':viewLabel;
        const fieldLabel=item.target.kind==='record'?panelData?.recordTypes.get(record?.typeId??'')?.fields.find(value=>value.id===field)?.label:item.target.kind==='relation'?panelData?.relationTypes.get(relation?.typeId??'')?.fields?.find(value=>value.id===field)?.label:item.target.kind==='source'?(field==='title'?'标题':'定位'):item.target.kind==='position'?`${getName(snapshot?.records.get(field),ws?.presentation)||'未命名对象'} · ${item.target.path.at(-1)==='x'?'横坐标':'纵坐标'}`:item.target.kind==='layer'?'图层名称':item.target.kind==='context'?'专题输入':item.target.kind==='context-pin'?`专题固定位置 · ${item.target.path.at(-1)==='x'?'横坐标':'纵坐标'}`:item.target.kind==='style'?'样式输入':item.target.kind==='batch-position'?'批量位移':'批量字段';
        let content=String(item.value??'');if(item.target.kind==='position')try{const raw=JSON.parse(content) as {x:string;y:string},axis=item.target.path.at(-1);if(axis==='x'||axis==='y')content=raw[axis];}catch{/* Retain the original input for inspection. */}
        if(item.target.kind==='context-pin')try{const {pin}=JSON.parse(content) as {pin:LiveContextPin};content=pin.axis==='x'?pin.rawX:pin.rawY;}catch{/* Preserve raw input. */}
        if(item.target.kind==='style')try{const value=JSON.parse(content) as {raw?:string;operation:LiveStyleOperation};content=value.raw??(value.operation.type==='view.style.clear'?'清除本范围样式':value.operation.type==='view.style.set'?JSON.stringify(value.operation.value):'样式规则');}catch{/* Preserve raw input. */}
        return <div key={item.sequence}><p>第 {index+1} 项：{label||'未命名对象'} · {fieldLabel||'未命名字段'} <button type="button" disabled={livePending} onClick={()=>showPendingEntity(item)}>查看输入</button>{' '}{liveInputs.canRetryScheduled(item)&&<button type="button" disabled={livePending||historyOutcome?.session===draftSession} onClick={()=>{if(liveInputs.retryScheduled(item)){trackResume();}}}>重试此输入</button>}{' '}{item.target.kind!=='context'&&<button type="button" disabled={livePending||liveInputs.uncertain(draftSession)?.sequence===item.sequence} onClick={()=>discardPendingEntity(item)}>放弃此输入</button>}</p><details><summary>查看保留内容</summary><pre>{content}</pre></details></div>;
      })}</section>}
    {historyPending&&<div role={historyError?'alert':'status'}>{historyError||'正在准备工作区操作历史…'}
    {historyError&&<><button onClick={()=>setHistoryRetry(value=>value+1)}>重试</button><button onClick={()=>void returnToWorkspaceStart()}>返回工作区首页</button></>}</div>}
  <div className="workspace workbench" data-comparing={singleReader&&!!partner&&!!previewReading||undefined} data-shelf={shelfOpen||undefined} data-hierarchy={hierarchyOpen&&hierarchy.panel.place==='docked'} data-details={detailsOpen&&panelPlace==='docked'} data-file-reader={previewReading?.fromFile||undefined} inert={historyPending||projectPreparing?true:undefined} onPointerDownCapture={event=>{if(pendingSearchEnter&&event.target instanceof Element&&!event.target.closest('.floating-search'))setPendingSearchEnter(undefined);
    if(event.target instanceof HTMLCanvasElement&&event.target.closest('.spatial-canvas-host')){event.target.tabIndex=0;event.target.focus({preventScroll:true});}}}
    onClick={event=>{
      if(event.detail>0&&event.target instanceof Element&&event.target.closest('.citation-evidence > summary')&&
        topicMode&&layerWorkspaceMode==='edit'&&canvasSelection.length===1&&!event.target.closest('dialog')){
        const canvas=topicCanvas.current?.querySelector('canvas');
        if(canvas){canvas.tabIndex=0;canvas.focus({preventScroll:true});}
      }
    }}
    onKeyDownCapture={event=>{
      const target=event.target as HTMLElement;
      if(event.defaultPrevented||event.nativeEvent.isComposing||event.keyCode===229||composingInput.current||event.repeat||event.altKey||event.shiftKey||
        target.isContentEditable||target.closest('button,a[href],summary,input,textarea,select,[role="button"],[contenteditable]:not([contenteditable="false"]),[role="dialog"]')||
        !target.closest('.spatial-canvas-host')||
        hasVisibleDialog()||
        projectReadOnly||projectPreparing||!topicMode||layerWorkspaceMode==='preview'||cutPanelOpen||
        layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||!!canvasCreateDraft||!!reveal)return;
      const key=canvasEditShortcut(event.nativeEvent);
      if(!key)return;
      const command=canvasEdits[key];
      if(!command||branchActivity.pending()||layerActivity.pending()||writingWorkspace.current)return;
      event.preventDefault();
      command();
    }} onCompositionStartCapture={()=>{composingInput.current=true;}} onCompositionEndCapture={()=>{composingInput.current=false;}}>
    {topicTools.prompt}
    {editors.windows.map(renderWriter)}
    {shelfOpen&&<EditorShelf windows={editors.shelf} visible={visibleDock} title={editorTitle}
      selection={canvasSelection.length>1?canvasSelection.length+' 个节点':selectedRelation?relationName(selectedRelation.id,pinned):selectedName}
      follow={editors.showSelection} reveal={item=>editors.reveal(item)}/>}
    {layoutDialog}
    <header className="bar" inert={relationChoiceBusy||!!participantReview||canvasTypeLocked?true:undefined}>
      <button type="button" className="workspace-home" aria-label="返回工作区首页"
        disabled={projectPreparing||!!canvasCreateDraft||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen} onClick={()=>requestNavigation('home')}>
        <img src={homeMark} width="20" height="20" alt=""/>首页
      </button>
      {historyInBar&&canReturn&&(!previewReadingPlan||readingHistory)&&<div className="record-history reading-return">
        {!previewReadingPlan&&<ReadingReturn destination={returnDestination} onTravel={returnToPreviousLayerVisit}/>}
        {readingHistory}
      </div>}
      <nav className="app-menus" aria-label={previewReading?'文件操作':'工作模式'}
        inert={relationChoiceBusy||!!participantReview||canvasTypeLocked?true:undefined}>
        <GuardedButton blockedBy={layerActivity} type="button"
          disabled={projectPreparing||!!canvasCreateDraft||!ws||livePending||layerHistoryDraft||stylePanelOpen||nodeStyleOpen||copyPanelOpen}
          ref={projectPanelAnchor} aria-label="项目文件" aria-expanded={projectPanelOpen} aria-controls="project-files"
          onClick={event=>fileKeys.toggle(event.detail===0)} onKeyDown={fileKeys.onKey}>{previewReading?'项目文件':'文件'}</GuardedButton>
        {!previewReading&&<>
          <EditMenu commands={canvasEdits} branch={branchActivity} layer={layerActivity}
            history={historyCommands} onHistory={shortcuts.history} focusCanvas={focusTopicCanvas}
            copies={topicTools.copyCount} selected={canvasSelection.length}
            pasteLabel={cutMark?'粘贴已剪切节点':topicTools.pasteLabel}
            layerCount={()=>currentLayerSelection().length} layerName={authoredConfig?.layers.find(layer=>layer.id===canvasLayerId)?.name}/>
          <ProjectMenus mode={mode} disabled={editMenuDisabled} resourceDisabled={resourceDisabled}
            reference={focusReference=>openLayerEditor({focusReference})}
            referenceDisabled={layerToolsDisabled||resourceDisabled||!authoringLayer}
            hasRecords={!!snapshot?.records.size} hasRelations={!!snapshot?.relations.size}
            firstNode={firstNodeForm} createRecord={()=>changeMode('record',false,{select:resetRecordForm})}
            searchRecords={empty?undefined:openKnowledgeSearch} typeTarget={typeTarget} editTypes={editTypes}
            createRelation={()=>changeMode('relation',false,{select:()=>{
              loadRelationDraft(undefined);setCanvasLinkCompletion(undefined);
            }})}
            relations={()=>({label:'语义关系',entries:relationReferences(),
              select:id=>changeMode('explore',false,{select:()=>openRelationLine(id)})})}
            manageSources={()=>changeMode('source')} manageContexts={()=>changeMode('context')}
            resources={()=>[
              {label:'来源',entries:fieldReferences['source-reference'],
                select:id=>changeMode('source',false,{select:()=>loadSource(id)})},
              {label:'专题',entries:(ws?.contexts??[]).map(item=>({id:item.context.id,label:item.context.label})),
                select:id=>changeMode('context',false,{select:()=>chooseContext(id)})},
            ]}/>
          <WorkbenchMenu name="视图">{()=><>
            {!authoredConfig&&<button type="button" disabled={editMenuDisabled} onClick={()=>changeMode('explore')}>探索</button>}
            <button type="button" disabled={!ws||projectPreparing||!spatialReady} onClick={fitView}>适配视图</button>
            {ws&&!projectReadOnly&&<GuardedButton blockedBy={layerActivity} type="button" aria-haspopup="dialog"
              disabled={projectPreparing||restoreWriting||historyDraftBlocked||Boolean(historyOutcome)||livePending||
                !!canvasCreateDraft||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||cutPanelOpen||!!cutMark||
                !!fusionSelection||!!reveal||canvasLinkMode||canvasMoveMode||canvasCreateMode}
              onClick={()=>changeMode('explore',false,()=>{setProjectPanelOpen(false);setManageViews(true);})}>管理视图</GuardedButton>}
            {authoredConfig&&<button type="button" disabled={exportDisabled} onClick={()=>exportCanvas('content')}>导出图片</button>}
            <button type="button" disabled={exportDisabled} onClick={()=>exportCanvas('viewport')}>导出当前画面 PNG</button>
          </>}</WorkbenchMenu>
          <WindowMenu panels={[hierarchy.panel,inspector.panel]} windows={editors.pinned}
            title={editorTitle} reveal={revealWindow} reset={resetPanels}
            pin={writer&&singleReader&&selectedRecord&&!writer.disabled&&!writer.pinned.has(selectedRecord.id)?
              {label:selectedName,open:()=>writer.open(selectedRecord,selectedName,true)}:undefined}/>
        </>}
      </nav>
      <nav className="global-actions" aria-label="项目操作"><span ref={setSaveHost}/>
        {!previewReading?.fromFile&&<><EditButton blockedBy={layerActivity} ref={shortcuts.undo} title="撤销（Ctrl / ⌘ + Z）" aria-keyshortcuts="Control+Z Meta+Z" key={draftSession+':undo'} onAction={()=>updateUndo('undo')} disabled={!historyCommands.undo}><span aria-hidden="true">↶ </span>撤销</EditButton><EditButton blockedBy={layerActivity} ref={shortcuts.redo} title="重做（Ctrl + Y / ⌘ + Shift + Z）" aria-keyshortcuts="Control+Y Control+Shift+Z Meta+Shift+Z" key={draftSession+':redo'} onAction={()=>updateUndo('redo')} disabled={!historyCommands.redo}><span aria-hidden="true">↷ </span>重做</EditButton>
          <LocalCheckpointMenu triggerHost={checkpointHost} key={workspaceCacheKey} service={projectService} initialCheckpoint={checkpointTarget.current?.sessionId===projectSessionId?checkpointTarget.current?.id:undefined}
            onInitialCheckpointConsumed={()=>{checkpointTarget.current=undefined;}} disabled={!!canvasCreateDraft||!ws||projectReadOnly||projectPreparing||editorDraftDirty||mode!=='explore'||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen}/>
        </>}
    </nav>
    <ProjectTitle editor={projectName} service={projectService} disabled={projectReadOnly||projectPreparing}
      showStatus={!!projectSessionId} unsaved={editors.windows.filter(item=>item.dirty).length}
      pending={!!(editorDraftDirty||livePending||layerHistoryDraft)}/>
    <nav className="bar-tools" aria-label={previewReading?'工作模式':'画布视图'} inert={relationChoiceBusy||!!participantReview||canvasTypeLocked?true:undefined}>
      {previewReading&&!empty&&<button type="button" className="reading-search" aria-label="搜索" title="搜索" aria-controls="structure-dock"
        disabled={projectPreparing} aria-expanded={hierarchyOpen&&dockTab==='search'} onClick={openKnowledgeSearch}>
        <svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
          <circle cx="7.5" cy="7.5" r="5.4"/><path d="m11.5 11.5 4.7 4.7"/>
        </svg>
      </button>}
      {previewReading&&<button className="hierarchy-switch" aria-pressed={hierarchyOpen} aria-controls="structure-dock" aria-expanded={hierarchyOpen}
        onClick={()=>showReadingDock('hierarchy',!hierarchyOpen)}>层级</button>}
      {previewReading&&<button type="button" className="reader-details" aria-expanded={detailsOpen} aria-controls="properties-dock"
        onClick={()=>{
          if(detailsOpen){inspection.reset();clearRelationSelection();}
          showReadingDock('details',!detailsOpen);
        }}>
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor">
          <rect x="1.5" y="2" width="13" height="12" rx="1.5"/><path d="M9.5 2v12"/>
        </svg>详情
      </button>}
      {import.meta.env.DEV&&<button type="button" aria-pressed={inspectOpen} disabled={!ws} onClick={()=>setInspectOpen(value=>!value)}>诊断模式</button>}
      {authoredConfig&&<button type="button" className="tool-group-start"
        aria-label={previewIncludesHidden?'预览':undefined} aria-description={previewIncludesHidden?'全部图层，包括编辑时隐藏的图层':undefined}
        aria-pressed={layerWorkspaceMode==='preview'} disabled={restoreWriting||projectPreparing||!!canvasCreateDraft||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||cutPanelOpen||!!reveal||savingRelation}
        onClick={()=>changeMode('explore',false,()=>setPreviewMode(layerWorkspaceMode!=='preview',undefined,
          previewReading?.fromFile?readingRelation??(readingSelectedDisplay?{node:readingSelectedDisplay}:undefined):undefined))}>{previewReading?.fromFile?'进入编辑':layerWorkspaceMode==='preview'?'返回编辑':previewIncludesHidden?'预览全部图层':'预览'}</button>}

      {previewReading&&authoredConfig&&<button type="button" title="导出画布 PNG" disabled={exportDisabled}
        onClick={()=>exportCanvas('content')}>导出图片</button>}
      {cutMark&&layerWorkspaceMode==='edit'&&<><GuardedButton blockedBy={branchActivity} type="button" disabled={projectReadOnly||projectPreparing||cutPanelOpen} onClick={openCutPaste}>粘贴已剪切节点</GuardedButton>
        <GuardedButton blockedBy={branchActivity} type="button" disabled={cutPanelOpen} onClick={()=>{try{projectService.cancelCut();setCutMark(undefined);setNotice('已取消剪切。');}catch(error){setNotice(String(error));}}}>取消剪切</GuardedButton></>}
      {availableViews.length>1&&<label className="view-picker">{previewReading?'切换读法':''}
        <select aria-label="当前视图" title={selectedViewIndex<0?undefined:viewTitle(availableViews[selectedViewIndex]!,selectedViewIndex)}
          value={selectedViewId} disabled={projectReadOnly&&!previewReading||projectPreparing||!!canvasCreateDraft||layerEditorOpen||copyPanelOpen||!!reveal} onChange={event=>{setProjectPanelOpen(false);changeWorkspaceView(event.target.value);}}>
          {availableViews.map((view,index)=>{
            const editOnly=previewReading&&!readerViews.some(item=>item.id===view.id);
            const label=viewTitle(view,index);
            return <option key={view.id} value={view.id} disabled={!!editOnly}>{editOnly?label+'（仅编辑）':label}</option>;
          })}
        </select>
      </label>}
    </nav></header>
    {sharing&&ws&&snapshot&&authoredConfig&&sharing.session===draftSession&&<ShareDialog
      name={typeof ws.view.label==='string'&&ws.view.label||projectFile?.name||'关系图'}
      input={{viewId:ws.view.id,config:authoredConfig,graph:snapshot,relationTypes,recordName:id=>getName(snapshot.records.get(id),ws.presentation)}}
      stale={sharing.revision!==revision||sharing.viewId!==ws.view.id||externalRevision||!!livePending}
      close={()=>setSharing(undefined)}/>}
    {manageViews&&ws&&<ViewManager key={viewScopeId} views={availableViews} current={ws.view}
      emptyStart={ws.implicitView&&!readExchange(ws.exchangeState).records.length} onApply={applyViewOperation} onClose={()=>setManageViews(false)}/>}
    {(restoreWriting||queuedRestoreChoice?.session===draftSession)&&<div className="toast" role="status">
      {notice&&<span>{notice} </span>}
      {restoreWriting&&<>正在完成专题恢复，暂不能切换项目、保存或打开画布工具。 </>}
      {queuedRestoreChoice?.session===draftSession&&(restoreWriting||queuedRestoreChoice.ready?`完成后切换${queuedRestoreChoice.kind==='view'?'视图':queuedRestoreChoice.kind==='context'?'专题':'工作模式'}。`:<>专题恢复未完成，已保留{queuedRestoreChoice.kind==='view'?'视图':queuedRestoreChoice.kind==='context'?'专题':'工作模式'}选择。 <button type="button" onClick={()=>setQueuedRestoreChoice(value=>value&&({...value,ready:true}))}>继续切换{queuedRestoreChoice.kind==='view'?'视图':queuedRestoreChoice.kind==='context'?'专题':'工作模式'}</button> <button type="button" onClick={()=>setQueuedRestoreChoice(undefined)}>取消切换</button></>)}
    </div>}
    {<div id="project-files" className="project-file-panel" ref={projectPanelRef} hidden={!projectPanelOpen} onKeyDown={fileKeys.onKey}>
      <header className="popup-head"><strong>项目文件</strong><button type="button" className="popup-close" aria-label="关闭项目文件" onClick={()=>setProjectPanelOpen(false)}>×</button></header>
      {projectPreparing&&<p role="status">正在保存当前工作区并准备项目…</p>}
      <ProjectFileControls blockedBy={layerActivity} open={projectPanelOpen} service={projectService} onRefreshSession={refreshProjectFromService}
        onHome={()=>{setProjectPanelOpen(false);requestNavigation('home');}}
        refreshDisabled={editors.dirty||writingWorkspace.current||historyDraftBlocked||recoveredLiveDraft||hasBatchPositionDraft||fusionDraftDirty} saveRef={shortcuts.save} saveHost={saveHost} onShowFiles={()=>setProjectPanelOpen(true)}
        onFileChange={refreshFileState} shouldWarnBeforeUnload={()=>!allowNavigation.current} disabled={!!historyOutcome||restoreWriting||projectPreparing||projectName.editing||!!canvasCreateDraft||livePending||layerHistoryDraft||stylePanelOpen||nodeStyleOpen||copyPanelOpen}/>
      {authoredConfig&&ws&&<button type="button" disabled={exportDisabled||!!historyOutcome||historyDraftBlocked||editorDraftDirty||!!livePending||externalRevision}
        onClick={()=>{setProjectPanelOpen(false);setSharing({session:draftSession,revision,viewId:ws.view.id});}}>分享交互图</button>}
      {previewReading&&<button type="button" disabled={exportDisabled} onClick={()=>exportCanvas('viewport')}>导出画布 PNG</button>}
      {!previewReading?.fromFile&&<div className="project-file-actions">
        <button type="button" disabled={projectPreparing||!!canvasCreateDraft}
          onClick={()=>{setProjectPanelOpen(false);requestNavigation('new');}}>新建工作区</button>
        <span className="file-checkpoints" ref={setCheckpointHost}/>
      </div>}
      <details className="more-files"><summary>其他文件操作</summary>
      {<><button disabled={!!canvasCreateDraft||!ws||projectPreparing||!!reveal||mode!=='explore'||layerEditorOpen||stylePanelOpen||nodeStyleOpen} onClick={()=>chooseImport(true)}>导入到新工作区</button><input className="sr-only" ref={fileInput} type="file" accept=".json,.zip" onChange={selectImportFile}/></>}
      </details>
      {editorDraftDirty&&mode==='explore'&&<button type="button" onClick={discardEditorDraft}>放弃编辑草稿</button>}
    </div>}
    {projectReadOnly&&<p className="project-readonly-state" role="status">只读项目：来源或命名快照尚未验证。</p>}
    {projectReadOnly&&readonlyCheckpointNotice===projectSessionId&&<section className="checkpoint-readonly-notice" role="alert">
      <p>当前项目包含尚未验证的资源，无法核对或预览所请求的快照。</p>
      <button type="button" onClick={()=>setReadonlyCheckpointNotice(undefined)}>返回会话</button>
    </section>}
    {pendingImportFile&&<section className="project-file-confirm" role="dialog" aria-label="导入工作区副本">
      <p>导入「{pendingImportFile.name}」会创建独立项目，原文件不会修改。</p>
      <button type="button" onClick={()=>void importFile()}>导入副本</button>
      <button type="button" onClick={()=>setPendingImportFile(undefined)}>取消</button>
    </section>}
    {pendingNavigation&&<ProjectExitDialog destination={pendingNavigation} project={projectFile} copy={requestedCopy}
      unresolved={!!historyOutcome} draft={editors.dirty||editorDraftDirty||recoveredLiveDraft||positionHistoryDraft||contextHistoryDraft||hasBatchPositionDraft||fusionDraftDirty}
      onConfirm={continueNavigation} onCancel={()=>setPendingNavigation(undefined)}/>}
    {pendingDraftAction&&<section className="project-file-confirm" role="dialog" aria-label="未应用的编辑" onKeyDown={event=>{if(event.key==='Escape')setPendingDraftAction(undefined);}}>
      <p>当前编辑有尚未应用的内容。继续切换会放弃这些内容。</p>
      <button type="button" onClick={()=>{const {action}=pendingDraftAction;setPendingDraftAction(undefined);action();}}>{pendingDraftAction.intent==='close'?'放弃并关闭':'放弃并切换'}</button>
      <button ref={continueDraft} type="button" onClick={()=>setPendingDraftAction(undefined)}>继续编辑</button>
    </section>}
    {canvasTypeChoice&&<RelationChoiceDialog title="选择连线关系类型">
      <h2>选择连线关系类型</h2>
      <p>请选择本项目以后连线使用的关系类型，或创建通用关系。</p>
      <div inert={canvasTypeBusy||!!canvasTypeChoice.outcome?true:undefined}>
        {relationTypeOptions.map(type=><label key={type.id} className="field"><input type="radio" name="canvas-link-type"
          checked={canvasTypeChoice.selection?.kind==='type'&&canvasTypeChoice.selection.id===type.id}
          onChange={()=>setCanvasTypeChoice({...canvasTypeChoice,selection:{kind:'type',id:type.id},error:undefined})}/>{type.label}</label>)}
        <label className="field"><input type="radio" name="canvas-link-type" checked={canvasTypeChoice.selection?.kind==='new'}
          onChange={()=>setCanvasTypeChoice({...canvasTypeChoice,selection:{kind:'new'},error:undefined})}/>创建通用关系</label>
      </div>
      {canvasTypeChoice.error&&<p role="alert">{canvasTypeChoice.error}</p>}
      <footer><button type="button" disabled={canvasTypeBusy||!!canvasTypeChoice.outcome||!canvasTypeChoice.selection} onClick={()=>{if(canvasTypeChoice.selection)void runCanvasTyped(canvasTypeChoice.pending,canvasTypeChoice.selection);}}>继续</button>{' '}
      <button type="button" disabled={canvasTypeBusy} onClick={()=>{setCanvasTypeChoice(undefined);setCanvasLinkReveal(undefined);}}>取消</button>{' '}
      <button type="button" disabled={canvasTypeBusy||!!canvasTypeChoice.outcome} onClick={()=>resetCanvasLink(true)}>退出连线</button></footer>
    </RelationChoiceDialog>}
    {semanticDraft&&snapshot&&<SemanticEditor layers={relationLocations(semanticDraft.relation.id)} draft={semanticDraft} types={relationTypes} snapshot={snapshot}
      name={id=>referenceRecordNames.get(id)??'未命名节点'} parseFields={applyFieldDraft}
      fieldInput={(field,value,onChange)=><FieldInput idPrefix="semantic-" field={field} references={referencesFor(field)} value={value} onChange={onChange}/>}
      previous={semanticDraft.direct?candidateMeanings(semanticDraft.relation):undefined}
      onCancel={cancelSemantic} onSave={saveSemantic}/>}
    {relationChoice&&!semanticDraft&&<RelationChoiceDialog title="选择关系">
      <h2>选择关系</h2>
      <div inert={relationChoiceBusy||!!relationChoice.outcome?true:undefined}>
      {relationChoice.candidates.map(candidate=>{
        const type=relationTypes.find(t=>t.id===candidate.typeId),count=candidate.mailuoSemantics?.items.length??1;
        const name=relationName(candidate.id);
        const layers=relationLocations(candidate.id).map(item=>item.name);
        return <div className="semantic-candidate" key={candidate.id}>
          <label><input type="radio" name="relation-reference" checked={relationChoice.selected===candidate.id} onChange={()=>setRelationChoice({...relationChoice,selected:candidate.id,
            bindings:relationChoice.form?referenceBindingsFor(relationChoice.form.draft.roles,relationDisplayChoices,candidate.roles):{},error:undefined})}/>
            {count>1?`${count} 条判断`:[...new Set([name,type?.label].filter(Boolean))].join(' · ')}</label>
          {candidateMeanings(candidate,false)}
          {!!layers.length&&<p>已有图层：{layers.join('、')}</p>}
          {relationChoice.selected===candidate.id&&!relationChoice.canvas&&referenceBindings.map(({role,participantId:id,key,matches})=>{
            return matches.length>1?<label className="field" key={key}>{roleLabel(role,type?.roles[role]?.label)}「{referenceRecordNames.get(id)??'未命名节点'}」的显示位置
              <select value={relationChoice.bindings[key]??''} onChange={event=>setRelationChoice({...relationChoice,bindings:{...relationChoice.bindings,[key]:event.target.value}})}>
                <option value="">请选择</option>{matches.map((node,position)=><option key={node.id} value={node.id}>第 {position+1} 处{node.position?`（${node.position.x}, ${node.position.y}）`:''}</option>)}
              </select></label>:matches.length===0?<p key={key}>{roleLabel(role,type?.roles[role]?.label)}「{referenceRecordNames.get(id)??'未命名节点'}」不在目标图层，请先添加显示。</p>:null;
          })}
        </div>;
      })}
      </div>
      {choiceTarget&&<p className="semantic-target">{layerName(relationChoice.layerId)} · {alreadyShown?'已引用':'未引用'}</p>}
      {!!referenceUnready.length&&<p role="status">请先处理以下角色：{referenceUnready.map(({role,participantId:id})=>`${roleLabel(role,relationTypes.find(item=>item.id===referenceCandidate?.typeId)?.roles[role]?.label)} · ${referenceRecordNames.get(id)??'未命名节点'}`).join('、')}。</p>}
      {relationChoice.error&&<p role="alert">{relationChoice.error}</p>}
      <footer><EditButton type="button" disabled={relationChoiceBusy||!!relationChoice.outcome||!relationChoice.selected||alreadyShown||!!referenceUnready.length} onAction={()=>acceptRelationChoice('reference')}>引用已有关系</EditButton>{' '}
      {directChoices.length?<button type="button" className="primary" disabled={relationChoiceBusy||!!relationChoice.outcome||!choiceTarget}
        onClick={()=>choiceTarget&&editCandidate(relationChoice,choiceTarget)}>再加一种关系</button>:<EditButton type="button" disabled={relationChoiceBusy||!!relationChoice.outcome} onAction={()=>acceptRelationChoice('new')}>新建独立关系</EditButton>}{' '}
      <button type="button" disabled={relationChoiceBusy} onClick={()=>{invalidateRelationChoice();if(relationChoice.canvas)setCanvasLinkReveal(undefined);}}>取消</button></footer>
    </RelationChoiceDialog>}
    {participantReview&&<RelationChoiceDialog title="关系参与者影响">
      <h2>关系参与者影响</h2><p>关系内容会在各处同步。请确认每处显示的变化。</p>
      {participantReview.plan.impacts.map(impact=>{
        const role=roleLabel(impact.role,relationDraftType?.roles[impact.role]?.label),person=referenceRecordNames.get(impact.participantId)??impact.participantId;
        return <div key={impact.key}><p>{impact.viewName} · {impact.layerName} · {role} · {person}</p>
          {impact.kind==='remove'?<p>移除该处的分支及其专属样式和附加内容。</p>:<label className="field">选择显示位置
            <select disabled={participantReview.saving} aria-label={`${impact.layerName} · ${role} · ${person}`} value={participantReview.choices[impact.key]??''}
              onChange={event=>setParticipantReview({...participantReview,choices:{...participantReview.choices,[impact.key]:event.target.value},error:undefined})}>
              <option value="">请选择</option><option value="__hide__">此处暂不显示</option>
              {impact.targets.map((target,index)=><option key={target.nodeDisplayId} value={target.nodeDisplayId}>
                {referenceRecordNames.get(target.participantId)??target.participantId} · 第 {index+1} 处{target.position?`（${target.position.x}, ${target.position.y}）`:''}
              </option>)}
            </select><span>选择此处暂不显示时，将移除该分支及其专属样式和附加内容。</span></label>}</div>;
      })}
      {participantReview.error&&<p role="alert">{participantReview.error}</p>}
      <footer>
        <button type="button" disabled={participantReview.saving} onClick={()=>setParticipantReview(undefined)}>取消</button>
        <EditButton type="button" className="primary" disabled={participantReview.plan.impacts.some(i=>i.kind==='choice'&&!participantReview.choices[i.key])}
          onAction={confirmParticipantEdit}>确认修改</EditButton>
      </footer>
    </RelationChoiceDialog>}
    <aside {...hierarchy.props} id="structure-dock" className="structure-dock" data-tab={dockTab} aria-label="层级面板" hidden={!hierarchyOpen} inert={projectPreparing||relationChoiceBusy||!!participantReview||canvasTypeLocked?true:undefined}>
      {hierarchy.handle}
      <div className="dock-title">{hierarchy.panel.place!=='floating'&&<strong>层级</strong>}
        {layerWorkspaceMode==='edit'&&<><button type="button" disabled={layerToolsDisabled} onClick={()=>openLayerEditor({focusName:true})}>新建图层</button>
        {(!empty||!!authoredConfig?.layers.length)&&<button type="button" disabled={layerToolsDisabled} onClick={()=>openLayerEditor()}>编辑图层</button>}</>}
      </div>
      <div className="dock-tabs" role="tablist" aria-label="层级面板视图">
        {([['layers','图层'],['search','搜索'],['topics','专题']] as const).map(([id,label])=><button key={id} type="button" role="tab" aria-selected={dockTab===id} onClick={()=>setDockTab(id)}>{label}</button>)}
      </div>
      {!empty&&<div className="floating-search" inert={projectPreparing||relationChoiceBusy||!!participantReview?true:undefined}>
        <input ref={knowledgeSearch} aria-label={filterRelations?'按名称查找可见关系':'搜索知识对象'}
          type={filterRelations?'search':'text'} value={search}
          placeholder={filterRelations?'关系、参与者或图层':'查找记录或关系'}
          onClick={()=>{rememberLookupOrigin();if(search.trim())setDockTab('search');}}
          onBlur={()=>setPendingSearchEnter(undefined)}
          onChange={event=>{
            rememberLookupOrigin();setPendingSearchEnter(undefined);setSearch(event.target.value);
            if(event.target.value.trim())setDockTab('search');
          }}
          onKeyDown={event=>{
            if(!isSubmitEnter(event,composingInput.current))return;
            event.preventDefault();
            if(!search.trim())return;
            if(filterRelations||!searchMatches.length){
              if(relationResults.length===1)openFinderRelation(relationResults[0]!,event.currentTarget);
            }else if(searchMatches.length===1){
              const record=searchMatches[0]!,targets=otherMatches.get(record.id);
              if(targets){
                if(targets.length===1)readSearchTarget(targets[0]!);
                else setNotice('请选择搜索结果中的具体显示。');
                return;
              }
              const status=searchVisibility(record);
              if(livePending||status.label==='画布状态尚未就绪')queueSearchResult(record.id,true);
              else if(status.locatable!==false)chooseSearchResult(record);
            }
          }}/>
        {finderActive&&<button type="button" className="visible-relation-toggle" aria-pressed={filterRelations}
          aria-label={filterRelations?'关闭可见关系查找':'查找可见关系'} onClick={()=>{
            setPendingSearchEnter(undefined);setRelationsOnly(!filterRelations);knowledgeSearch.current?.focus();
          }}>{filterRelations?'只看可见关系 ×':'查找可见关系'}</button>}


        <div inert={spatialProjectionPending?true:undefined}>
          {canvasMoveMode&&<span className="zoom-chip" role="status">拖动节点移动，拖动画布平移</span>}
          {canvasSelection.length>1&&<span className="zoom-chip" role="status">已选择 {canvasSelection.length} 个节点</span>}
        </div>
        {(search.trim()||filterRelations)&&dockTab==='search'&&<div key={search} className="search-results" tabIndex={0}>
        {!filterRelations&&(searchMatches.length>0||!relationResults.length)&&<div role="region" aria-label="搜索结果">
        <div className="search-results-summary" role="status">{searchMatches.length?`共 ${searchMatches.length} 条记录`:'没有匹配的对象'}</div>
        {!!(undisplayedMatches.length||otherMatches.size)&&!!displayMatches.length&&<h3 className="search-section-title">当前视图中的记录 · {displayMatches.length}</h3>}
        {displayMatches.map(r=>{
          const name=referenceRecordNames.get(r.id)??'未命名记录',descriptionId=`search-visibility-${encodeURIComponent(r.id)}`;
          const match=searchMatchDetail(r,name);
          const displays=searchIndex?.byRecord.get(r.id)??[];
          if(!displays.length||!authoredCanvas.scene){
            const visibility=searchVisibility(r);
            return <button key={r.id} aria-label={name} aria-describedby={descriptionId}
              disabled={visibility.locatable===false&&visibility.label!=='画布状态尚未就绪'} onClick={()=>queueSearchResult(r.id)}>
              <span>{name}</span><small id={descriptionId}>{[visibility.label,match].filter(Boolean).join(' · ')}</small>
            </button>;
          }
          const grouped=displays.length>1;
          const hits=searchDisplayHits.get(r.id);
          return <SearchRecordGroup key={r.id} name={name} count={displays.length} match={match}>
            {displays.map(({node:display,id:renderId,heading,ordinal:index})=>{
              const layer=searchIndex?.layers.get(display.layerId);
              const location=layer?.name??'图层',ordinal=index?`第 ${index} 处`:undefined;
              const parent=display.mailuoParentDisplayId&&searchIndex?.byId.get(display.mailuoParentDisplayId);
              const branch=parent&&referenceRecordNames.get(parent.entityId);
              const temporary=temporaryLayers.has(display.layerId)&&searchSceneIds?.has(renderId);
              const hidden=!!layer&&!layer.visible&&!temporary;
              const folded=!!foldedDisplays?.has(display.id)&&!searchSceneIds?.has(renderId);
              const state=hidden?'已隐藏':folded?'已折叠':temporary?temporaryLabel:undefined;
              const position=display.position?`（${display.position.x}, ${display.position.y}）`:'';
              const label=(!grouped&&layer?.visible?name:`${name} · ${location}${ordinal?' · '+ordinal:''}${position}${state?' · '+state:''}`)+
                (heading?' · '+heading:'');
              const checked=selectedCanvasRenderIds.has(renderId);
              const available=!!layer&&!canvasTargetChecking&&canLocateDisplay(layer.visible,renderId,display.id);
              const title=heading||(grouped?location:name),hit=hits?.get(renderId);
              const reveal=available&&(hidden||folded);
              const detail=[hit&&hit!==title?hit:null,!grouped&&heading?name:null,title!==location?location:null,
                branch,ordinal,!reveal&&state,!grouped&&match].filter(Boolean).join(' · ');
              return <div className="search-result-display" key={display.id}>
                <button type="button" aria-label={label} aria-description={reveal?'临时查看':undefined} title={label} aria-pressed={checked}
                  aria-current={checked&&renderId===selectedNodeRenderId?'true':undefined} disabled={!available} onClick={()=>chooseSearchDisplay(r,display.id,false)}>
                  <span>{title}</span>
                  {(detail||reveal)&&<small>{detail}{reveal&&<span className="search-result-reveal">
                    {detail&&' · '}临时查看 <span aria-hidden="true">›</span>
                  </span>}</small>}
                </button>
                <label><input type="checkbox" aria-label={`多选 ${label}`} disabled={!available} checked={checked} onChange={()=>chooseSearchDisplay(r,display.id,true)}/></label>
              </div>;
            })}</SearchRecordGroup>;
        })}
        {!!otherMatches.size&&<>
          <h3 className="search-section-title">其他读法 · {otherMatches.size}</h3>
          {[...otherMatches].map(([id,targets])=>{
            const name=referenceRecordNames.get(id)??'未命名记录',record=snapshot?.records.get(id);
            return record&&<OtherReadingResult key={id} name={name} targets={targets} hits={searchDisplayHits.get(id)}
              match={searchMatchDetail(record,name)} onChoose={readSearchTarget}
              disabled={!canTravelLayer('reading-selection')||!spatialReady||spatialProjectionPending}/>;
          })}
        </>}
        {!!undisplayedMatches.length&&<>
          <h3 className="search-section-title">项目记录 · 本图未显示 {undisplayedMatches.length}</h3>
          {undisplayedMatches.map(r=>{
            const name=referenceRecordNames.get(r.id)??'未命名记录',descriptionId=`search-visibility-${encodeURIComponent(r.id)}`;
            const match=searchMatchDetail(r,name);
            return <div key={r.id} className="search-result-unplaced">
              <button type="button" aria-label={name} aria-describedby={descriptionId} disabled>
                <span id={descriptionId+'-name'}>{name}</span>{match&&<small>{match}</small>}
                <small id={descriptionId}>当前视图没有此对象的显示，无法定位。</small>
              </button>
              {!previewReading&&!projectReadOnly&&!!authoredConfig?.layers.length&&
                <button type="button" aria-describedby={descriptionId+'-name'} disabled={layerToolsDisabled||!!pendingDraftAction}
                  onClick={()=>openLayerEditor({recordId:r.id})}>在图层中引用</button>}
            </div>;
          })}
        </>}
        </div>}
        {(filterRelations||!!relationResults.length)&&!spatialProjectionPending&&
          <VisibleRelationFinder matches={relationResults} query={search} onChoose={openFinderRelation}/>}
        </div>}
        <div inert={spatialProjectionPending?true:undefined}>
        {!previewReading&&layerNavigationAllowed&&canTravelLayer()&&!(selectedRecord&&!layerEditorOpen&&!copyPanelOpen&&!selectedRelation&&!relationLineChoices.length&&!reveal)&&!!(routes.length||showLayerReturn)&&<div className="authored-route-actions" aria-label="图层导航" role="group">
          {routeOptions.map(({id,node,direction,label})=><button type="button" key={id} className="zoom-chip"
            onClick={()=>followLayerRoute(node,direction)}>
            {label}
          </button>)}
          {showLayerReturn&&<button type="button" className="zoom-chip" onClick={returnToPreviousLayerVisit}>返回上一步</button>}
        </div>}
        </div>
      </div>}
      <div className="dock-topics" role="region" aria-label="研究专题">
        {entryContexts.map(item=><button className="zoom-chip" key={item.context.id} disabled={!spatialReady||!anchorDisplayResolved}
        onClick={()=>openContextFromAnchor(item.context.id)}>进入专题：{item.context.label}{entryContexts.filter(candidate=>candidate.context.label===item.context.label).length>1?` · ${item.context.id}`:''}</button>)}
        {!!entryContexts.length&&!anchorDisplayResolved&&<span className="help">请先在画布中选择要进入的具体显示。</span>}
        {!entryContexts.length&&!semanticConfig?.detailBundles?.length&&<span className="help">此视图还没有可进入的专题。</span>}
        {!!semanticConfig?.detailBundles?.length&&<select className="corpus-topics" aria-label="选择研究专题" value={selected.startsWith('group:')?selected:''} onChange={e=>{if(e.target.value)selectRecordId(e.target.value);}}>
          <option value="">选择研究专题</option>
          {semanticConfig.detailBundles.map(bundle=><option key={bundle.id} value={'group:'+bundle.id}>{bundle.label}</option>)}
        </select>}
      </div>
      {authoredConfig&&<div className="authoring-layer-dock" role="group" aria-label="当前视图图层">
        <AuthoringLayerList blockedBy={layerActivity} key={viewScopeId} layers={authoredConfig.layers} currentLayerId={authoringLayer?.id??null}
          docked contents={layerContents} selectedNodeDisplayIds={new Set(canvasSelection.flatMap(item=>item.nodeDisplayId?[item.nodeDisplayId]:[]))}
          selectedRelationDisplayId={activeLine?.displayId??selectedWholeDisplay?.id}
          onNode={(id,additive,center)=>{
            const node=authoredConfig.nodeDisplays.find(item=>item.id===id);
            if(node&&ws){
              const renderId=nodeDisplayRenderId(ws.view.id,node.id);
              if(previewReading&&observation==='compare'){compareWith(node.entityId,renderId);return;}
              inspection.reset();
              if(!previewReading)focusLayerForTarget(node.layerId);
              selectCanvasRecord(node.entityId,renderId,additive,{pick:center?'center':'select'});
            }
          }}
          onRelation={openDirectoryRelation} selectionCounts={layerSelectionCounts}
          disabled={previewReading?!canTravelLayer('reading-selection')||spatialProjectionPending||!spatialReady:
            projectReadOnly||projectPreparing||!!canvasCreateDraft||(mode!=='explore'&&mode!=='record'&&mode!=='position')||stylePanelOpen||nodeStyleOpen||copyPanelOpen||!!reveal||savingRelation}
          lockSelection={layerEditorOpen}
          draftPending={editorDraftDirty||positionHistoryDraft}
          onSelect={selectAuthoringLayer} onReadLayer={readLayer} onToggleVisibility={setLayerVisibility}
          revealedLayerId={revealedEditingLayer??null}
          focusedDisplayIdsByLayer={scopedDisplays}
          temporaryLayers={temporaryLayers} preview={layerWorkspaceMode==='preview'} onExitTemporary={canExitTemporary?exitTemporaryLayer:undefined}
          onEditLayer={id=>{if(!layerToolsDisabled)openLayerEditor({layerId:id});}}
          onCreateRecord={createRecordOnLayer} createRecordDisabled={layerToolsDisabled||!!pendingDraftAction}
          onReorderLayer={(id,index)=>void reorderAuthoringLayer(id,index)}/>
      </div>}
      {!authoredConfig&&!empty&&<p className="dock-hint">当前视图还没有图层。</p>}
      {hierarchy.grip}
    </aside>
    <main ref={topicCanvas} className="canvas-frame" inert={projectPreparing||relationChoiceBusy||!!participantReview||canvasTypeLocked||spatialProjectionPending?true:undefined} data-projection-pending={spatialProjectionPending?'true':undefined} data-editor-open={mode!=='explore'||layerEditorOpen||stylePanelOpen||nodeStyleOpen} data-picking-relation-role={pickingRelationRole?activeRelationRole:undefined}
      data-creating-node={canvasCreateMode?'true':undefined} data-placing-node={placement?'true':undefined}>
      <div className="canvas-toolbar">
        {authoredConfig&&<div className="canvas-tool-capsule" data-preview={layerWorkspaceMode==='preview'} role="group" aria-label="画布工具">
{layerWorkspaceMode!=='preview'&&<div className="canvas-mode-tools" role="group" aria-label="画布模式">
        <button type="button" aria-pressed={mode==='explore'&&!canvasMoveMode&&!canvasLinkMode&&!canvasCreateMode}
          disabled={!ws||canvasCommitPending||projectPreparing||!!canvasCreateDraft||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||!!reveal}
          onClick={()=>changeMode('explore')}>选择</button>
        <button type="button" aria-pressed={canvasMoveMode} disabled={canvasCommitPending||restoreWriting||projectReadOnly||projectPreparing||!!canvasCreateDraft||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||!!reveal}
          onClick={()=>{if(!canvasMoveMode)changeMode('explore',false,()=>selectTool('move'));}}>移动</button>
        <button type="button" aria-pressed={canvasLinkMode} disabled={canvasCommitPending||restoreWriting||projectReadOnly||projectPreparing||!!canvasCreateDraft||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||!!reveal}
          title={pickedOrigin?'从「'+(referenceRecordNames.get(pickedOrigin.recordId)??'未命名节点')+'」连线':undefined}
          onClick={startCanvasLink}>连线{canvasLinkMode&&<span className="canvas-link-step">{canvasLinkStart?' → 选终点':' · 选起点'}</span>}</button>
      </div>}
{!previewReadingPlan&&authoredConfig.layers.length>1&&<button type="button" title="全图预览"
          disabled={restoreWriting||projectPreparing||!!canvasCreateDraft||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||cutPanelOpen||!!reveal||savingRelation}
          onClick={()=>changeMode('explore',false,()=>setPreviewMode(true,'all'))}>全图</button>}
        {previewReadingPlan&&<div className="canvas-mode-tools" role="group" aria-label="阅读范围">
          {hasReadingStack(authoredConfig)&&<ReadingAngles scope={previewReadingPlan.scope} onChange={chooseReadingScope}/>}
          <button type="button" aria-pressed={previewReadingPlan.scope==='space'} title="按作者位置阅读" onClick={()=>chooseReadingScope('space')}>空间</button>
          <ReadingRange scope={previewReadingPlan.scope} total={authoredConfig.nodeDisplays.length} onChange={chooseReadingScope}/>
        </div>}
<button type="button" className="fit-view" disabled={!ws||projectPreparing||!spatialReady}
          onMouseDown={event=>{
            // Keep canvas focus for a pointer-only view command. Tab and Enter
            // must continue to work normally when navigating the toolbar.
            if(event.button===0&&document.activeElement instanceof HTMLCanvasElement&&
              topicCanvas.current?.contains(document.activeElement))event.preventDefault();
          }} onClick={fitView}>适配视图</button>
{previewReadingPlan&&!layeredSteps&&canReturn&&<div className="canvas-mode-tools reading-steps">
  <ReadingReturn onCanvas destination={returnDestination} onTravel={returnToPreviousLayerVisit}/>
</div>}
{layeredSteps&&<div className="canvas-mode-tools reading-steps" role="group" aria-label="逐层阅读">
  <ReadingStep direction="exit" destination={returnDestination} disabled={!canReturn}
    sharedTarget={!!returnDestination?.renderId&&returnDestination.renderId===nextDestination?.renderId}
    onHighlight={inspection.highlight} onTravel={returnToPreviousLayerVisit}/>
  <ReadingStep direction="enter" destination={nextDestination}
    disabled={!nextNode||!previewTools||!layerNavigationAllowed} onHighlight={inspection.highlight}
    onTravel={()=>nextNode&&followLayerRoute(nextNode,'enter')}/>
</div>}
{layerWorkspaceMode!=='preview'&&<button type="button" aria-label="画布建点" aria-description={autoCanvasCreation===undefined?undefined:autoCanvasCreation?'自动排布，点击空白处添加节点':'手动排布，点击空白处确定位置'} aria-pressed={canvasCreateMode} disabled={!ws||restoreWriting||projectReadOnly||projectPreparing||layerEditorOpen||stylePanelOpen||nodeStyleOpen||copyPanelOpen||!!reveal||!!canvasCreateDraft}
        onClick={()=>{
          if(canvasCreateMode){exitCanvasCreation();return;}
          const current=latestWorkspace.current;
          try{if(!current)throw Error('工作区尚未准备好。');canvasCreationTarget(current);changeMode('explore',false,()=>{selectTool('create');setNotice('');});}
          catch(error){setNotice(error instanceof Error?error.message:String(error));}
        }}>{autoCanvasCreation?'添加节点 · 自动排布':'画布建点'}</button>}
        </div>}
        {canvasCreateMode&&!canvasCreateDraft&&<button type="button" className="canvas-create-hint" aria-label="退出建点"
          aria-describedby={autoCanvasCreation?'creation-layout':undefined} aria-keyshortcuts="Escape" onClick={exitCanvasCreation}>
          {autoCanvasCreation&&<><span id="creation-layout">点击空白处添加节点，位置自动排布</span> · </>}退出建点 <kbd aria-hidden="true">Esc</kbd>
        </button>}
        {activeRelationRole!==null&&relationRolePick&&<div className="canvas-role-pick">
          <span role="status" aria-atomic="true">
            {roleAction(relRoles[activeRelationRole]?.length??0,relationRolePick.max)}{roleLabel(activeRelationRole,relationRolePick.label)}
          </span>
          <button type="button" aria-label="退出画布点选" aria-keyshortcuts="Escape"
            onClick={()=>setActiveRelationRole(null)}>退出点选 <kbd>Esc</kbd></button>
        </div>}
      </div>
      {reveal&&<div className="canvas-reveal-banner" role="status"><span>临时定位：{getName(snapshot?.records.get(reveal.recordId),ws?.presentation)}</span><button type="button" onClick={endReveal}>返回原视图</button><button type="button" className="popup-close" aria-label="关闭临时定位提示" onClick={endReveal}>×</button></div>}
      {ws&&projection?<SpatialWorkspace key={workspaceCacheKey} dormant={empty&&!canvasCreateMode} projectionPending={spatialProjectionPending}
        preparingFirstRecord={empty&&mode==='record'}
        viewScopeId={viewScopeId}
        temporaryNavigation={!!reveal}
        controls={spatialControls}
        onReady={()=>setSpatialReady(true)}
        resolveMacroTarget={context?contextMacroTarget:undefined}
        contextEntryId={entryAnchor||undefined}
        view={renderView??ws.view}
        presentation={ws.presentation}
        organization={reveal?undefined:ws.organization}
        graph={projection}
        authoredProjection={currentSpatialProjection} dragPreview={dragQueue.preview} authoredUnitScale={authoredCanvas.scene?.unitScale}
        authoredRegistry={versionedCanvas.registry}
        authoredNodeStyles={authoredNodeStyles?.value?.styles}
        showNodeContentAction={!detailsOpen||panelPlace==='hidden'}
        contentRecordIds={contentRecordIds}
        recordAppearances={layerWorkspaceMode==='edit'?appearances:undefined}
        onOpenNodeContent={(id,renderId)=>{
          inspection.reset();
          if(renderId!==selectedNodeRenderId||id!==selected||canvasSelection.length!==1)
            selectCanvasRecord(id,renderId,false,{});
          if(previewReading)showReadingDock('details',true);
          else setInspectorPlace('docked');
        }}
        selectedNodeRenderId={focusedNodeRenderId}
        selectedNodeRenderIds={selectedCanvasRenderIds}
        searchMatchRenderIds={searchMatchRenderIds}
        focusLayerId={canvasLayerId}
        workLayerId={layerWorkspaceMode==='edit'&&wholeEditingLayerId&&temporaryLayers.has(wholeEditingLayerId)&&
          !canvasLinkMode&&!pickingRelationRole&&!searchSceneIds?.size?wholeEditingLayerId:undefined}
        focusContextRenderIds={focusContextRenderIds}
        records={wsSnapshot!.records}
        relations={relationsList}
        roleName={canvasRoleName}
        relationTypeName={relationTypeName}
        selectedId={selected}
        selectedRelationId={selectedRelationId}
        level={projection.level??'overview'}
        semanticZoom={zoom}
        inspectorOpen={false}
        inspectorSide={narrow?'bottom':'right'}
        reducedMotion={reducedMotion}
        displayPick={activePick?.intent}
        onSelect={(id,renderId,additive,center)=>{
          // The first record owns the comparison. Picking another record must
          // not navigate, even if that record is also a reading destination.
          if(previewReading&&observation==='compare'){
            if(id&&renderId)compareWith(id,renderId);
            return;
          }
          inspection.reset();
          selectCanvasRecord(id,renderId,additive,renderId?{pick:center?'center':'select'}:{});
        }}
        placement={placement}
        blankCreation={blankCreation}
        nodeDrag={canvasNodeDrag}
        onSelectRelation={canvasLinkMode||pickingRelationRole||!!canvasCreateDraft||replacingPanel||!!pendingDraftAction||
          layerEditorOpen&&layerHistoryDraft||savingRelation||!!historyOutcome?undefined:
          (id,ratio,lines)=>inspectRelation(()=>selectCanvasRelation(id,ratio,lines))}
        selectedRelationRenderId={selectedRelationRenderId}
        suppressDoubleSelectNavigation={pickingRelationRole||canvasLinkMode||canvasCreateMode}
        onSemanticZoom={onSpatialZoom}
        onLayerZoomInput={layerNavigationAllowed&&!inspection.panel&&canTravelLayer()?handleSpatialLayerZoomInput:undefined}
        onLevelChange={()=>{/* 层级由投影重新计算，无需额外状态 */}}
        onFallback={()=>setSpatialReady(false)}
        editAttention={editAttention}
        readingContext={canvasContext}
        highlightedRenderId={previewTarget}
        onHighlightDisplay={inspection.fromCanvas}
        onReadingLink={(readingContext||editAttention)&&canTravelLayer('reading-selection')?inspectRoute:undefined}
      />
      :!ws?<div className="loading">{startupError?<div role="alert"><p>无法打开工作区：{startupError}</p><a href={window.location.pathname}>返回项目首页</a></div>:'正在装载知识网络…'}</div>:null}
      {spatialProjectionPending&&(versionedCanvas.refreshing
        ?<div className="spatial-loading spatial-refresh"><progress aria-label="更新图层"/></div>
        :<div className="spatial-loading" role={versionedCanvas.error?'alert':'status'}>{versionedCanvas.error?'图层布局未完成：'+versionedCanvas.error:<progress aria-label="正在更新三维画布"/>}</div>)}
      {authoredCanvas.error&&<div className="spatial-warnings" role="alert">图层布局未完成：{authoredCanvas.error}</div>}
      {authoredNodeStyles?.error&&<div className="spatial-warnings" role="alert">节点样式无法读取：{authoredNodeStyles.error}</div>}
      {selectionDelete&&<section ref={selectionConfirmation} tabIndex={-1} className="graph-deletion-confirm" role="dialog" aria-label="选区删除预览"
        onKeyDown={event=>{if(event.key==='Escape'&&!event.nativeEvent.isComposing){
          event.stopPropagation();cancelSelectionDelete();
        }}}>
        <h2>{selectionDelete.mode==='display'?'仅从图层移除':'删除选中记录'}</h2>
        <div className="graph-deletion-impact">
          {selectionDelete.displayIds.length>1&&<p>选择了 {selectionDelete.displayIds.length} 处显示、{selectionDelete.recordIds.length} 条不同的记录。</p>}
          {selectionDelete.pending?<p>{selectionDelete.pending==='preview'?'正在检查影响…':'正在提交…'}</p>:selectionDelete.displayPreview?<>
            <ul>{selectionDelete.displayPreview.nodes.map(node=><li key={node.id}>{referenceRecordNames.get(node.entityId)??'未命名节点'} · {layerName(node.layerId)}</li>)}</ul>
            <DisplayRemovalSummary impact={selectionDelete.displayPreview} config={authoredConfig} names={referenceRecordNames}/>
            {!!selectionDelete.displayPreview.branches.length&&<ul>{selectionDelete.displayPreview.branches.map(({displayId,branchId,relationId,layerId})=>{
              const display=authoredConfig?.relationDisplays.find(item=>item.id===displayId&&item.relationId===relationId);
              const branch=display?.branches.find(item=>item.id===branchId);
              const semantic=wsSnapshot?.relations.get(relationId)?.mailuoSemantics?.items.find(item=>item.id===branch?.semanticId);
              const name=semantic&&isGrouped(relationId)?relationTypeName(semantic.relationTypeId):relationName(relationId);
              const role=branch?canvasRoleName(relationId,branch.role,branch.semanticId):'找不到原分支';
              return <li key={JSON.stringify([displayId,branchId])}>{name} · {layerName(layerId)} · {role}</li>;
            })}</ul>}
            {!!selectionDelete.displayPreview.transitions.length&&<ul aria-label="将移除的层间对应">{selectionDelete.displayPreview.transitions.map(route=>{const label=(id:string)=>{const node=authoredConfig?.nodeDisplays.find(item=>item.id===id);return node?`${referenceRecordNames.get(node.entityId)??'未命名节点'} · ${layerName(node.layerId)}`:'找不到原显示';};return <li key={route.id}>{label(route.upperNodeDisplayId)} ↔ {label(route.lowerNodeDisplayId)}</li>;})}</ul>}
          </>:selectionDelete.sharedPreview?<>
            <p>将删除 {selectionDelete.recordIds.length} 条记录及其各处显示。已有来源和未删除节点保留。</p>
            <RecordTopicImpact views={availableViews} names={referenceRecordNames}
              previews={[...selectionDelete.sharedPreview.deletions,...selectionDelete.sharedPreview.blockedDeletions]}/>
            {[...selectionDelete.sharedPreview.deletions,...selectionDelete.sharedPreview.blockedDeletions].map((item,index)=><div key={item.recordId+index}>
              <p>{referenceRecordNames.get(item.recordId)??'未命名节点'}：{item.views.reduce((sum,view)=>sum+view.nodes.length,0)} 处显示；{item.relations.filter(relation=>relation.action==='delete').length} 条二元关系删除，{item.relations.filter(relation=>relation.action==='update').length} 条多角色关系更新并可能待补全。</p>
              {item.views.map(view=><p key={view.viewId}>{view.label===view.viewId?'未命名视图':view.label}：{view.nodes.map(node=>node.layerName===node.layerId?'未命名图层':node.layerName).join('、')||'无节点显示'}；{view.branches.length} 条分支、{view.transitionIds.length} 组对应。</p>)}
              {item.relations.map(relation=>{const entity=snapshot?.relations.get(relation.relationId),type=entity&&panelData?.relationTypes.get(entity.typeId);const missing=entity&&type?Object.entries(type.roles).filter(([role,rule])=>(entity.roles[role]??[]).filter(id=>!selectionDelete.recordIds.includes(id)).length<rule.min).map(([role])=>roleLabel(role,type.roles[role]?.label)):[];return <p key={relation.relationId}>{relationName(relation.relationId)}：{relation.action==='delete'?'删除':relation.action==='update'?`更新参与者${missing.length?`，${missing.join('、')}待补全`:''}`:'无法安全判断'}。</p>;})}
              {!!item.citations.length&&<p>移除 {item.citations.length} 条直接引文：{item.citations.map(citation=>deletionCitationSummary(citation.citation,readExchange(ws?.exchangeState)?.sourceVersions,referenceSourceNames)).join('；')}。</p>}
              {!!item.fieldSources.length&&<p>移除资料与文献的关联：{item.fieldSources.map(entry=>`${panelData?.recordTypes.get(snapshot!.records.get(item.recordId)?.typeId??'')?.fields.find(field=>field.id===entry.fieldId)?.label??entry.fieldId}（${entry.sourceIds.map(id=>referenceSourceNames.get(id)??`找不到来源：${id}`).join('、')}）`).join('；')}。</p>}
              {!!item.preservedSources.length&&<p>保留来源：{item.preservedSources.map(source=>referenceSourceNames.get(source.id)??'未命名来源').join('、')}。</p>}
              {!!item.missingSourceIds.length&&<p>找不到来源：{item.missingSourceIds.join('、')}。</p>}
              {item.blockers.map((blocker,n)=><p role="alert" key={n}>{blocker.kind==='field-reference'?'其他节点或关系的必填字段仍引用该节点。':blocker.kind==='resource-reference'?'研究语境或其他资料仍有引用。':blocker.kind==='opaque-resource'?'扩展数据中仍有无法安全处理的引用。':'关联数据存在无法安全处理的引用或角色约束。'}</p>)}
            </div>)}
            {!selectionDelete.sharedPreview.canCommit&&<p role="alert">关联数据阻止整批删除；没有内容被修改。</p>}
          </>:null}
          {selectionDelete.error&&<p role="alert">{selectionDelete.error}</p>}
        </div>
        <div>{!selectionDelete.pending&&!selectionDelete.error&&(selectionDelete.displayPreview||selectionDelete.sharedPreview?.canCommit)&&<EditButton type="button" className="zoom-chip destructive-action" onAction={()=>confirmSelectionDelete()}>确认{selectionDelete.mode==='display'?'移除显示':'删除节点'}</EditButton>}{' '}
          <button type="button" className="zoom-chip" disabled={selectionDelete.pending==='commit'} onClick={cancelSelectionDelete}>取消</button></div>
      </section>}
      {deletePrompt&&<section ref={deletionConfirmation} tabIndex={-1} className="graph-deletion-confirm" aria-label="删除确认"
        onKeyDown={event=>{if(event.key==='Escape'&&!event.nativeEvent.isComposing){
          event.stopPropagation();if(!deleteBusy)setDeletePrompt(undefined);
        }}}>
        <h2>删除「{deletePrompt.label}」</h2>
        <div className="graph-deletion-impact">
          {deletePrompt.pending?<p>正在准备删除影响预览…</p>:deletePrompt.relationPreview?<>
            <p>删除共享关系及其全部显示；参与节点和已有来源保留，删除后可以撤销。</p>
            <p>将移除 {deletePrompt.relationPreview.displays.length} 处关系显示和 {deletePrompt.relationPreview.citationIds.length} 条直接引文。</p>
            <ul>{deletePrompt.relationPreview.displays.map(display=>{const target=ws?.viewEditors.find(editor=>editor.view.id===display.viewId)?.view,inspected=target&&inspectAuthoredDisplay(target);return <li key={JSON.stringify([display.viewId,display.displayId])}>{typeof target?.label==='string'?target.label:'未命名视图'} / {inspected?.status==='authored'?inspected.config.layers.find(layer=>layer.id===display.layerId)?.name??'未命名图层':'未命名图层'} · {display.branchIds.length} 条分支</li>;})}</ul>
            {!!deletePrompt.relationPreview.citationIds.length&&<ul aria-label="将移除的直接引文">{deletePrompt.relationPreview.citationIds.map(id=>{const citations=readExchange(ws?.exchangeState)?.citations;const citation=Array.isArray(citations)?citations.find(item=>item&&typeof item==='object'&&(item as {id?:unknown}).id===id):undefined;return <li key={id}>{deletionCitationSummary(citation,readExchange(ws?.exchangeState)?.sourceVersions,referenceSourceNames)}</li>;})}</ul>}
            {!!deletePrompt.relationPreview.preservedSourceIds.length&&<p>保留来源：{deletePrompt.relationPreview.preservedSourceIds.map(id=>referenceSourceNames.get(id)??'未命名来源').join('、')}</p>}
            {!!deletePrompt.relationPreview.missingSourceIds.length&&<p>找不到来源：{deletePrompt.relationPreview.missingSourceIds.join('、')}</p>}
          </>:deletePrompt.preview?<>
            <p>将删除这条记录及其 {deletePrompt.preview.views.reduce((sum,view)=>sum+view.nodes.length,0)} 处显示。已有来源保留，删除后可以撤销。</p>
            <RecordTopicImpact views={availableViews} names={referenceRecordNames} previews={[deletePrompt.preview]}/>
            <RecordRelationImpact preview={deletePrompt.preview} details={deletePrompt.relationDetails} names={deletePrompt.names?.records}/>
            <p>受影响图层：{deletePrompt.preview.views.flatMap(view=>[...view.nodes,...view.branches].map(item=>`${view.label===view.viewId?'未命名视图':view.label} / ${item.layerName===item.layerId?'未命名图层':item.layerName}`)).filter((item,index,all)=>all.indexOf(item)===index).join('、')||'无'}</p>
            {!!deletePrompt.preview.preservedSources.length&&<p>保留来源：{deletePrompt.preview.preservedSources.map(source=>deletePrompt.names?.sources[source.id]??'找不到原来源').join('、')}</p>}
            {!!deletePrompt.preview.fieldSources.length&&<p>将移除资料与文献的关联：{deletePrompt.preview.fieldSources.map(entry=>`${panelData?.recordTypes.get(snapshot!.records.get(deletePrompt.preview!.recordId)?.typeId??'')?.fields.find(field=>field.id===entry.fieldId)?.label??entry.fieldId}（${entry.sourceIds.map(id=>referenceSourceNames.get(id)??`找不到来源：${id}`).join('、')}）`).join('；')}；文献保留。</p>}
            {!!deletePrompt.preview.missingSourceIds.length&&<p>找不到来源：{deletePrompt.preview.missingSourceIds.join('、')}</p>}
            {!!deletePrompt.preview.citations.length&&<><p>将移除 {deletePrompt.preview.citations.length} 条直接引文：</p><ul>{deletePrompt.preview.citations.map(citation=><li key={citation.citationId}>
              {citation.target.kind==='record'?'节点':'关系'}「{citation.target.kind==='record'?deletePrompt.names?.records[citation.target.id]??'找不到原节点':deletePrompt.names?.relations[citation.target.id]??'找不到原关系'}」 · {deletionCitationSummary(citation.citation,readExchange(ws?.exchangeState)?.sourceVersions,new Map(Object.entries(deletePrompt.names?.sources??{})))}
            </li>)}</ul></>}
            {!!deletePrompt.preview.fieldReferences.length&&<><p>将清空 {deletePrompt.preview.fieldReferences.length} 处可选引用：</p><ul>{deletePrompt.preview.fieldReferences.map(item=><li key={`${item.ownerKind}:${item.ownerId}:${item.fieldId}`}>
              {item.ownerKind==='record'?'节点':'关系'}「{item.ownerKind==='record'?deletePrompt.names?.records[item.ownerId]??'找不到原节点':deletePrompt.names?.relations[item.ownerId]??'找不到原关系'}」的「{deletePrompt.names?.fields[JSON.stringify([item.ownerKind,item.ownerId,item.fieldId])]??'未命名字段'}」
            </li>)}</ul></>}
          </>:!deletePrompt.error&&<p>删除作用于工作区里的共享{deletePrompt.operation.type==='record.delete'?'记录':'关系'}。可以撤销。</p>}
          {deletePrompt.error&&<p role="alert">{deletePrompt.error}</p>}
          {!!deletePrompt.blockingReasons?.length&&<ul>{deletePrompt.blockingReasons.map((reason,index)=><li key={index}>{reason}</li>)}</ul>}
          {(deletePrompt.detail||!!deletePrompt.preview?.citations.length||!!deletePrompt.preview?.fieldReferences.length)&&<details><summary>技术信息</summary>
            {deletePrompt.detail&&<pre>{deletePrompt.detail}</pre>}
            {deletePrompt.preview&&<pre>{JSON.stringify({citations:deletePrompt.preview.citations,fieldReferences:deletePrompt.preview.fieldReferences},null,2)}</pre>}
          </details>}
        </div>
        <div>{!deletePrompt.error&&!deletePrompt.pending&&<EditButton type="button" className="zoom-chip destructive-action" disabled={deleteBusy} onAction={()=>confirmDeletion()}>确认删除</EditButton>}{' '}
        <button type="button" className="zoom-chip" disabled={deleteBusy} onClick={()=>setDeletePrompt(undefined)}>{deletePrompt.error?'关闭':'取消'}</button></div>
      </section>}
      {empty?<section className="empty-workspace" aria-label={emptyTitle}>
        <h1>{emptyTitle}</h1>
        <div className="empty-workspace-actions empty-workspace-create">
          <button className="primary" aria-pressed={mode==='record'} disabled={projectReadOnly||projectPreparing||layerHistoryDraft||stylePanelOpen||nodeStyleOpen||copyPanelOpen} onClick={()=>changeMode('record',false,()=>firstNodeName.current?.focus())}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v12M2 8h12"/></svg>
            {types.length>0?'创建首条记录':'新建节点'}</button>
          {mode==='explore'&&!projectReadOnly&&topicTools.emptyOutlineButton}
          {!projectReadOnly&&<button type="button" className="zoom-chip" aria-pressed={mode==='source'} disabled={layerToolsDisabled}
            title="选择 TXT、Markdown 文件或粘贴原文" aria-description="选择 TXT、Markdown 文件或粘贴原文"
            onClick={()=>changeMode('source',false,()=>{
              const form=sourceComposer.current;
              if(form){form.open=true;form.scrollIntoView({block:'nearest'});}
            })}>
            <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 1.5h6l4 4v9H3zM9 2v4h4M6 9h4M6 12h3"/></svg>
            添加资料 <span className="source-formats" aria-hidden="true"><span>粘贴文本</span> · <span>TXT / MD</span></span></button>}
          {mode==='explore'&&!projectReadOnly&&topicTools.pasteAction}
        </div>
        {extract&&workspaceCitations?.evidence&&!projectReadOnly&&(mode==='explore'||mode==='source'&&!editingSource)&&
          <StartFromSource key={newSourceOpen??draftSession} snapshot={workspaceCitations.evidence}
            recent={newSourceOpen} sourceTitle={id=>referenceSourceNames.get(id)??'未命名来源'}
            disabled={extract.disabled} open={extract.open}/>}
        <div className="empty-workspace-actions empty-workspace-files">
          {!types.length&&<button className="zoom-chip" disabled={projectReadOnly} onClick={()=>editTypes('record')}>新建记录类型</button>}
          <button className="zoom-chip" onClick={()=>chooseImport(false)}>导入类型或工作区</button>
        </div>
      </section>:semanticConfig&&<div className="atlas-heading"><h1>知识的形成与传递</h1></div>}
      <CanvasCreationHandoff key={viewScopeId} handle={creationHandoff} canvas={spatialControls}/>
      {canvasCreateDraft&&ws&&<CanvasCreationSession canvas={spatialControls} handoff={creationHandoff} initial={canvasCreateDraft} handle={creationSession}
        session={draftSession} viewId={ws.view.id} inputChannel={canvasInputs} onDraftInput={touchEditorDraft}
        pendingOutcome={historyOutcome?.session===draftSession} confirmed={canvasCreateConfirmed}
        revision={()=>projectService.historyState()?.revision} onCommit={commitCanvasNode}
        onReset={()=>setCanvasCreateConfirmed(false)} onEmpty={()=>setCanvasCreateDraft(undefined)}/>}
      <div className="topic-host" ref={setTopicHost}/>
    </main>
    <aside {...inspector.props} id="properties-dock" className="properties-dock" data-covered={!!visibleDock||undefined} aria-label={mode==='explore'?'属性':'研究编辑器'} data-editing={mode!=='explore'||layerEditorOpen} hidden={!detailsOpen||panelPlace==='hidden'||replacingPanel} inert={projectPreparing||relationChoiceBusy||!!participantReview||canvasTypeLocked?true:undefined}>
      {inspector.handle}
      {canvasLinkMode&&<div className="canvas-link-status" role="group" aria-label="连线工具" inert={spatialProjectionPending||undefined}>
        <div className="canvas-link-status__text" role="status">
          {canvasLinkStart&&<strong className="canvas-link-status__origin" title={canvasLinkStart.name}>起点：{canvasLinkStart.name}</strong>}
          <span>{canvasCommitPending||relationChoiceBusy?'正在处理连线…':canvasTargetChecking||canvasTypeBusy?'正在核对端点…':
            canvasTypeChoice||relationChoice?.canvas?'请完成关系选择。':canvasLinkRetry?'请重试或另选终点。':
            canvasLinkStart?'请在画布或搜索结果中选择终点。':'请选择起点。'}</span>
        </div>
        <div className="canvas-link-status__actions">
          {canvasLinkStart&&<button type="button" className="zoom-chip" disabled={canvasCommitPending||relationChoiceBusy} aria-label="取消起点（继续连线）" onClick={()=>resetCanvasLink(false)}>取消起点</button>}
          <button type="button" className="zoom-chip" disabled={canvasCommitPending||relationChoiceBusy} onClick={()=>resetCanvasLink(true)}>退出连线</button>
        </div>
        {canvasLinkRetry&&<div className="canvas-link-status__retry">
          <span role="alert">{canvasLinkRetry.error}</span>
          <button type="button" disabled={canvasTargetChecking} onClick={retryCanvasLink}>重试连线</button>
          <button type="button" onClick={()=>{setCanvasLinkRetry(undefined);setCanvasLinkReveal(undefined);setNotice('');}}>取消终点</button>
        </div>}
      </div>}
      {!previewReading&&!singleReader&&<header className="properties-head">
        <div className="properties-head__identity">
          <strong>{layerEditorOpen?'图层编辑':mode==='explore'?'属性':mode==='schema'?(typeTarget==='record'?'记录类型':'关系类型'):mode==='record'?(recordDraftTarget?'编辑记录':firstNodeForm?'新建节点':'新建记录'):mode==='relation'?(editingRelation?'编辑关系':'建立关系'):mode==='context'?'研究语境':mode==='position'?'移动节点':'资料来源'}</strong>
          {mode==='explore'&&selectedRelation&&<span>{relationName(selectedRelation.id,pinned)} · 关系</span>}
          {selectedRecord&&mode!=='relation'&&!(mode==='explore'&&selectedRelation)&&<span>{selectionTitle||'未命名记录'} · {panelData?.recordTypes.get(selectedRecord.typeId)?.label??'记录'}</span>}
          {mode==='explore'&&!selectedRelation&&!selectedRecord&&authoringLayer&&<span>{authoringLayer.name} · 图层</span>}
        </div>
        {semanticInspector?<span ref={setSemanticEditHost}/>:<div className="properties-tabs" role="tablist" aria-label="属性视图">
          <button type="button" role="tab" aria-selected={mode==='explore'&&!layerEditorOpen} disabled={savingRelation} onClick={()=>{if(layerEditorOpen)setLayerEditor(undefined);else changeMode('explore');}}>查看</button>
          <button type="button" role="tab" aria-selected={mode!=='explore'||layerEditorOpen} disabled={savingRelation||!layerEditorOpen&&!selectedRecord&&!selectedRelation} onClick={()=>{if(layerEditorOpen)return;if(selectedRelation){showRelation(selectedRelation.id);changeMode('relation');}else editSelected();}}>编辑</button>
        </div>}
        {((mode!=='explore')||layerEditorOpen)&&<button type="button" className="popup-close" aria-label="关闭编辑面板" disabled={savingRelation} onClick={event=>{
          if(layerEditorOpen){setLayerEditor(undefined);return;}
          const closing=event.currentTarget;
          const returnToTopic=mode==='record'&&canvasSelection.length===1&&!restoringContext.current;
          changeMode('explore',false,returnToTopic?()=>{
            if(document.activeElement===closing||document.activeElement===document.body)focusTopicCanvas();
          }:undefined);
        }}>×</button>}
      </header>}
      {mode==='explore'&&!layerEditorOpen&&<>
      {!empty&&!selectedRecord&&!selectedRelation&&mode==='explore'&&layerWorkspaceMode==='edit'&&topicTools.pasteAction}
      {!selectedRelation&&!selectedRecord&&!relationLineChoices.length&&(authoringLayer?<section className="layer-properties">
        <h2>{authoringLayer.name}</h2>
        <dl>
          <div><dt>可见性</dt><dd>{authoringLayer.visible?'显示':temporaryLayers.has(authoringLayer.id)?temporaryLabel:'隐藏'}</dd></div>
          <div><dt>本层节点显示</dt><dd>{layerContents.get(authoringLayer.id)?.nodes.length??0}</dd></div>
          <div><dt>本层关系显示</dt><dd>{layerContents.get(authoringLayer.id)?.relations.length??0}</dd></div>
          {layerRelationSummary&&<div><dt>当前画布</dt><dd>{layerRelationSummary}</dd></div>}
        </dl>
        {!previewReading&&<button type="button" className="zoom-chip" disabled={projectReadOnly||projectPreparing||restoreWriting||!!canvasCreateDraft||!!reveal} onClick={()=>openLayerEditor()}>编辑图层属性</button>}
      </section>:<div className="empty-properties"><span aria-hidden="true">◇</span><p>选择节点或关系以查看属性。</p></div>)}
      {relationLineChoices.length>0&&<section className="canvas-relation-inspector" data-side={relationPanelSide} aria-label="选择关系线">
        <button className="relation-close" type="button" aria-label="关闭关系线选择" onClick={clearRelationSelection}>×</button>
        <div className="form"><h2>选择关系线</h2><ul>{describedChoices.map(choice=>{
          const {branch,line,label}=choice;
          return <li key={line.renderId}><button className="zoom-chip" onClick={()=>openRelationLine(line.relationId,branch?.renderId)}>
            {label}
          </button></li>;
        })}</ul></div>
      </section>}
      {ws&&snapshot&&selectedRelation&&<div className="canvas-relation-inspector" data-side={relationPanelSide} ref={relationInspector}
        tabIndex={-1} role="region" aria-label="关系详情" onKeyDown={event=>{if(event.key==='Escape'&&!stylePanelOpen)closeRelationDetails();}}>
        <button className="relation-close" type="button" aria-label="关闭关系详情" onClick={closeRelationDetails}>×</button>
        {activeLine&&!isGrouped(selectedRelation.id)&&<section className="relation-line-scope" aria-label="当前关系线" key={activeLine.renderId}>
          {activeLine.partial&&<p role="status">本层显示部分角色：{activeLine.partial.missing.length?`未显示 ${activeLine.partial.missing.map(item=>`${nameOfRole(selectedRelation.id,item.role)}：${referenceRecordNames.get(item.participantId)??'找不到原记录'}`).join('、')}`:'参与者显示不完整'}。可通过引用已有关系补充显示。</p>}
          <dl>
            <div><dt>图层</dt><dd>{layerName(activeLine.layerId)}</dd></div>
            {!previewReading&&<><div><dt>角色</dt><dd>{nameOfRole(selectedRelation.id,activeLine.role)}</dd></div>
            <div><dt>参与者</dt><dd>{referenceRecordNames.get(activeLine.participantId)??'找不到原记录'}</dd></div></>}
          </dl>
          {!previewReading&&<details>
            <summary>技术信息</summary>
            <dl>
              <div><dt>显示 ID</dt><dd>{activeLine.displayId}</dd></div>
              <div><dt>分支 ID</dt><dd>{activeLine.branchId}</dd></div>
              <div><dt>关系 ID</dt><dd>{selectedRelation.id}</dd></div>
            </dl>
          </details>}
        </section>}
        {selectedWholeDisplay&&!selectedWholeDisplay.branches.length&&<section className="relation-line-scope" aria-label="当前关系显示">
          <p role="status">{Object.values(selectedRelation.roles).some(ids=>ids.length>0)?'部分关系：当前没有可见分支。':'当前关系没有参与者和可见分支。'}{Object.entries(selectedRelation.roles).flatMap(([role,ids])=>ids.map(id=>`${nameOfRole(selectedRelation.id,role)}：${referenceRecordNames.get(id)??'找不到原记录'}`)).join('、')}。可在图层编辑器管理此处显示，或引用已有关系。</p>
          <dl><div><dt>图层</dt><dd>{layerName(selectedWholeDisplay.layerId)}</dd></div><div><dt>显示 ID</dt><dd>{selectedWholeDisplay.id}</dd></div></dl>
        </section>}
        {appearance&&(directPair(selectedRelation)||isGrouped(selectedRelation.id))&&!projectReadOnly&&!reveal&&layerWorkspaceMode==='edit'&&!stylePanelOpen&&!nodeStyleOpen&&!savingRelation&&
          <DisplaySemantics key={JSON.stringify([viewScopeId,appearance.id])} visibleIds={appearance.mailuoVisibleSemanticIds} layerName={layerName(appearance.layerId)}
            relation={selectedRelation} types={relationTypes} name={id=>referenceRecordNames.get(id)??'未命名节点'} save={saveAppearance}/>}
        {relationDetails(selectedRelation,semanticEditHost)}
        {!projectReadOnly&&!reveal&&layerWorkspaceMode!=='preview'&&<div className="relation-edit-actions">
          {lineStyleTarget&&!isGrouped(selectedRelation.id)&&<button type="button" className="zoom-chip" disabled={stylePanelOpen||nodeStyleOpen||mode!=='explore'||layerEditorOpen}
            onClick={()=>setStylePanelOpen(true)}>编辑线条样式</button>}
          {activeLine&&!isGrouped(selectedRelation.id)&&<button type="button" className="zoom-chip" onClick={()=>setRemovingBranch(activeLine.renderId)}>移除此分支</button>}
          <button type="button" className="zoom-chip destructive-action" onClick={()=>optionallyDelete({
            type:'relation.delete',id:selectedRelation.id,expectedRevision:selectedRelation.revision??0,
          },relationName(selectedRelation.id))}>{isGrouped(selectedRelation.id)?'删除整条关系及所有判断':'删除共享关系'}</button>
          {activeLine&&removingBranch===activeLine.renderId&&<section className="layer-remove-preview" aria-label="移除分支影响">
            <p>将移除「{layerName(activeLine.layerId)}」中的「{nameOfRole(selectedRelation.id,activeLine.role)}」分支。共享关系和出处保留。</p>
            <button type="button" className="zoom-chip destructive-action" onClick={()=>void removeSelectedBranch()}>确认移除分支</button>{' '}
            <button type="button" className="zoom-chip" onClick={()=>setRemovingBranch(undefined)}>取消</button>
          </section>}
        </div>}
        {workspaceCitations?.error&&<div className="form">
          <p>无法读取当前工作区的引文资源。原始资源仍在包内。</p>
          <details><summary>技术信息</summary>{workspaceCitations.error}</details>
        </div>}
        {workspaceCitations?.evidence&&(!previewReading||[...workspaceCitations.evidence.citations.values()].some(c=>
          c.target.kind==='relation'&&c.target.id===selectedRelation.id))&&<CitationEvidence key={selectedRelation.id} relation={selectedRelation} snapshot={workspaceCitations.evidence}
          sourceTitle={id=>referenceSourceNames.get(id)??'找不到原来源'}
          linked={relationEvidenceSummary(selectedRelation).evidence.sourceIds} {...citationActions}/>}
      </div>}
      {readingRecord&&selectedRecord&&
        <section className="record-selection-actions" aria-label="选中节点操作">
          {singleReader&&ws&&snapshot&&activeRoute&&<ReadingConnection route={activeRoute} originId={selectedRecord.id}
            origin={selectionTitle||'未命名记录'} destination={activeRoute.label.slice(activeRoute.prefix.length)}
            snapshot={snapshot} types={relationTypes} contexts={ws.contexts??[]} presentation={ws.presentation}
            citations={workspaceCitations?.evidence} citationError={!!workspaceCitations?.error}
            roleName={nameOfRole} recordName={id=>referenceRecordNames.get(id)??'找不到原记录'}
            sourceName={id=>referenceSourceNames.get(id)??'找不到原来源'}
            onBack={inspection.close} onTravel={()=>followLayerRoute(activeRoute.node,activeRoute.direction)}
            onFocus={locateParticipant}/>}
          {singleReader&&ws&&snapshot&&observation&&authoredConfig&&<ReadingObservations mode={observation} record={selectedRecord}
            partner={partner?.recordId} comparisonBody={comparisonBody} layerId={selectedNodeDisplay?.layerId} onWrite={readerWrite} onRelation={openDirectoryRelation}
            onCompare={(id,display)=>compareWith(id,nodeDisplayRenderId(ws.view.id,display))}
            onChangePartner={()=>inspection.open({kind:'compare'})}
            snapshot={snapshot} config={authoredConfig} schema={panelData!.schema}
            presentation={ws.presentation} contexts={ws.contexts??[]} citations={workspaceCitations?.evidence}
            labelField={ws.presentation.fieldRoles.label} dateField={ws.presentation.fieldRoles.date}
            recordName={id=>referenceRecordNames.get(id)??'未命名记录'} sourceName={id=>referenceSourceNames.get(id)??'未命名来源'}
            onClose={inspection.close} onHighlight={id=>inspection.highlight(id&&nodeDisplayRenderId(ws.view.id,id))}
            onLocate={locateObservation}/>}
          {singleReader&&ws&&snapshot&&<RecordReading shared={layerWorkspaceMode==='edit'&&selectedAppearances>1?
            {count:selectedAppearances,viewId:ws.view.id,views:availableViews,locate:canTravelLayer()?locateSharedRecord:undefined,
              deleteAction:showTopicActions&&<button type="button" className="zoom-chip destructive-action" onClick={()=>optionallyDelete({
                type:'record.delete',id:selectedRecord.id,expectedRevision:selectedRecord.revision??0,
              },selectedName||selectedRecord.id)}>删除共享记录</button>}:undefined}
            writer={writer} onWrite={readerWrite} citations={workspaceCitations?.evidence} citationActions={citationActions} hidden={!!activeRoute||!!observation} record={selectedRecord} type={panelData!.recordTypes.get(selectedRecord.typeId)} snapshot={snapshot}
            review={{field:ws.presentation.fieldRoles.evidenceStatus,label:evidenceStatusLabel(selectedRecord.fields[ws.presentation.fieldRoles.evidenceStatus],ws.presentation)}}
            title={readingTitle||'未命名记录'} displayId={selectedNodeDisplay?.nodeDisplayId}
            layer={selectedNodeDisplay&&layerName(selectedNodeDisplay.layerId)}
            visibility={layerWorkspaceMode==='edit'&&selectedNodeDisplay&&temporaryLayers.has(selectedNodeDisplay.layerId)?temporaryLabel:undefined}
            labelField={ws.presentation.fieldRoles.label} dateField={ws.presentation.fieldRoles.date}
            recordName={id=>referenceRecordNames.get(id)??'找不到记录'} sourceName={id=>referenceSourceNames.get(id)??'未命名来源'}
            back={!historyInBar&&canReturn&&<ReadingReturn destination={returnDestination} onTravel={returnToPreviousLayerVisit}/>}
            expanded={previewReading&&selectedNodeRenderId?expandedSummary===selectedNodeRenderId:undefined}
            onExpand={previewReading&&selectedNodeRenderId?open=>setExpandedSummary(open?selectedNodeRenderId:undefined):undefined}
            history={previewTools&&readingHistory}
            location={showTopicActions&&!reveal&&<>{topicTools.location}{selectedNodeDisplay&&removeDisplay}</>}
            structure={showTopicActions&&authoredConfig&&topicTools.structureActions(
              <button type="button" className="topic-rename" aria-label="重命名" title="重命名（F2）" aria-keyshortcuts="F2"
                disabled={!canvasEdits.rename} onClick={canvasEdits.rename}>重命名 <kbd>F2</kbd></button>
            )}
            tools={previewTools&&<>
              <button type="button" onClick={e=>inspection.open({kind:'compare',partner:selectedPeer},e.currentTarget)}>
                {selectedPeer?'比较所选':'比较'}</button>
              <button type="button" onClick={e=>inspection.open({kind:'time'},e.currentTarget)}>时间</button>
              {!projectReadOnly&&<button type="button" className="transfer-edit" onClick={()=>editSelected(true)}>转到编辑</button>}
            </>}
            onEdit={!projectReadOnly&&layerWorkspaceMode!=='preview'?()=>editSelected():undefined}
            navigation={<>
              {previewTools&&<ReadingLocations key={selectedNodeRenderId} locations={otherLocations(readerViews,ws.view.id)}
                onTravel={item=>readInView(item.viewId,item.node.id)}/>}
              {canTravelLayer()&&routeOptions.length>0&&<ReadingDestinations options={routeOptions} onTravel={followLayerRoute} currentRecordId={selectedRecord.id}
                source={previewReading&&selectedNodeDisplay?{view:ws.view,snapshot,displayId:selectedNodeDisplay.nodeDisplayId,
                  labelField:ws.presentation.fieldRoles.label}:undefined}
              active={inspection.active} onHighlight={inspection.highlight} onInspect={inspectRoute}/>}
            </>}/>}
          {showTopicActions&&topicTools.tools}
          {projectReadOnly||layerWorkspaceMode==='preview'||activeRoute?null:
          canvasSelection.length>1?<>
          <strong>已选择 {selectionSize} 个节点</strong><span>{canvasSelection.length} 处显示 · {selectionSize} 条记录</span>
          {authoredConfig&&<button type="button" className="zoom-chip" disabled={!!fusionSelection} onClick={()=>void (async()=>{
            const items=structuredClone(canvasSelectionRef.current),session=draftSession,viewId=ws?.view.id;
            await liveQueue.current;
            if(!viewId||session!==currentSession()||latestWorkspace.current?.view.id!==viewId||!sameValue(items,canvasSelectionRef.current)){setNotice('项目、视图或选择已变化，请重新选择。');return;}
            if(hasContextRestoreDraft(session)||hasBatchPositionDraft){setNotice('请先处理尚未生效的输入。');return;}
            if(!captureFusionSelection(items,session,viewId)){setNotice('请选择同一图层中两个不同对象的具体显示。');return;}
          })()}>比较并融合</button>}
          {displayActions}
          {removeDisplay}
          {canPositionBatch&&<button type="button" className="zoom-chip" aria-expanded={batchPositionOpen}
            aria-controls={batchPositionOpen?'batch-position-editor':undefined}
            onClick={()=>setBatchPositionOpen(value=>!value)}>移动选中节点</button>}
          {authoredConfig&&<button type="button" className="zoom-chip destructive-action" onClick={()=>void previewSelectionDelete('shared')}>删除选中记录</button>}
      {batchPositionOpen&&<section className="dock-subsection batch-position-editor" id="batch-position-editor"
        aria-label="批量移动节点" inert={projectPreparing||relationChoiceBusy||!!participantReview?true:undefined}>
        {(['x','y'] as const).map(axis=>{const state=ws&&batchPositionDrafts.state(batchPositionDraftKey(draftSession,ws.view.id,canvasSelection,axis)),invalid=state==='failed'||state==='unknown';return <label className="field" key={axis}>{axis==='x'?'水平位移':'垂直位移'}<input type="text" inputMode="decimal" placeholder="0" value={axis==='x'?batchOffsetX:batchOffsetY} aria-invalid={invalid||undefined}
          onFocus={()=>beginBatchPosition(axis)} onBlur={()=>{const group=batchPositionGroup.current;if(group?.axis===axis)finishBatchPosition(group);}}
          onCompositionStart={()=>{if(batchPositionGroup.current?.axis===axis)batchPositionGroup.current.composing=true;}}
          onCompositionEnd={event=>{if(batchPositionGroup.current?.axis===axis)batchPositionGroup.current.composing=false;queueBatchPosition(axis,event.currentTarget.value);}}
          onChange={event=>queueBatchPosition(axis,event.target.value)} onKeyDown={event=>{if(isSubmitEnter(event,batchPositionGroup.current?.composing??false)){event.preventDefault();event.stopPropagation();const input=batchPositionDrafts.receipt(batchPositionDraftKey(draftSession,ws!.view.id,canvasSelection,axis));if(input)queueBatchPosition(axis,event.currentTarget.value,input);}}}/>{invalid&&<span>输入未生效，请检查或重新选择。</span>}</label>;})}
      </section>}
      {selectedRecord&&mode==='explore'&&!projectReadOnly&&!layerEditorOpen&&!copyPanelOpen&&!selectedRelation&&!relationLineChoices.length&&!reveal&&canvasSelection.length>1&&!!search.trim()&&!!shownBatchOptions.length&&<section className="dock-subsection search-batch-editor" aria-label="批量字段编辑" inert={projectPreparing||relationChoiceBusy||!!participantReview?true:undefined} onKeyDownCapture={event=>{const target=event.target;if(!ws||!selectedBatchOptions.length||!(target instanceof HTMLInputElement||target instanceof HTMLTextAreaElement)||target.id!==`field-${selectedBatchOptions[0]!.field.id}`||!isSubmitEnter(event,!!searchBatchGroup.current?.composing,target instanceof HTMLTextAreaElement))return;const input=invalidSearchBatchValues.receipt(batchDraftKey(draftSession,ws.view.id,selectedBatchOptions));if(input){event.preventDefault();event.stopPropagation();queueSearchBatch(selectedBatchOptions,target.value,false,undefined,input);}}}>
        <h3>批量字段编辑</h3><strong>选择要编辑的命中字段</strong>
        {shownBatchOptions.map(option=><label className="search-batch-choice" key={option.key}><input type="checkbox" checked={batchFieldKeys.includes(option.key)} onChange={event=>{
          const checked=event.target.checked,session=draftSession,query=search,viewId=ws?.view.id;
          const apply=()=>{if(session!==currentSession()||latestWorkspace.current?.view.id!==viewId||currentSearch.current!==query)return;
            setActiveBatch(undefined);searchBatchGroup.current=undefined;setBatchFieldKeys(previous=>checked?[...new Set([...previous,option.key])]:previous.filter(key=>key!==option.key));};
          if(livePending)void liveQueue.current.then(apply);else apply();
        }}/>{visibleTypeName(option.typeId)} · {visibleFieldName(option.typeId,option.field)} · {option.recordIds.map(id=>referenceRecordNames.get(id)??'未命名对象').join('、')}</label>)}
        {!!selectedBatchOptions.length&&!batchCompatible&&<p role="status">请选择数据类型相同的字段组。</p>}
        {batchCompatible&&<><p>{listBatch?'所选对象的来源：':batchMixed?'多个原值；输入后替换所选对象的值。':`将编辑 ${new Set(selectedBatchOptions.flatMap(option=>option.recordIds)).size} 个对象。`}</p>{invalidBatchValue!==undefined&&<p role="status">保留了尚未生效的输入，请修改后重试。</p>}
          {listBatch?invalidListBatch?<p role="alert">来源列表格式无效，请先检查所选对象。</p>:<>
            <ul>{[...listSources].map(([sourceId,affected])=><li key={sourceId}>{listSourceLabel(sourceId)} · {Array.from(affected).join('、')}{' '}
              <button type="button" className="zoom-chip" aria-label={`从选中对象移除${listSourceLabel(sourceId)}`} onClick={()=>queueSearchBatch(selectedBatchOptions,sourceId,true,{kind:'remove',sourceId})}>移除</button></li>)}</ul>
            <ReferenceSelect label={`添加${visibleFieldName(selectedBatchOptions[0]!.typeId,selectedBatchOptions[0]!.field)}`} value="" options={referencesFor(selectedBatchOptions[0]!.field)??[]} placeholder="选择来源" onChange={sourceId=>{if(sourceId)queueSearchBatch(selectedBatchOptions,sourceId,true,{kind:'add',sourceId});}}/>
          </>:<FieldInput field={{...selectedBatchOptions[0]!.field,label:visibleFieldName(selectedBatchOptions[0]!.typeId,selectedBatchOptions[0]!.field)}} references={referencesFor(selectedBatchOptions[0]!.field)} batch live mixed={!activeBatch&&batchMixed}
            value={activeBatch?batchFieldRaw:invalidBatchValue??(batchMixed?(selectedBatchOptions[0]!.field.dataType==='source-reference-list'?'[]':''):fieldText(batchValues[0]))}
            onFocus={()=>{beginSearchBatch(selectedBatchOptions);setBatchFieldRaw(invalidBatchValue??(batchMixed?'':fieldText(batchValues[0])));}}
            onBlur={()=>{const group=searchBatchGroup.current;if(group)finishSearchBatch(group);}}
            onCompositionStart={()=>{if(searchBatchGroup.current)searchBatchGroup.current.composing=true;}}
            onCompositionEnd={value=>{if(searchBatchGroup.current)searchBatchGroup.current.composing=false;queueSearchBatch(selectedBatchOptions,value);}}
            onChange={value=>queueSearchBatch(selectedBatchOptions,value,['boolean','enum','record-reference','source-reference'].includes(selectedBatchOptions[0]!.field.dataType)||!!selectedBatchOptions[0]!.field.validation?.choices)}/>}</>}
      </section>}
          </>:<>
          {displayActions}
          <div className="display-commands">
            {authoredConfig?(selectedNodeDisplay?<button type="button" className="zoom-chip" onClick={()=>{
              setPositionDisplayId(selectedNodeDisplay.nodeDisplayId);changeMode('position');
            }}>调整位置</button>:<small>点选画布中要移动的节点显示。</small>):
              !semanticConfig?<button type="button" className="zoom-chip" onClick={()=>changeMode('position')}>移动节点</button>:
              context&&<button type="button" className="zoom-chip" onClick={()=>changeMode('context')}>专题布局</button>}
            {selectedStyleNode&&<button type="button" className="zoom-chip" disabled={stylePanelOpen||nodeStyleOpen}
              onClick={()=>setNodeStyleOpen(true)}>编辑节点样式</button>}
          </div>
          <div className="display-commands display-removals">
            {(!selectedNodeDisplay||!showTopicActions)&&removeDisplay}
            {selectedAppearances<=1&&<button type="button" className="zoom-chip destructive-action" onClick={()=>optionallyDelete({
              type:'record.delete',id:selectedRecord.id,expectedRevision:selectedRecord.revision??0,
            },selectedName||selectedRecord.id)}>
              <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 4h12M6 4V2h4v2M4 4l1 10h6l1-10M7 7v4M9 7v4"/></svg>
              删除记录</button>}
          </div>
          {similarGroups.map(group=>group.displays.length===1?<button type="button" className="zoom-chip similar-record" disabled={!!fusionSelection} key={group.id} onClick={()=>void chooseSimilarDisplay(group.displays[0]!)}>可能相似：{authoredNodeDisplayName(group.displays[0]!,authoredConfig!.nodeDisplays,id=>referenceRecordNames.get(id)??'未命名对象')}</button>:<details className="similar-record" key={group.id}><summary>可能相似：{referenceRecordNames.get(group.id)??'未命名对象'}</summary>{group.displays.map(node=><button type="button" className="zoom-chip similar-record" disabled={!!fusionSelection} key={node.id} onClick={()=>void chooseSimilarDisplay(node)}>{authoredNodeDisplayName(node,authoredConfig!.nodeDisplays,id=>referenceRecordNames.get(id)??'未命名对象')}</button>)}</details>)}
          </>}
        </section>}
      </>}
      {layerEditorOpen&&ws&&snapshot&&projection&&(authoredView?.status!=='absent'||initialLayerPreview?.scope===viewScopeId)&&<AuthoredLayerEditor key={viewScopeId} view={ws.view} snapshot={snapshot} projection={projection} initialDisplay={initialLayerPreview?.config} initialLayerId={authoringLayer?.id}
      focusReference={layerEditor?.focusReference} focusNewLayerName={layerEditor?.focusName} initialRecordId={layerEditor?.recordId} onAction={(action,initial)=>commitLayerAction(action,initial,ws.view.id,draftSession,ws)}
      onPreviewRemoval={async (id,config)=>{const result=await projectService.previewViewAction({kind:'remove-layer',viewId:ws.view.id,layerId:id,config});if(!result.removal)throw Error('无法预览图层删除');return {blockers:result.blockers??[],removal:result.removal};}}
      nameDrafts={invalidLayerNames} nameDraftKey={id=>JSON.stringify([draftSession,ws.view.id,id])}
      positionDrafts={invalidPositionValues} positionDraftKey={display=>JSON.stringify([draftSession,ws.view.id,display.entityId,display.id])}
      onPosition={(display,position,group,cancel,axis,input)=>queuePosition(position,group,cancel,ws.view.id,display.entityId,display.id,axis,input)}
      onUnfix={display=>queueViewEdit({viewId:ws.view.id,operations:[{type:'view.edit',viewId:ws.view.id,operations:[{type:'node-displays.position',layerId:display.layerId,items:[{id:display.id,position:null}]}]}]})}
      onReorderLayer={(layerId,index)=>queueViewEdit({viewId:ws.view.id,operations:[{type:'view.edit',viewId:ws.view.id,operations:[{type:'layer.move',id:layerId,index}]}]})}
      onRenameLayer={(_layerId,_name,_group,cancel,input)=>input?queueViewEdit({input,cancel}):Promise.reject(Error('图层输入已失效，请重新编辑。'))}
      recordOptions={fieldReferences['record-reference']} relationOptions={relationReferences()} relationTypes={relationTypes} roleName={canvasRoleName}
      recordName={id=>referenceRecordNames.get(id)??'找不到原记录'} relationName={relationName}
      relationEvidence={id=>{const relation=snapshot.relations.get(id);return relation?moveRelationEvidence({relation,
        type:relationTypes.find(type=>type.id===relation.typeId),contexts:ws.contexts??[],
        citations:workspaceCitations?.evidence?[...workspaceCitations.evidence.citations.values()]:undefined,
        citationError:workspaceCitations?.error,sourceName:sourceId=>referenceSourceNames.get(sourceId)}):undefined;}}
      revisionToken={JSON.stringify([workspaceCacheKey,projectSessionId,projectService.historyState()?.revision])}
      onMove={async (operation,expectedToken)=>{
        const current=latestWorkspace.current;
        if(!current||current.view.id!==ws.view.id||JSON.stringify([cacheKeyRef.current,projectWriteContext.current.sessionId,projectService.historyState()?.revision])!==expectedToken)
          throw Error('工作区已变化，请重新预览移动；输入内容仍然保留。');
        try{
          const plan=await projectService.previewDisplayMove(current.view.id,operation);
          if(plan.unchanged)return;
          const accepted=await confirmManualLayout(plan.requiresConfirmation);if(!accepted)throw Error('已取消移动');
          await submitEdit(current,{commit:()=>projectService.commitDisplayMove(plan,accepted)});
        }catch(error){
          if(/stale|baseline changed|其他标签页|缓存已变化/i.test(String(error)))throw Error('工作区已变化，请重新预览移动；输入内容仍然保留。');
          throw error;
        }
        setNotice('已移动节点显示，可撤销。');
      }}
      canUndo={canPanelUndo} canRedo={canPanelRedo} onDraftChange={setLayerHistoryDraft} onOtherDraftChange={setLayerOtherHistoryDraft} onPositionOtherDraftChange={setLayerPositionOtherDraft} onUntrackedDraftChange={setLayerUntrackedDraft} onDraftInput={touchEditorDraft} outcomePending={historyOutcome?.session===draftSession} inputRevision={liveInputRevision} onHistory={restoreLayerHistory}
      onPreviewMove={async (operation,expectedToken)=>{
        const current=latestWorkspace.current;
        if(!current||JSON.stringify([cacheKeyRef.current,projectWriteContext.current.sessionId,projectService.historyState()?.revision])!==expectedToken)
          throw Error('工作区已变化，请重新预览移动；输入内容仍然保留。');
        const result=await projectService.previewViewAction({kind:'move-display',viewId:current.view.id,operation});
        if(!result.move)throw Error('无法预览移动。');return result.move;
      }} onClose={()=>setLayerEditor(undefined)}/>}
    {mode!=='explore'&&<section className="inspector" aria-label="研究编辑器" inert={relationChoiceBusy||!!participantReview?true:undefined} onChangeCapture={event=>{
      const target=event.target as HTMLElement;
      if(mode==='relation')setRelationError('');
      if(mode==='context'||mode==='position'||target.closest('[data-live-property]'))return;
      // Page and type pickers only change what is being inspected.
      if(target.closest('[data-inspector-navigation]'))return;
      if(mode==='record'){
        // Record inputs track their own changes. Selecting a file invalidates
        // outstanding actions without creating or replacing a record draft.
        if(target.closest('[data-record-import]'))touchEditorDraft();
        return;
      }
      markEditorDraft();
    }}>
      {mode==='position'&&ws&&selectedRecord&&<div className="form">
        {positionDisplay&&<p className="help">下方坐标仅影响「{layerName(positionDisplay.layerId)}」中的此处显示。</p>}
        <button type="button" className="zoom-chip" aria-pressed={!!placement} onClick={()=>setPlacingPosition(value=>!value)}
          disabled={!!positionDisplayId&&!positionRenderId}>{placement?'取消画布放置':'在画布点选新位置'}</button>
        {placement&&<p className="help">在画布上点一下以固定新位置，或按 Esc 取消。</p>}
        <RecordPositionPanel key={JSON.stringify([viewScopeId,selectedRecord.id,positionDisplayId])}
          allowUnfix={!positionDisplayId}
          recordId={selectedRecord.id} name={positionDisplay?`${selectedName} · ${layerName(positionDisplay.layerId)}`:selectedName}
          position={positionDisplayId?effectivePosition:ws.view.positions[selectedRecord.id]}
          canUndo={canPanelUndo} canRedo={canPanelRedo} historyBlocked={editorDraftDirty} onDraftChange={setPositionHistoryDraft} onDraftInput={touchEditorDraft}
          draftCache={invalidPositionValues} draftKey={JSON.stringify([draftSession,ws.view.id,selectedRecord.id,positionDisplayId])} outcomePending={historyOutcome?.session===draftSession} inputRevision={liveInputRevision}
          onLivePosition={(value,group,cancel,axis,input)=>queuePosition(value,group,cancel,ws.view.id,selectedRecord.id,positionDisplayId,axis,input)} onEdit={changeNodePosition}/>
      </div>}
      {mode==='context'&&ws&&<ResearchContextPanel layoutHost={authoredConfig&&detailsOpen&&!layerEditorOpen&&!previewReading&&!copyPanelOpen&&!cutPanelOpen&&!stylePanelOpen&&!nodeStyleOpen&&!fusionSelection?topicHost:null} key={JSON.stringify([draftSession,contextId])} workspace={ws} panelData={panelData!} document={context} state={contextState}
        recordName={id=>referenceRecordNames.get(id)??context?.claims.find(claim=>claim.id===id)?.statement??'找不到原记录'}
        sourceOptions={fieldReferences['source-reference']} relationOptions={relationReferences()}
        activeViewId={activeContextView} onChooseView={viewId=>{
          setContextView(viewId?{contextId,viewId}:undefined);setUnitScope(undefined);setUnitTrail([]);
        }} onChoose={id=>chooseContext(id)} pendingContextId={queuedRestoreChoice?.session===draftSession&&queuedRestoreChoice.kind==='context'?queuedRestoreChoice.id:undefined}
        onSave={async proposed=>{
          const plan=await projectService.previewContext({kind:'save',proposed});
          if(!plan.unchanged)await submitEdit(ws,{commit:()=>projectService.commitContext(plan)});
          clearEditorDraft();
        }} onPreviewRestore={async (id,version)=>{
          await liveQueue.current;const current=latestWorkspace.current,key=cacheKeyRef.current,target=JSON.stringify([draftSession,id,'context',ws.view.id]);
          if(!current||contextRestoreTarget.current!==target||draftSession!==JSON.stringify([key,projectWriteContext.current.sessionId]))throw Error('项目或专题已变化，请重新选择版本。');
          const operation={type:'context.version.restore' as const,contextId:id,version,timestamp:new Date().toISOString()};
          try{
            const preview=await projectService.previewContext({kind:'restore',contextId:id,version,timestamp:operation.timestamp});
            if(latestWorkspace.current!==current||cacheKeyRef.current!==key||contextRestoreTarget.current!==target)throw Error('项目或专题已变化，请重新选择版本。');
            if(preview.summary.kind!=='restore')throw Error('专题预览不可用');
            if(!preview.summary.canCommit)throw Error(preview.summary.blockers.join('；'));
            contextRestorePlans.current.set(preview.summary.previewSha256,preview);
            return {operation:{...operation,expectedPreviewSha256:preview.summary.previewSha256},mappingGroups:preview.summary.mappingGroups};
          }catch(error){if(isContextRestoreConflict(error))throw new ContextRestoreConflict();throw error;}
        }} onRefreshRestore={async (id,version)=>{
          await liveQueue.current;const current=latestWorkspace.current,target=JSON.stringify([draftSession,id,'context',ws.view.id]),draftRevision=draftClock.current;
          const canAdopt=()=>contextRestoreTarget.current===target&&draftSession===currentSession()&&draftClock.current===draftRevision&&!hasContextRestoreDraft(draftSession);
          if(!current||contextRestoreTarget.current!==target)throw Error('项目或专题已变化，请重新选择版本。');
          if(!canAdopt())throw Error('请先处理尚未生效的输入，草稿仍然保留。');
          const refreshed=await projectService.refreshCurrent(canAdopt);
          if(!canAdopt())throw Error('项目或输入已变化，草稿仍然保留，请重新操作。');
          publish(refreshed);
          if(refreshed.workspace.view.id!==current.view.id)throw Error('原视图已变化，请重新选择专题和版本。');
          const refreshedRevision=revisionClock.current;
          const operation={type:'context.version.restore' as const,contextId:id,version,timestamp:new Date().toISOString()};
          const preview=await projectService.previewContext({kind:'restore',contextId:id,version,timestamp:operation.timestamp});
          if(!canAdopt()||revisionClock.current!==refreshedRevision||latestWorkspace.current!==refreshed.workspace)throw Error('项目或输入已变化，草稿仍然保留，请重新操作。');
          if(!canAdopt()||revisionClock.current!==refreshedRevision)throw Error('项目或输入已变化，草稿仍然保留，请重新操作。');
          if(preview.summary.kind!=='restore')throw Error('专题预览不可用');
          if(!preview.summary.canCommit)throw Error(preview.summary.blockers.join('；'));
          contextRestorePlans.current.set(preview.summary.previewSha256,preview);
          return {operation:{...operation,expectedPreviewSha256:preview.summary.previewSha256},mappingGroups:preview.summary.mappingGroups};
        }} onConfirmRestore={async operation=>{
          const target=JSON.stringify([draftSession,operation.contextId,'context',ws.view.id]),failures=liveFailures.current,initial=latestWorkspace.current,initialRevision=revisionClock.current;
          restoringContext.current={session:draftSession,target};setRestoreWriting(true);
          try{
            await liveQueue.current;
            if(liveFailures.current!==failures)throw Error('先前输入尚未生效，请先处理后重新预览恢复。');
            const current=latestWorkspace.current;
            if(!current||contextRestoreTarget.current!==target||draftSession!==currentSession())throw Error('项目或专题已变化，请重新选择版本。');
            if(hasContextRestoreDraft(draftSession))throw Error('请先处理尚未生效的输入，草稿仍然保留。');
            if(initial&&revisionClock.current!==initialRevision){
              const before=await materializeWorkspace(initial),after=await materializeWorkspace(current);
              if(!sameValue(before,after)||current!==latestWorkspace.current)throw new ContextRestoreConflict();
            }
            const draftRevision=draftClock.current,canCommit=()=>contextRestoreTarget.current===target&&draftSession===currentSession()&&draftClock.current===draftRevision&&!hasContextRestoreDraft(draftSession);
            const plan=operation.expectedPreviewSha256&&contextRestorePlans.current.get(operation.expectedPreviewSha256);
            if(!plan||plan.intent?.context.kind!=='restore'||plan.intent.context.contextId!==operation.contextId||plan.intent.context.version!==operation.version||plan.intent.context.timestamp!==operation.timestamp)throw new ContextRestoreConflict();
            try{await submitEdit(current,{commit:()=>projectService.commitContext(plan),changes:[operation],canCommit});contextRestorePlans.current.delete(operation.expectedPreviewSha256!);setQueuedRestoreChoice(value=>value&&({...value,ready:true}));}
            catch(error){if(error instanceof Error&&error.message.startsWith('已提交'))throw error;if(!canCommit())throw Error('项目或输入已变化，草稿仍然保留，请重新操作。');if(isContextRestoreConflict(error))throw new ContextRestoreConflict();throw Error('专题恢复未完成，请检查后重试。');}
          }
          finally{restoringContext.current=undefined;setRestoreWriting(false);}
        }} onLive={queueContextEdit} inputSession={draftSession} inputChannel={contextInputs} pinInputChannel={pinInputs} requestedPin={requestedPin} inputRevision={liveInputRevision} onInputStateChange={refreshLiveInputs} onLivePin={queueContextPin} canUndo={canPanelUndo} canRedo={canPanelRedo} onHistory={async direction=>{await liveQueue.current;const current=latestWorkspace.current;if(!current)throw Error('工作区不可用');await submitEdit(current,{action:{kind:direction}});}}
        onDraftChange={reportContextDraft} onDraftInput={touchEditorDraft} onReplaceDraft={(dirty,action,target)=>{const session=draftSession,failures=liveFailures.current;const go=()=>{if(session===currentSession())requestDraftAction({kind:'context',session,contextId:target??contextId},dirty||contextDraftDirtyRef.current||liveFailures.current!==failures,'reload',()=>{if((dirty||contextDraftDirtyRef.current)&&!historyOutcome){recovery.current.context=undefined;resumedContext.current=undefined;}action();});};if(restoringContext.current)go();else if(livePendingRef.current)void liveQueue.current.then(go);else go();}} onFocus={focusContextMember} onExplore={(id,activity)=>{setUnitScope(undefined);setUnitTrail([]);if(authoredConfig||!contextPolicy)focusContextMember(id);else exploreContextMember(id,activity);}} onExploreSection={exploreSection} scopedSectionId={scopedSection?.id} selectedId={selected} onFollowSectionRecord={followSectionRecord} onReturnSection={unitTrail.length?returnToPreviousSection:undefined} onClearSection={()=>{setUnitScope(undefined);setUnitTrail([]);}} onReturnEntry={contextEntry?.scope===viewScopeId?()=>returnToContextEntry():undefined}
        authoredLocations={authoredConfig?(authoredCanvas.scene?.graph.nodes.flatMap(node=>{
          if(!node.entityId||!('nodeDisplayId' in node))return [];
          const display=authoredConfig.nodeDisplays.find(item=>item.id===node.nodeDisplayId);
          const layer=display&&authoredConfig.layers.find(item=>item.id===display.layerId&&item.visible);
          return display&&layer?[{recordId:node.entityId,renderId:node.renderId,label:`${layer.name} · ${nodeLabels.get(display.id)}`}]:[];
        })??[]):undefined}
        onLocateDisplay={(recordId,renderId)=>{if(!spatialControls.current?.locate(recordId,renderId,undefined,{visibleOnly:true})){setNotice('此显示当前无法定位，画布保持原位。');return;}selectCanvasRecord(recordId,renderId);}} onLayout={async intent=>{
          const session=draftSession,target=JSON.stringify([session,intent.contextId,'context',intent.viewId]);
          await liveQueue.current;
          const current=latestWorkspace.current,revision=draftClock.current;
          const valid=()=>session===currentSession()&&contextRestoreTarget.current===target&&latestWorkspace.current===current&&draftClock.current===revision&&!hasContextRestoreDraft(session);
          if(!current||!valid())throw Error('项目、专题或输入已变化，请重新操作。');
          const plan=await projectService.previewContext({kind:'layout',layout:intent});
          if(!valid())throw Error('项目、专题或输入已变化，请重新操作。');
          if(!plan.unchanged)await submitEdit(current,{commit:()=>projectService.commitContext(plan),canCommit:valid});
        }}/>}
      {mode==='schema'&&<div className="form">
        {ws&&snapshot&&canvasSchema&&<PublishedTypes key={draftSession} first={typeTarget} schema={canvasSchema} snapshot={snapshot}
          recordNames={typeOptions} relationNames={relationTypeOptions}
          hasDraft={editorDraftDirty} disabled={projectReadOnly||projectPreparing||!!historyOutcome}
          review={({target,id,version})=>projectService.previewSchemaMigration({mode:'remove',target,id,expectedVersion:version})}
          commit={async plan=>{
            const intent=plan.intent;
            if(!('mode' in intent)||intent.mode!=='remove'||!plan.removal?.canCommit)throw Error('请重新检查类型用途。');
            const valid=()=>modeRef.current==='schema'&&!editorDraftDirtyRef.current&&projectService.historyState()?.revision===plan.revision;
            await submitEdit(ws,{commit:()=>projectService.commitSchemaMigration(plan),canCommit:valid});
            if(intent.target==='record'){
              if(typeId===intent.id){setTypeId('');setValues({});}
              if(schemaTargetId===intent.id)chooseSchemaTarget('');
            }else if(relationType===intent.id){setRelationType('');setRelRoles({});setRelationValues({});}
            setNotice('已删除类型，可撤销。');
          }}/>}
        {typeTarget==='record'?<>
        {!!types.length&&<label className="field">记录类型操作<select data-inspector-navigation value={schemaTargetId} onChange={event=>chooseSchemaTarget(event.target.value)}>
          <option value="">新建记录类型</option>
          {typeOptions.map(type=>
            <option key={type.id} value={type.id}>修改「{type.label}」</option>)}
        </select></label>}
        <label className="field">类型名称<input value={newLabel} onChange={e=>setNewLabel(e.target.value)}/></label>
        <FieldDefinitionEditor title="记录字段" addLabel="添加记录字段" fields={recordTypeFields} onChange={fields=>{
          if(fields.length!==recordTypeFields.length)markEditorDraft();
          setRecordTypeFields(fields);setConfirmSchemaDrop(false);
        }}/>
        {existingDraftType&&<>
          <p className="help">迁移影响 {[...snapshot?.records.values()??[]].filter(record=>record.typeId===existingDraftType.id).length} 条现有记录。修改字段名称会保留它的值。</p>
          {addedSchemaFields.map(field=><FieldInput key={field.id} references={referencesFor(field)}
            field={{...field,label:`为旧记录填写「${field.label||'新字段'}」默认值`,required:false}}
            value={Object.hasOwn(migrationDefaults,field.id)?migrationDefaults[field.id]??'':''} onChange={value=>setMigrationDefaults(previous=>({...previous,[field.id]:value}))}/>)}
          {!!removedSchemaFields.length&&!schemaReminderDisabled&&!!schemaImpact?.impacts.length&&<section aria-label="字段变更对样式和标签的影响">
            <p>删除字段时会清理失效的专属样式规则和标签引用；其他类型仍使用的共享配置保留。相关节点的颜色或标签可能回退。</p>
            <ul>{schemaImpact.impacts.map((impact,index)=><li key={`${impact.viewId}:${impact.kind}:${impact.location}:${impact.fieldId}:${index}`}>
              {impact.viewName} · {impact.location} · {removedSchemaFields.find(field=>field.id===impact.fieldId)?.label??impact.fieldId}（{impact.scope==='type'?'仅此类型':impact.scope==='shared'?'共享配置':'此节点显示'}）
            </li>)}</ul>
          </section>}
          {!!removedSchemaFields.length&&!schemaReminderDisabled&&<p>删除字段时将同时解除该字段的文献关联，文献保留。受影响关联：{[...snapshot?.records.values()??[]].filter(record=>record.typeId===existingDraftType?.id).reduce((total,record)=>total+(readFieldSources(record.mailuoFieldSources,existingDraftType?.fields??[])?.fields.filter(entry=>removedSchemaFields.some(field=>field.id===entry.fieldId)).reduce((count,entry)=>count+entry.sourceIds.length,0)??0),0)} 条。</p>}
          {!!removedSchemaFields.length&&!!schemaImpact?.uninspectable.length&&<p role="alert">无法检查这些视图的样式：{schemaImpact.uninspectable.join('、')}。请先检查，当前不能执行删除。</p>}
          {!!removedSchemaFields.length&&schemaImpact?.error&&<p role="alert">无法检查字段影响：{schemaImpact.error}</p>}
          {!!removedSchemaFields.length&&!schemaReminderDisabled&&<label className="field">
            <input type="checkbox" checked={confirmSchemaDrop} onChange={event=>{
              const checked=event.target.checked;
              schemaReview.current=checked&&ws?{workspace:ws,key:cacheKeyRef.current,typeId:existingDraftType.id,draftRevision:draftClock.current}:undefined;
              setConfirmSchemaDrop(checked);
            }}/>
            确认移除字段「{removedSchemaFields.map(field=>field.label??field.id).join('、')}」及其值
          </label>}
          {!!removedSchemaFields.length&&!schemaReminderDisabled&&<label className="field"><input type="checkbox" checked={suppressSchemaReminder} onChange={event=>{
            setSuppressSchemaReminder(event.target.checked);
            if(schemaReview.current)schemaReview.current={...schemaReview.current,draftRevision:draftClock.current};
          }}/>本项目不再提醒</label>}
        </>}
        <button className="primary" onClick={publishSchema}>{existingDraftType?'执行类型迁移':'创建记录类型'}</button>
        {ws&&<SchemaImportPanel onPublish={async value=>{
          if(writingWorkspace.current)throw Error('请等待当前工作区操作完成');
          const plan=await projectService.previewSchemaMigration({mode:'publish',target:'record',value});
          await submitEdit(ws,{commit:()=>projectService.commitSchemaMigration(plan)});
          setTypeId(value.id);setValues({});setMode('record');clearEditorDraft();
          setNotice('已导入记录类型');
        }}/>}
        </>:ws&&<RelationSchemaPanel recordTypes={typeOptions} onStructureChange={markEditorDraft} onPublish={async value=>{
          if(writingWorkspace.current)throw Error('请等待当前工作区操作完成');
          const plan=await projectService.previewSchemaMigration({mode:'publish',target:'relation',value});
          await submitEdit(ws,{commit:()=>projectService.commitSchemaMigration(plan)});
          setActiveRelationRole(null);setRelationType(value.id);setEditingRelation(undefined);
          setRelRoles({});setRelationValues({});setMode('relation');clearEditorDraft();
          setNotice('已发布关系类型');
        }}/>}
      </div>}
      {mode==='record'&&<div className="form">
        {recordDraftTarget&&selectedNodeDisplay&&snapshot?.records.size===1&&!projectReadOnly&&topicTools.addActions(leaveRecordForTopic)}
        {recordDraftTarget?<p className="help">正在编辑：{getName(snapshot?.records.get(recordDraftTarget.record.id),ws?.presentation)}{(appearances.get(recordDraftTarget.record.id)??0)>1&&' · 同步更新 '+appearances.get(recordDraftTarget.record.id)+' 处显示'}</p>:
          recordLayerId?<p className="help" role="status">目标图层：{explicitRecordLayer?.name??'原图层已不存在'}{explicitRecordLayer&&!explicitRecordLayer.visible?'（临时显示，保存后仍隐藏）':''}</p>:authoringLayerSelector()}
        {editedRecord&&snapshot&&citationActions&&workspaceCitations?.evidence&&<RecordSources key={JSON.stringify([draftSession,editedRecord.id])}
          editing writer={writer} record={editedRecord} type={chosenType} snapshot={snapshot} citations={workspaceCitations.evidence}
          citationActions={citationActions} title={getName(editedRecord,ws?.presentation)||'未命名记录'}
          sourceName={id=>referenceSourceNames.get(id)??'未命名来源'}/>}
        {!recordDraftTarget&&types.length>0&&<label className="field">记录类型<select value={typeId} onChange={e=>{setTypeId(e.target.value);setValues({});clearEditorDraft();}}><option value="">默认空类型</option>{typeOptions.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label>}
        {chosenType?chosenType.fields.map(f=>{const references=referencesFor(f),discrete=!!references||f.dataType==='boolean'||!!f.validation?.choices;
          const currentRecord=editedRecord;
          const literatureKey=JSON.stringify([draftSession,currentRecord?.id,f.id]);
          return <div key={f.id} data-live-property={recordDraftTarget?'true':undefined} onKeyDownCapture={event=>resumeFieldOnEnter(event,f,'record')} onKeyDown={createRecordOnEnter}><FieldInput field={f} references={references} value={Object.hasOwn(values,f.id)?values[f.id]??'':''} live={!!recordDraftTarget}
            onFocus={()=>{if(recordDraftTarget&&!discrete)beginRecordField(f);}}
            onBlur={()=>{if(liveRecordGroup.current?.fieldId===f.id){liveInputs.close(liveRecordGroup.current.id);liveRecordGroup.current=undefined;}}}
            onCompositionStart={()=>{if(liveRecordGroup.current?.fieldId===f.id)liveRecordGroup.current.composing=true;}}
            onCompositionEnd={value=>{if(liveRecordGroup.current?.fieldId===f.id)liveRecordGroup.current.composing=false;queueRecordField(f,value);}}
            onChange={value=>recordDraftTarget?queueRecordField(f,value,discrete):changeRecordValues({...values,[f.id]:value})}/>
            {currentRecord&&(literature?<FieldLiterature key={literatureKey} fieldLabel={f.label??f.id} sourceIds={literature.fields.find(item=>item.fieldId===f.id)?.sourceIds??[]} options={fieldReferences['source-reference']} disabled={projectReadOnly} title={literatureDrafts[literatureKey]??''} confirmedTitle={confirmedLiterature[literatureKey]} outcomePending={historyOutcome?.session===draftSession} onTitleChange={value=>{if(confirmedLiterature[literatureKey]!==undefined&&value!==confirmedLiterature[literatureKey])setConfirmedLiterature(previous=>{const next={...previous};delete next[literatureKey];return next;});changeLiteratureDraft(literatureKey,value);}} onRequestClose={close=>{requestDraftAction({kind:'record',session:draftSession,recordId:currentRecord.id},!!literatureDrafts[literatureKey]?.trim(),'close',()=>{changeLiteratureDraft(literatureKey,'');close();});}} onChange={action=>editFieldLiterature(currentRecord.id,f.id,action)}/>:<p role="alert">资料文献关联包含无法识别的数据，不能修改关联。</p>)}
          </div>;
        }):<label className="field">名称<input ref={firstNodeName} autoFocus={empty&&!types.length} value={values.name??''} onKeyDown={createRecordOnEnter} onChange={event=>changeRecordValues({...values,name:event.target.value})} placeholder="未命名节点"/></label>}
        {!recordDraftTarget&&<EditButton className="primary" disabled={historyOutcome?.session===draftSession||!!recordLayerId&&!(explicitRecordLayer?.visible||recordLayerId===revealedEditingLayer)} ref={createRecordButton} onAction={createRecord}>{firstNodeForm?'创建节点':'创建新记录'}</EditButton>}
        {recordDraftTarget&&selectedRecord&&!semanticConfig&&selectedNodeDisplay&&<p className="help">下方坐标仅影响「{layerName(selectedNodeDisplay.layerId)}」中的此处显示。</p>}
        {ws&&selectedRecord&&!semanticConfig&&<RecordPositionPanel key={JSON.stringify([viewScopeId,selectedRecord.id])}
          recordId={selectedRecord.id} name={selectedName} position={selectedNodeDisplay&&authoredConfig?authoredConfig.nodeDisplays.find(node=>node.id===selectedNodeDisplay.nodeDisplayId)?.position:ws.view.positions[selectedRecord.id]}
          canUndo={canPanelUndo} canRedo={canPanelRedo} historyBlocked={editorDraftDirty} onDraftChange={setPositionHistoryDraft} onDraftInput={touchEditorDraft}
          draftCache={invalidPositionValues} draftKey={JSON.stringify([draftSession,ws.view.id,selectedRecord.id,selectedNodeDisplay?.nodeDisplayId])} outcomePending={historyOutcome?.session===draftSession} inputRevision={liveInputRevision}
          onLivePosition={(value,group,cancel,axis,input)=>queuePosition(value,group,cancel,ws.view.id,selectedRecord.id,selectedNodeDisplay?.nodeDisplayId,axis,input)} onEdit={persistViewChange}/>}
        {recordDraftTarget&&<button type="button" className="zoom-chip" onClick={()=>startNewRecord()}>新建记录</button>}
        {ws&&<div data-record-import><InstanceImportPanel onPreview={async content=>{
          await liveInputs.idle();const current=latestWorkspace.current,session=currentSession();
          if(!current||writingWorkspace.current||projectReadOnly||liveInputs.hasUnprocessed(session))throw Error('请先处理当前输入，再预览实例导入。');
          const plan=await projectService.previewInstanceImport(content);
          if(latestWorkspace.current!==current)throw Error('工作区已变化，请重新预览实例导入');return plan;
        }} onImport={async plan=>{
          const current=latestWorkspace.current;
          await liveInputs.idle();const session=currentSession();
          if(!current||writingWorkspace.current||projectReadOnly||latestWorkspace.current!==current||liveInputs.hasUnprocessed(session))
            throw Error('工作区已变化，请重新预览实例导入');
          try{
            await submitEdit(current,{commit:()=>projectService.commitInstanceImport(plan)});
          }catch(error){
            if(error instanceof Error&&/stale|baseline|缓存|其他标签页|changed/i.test(error.message))throw Error('工作区已变化，请重新预览实例导入');
            throw error;
          }
          touchEditorDraft();setNotice('实例已导入，可撤销本次导入');
        }}/></div>}
      </div>}
      {mode==='relation'&&<div className="form relation-editor">
        <span className="sr-only" role="status">{relationParticipantNotice}</span>
        {canvasLinkCompletion&&<div className="relation-endpoints" role="status">
          <span>起点 <strong>{referenceRecordNames.get(canvasLinkCompletion.sourceRecordId)??'未命名节点'}</strong></span>
          <span>终点 <strong>{referenceRecordNames.get(canvasLinkCompletion.targetRecordId)??'未命名节点'}</strong></span>
        </div>}
        <fieldset className="relation-draft-fields" disabled={savingRelation} data-inspector-navigation>
          <ReferenceSelect label="现有关系" value={editingRelation?.id??''} placeholder="新建关系" onChange={showRelation}
            options={relationReferences()}/>
        </fieldset>
        {editingRelation&&snapshot?.relations.get(editingRelation.id)?.mailuoSemantics&&directPair(editingRelation)
          ?relationDetails(snapshot.relations.get(editingRelation.id)!):<>
        <fieldset className="relation-draft-fields" disabled={savingRelation}>
        <label className="field">关系类型<select value={relationType} disabled={!!editingRelation} onChange={e=>{
          setRelationType(e.target.value);
          setActiveRelationRole(null);
          setRelRoles({});setRelationDisplayChoices({});
          setRelationValues({});
        }}><option value="">待分类关系</option>{relationTypeOptions.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        {!editingRelation&&!canvasLinkCompletion&&authoringLayerSelector()}
        {Object.entries(relationDraftType?.roles??{}).map(([role,rule])=>{
          const participants=relRoles[role]??[],title=roleLabel(role,rule.label);
          const name=(id:string)=>referenceRecordNames.get(id)??'找不到原记录';
          const options=fieldReferences['record-reference'];
          return <RelationRolePicker key={role} rule={rule} title={title} participants={participants} name={name}
            options={rule.allowedTypes?.length?options.filter(record=>rule.allowedTypes!.includes(snapshot?.records.get(record.id)?.typeId??'')):options}
            picking={activeRelationRole===role} onPick={()=>setActiveRelationRole(current=>current===role?null:role)}
            onAdd={id=>addRelationParticipant(role,id)}
            onRemove={index=>{
              const id=participants[index]!;
              setRelRoles(old=>({...old,[role]:participants.filter((_,position)=>position!==index)}));
              markEditorDraft();setRelationError('');
              setRelationParticipantNotice('已移除'+title+'「'+name(id)+'」');
            }}/>;
        })}
        {!editingRelation&&authoredConfig&&Object.entries(relationDraftType?.roles??{}).flatMap(([role,rule])=>
          (relRoles[role]??[]).map(id=>{
            if(id===canvasLinkCompletion?.sourceRecordId||id===canvasLinkCompletion?.targetRecordId)return null;
            const displays=authoredConfig.nodeDisplays.filter(node=>(canvasLinkCompletion||node.layerId===authoringLayer?.id)&&node.entityId===id);
            if(displays.length<=1)return null;
            const key=JSON.stringify([role,id]),name=referenceRecordNames.get(id)??'找不到原记录';
            return <label key={key} className="field">{roleLabel(role,rule.label)}「{name}」的显示位置
              <select value={relationDisplayChoices[key]??''} onChange={event=>{
                const display=event.currentTarget.value;
                setRelationDisplayChoices(old=>({...old,[key]:display}));markEditorDraft();setRelationError('');
              }}>
                <option value="">请选择</option>{displays.map((display,position)=><option key={display.id} value={display.id}>第 {position+1} 处{display.position?`（${display.position.x}, ${display.position.y}）`:''}</option>)}
              </select>
            </label>;
          }))}
        {chosenRelation?.fields?.map(f=>{const references=referencesFor(f),discrete=!!references||f.dataType==='boolean'||!!f.validation?.choices;
          return <div key={f.id} data-live-property={editingRelation?'true':undefined} onKeyDownCapture={event=>resumeFieldOnEnter(event,f,'relation')}><FieldInput field={f} references={references} value={Object.hasOwn(relationValues,f.id)?relationValues[f.id]??'':''} live={!!editingRelation}
            onFocus={()=>{if(editingRelation&&!discrete)beginRelationField(f);}}
            onBlur={()=>{if(liveRelationGroup.current?.fieldId===f.id){liveInputs.close(liveRelationGroup.current.id);liveRelationGroup.current=undefined;}}}
            onCompositionStart={()=>{if(liveRelationGroup.current?.fieldId===f.id)liveRelationGroup.current.composing=true;}}
            onCompositionEnd={value=>{if(liveRelationGroup.current?.fieldId===f.id)liveRelationGroup.current.composing=false;if(editingRelation)queueRelationField(f,value);}}
            onChange={value=>{if(editingRelation)queueRelationField(f,value,discrete);else{setRelationValues(old=>({...old,[f.id]:value}));}}}/></div>;
        })}
        </fieldset>
        {(!editingRelation||editorDraftDirty)&&<footer className="relation-save-footer">
          {relationError&&<p role="alert">{relationError}</p>}
          <button type="button" disabled={savingRelation} onClick={()=>changeMode('explore',false,()=>{loadRelationDraft(undefined);})}>取消</button>
          <EditButton className="primary" disabled={savingRelation||historyOutcome?.session===draftSession}
            onAction={()=>createRelation()}>{editingRelation?'保存参与者':'建立关系'}</EditButton>
        </footer>}
        </>}
      </div>}
      {mode==='source'&&<div className="form source-library">
        <details ref={sourceComposer} className="source-composer" key={editingSource?.id??'new'} open><summary>{editingSource?'编辑来源':'新增来源'}</summary><label className="field">来源标题<input data-live-property={editingSource?'true':undefined} value={sourceTitle} disabled={projectReadOnly} onKeyDown={event=>createSourceOnEnter(event,'title')} onFocus={()=>beginSourceField('title')} onBlur={()=>{if(liveSourceGroup.current)liveInputs.close(liveSourceGroup.current.id);liveSourceGroup.current=undefined;}} onCompositionStart={()=>{if(liveSourceGroup.current)liveSourceGroup.current.composing=true;}} onCompositionEnd={e=>{if(liveSourceGroup.current)liveSourceGroup.current.composing=false;if(editingSource)queueSourceField('title',e.currentTarget.value);}} onChange={e=>editingSource?queueSourceField('title',e.target.value):(setSourceTitle(e.target.value),markEditorDraft())}/></label><label className="field">链接或档案定位<input data-live-property={editingSource?'true':undefined} value={sourceUri} disabled={projectReadOnly} onKeyDown={event=>createSourceOnEnter(event,editingSource?.locator??'uri')} onFocus={()=>{if(editingSource)beginSourceField(editingSource.locator);}} onBlur={()=>{if(liveSourceGroup.current)liveInputs.close(liveSourceGroup.current.id);liveSourceGroup.current=undefined;}} onCompositionStart={()=>{if(liveSourceGroup.current)liveSourceGroup.current.composing=true;}} onCompositionEnd={e=>{if(liveSourceGroup.current)liveSourceGroup.current.composing=false;if(editingSource)queueSourceField(editingSource.locator,e.currentTarget.value);}} onChange={e=>editingSource?queueSourceField(editingSource.locator,e.target.value):(setSourceUri(e.target.value),markEditorDraft())}/></label>{editingSource&&<details><summary>引用此来源的专题主张</summary><ul>{(ws?.contexts??[]).flatMap(document=>document.claims
        .filter(claim=>claim.evidence.sourceIds.includes(editingSource.id))
        .map(claim=><li key={claim.id}>{document.context.label} · {claim.statement}</li>))}</ul></details>}
        {!editingSource&&<>
          <SourceTextInput disabled={projectReadOnly} file={sourceFile} text={sourceText} onPick={selectSourceText}
            onEdit={value=>{
              if(!value||sourceFile?.loading){sourceFileRead.current++;setSourceFile(undefined);}
              setSourceText(value);markEditorDraft();
            }}/>
          <div className="source-commit">
            <EditButton className="primary" ref={createSourceButton} disabled={projectReadOnly||sourceFile?.loading} onAction={saveSource}>
              {sourceFile&&!sourceFile.loading?'确认添加资料':'创建来源'}
            </EditButton>{' '}
            {editorDraftDirty&&<button type="button" onClick={()=>loadSource('',false,true)}>取消</button>}
          </div>
        </>}

        {editingSource&&<button disabled={projectReadOnly} onClick={()=>loadSource('')}>新建来源</button>}
        </details>
        {!!snapshot?.sources.size&&<h2>来源目录</h2>}
        {workspaceCitations?.evidence&&<SourceSearch snapshot={workspaceCitations.evidence}
          sourceName={id=>referenceSourceNames.get(id)??'未命名来源'} recordName={id=>referenceRecordNames.get(id)??'找不到记录'}/>}
        {sourceCatalog.map(source=><details className="source-entry" key={source.id}
          ref={source.id===catalogTarget?.id?catalogEntry:undefined} open={source.id===catalogTarget?.id?true:undefined}>
          <summary>{referenceSourceNames.get(source.id)}</summary>
          <button disabled={projectReadOnly} onClick={()=>loadSource(source.id)}>编辑此来源</button>
          <dl>{Object.entries(source).filter(([key,value])=>key!=='title'&&key!=='id'&&typeof value==='string'&&value).map(([key,value])=><div key={key}>
            <dt>{({url:'链接',uri:'链接或档案定位',archive_id:'档案号',date:'日期',evidence_level:'证据层级',reviewStatus:'审核状态',note:'说明'} as Record<string,string>)[key]??key}</dt>
            <dd>{(key==='url'||key==='uri')&&/^https?:\/\//i.test(String(value))?<SourceLink href={String(value)}>{String(value)}</SourceLink>:key==='reviewStatus'&&value==='unverified'?'未核实':String(value)}</dd>
          </div>)}</dl>
          {workspaceCitations?.evidence&&<SourceVersionEditor extract={extract} sourceId={source.id} saving={savingCitation||projectReadOnly} reveal={source.id===catalogTarget?.id?catalogTarget:undefined}
            versions={catalogVersions.get(source.id)??[]}
            onSave={version=>commitCitation({type:'source.version.upsert',value:version})}/>}
          <details><summary>技术信息</summary><dl><div><dt>来源 ID</dt><dd>{source.id}</dd></div></dl></details>
        </details>)}
        <details><summary>批量导入来源</summary><label className="field">来源 JSONL<textarea ref={sourceImport} disabled={projectReadOnly} rows={5} placeholder="每行一条来源，填写 id 和 title；链接或档案定位可选"/></label><button disabled={projectReadOnly} onClick={importSources}>导入来源</button></details>
      </div>}
    </section>}
      {inspector.grip}
    </aside>
    {fusionSelection&&(()=>{
      const stillCurrent=()=>fusionSelection.session===currentSession()&&latestWorkspace.current?.view.id===fusionSelection.viewId&&revisionClock.current===fusionSelection.revision&&sameValue(canvasSelectionRef.current,fusionSelection.items);
      return <RecordFusionPanel key={JSON.stringify([fusionSelection.session,fusionSelection.viewId,fusionSelection.items])} stale={!stillCurrent()} separated={fusionSelection.separated} revision={fusionSelection.revision} view={fusionSelection.view} nodes={fusionSelection.nodes} records={fusionSelection.records} types={fusionSelection.types} snapshot={fusionSelection.snapshot} appearances={fusionSelection.appearances}
        relationTypes={fusionSelection.relationTypes} labelField={fusionSelection.labelField}
        recordName={id=>fusionSelection.recordNames.get(id)??'未命名对象'} sourceName={id=>fusionSelection.sourceNames.get(id)??`找不到来源（${id}）`} relationName={id=>fusionSelection.relationNames.get(id)??'找不到关系'} roleName={(id,role)=>fusionSelection.roleNames.get(JSON.stringify([id,role]))??'未命名角色'} viewName={id=>fusionSelection.viewNames.get(id)??'未命名视图'}
        renderField={(field,value,onChange)=><FieldInput field={field} value={value} onChange={onChange} references={field.dataType==='source-reference-list'?fusionSelection.references['source-reference']:field.dataType==='source-reference'||field.dataType==='record-reference'?fusionSelection.references[field.dataType]:undefined}/>} parse={parseFieldValue}
        onPreview={async operation=>{await liveQueue.current;if(!stillCurrent()||hasContextRestoreDraft(fusionSelection.session))throw Error('项目、选择或输入已变化，请重新选择。');const result=await projectService.previewFusion(operation);if(!stillCurrent())throw Error('选择已变化，请重新选择。');return result;}}
        onCommit={async(operation,preview)=>{await liveQueue.current;const current=latestWorkspace.current;if(!current||!stillCurrent()||hasContextRestoreDraft(fusionSelection.session))throw Error('项目、选择或输入已变化，请重新预览。');
          await liveInputs.idle();if(liveInputs.hasUnprocessed(fusionSelection.session)||writingWorkspace.current||!stillCurrent())throw Error('请先核对并处理已接受的输入。');
          await submitEdit(current,{commit:()=>projectService.commitFusion(preview),canCommit:stillCurrent});
          const chosen=fusionSelection.items.find(item=>item.nodeDisplayId===operation.keepDisplayId)!;const next={...chosen,recordId:operation.keepRecordId};replaceSelection([next]);setSearchPicked([]);setActiveBatch(undefined);setBatchFieldKeys([]);setFusionSelection(undefined);setFusionDraftDirty(false);setNotice('已融合对象，可撤销。');}}
        onSeparate={async separate=>{await liveQueue.current;const current=latestWorkspace.current;if(!current||!stillCurrent())throw Error('项目或选择已变化，请重新选择。');await submitEdit(current,{
          action:{kind:'edit',operations:[{type:'record.separation.set',recordIds:fusionSelection.items.map(item=>item.recordId),separate}]},
          canCommit:stillCurrent
        });setFusionSelection(previous=>previous===fusionSelection?{...previous,revision:revisionClock.current,separated:separate}:previous);setNotice(separate?'已设为不同对象，可撤销；比较输入仍保留。':'已取消保持分开，可撤销；比较输入仍保留。');}} onDraftChange={()=>setFusionDraftDirty(true)} onClose={()=>{setFusionSelection(undefined);setFusionDraftDirty(false);}}/>;
    })()}
    {stylePanelOpen&&ws&&snapshot&&<AuthoredEdgeStylePanel view={styleDraftView(ws.view)} snapshot={snapshot}
      selection={lineStyleTarget??latestLine.current??{displayId:''}}
      workspaceToken={ws.editor} sessionKey={draftSession} inputDrafts={styleRawDrafts()} requestedScope={requestedStyle?.kind==='edge'?requestedStyle:undefined} outcomePending={historyOutcome?.session===draftSession} recordName={id=>referenceRecordNames.get(id)??'找不到原记录'} relationName={relationName}
      roleName={(role,relation)=>canvasRoleName(relation.id,role)}
      relationTypeName={id=>relationTypes.find(type=>type.id===id)?.label??'未命名关系类型'}
      relationFieldName={(typeId,fieldId)=>relationTypes.find(type=>type.id===typeId)?.fields.find(field=>field.id===fieldId)?.label??'未命名字段'}
      inputGroups={liveInputs} onLive={queueStyleEdit} onRaw={queueStyleRaw} canUndo={styleHistoryReady&&canPanelUndo} canRedo={styleHistoryReady&&canPanelRedo} onDraftChange={setEdgeHistoryDraft}
      onHistory={applyStyleHistory} onClose={()=>{setRequestedStyle(undefined);setStylePanelOpen(false);}}/>}
    {import.meta.env.DEV&&inspectOpen&&<InspectPanel selection={inspectSelection()} onClose={()=>setInspectOpen(false)}
      camera={()=>spatialControls.current?.cameraState()}
      canvas={()=>document.querySelector<HTMLCanvasElement>('.spatial-canvas-host canvas')??undefined}/>}
    {nodeStyleOpen&&ws&&snapshot&&<AuthoredNodeStylePanel view={styleDraftView(ws.view)} snapshot={snapshot} schema={panelData!.definitions}
      nodeDisplayId={selectedStyleNode?.nodeDisplayId??latestNodeDisplay.current??''} workspaceToken={ws.editor} sessionKey={draftSession} requestedScope={requestedStyle?.kind==='node'?requestedStyle:undefined} outcomePending={historyOutcome?.session===draftSession}
      inputGroups={liveInputs} onLive={queueStyleEdit} onRaw={queueStyleRaw}
      recordName={id=>referenceRecordNames.get(id)??'找不到原记录'} sourceName={id=>referenceSourceNames.get(id)??'找不到原来源'}
      canUndo={styleHistoryReady&&canPanelUndo} canRedo={styleHistoryReady&&canPanelRedo} onDraftChange={setNodeHistoryDraft}
      onHistory={applyStyleHistory} onClose={()=>{setRequestedStyle(undefined);setNodeStyleOpen(false);}}/>}
    {copyDisplayIds&&ws&&snapshot&&<LayerCopyPanel key={viewScopeId} view={ws.view} snapshot={snapshot} selectedDisplayIds={copyDisplayIds}
      recordName={id=>referenceRecordNames.get(id)??'找不到原记录'}
      recordMatchName={id=>getName(snapshot.records.get(id),ws.presentation)||'未命名记录'}
      relationName={relationName} onPreview={previewLayerCopy} onApply={applyLayerCopy} onClose={()=>{copyPlanRef.current=undefined;setCopyDisplayIds(undefined);}}/>}
    {layerWorkspaceMode==='edit'&&cutPanelOpen&&cutMark&&ws&&authoredConfig&&cutMark.session===draftSession&&<CutPastePanel
      key={JSON.stringify([cutMark.session,ws.view.id,cutMark.nodes.map(node=>node.id)])} nodes={cutMark.nodes} moveUnder={topicTools.moveUnder}
      layers={authoredConfig.layers.map(layer=>({id:layer.id,name:layer.name}))} initialLayerId={ws.view.id===cutMark.viewId?cutMark.initialLayerId:authoringLayer?.id??authoredConfig.layers[0]?.id??''}
      roleName={canvasRoleName} relationName={relationName} recordName={id=>referenceRecordNames.get(id)??'找不到原记录'}
      onInvalidate={()=>{projectService.cancelCutPreview();cutPreviewSelection.current=undefined;}}
      onPreview={async (targets,removeTransitions)=>{
        const selection=structuredClone(canvasSelectionRef.current);await liveQueue.current;
        await liveInputs.idle();if(liveInputs.hasUnprocessed(draftSession))throw Error('请先核对并处理已接受的输入。');
        if(cutMark.session!==currentSession()||latestWorkspace.current?.view.id!==ws.view.id||!sameValue(selection,canvasSelectionRef.current))
          throw Error('项目、视图或选择已变化，请重新预览。');
        const result=await projectService.previewCut(ws.view.id,targets,removeTransitions);
        if(!sameValue(selection,canvasSelectionRef.current)){projectService.cancelCutPreview();throw Error('选择已变化，请重新预览。');}
        cutPreviewSelection.current=selection;return result;
      }} onConfirm={async preview=>{
        await liveQueue.current;
        await liveInputs.idle();if(liveInputs.hasUnprocessed(draftSession))throw Error('请先核对并处理已接受的输入。');
        const layoutChanges=preview.requiresConfirmation??[];
        if(layoutChanges.length&&!await confirmManualLayout(layoutChanges))return;
        if(!cutPreviewSelection.current||!sameValue(cutPreviewSelection.current,canvasSelectionRef.current)||
          cutMark.session!==currentSession()||latestWorkspace.current?.view.id!==ws.view.id)
          throw Error('项目、视图或选择已变化，请重新预览。');
        if(writingWorkspace.current)throw Error('请等待当前操作完成。');
        await submitEdit(ws,{commit:()=>projectService.confirmCut(ws.view.id,preview,JSON.stringify(cutPreviewSelection.current),layoutChanges.length>0)});
        setCutMark(undefined);setCutPanelOpen(false);setNotice('已粘贴，可撤销。');
      }} onCancel={()=>{projectService.cancelCutPreview();cutPreviewSelection.current=undefined;setCutPanelOpen(false);}}/>}


    {notice&&!restoreWriting&&queuedRestoreChoice?.session!==draftSession&&<div className="toast" role="status" onClick={()=>setNotice('')}>{notice}</div>}
  </div></>;
}

export {App};
export default App;
