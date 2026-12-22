import {InspectPanel} from '../../InspectPanel';
import {AuthoredEdgeStylePanel} from '../../AuthoredEdgeStylePanel';
import {AuthoredNodeStylePanel} from '../../AuthoredNodeStylePanel';
import type {Styles} from './useStylesState';
import type {Session} from '../project/useSessionState';
import type {Catalog} from '../project/useCatalogState';
import type {ViewInput} from './createViewInput';
import type {ConnectionStyle} from './useConnectionStyle';
import type {LineSelection} from '../relations/useLineSelectionState';
import type {History} from '../project/useHistory';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {InspectLine} from '../relations/useInspectLine';
import type {Live} from '../drafts/useLiveState';
import type {ProjectBinding} from '../project/createProjectBinding';
import type {Dock} from '../panels/useDockState';
import type {ReadingActions} from '../reading/useReadingActions';
import type {Viewport} from '../canvas/useViewportState';
import type {PositionEditor} from '../canvas/usePositionEditor';

type Inputs = {
  styles: Styles; session: Session; catalog: Catalog; viewInput: ViewInput; connectionStyle: ConnectionStyle;
  lineSelection: LineSelection; history: History; catalogLabels: CatalogLabels; inspectLine: InspectLine;
  live: Live; projectBinding: ProjectBinding; dock: Dock; readingActions: ReadingActions; viewport: Viewport;
  positionEditor: PositionEditor;
};

export function StyleDialogs({
  styles: {
    stylePanelOpen, requestedStyle, setEdgeHistoryDraft, setRequestedStyle, setStylePanelOpen, nodeStyleOpen,
    setNodeHistoryDraft, setNodeStyleOpen
  },
  session: {ws, draftSession},
  catalog: {snapshot, panelData},
  viewInput: {styleDraftView, styleRawDrafts, queueStyleEdit, queueStyleRaw},
  connectionStyle: {lineStyleTarget},
  lineSelection: {latestLine},
  history: {historyOutcome, canPanelUndo, canPanelRedo},
  catalogLabels: {referenceRecordNames, canvasRoleName, relationTypes, referenceSourceNames},
  inspectLine: {relationName},
  live: {liveInputs},
  projectBinding: {styleHistoryReady, applyStyleHistory},
  dock: {inspectOpen, setInspectOpen},
  readingActions: {inspectSelection},
  viewport: {spatialControls, latestNodeDisplay},
  positionEditor: {selectedStyleNode},
}: Inputs){
  return <>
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
  </>;
}
