import type {WorkbenchState} from './useWorkbenchState';
import type {WorkspaceModel} from './useWorkspaceModel';
import type {EditOperations} from './useEditOperations';
import type {WorkspaceActions} from './useWorkspaceActions';
import {createFileMenu} from './project/createFileMenu';
import {createReadingControls} from './reading/createReadingControls';
import {WorkspaceStatus} from './project/WorkspaceStatus';
import {WorkbenchFrame} from './panels/WorkbenchFrame';
import {WritingShelf} from './writing/WritingShelf';
import {WorkspaceHeader} from './panels/WorkspaceHeader';
import {WorkspaceMenus} from './panels/WorkspaceMenus';
import {ProjectDialogs} from './project/ProjectDialogs';
import {RelationDialogs} from './relations/RelationDialogs';
import {HierarchyDock} from './panels/HierarchyDock';
import {KnowledgeSearch} from './search/KnowledgeSearch';
import {LayersAndTopics} from './layers/LayersAndTopics';
import {CanvasFrame} from './canvas/CanvasFrame';
import {CanvasToolbar} from './canvas/CanvasToolbar';
import {WorkspaceScene} from './canvas/WorkspaceScene';
import {DeletionDialogs} from './canvas/DeletionDialogs';
import {CanvasCreation} from './canvas/CanvasCreation';
import {InspectorDock} from './panels/InspectorDock';
import {LayerSummary} from './layers/LayerSummary';
import {RelationInspector} from './relations/RelationInspector';
import {RecordInspector} from './reading/RecordInspector';
import {DisplayCommands} from './canvas/DisplayCommands';
import {BatchPositionFields} from './canvas/BatchPositionFields';
import {BatchFieldEditor} from './search/BatchFieldEditor';
import {LayerProperties} from './layers/LayerProperties';
import {EditorForm} from './panels/EditorForm';
import {PositionFields} from './canvas/PositionFields';
import {ContextEditor} from './context/ContextEditor';
import {TypeEditor} from './schema/TypeEditor';
import {RecordForm} from './records/RecordForm';
import {RelationForm} from './relations/RelationForm';
import {SourceForm} from './sources/SourceForm';
import {FusionDialog} from './records/FusionDialog';
import {StyleDialogs} from './layers/StyleDialogs';
import {TransferDialogs} from './canvas/TransferDialogs';
import {Notice} from './panels/Notice';

interface Inputs {
  state: WorkbenchState;
  model: WorkspaceModel;
  edits: EditOperations;
  actions: WorkspaceActions;
}

export default function Workbench({state, model, edits, actions}: Inputs) {
  const {
    session, dock, files, drafts, transitions, selection, creation, clipboard, positions, viewport, searchForm,
    layers, styles, reader, records, relations, lineSelection, schemaForm, sources, research, deletion,
    feedback, fusion, live, catalog
  } = state;
  const {
    draftStatus, history, tools, projectMenu, views, positionScope, readingPlan, authoredScene, catalogLabels,
    contextProjection, scene, selectedItems, travel, readingSelection, sourceIndex
  } = model;
  const {
    draftActions, viewInput, contextInput, choicePrompt, batchEdit, layerFocus, positionInput, fields,
    nodeCreation, citations, removeSelection, preview, positionEditor, batchPosition, drag, activeLayer,
    schemaEditor, sourceEditor, modeSwitch, inspectLine
  } = edits;
  const {
    undoRedo, linkDrawing, connectionStyle, navigation, lineOptions, finder, layerChanges, removal,
    relationEditor, acceptChoice, semantics, availability, visits, selectNode, zoomTravel, visibility,
    recordEditor, viewNavigation, recoveryActions, contextNavigation, searchSelection, readingActions,
    lineDetails, sessionSync, batchFields, compare, contents, panels, writerActions, topicCommands,
    branchTransfer, writerWindows, canvasCommands
  } = actions;

  const fileMenu = createFileMenu({
    session, viewport, files, feedback, layers, research, creation, clipboard, catalogLabels, authoredScene,
    draftStatus, history
  });
  const readingControls = createReadingControls({
    reader, selection, layers, readingPlan, readingSelection, travel, views, catalogLabels, availability,
    visits
  });
  return <>
    <WorkspaceStatus {...{
      selection, session, live, drafts, feedback, catalog, history, projectMenu, canvasCommands, topicCommands,
      recoveryActions, sessionSync, availability, navigation
    }}/>
    <WorkbenchFrame {...{
      reader, files, searchForm, layers, selection, viewport, dock, session, clipboard, styles, creation,
      readingSelection, history, panels, topicCommands, canvasCommands
    }}>
      <WritingShelf {...{
        dock, selection, layers, catalogLabels, inspectLine, topicCommands, writerWindows, panels,
        connectionStyle
      }}/>
      <WorkspaceHeader {...{
        layers, relations, files, creation, styles, clipboard, dock, reader, session, drafts, transitions,
        live, lineSelection, research, searchForm, feedback, views, tools, readingPlan, history, projectMenu,
        catalogLabels, readingSelection, modeSwitch, preview, navigation, availability, visits, undoRedo,
        searchSelection, connectionStyle, branchTransfer, viewNavigation, readingControls, fileMenu
      }}>
        <WorkspaceMenus {...{
          session, files, creation, layers, styles, clipboard, relations, research, searchForm, reader, live,
          dock, selection, transitions, catalog, schemaForm, viewport, fusion, tools, views, authoredScene,
          catalogLabels, draftStatus, history, readingSelection, modeSwitch, inspectLine, sourceEditor,
          canvasCommands, topicCommands, layerChanges, availability, recordEditor, searchSelection,
          relationEditor, lineOptions, contextNavigation, panels, writerActions, fileMenu
        }}/>
      </WorkspaceHeader>
      <ProjectDialogs {...{
        files, session, catalog, live, research, feedback, layers, dock, creation, styles, clipboard, reader,
        searchForm, transitions, drafts, views, catalogLabels, history, draftStatus, projectMenu, modeSwitch,
        viewNavigation, navigation, fileMenu
      }}/>
      <RelationDialogs {...{
        relations, catalog, tools, catalogLabels, views, choicePrompt, inspectLine, linkDrawing, lineDetails,
        semantics, acceptChoice, relationEditor
      }}/>
      <HierarchyDock {...{
        dock, reader, files, relations, layers, tools, catalogLabels, views, panels, availability,
        layerChanges
      }}>
        <KnowledgeSearch {...{
          files, relations, searchForm, dock, feedback, live, selection, catalog, viewport, reader, session,
          drafts, layers, clipboard, lineSelection, catalogLabels, tools, authoredScene, readingPlan, travel,
          views, inspectLine, finder, searchSelection, viewNavigation, availability, layerChanges, visits
        }}/>
        <LayersAndTopics {...{
          viewport, selection, layers, session, reader, files, creation, transitions, styles, clipboard,
          searchForm, relations, drafts, positions, contextProjection, selectedItems, views, readingSelection,
          travel, authoredScene, readingPlan, catalogLabels, layerFocus, activeLayer, contextNavigation,
          contents, connectionStyle, readingActions, selectNode, viewNavigation, visibility, availability,
          layerChanges
        }}/>
      </HierarchyDock>
      <CanvasFrame {...{
        viewport, dock, files, relations, transitions, layers, styles, tools, authoredScene, positionEditor,
        selectNode
      }}>
        <CanvasToolbar {...{
          layers, transitions, session, files, creation, styles, clipboard, searchForm, research, relations,
          viewport, feedback, catalog, views, tools, selectedItems, catalogLabels, readingPlan,
          readingSelection, travel, modeSwitch, preview, nodeCreation, linkDrawing, visits, canvasCommands,
          availability, selectNode, searchSelection, readingControls
        }}/>
        <WorkspaceScene {...{
          session, transitions, searchForm, viewport, research, reader, layers, selection, dock, catalog,
          lineSelection, creation, drafts, relations, scene, catalogLabels, tools, authoredScene, views,
          contextProjection, readingSelection, readingPlan, history, travel, positionEditor, nodeCreation,
          drag, inspectLine, panels, selectNode, finder, readingActions, zoomTravel
        }}/>
        <DeletionDialogs {...{
          deletion, catalog, session, catalogLabels, views, removeSelection, inspectLine, removal
        }}/>
        <CanvasCreation {...{
          transitions, session, files, layers, styles, clipboard, records, sources, creation, viewport, live,
          drafts, catalogLabels, selectedItems, views, history, modeSwitch, nodeCreation, draftActions,
          topicCommands, availability, writerActions, navigation
        }}/>
      </CanvasFrame>
      <InspectorDock {...{
        transitions, layers, reader, files, relations, feedback, schemaForm, records, catalog, dock, selection,
        research, tools, authoredScene, readingSelection, catalogLabels, views, inspectLine, positionEditor,
        modeSwitch, panels, linkDrawing, connectionStyle, lineDetails, relationEditor, recordEditor,
        topicCommands
      }}>
        {transitions.mode==='explore'&&!layers.layerEditorOpen&&<>
          <LayerSummary {...{
            transitions, layers, lineSelection, reader, session, files, research, creation, searchForm,
            catalogLabels, views, readingPlan, topicCommands, contents, layerChanges
          }}/>
          <RelationInspector {...{
            lineSelection, session, catalog, styles, reader, searchForm, layers, relations, dock, transitions,
            catalogLabels, views, inspectLine, citations, lineOptions, connectionStyle, lineDetails, removal
          }}/>
          <RecordInspector {...{
            clipboard, catalog, session, reader, layers, selection, searchForm, readingSelection, catalogLabels, views,
            selectedItems, travel, readingPlan, positionEditor, preview, citations, lineOptions, visits,
            readingActions, writerActions, topicCommands, removal, availability, canvasCommands, recordEditor,
            viewNavigation, readingControls
          }}>
            <DisplayCommands {...{
              selection, clipboard, session, layers, fusion, live, feedback, positions, research, styles,
              views, readingSelection, positionScope, selectedItems, catalogLabels, removeSelection,
              modeSwitch, positionEditor, branchTransfer, canvasCommands, contents, availability, compare,
              topicCommands, removal
            }}>
              <BatchPositionFields {...{
                files, relations, session, live, selection, positions, positionScope, tools, batchPosition
              }}/>
              <BatchFieldEditor {...{
                transitions, session, layers, clipboard, lineSelection, searchForm, selection, files,
                relations, live, catalogLabels, tools, batchEdit, batchFields, finder
              }}/>
            </DisplayCommands>
          </RecordInspector>
        </>}
        <LayerProperties {...{
          layers, session, catalog, live, feedback, drafts, scene, views, history, catalogLabels,
          positionInput, viewInput, inspectLine, layerChanges, lineOptions
        }}/>
        <EditorForm {...{transitions, relations, drafts, tools}}>
          <PositionFields {...{
            transitions, session, positions, drafts, live, catalogLabels, views, history, positionEditor,
            positionInput
          }}/>
          <ContextEditor {...{
            transitions, session, reader, layers, clipboard, styles, fusion, dock, research, catalog, live,
            drafts, selection, viewport, feedback, views, contextProjection, catalogLabels, history,
            authoredScene, draftActions, contextInput, lineOptions, contextNavigation, availability, contents,
            selectNode
          }}/>
          <TypeEditor {...{
            transitions, session, catalog, schemaForm, drafts, files, records, relations, feedback,
            authoredScene, catalogLabels, history, schemaEditor, draftActions
          }}/>
          <RecordForm {...{
            transitions, records, catalog, session, live, drafts, positions, feedback, selectedItems, views,
            catalogLabels, history, readingPlan, citations, draftActions, fields, positionInput, viewInput,
            topicCommands, availability, layerChanges, writerActions, recordEditor
          }}/>
          <RelationForm {...{
            transitions, relations, catalog, drafts, live, session, tools, catalogLabels, views, history,
            fields, modeSwitch, relationEditor, lineOptions, lineDetails, layerChanges, recordEditor
          }}/>
          <SourceForm {...{
            transitions, sources, session, live, drafts, catalog, catalogLabels, sourceIndex, sourceEditor,
            fields, citations, writerActions, navigation
          }}/>
        </EditorForm>
      </InspectorDock>
      <FusionDialog {...{fusion, session, selection, live, searchForm, feedback, history, availability}}/>
      <StyleDialogs {...{
        styles, session, catalog, lineSelection, live, dock, viewport, history, catalogLabels, viewInput,
        inspectLine, positionEditor, connectionStyle, undoRedo, readingActions
      }}/>
      <TransferDialogs {...{
        clipboard, session, catalog, layers, selection, live, feedback, views, catalogLabels, history,
        inspectLine, branchTransfer, topicCommands
      }}/>
      <Notice {...{feedback, research, session}}/>
    </WorkbenchFrame>
  </>;
}
