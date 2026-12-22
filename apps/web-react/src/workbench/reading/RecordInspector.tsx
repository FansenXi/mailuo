import type {ReactNode} from 'react';
import {evidenceStatusLabel} from '../../evidence-status';
import {otherLocations} from '../../reading-views';
import {ReadingLocations} from '../../ReadingLocations';
import {ReadingReturn} from '../../ReadingToolbar';
import {ReadingConnection} from '../../ReadingConnection';
import {ReadingObservations} from '../../ReadingObservations';
import {RecordReading} from '../../RecordReading';
import {ReadingDestinations} from '../../ReadingDestinations';
import {nodeDisplayRenderId} from '../../preview-reading';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {WorkspaceActions} from '../useWorkspaceActions';
import type {ReadingControls} from './createReadingControls';
import {RemoveDisplayButton} from '../canvas/DisplayCommands';

type Inputs =
  Pick<WorkbenchState, 'clipboard' | 'catalog' | 'session' | 'reader' | 'layers' | 'selection' | 'searchForm'> &
  Pick<WorkspaceModel,
    'readingSelection' | 'catalogLabels' | 'views' | 'selectedItems' | 'travel' | 'readingPlan'
  > &
  Pick<EditOperations, 'positionEditor' | 'preview' | 'citations'> &
  Pick<WorkspaceActions,
    'lineOptions' | 'visits' | 'readingActions' | 'writerActions' | 'topicCommands' | 'removal' |
    'availability' | 'canvasCommands' | 'recordEditor' | 'viewNavigation'
  > &
  {readingControls: ReadingControls; children: ReactNode};

export function RecordInspector({
  catalog: {snapshot, panelData},
  session: {ws, projectReadOnly},
  reader: {comparisonBody, previewReading, expandedSummary, setExpandedSummary},
  layers: {layerWorkspaceMode},
  selection: {selectedNodeRenderId},
  clipboard: {branchActivity},
  searchForm: {reveal},
  readingSelection: {readingRecord, singleReader, activeRoute, inspection, observation, partner, selectedPeer},
  catalogLabels: {
    selectedRecord, relationTypes, workspaceCitations, referenceRecordNames, referenceSourceNames,
    selectedAppearances, selectedName
  },
  views: {authoredConfig, availableViews, layerName, readerViews},
  selectedItems: {selectedNodeDisplay},
  travel: {canTravelLayer, routeOptions},
  readingPlan: {temporaryLayers, temporaryLabel},
  positionEditor: {selectionTitle, readingTitle},
  preview: {locateSharedRecord},
  citations: {citationActions},
  lineOptions: {nameOfRole},
  visits: {followLayerRoute, returnToPreviousLayerVisit},
  readingActions: {locateParticipant, openDirectoryRelation, compareWith, locateObservation, inspectRoute},
  writerActions: {readerWrite, writer},
  topicCommands: {showTopicActions, topicTools},
  removal: {optionallyDelete},
  availability: {canReturn, previewTools},
  canvasCommands: {canvasEdits},
  recordEditor: {editSelected},
  viewNavigation: {readInView},
  readingControls: {historyInBar, returnDestination, readingHistory},
  children,
}: Inputs) {
  return (
    <>
      {readingRecord && selectedRecord && (
        <section className="record-selection-actions" aria-label="选中节点操作">
          {singleReader && ws && snapshot && activeRoute && (
            <ReadingConnection
              route={activeRoute}
              originId={selectedRecord.id}
              origin={selectionTitle || '未命名记录'}
              destination={activeRoute.label.slice(activeRoute.prefix.length)}
              snapshot={snapshot}
              types={relationTypes}
              contexts={ws.contexts ?? []}
              presentation={ws.presentation}
              citations={workspaceCitations?.evidence}
              citationError={!!workspaceCitations?.error}
              roleName={nameOfRole}
              recordName={(id) => referenceRecordNames.get(id) ?? '找不到原记录'}
              sourceName={(id) => referenceSourceNames.get(id) ?? '找不到原来源'}
              onBack={inspection.close}
              onTravel={() => followLayerRoute(activeRoute.node, activeRoute.direction)}
              onFocus={locateParticipant}
            />
          )}
          {singleReader && ws && snapshot && observation && authoredConfig && (
            <ReadingObservations
              mode={observation}
              record={selectedRecord}
              partner={partner?.recordId}
              comparisonBody={comparisonBody}
              layerId={selectedNodeDisplay?.layerId}
              onWrite={readerWrite}
              onRelation={openDirectoryRelation}
              onCompare={(id, display) => compareWith(id, nodeDisplayRenderId(ws.view.id, display))}
              onChangePartner={() => inspection.open({kind: 'compare'})}
              snapshot={snapshot}
              config={authoredConfig}
              schema={panelData!.schema}
              presentation={ws.presentation}
              contexts={ws.contexts ?? []}
              citations={workspaceCitations?.evidence}
              labelField={ws.presentation.fieldRoles.label}
              dateField={ws.presentation.fieldRoles.date}
              recordName={(id) => referenceRecordNames.get(id) ?? '未命名记录'}
              sourceName={(id) => referenceSourceNames.get(id) ?? '未命名来源'}
              onClose={inspection.close}
              onHighlight={(id) => inspection.highlight(id && nodeDisplayRenderId(ws.view.id, id))}
              onLocate={locateObservation}
            />
          )}
          {singleReader && ws && snapshot && (
            <RecordReading
              shared={
                layerWorkspaceMode === 'edit' && selectedAppearances > 1
                  ? {
                      count: selectedAppearances,
                      viewId: ws.view.id,
                      views: availableViews,
                      locate: canTravelLayer() ? locateSharedRecord : undefined,
                      deleteAction: showTopicActions && (
                        <button
                          type="button"
                          className="zoom-chip destructive-action"
                          onClick={() =>
                            optionallyDelete(
                              {
                                type: 'record.delete',
                                id: selectedRecord.id,
                                expectedRevision: selectedRecord.revision ?? 0,
                              },
                              selectedName || selectedRecord.id,
                            )
                          }
                        >
                          删除共享记录
                        </button>
                      ),
                    }
                  : undefined
              }
              writer={writer}
              onWrite={readerWrite}
              citations={workspaceCitations?.evidence}
              citationActions={citationActions}
              hidden={!!activeRoute || !!observation}
              record={selectedRecord}
              type={panelData!.recordTypes.get(selectedRecord.typeId)}
              snapshot={snapshot}
              review={{
                field: ws.presentation.fieldRoles.evidenceStatus,
                label: evidenceStatusLabel(selectedRecord.fields[ws.presentation.fieldRoles.evidenceStatus], ws.presentation),
              }}
              title={readingTitle || '未命名记录'}
              displayId={selectedNodeDisplay?.nodeDisplayId}
              layer={selectedNodeDisplay && layerName(selectedNodeDisplay.layerId)}
              visibility={
                layerWorkspaceMode === 'edit' && selectedNodeDisplay && temporaryLayers.has(selectedNodeDisplay.layerId)
                  ? temporaryLabel
                  : undefined
              }
              labelField={ws.presentation.fieldRoles.label}
              dateField={ws.presentation.fieldRoles.date}
              recordName={(id) => referenceRecordNames.get(id) ?? '找不到记录'}
              sourceName={(id) => referenceSourceNames.get(id) ?? '未命名来源'}
              back={!historyInBar && canReturn && <ReadingReturn destination={returnDestination} onTravel={returnToPreviousLayerVisit} />}
              expanded={previewReading && selectedNodeRenderId ? expandedSummary === selectedNodeRenderId : undefined}
              onExpand={
                previewReading && selectedNodeRenderId ? (open) => setExpandedSummary(open ? selectedNodeRenderId : undefined) : undefined
              }
              history={previewTools && readingHistory}
              location={
                showTopicActions &&
                !reveal && (
                  <>
                    {topicTools.location}
                    {selectedNodeDisplay && authoredConfig && (
                      <RemoveDisplayButton blockedBy={branchActivity} onRemove={canvasEdits.remove} />
                    )}
                  </>
                )
              }
              structure={
                showTopicActions &&
                authoredConfig &&
                topicTools.structureActions(
                  <button
                    type="button"
                    className="topic-rename"
                    aria-label="重命名"
                    title="重命名（F2）"
                    aria-keyshortcuts="F2"
                    disabled={!canvasEdits.rename}
                    onClick={canvasEdits.rename}
                  >
                    重命名 <kbd>F2</kbd>
                  </button>,
                )
              }
              tools={
                previewTools && (
                  <>
                    <button type="button" onClick={(e) => inspection.open({kind: 'compare', partner: selectedPeer}, e.currentTarget)}>
                      {selectedPeer ? '比较所选' : '比较'}
                    </button>
                    <button type="button" onClick={(e) => inspection.open({kind: 'time'}, e.currentTarget)}>
                      时间
                    </button>
                    {!projectReadOnly && (
                      <button type="button" className="transfer-edit" onClick={() => editSelected(true)}>
                        转到编辑
                      </button>
                    )}
                  </>
                )
              }
              onEdit={!projectReadOnly && layerWorkspaceMode !== 'preview' ? () => editSelected() : undefined}
              navigation={
                <>
                  {previewTools && (
                    <ReadingLocations
                      key={selectedNodeRenderId}
                      locations={otherLocations(readerViews, ws.view.id)}
                      onTravel={(item) => readInView(item.viewId, item.node.id)}
                    />
                  )}
                  {canTravelLayer() && routeOptions.length > 0 && (
                    <ReadingDestinations
                      options={routeOptions}
                      onTravel={followLayerRoute}
                      currentRecordId={selectedRecord.id}
                      source={
                        previewReading && selectedNodeDisplay
                          ? {
                              view: ws.view,
                              snapshot,
                              displayId: selectedNodeDisplay.nodeDisplayId,
                              labelField: ws.presentation.fieldRoles.label,
                            }
                          : undefined
                      }
                      active={inspection.active}
                      onHighlight={inspection.highlight}
                      onInspect={inspectRoute}
                    />
                  )}
                </>
              }
            />
          )}
          {showTopicActions && topicTools.tools}
          {children}
        </section>
      )}
    </>
  );
}
