import {ReadingHistory, ReadingHistoryEntry} from '../../ReadingHistoryEntry';
import {authoredNodeDisplayName} from '../../AuthoredLayerEditor';
import {layeredReading} from '../../preview-reading';
import {visitsArray} from '../../visit-stack';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {WorkspaceActions} from '../useWorkspaceActions';

type Inputs =
  Pick<WorkbenchState, 'reader' | 'selection' | 'layers'> &
  Pick<WorkspaceModel, 'readingPlan' | 'readingSelection' | 'travel' | 'views' | 'catalogLabels'> &
  Pick<WorkspaceActions, 'availability' | 'visits'>;

export function createReadingControls({
  reader: {previewReading, detailsOpen},
  selection: {selectedNodeRenderId, selected},
  layers: {layerVisits},
  readingPlan: {previewReadingPlan, heldPlane, previousLayerVisit, readingContext},
  readingSelection: {singleReader},
  travel: {nextNode, routeOptions},
  views: {authoringLayer, authoredConfig, viewScopeId, readerViews},
  catalogLabels: {referenceRecordNames},
  availability: {canReturn},
  visits: {returnToVisit},
}: Inputs) {
  const layeredSteps = layeredReading(previewReadingPlan?.scope);
  const historyInBar = !!previewReadingPlan || (previewReading && (previewReading.fromFile || !detailsOpen || !singleReader));
  const nextDestination =
    nextNode &&
    (heldPlane
      ? {
          renderId: selectedNodeRenderId,
          context: authoringLayer?.name,
          prefix: '',
          label: authoredNodeDisplayName(nextNode, authoredConfig!.nodeDisplays, (id) => referenceRecordNames.get(id) ?? '未命名记录'),
        }
      : routeOptions.find((item) => item.node.id === nextNode.id && item.direction === 'enter'));
  const originName = previousLayerVisit && referenceRecordNames.get(previousLayerVisit.recordId);
  const originView =
    previousLayerVisit && previousLayerVisit.viewScope !== viewScopeId
      ? readerViews.find((view) => view.id === previousLayerVisit.viewId)?.label
      : undefined;
  const originPrefix = [originView, previousLayerVisit?.location].filter(Boolean).join(' · ');
  const returnDestination =
    previousLayerVisit && canReturn
      ? {
          renderId: readingContext?.upRenderId,
          // The same record can have different occurrences. Name the view when
          // leaving this one, or the layer when the record alone is ambiguous.
          context: originView ?? (previousLayerVisit.recordId === selected || !originName ? previousLayerVisit.location : undefined),
          label: (originPrefix ? originPrefix + ' · ' : '') + (originName || '总览'),
          prefix: originPrefix ? originPrefix + ' · ' : '',
        }
      : undefined;
  const readingHistory = previewReading && canReturn && layerVisits.length > 1 && (
    <ReadingHistory key={layerVisits.length} count={layerVisits.length}>
      {() =>
        visitsArray(layerVisits)
          .map((visit, i) => (
            <ReadingHistoryEntry
              key={i}
              index={i + 1}
              label={referenceRecordNames.get(visit.recordId) ?? '总览'}
              view={readerViews.find((v) => v.id === visit.viewId)?.label ?? ''}
              layer={visit.location ?? ''}
              onReturn={() => returnToVisit(i)}
            />
          ))
          .reverse()
      }
    </ReadingHistory>
  );

  return {layeredSteps, historyInBar, nextDestination, returnDestination, readingHistory};
}

export type ReadingControls = ReturnType<typeof createReadingControls>;
