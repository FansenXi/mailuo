import {InspectPanel} from '../../InspectPanel';
import {AuthoredEdgeStylePanel} from '../../AuthoredEdgeStylePanel';
import {AuthoredNodeStylePanel} from '../../AuthoredNodeStylePanel';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState, 'styles' | 'session' | 'catalog' | 'lineSelection' | 'live' | 'dock' | 'viewport'> &
  Pick<WorkspaceModel, 'history' | 'catalogLabels'> &
  Pick<EditOperations, 'viewInput' | 'inspectLine' | 'positionEditor'> &
  Pick<WorkspaceActions, 'connectionStyle' | 'undoRedo' | 'readingActions'>;

export function StyleDialogs({
  styles: {
    stylePanelOpen, requestedStyle, setEdgeHistoryDraft, setRequestedStyle, setStylePanelOpen, nodeStyleOpen,
    setNodeHistoryDraft, setNodeStyleOpen
  },
  session: {ws, draftSession},
  catalog: {snapshot, panelData},
  lineSelection: {latestLine},
  live: {liveInputs},
  dock: {inspectOpen, setInspectOpen},
  viewport: {spatialControls, latestNodeDisplay},
  history: {historyOutcome, canPanelUndo, canPanelRedo},
  catalogLabels: {referenceRecordNames, canvasRoleName, relationTypes, referenceSourceNames},
  viewInput: {styleDraftView, styleRawDrafts, queueStyleEdit, queueStyleRaw},
  inspectLine: {relationName},
  positionEditor: {selectedStyleNode},
  connectionStyle: {lineStyleTarget},
  undoRedo: {styleHistoryReady, applyStyleHistory},
  readingActions: {inspectSelection},
}: Inputs) {
  return (
    <>
      {stylePanelOpen && ws && snapshot && (
        <AuthoredEdgeStylePanel
          view={styleDraftView(ws.view)}
          snapshot={snapshot}
          selection={lineStyleTarget ?? latestLine.current ?? {displayId: ''}}
          workspaceToken={ws.editor}
          sessionKey={draftSession}
          inputDrafts={styleRawDrafts()}
          requestedScope={requestedStyle?.kind === 'edge' ? requestedStyle : undefined}
          outcomePending={historyOutcome?.session === draftSession}
          recordName={(id) => referenceRecordNames.get(id) ?? '找不到原记录'}
          relationName={relationName}
          roleName={(role, relation) => canvasRoleName(relation.id, role)}
          relationTypeName={(id) => relationTypes.find((type) => type.id === id)?.label ?? '未命名关系类型'}
          relationFieldName={(typeId, fieldId) =>
            relationTypes.find((type) => type.id === typeId)?.fields.find((field) => field.id === fieldId)?.label ?? '未命名字段'
          }
          inputGroups={liveInputs}
          onLive={queueStyleEdit}
          onRaw={queueStyleRaw}
          canUndo={styleHistoryReady && canPanelUndo}
          canRedo={styleHistoryReady && canPanelRedo}
          onDraftChange={setEdgeHistoryDraft}
          onHistory={applyStyleHistory}
          onClose={() => {
            setRequestedStyle(undefined);
            setStylePanelOpen(false);
          }}
        />
      )}
      {import.meta.env.DEV && inspectOpen && (
        <InspectPanel
          selection={inspectSelection()}
          onClose={() => setInspectOpen(false)}
          camera={() => spatialControls.current?.cameraState()}
          canvas={() => document.querySelector<HTMLCanvasElement>('.spatial-canvas-host canvas') ?? undefined}
        />
      )}
      {nodeStyleOpen && ws && snapshot && (
        <AuthoredNodeStylePanel
          view={styleDraftView(ws.view)}
          snapshot={snapshot}
          schema={panelData!.definitions}
          nodeDisplayId={selectedStyleNode?.nodeDisplayId ?? latestNodeDisplay.current ?? ''}
          workspaceToken={ws.editor}
          sessionKey={draftSession}
          requestedScope={requestedStyle?.kind === 'node' ? requestedStyle : undefined}
          outcomePending={historyOutcome?.session === draftSession}
          inputGroups={liveInputs}
          onLive={queueStyleEdit}
          onRaw={queueStyleRaw}
          recordName={(id) => referenceRecordNames.get(id) ?? '找不到原记录'}
          sourceName={(id) => referenceSourceNames.get(id) ?? '找不到原来源'}
          canUndo={styleHistoryReady && canPanelUndo}
          canRedo={styleHistoryReady && canPanelRedo}
          onDraftChange={setNodeHistoryDraft}
          onHistory={applyStyleHistory}
          onClose={() => {
            setRequestedStyle(undefined);
            setNodeStyleOpen(false);
          }}
        />
      )}
    </>
  );
}
