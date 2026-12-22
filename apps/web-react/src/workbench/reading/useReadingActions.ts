import {useLayoutEffect, useMemo} from 'react';
import type {AuthoredViewNodeDisplay} from '../../../../../packages/core-model/src/index.js';
import type {Workspace} from '../../workspace';
import {collectRelationEvidence} from '../../RelationDetails';
import {restoreComparison} from '../../comparison-place';
import type {InspectSelection} from '../../InspectPanel';
import {canvasReading, nodeDisplayRenderId, relationDisplayRenderId} from '../../preview-reading';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {ConnectionStyle} from '../layers/useConnectionStyle';
import type {SelectNode} from '../canvas/useSelectNode';
import type {SearchSelection} from '../search/useSearchSelection';

type Inputs =
  Pick<WorkbenchState,
    'session' | 'catalog' | 'selection' | 'research' | 'viewport' | 'reader' | 'lineSelection' | 'layers' |
    'feedback' | 'searchForm' | 'dock'
  > &
  Pick<WorkspaceModel,
    'scene' | 'catalogLabels' | 'selectedItems' | 'views' | 'authoredScene' | 'history' | 'readingSelection' |
    'readingPlan' | 'travel'
  > &
  Pick<EditOperations, 'inspectLine'> &
  {connectionStyle: ConnectionStyle; selectNode: SelectNode; searchSelection: SearchSelection};

export function useReadingActions({
  session: {ws},
  catalog: {snapshot},
  selection: {selectedNodeRenderId, selected},
  research: {context, contextId},
  viewport: {zoom},
  reader: {pendingComparison, previewReading, detailsOpen, comparisonBody, showReadingDock},
  lineSelection: {clearRelationSelection},
  layers: {pendingLayerFocus, pendingLayerReturn},
  feedback: {setNotice},
  searchForm: {setSearch},
  dock: {setDockTab},
  scene: {projection, renderView},
  catalogLabels: {
    selectedRecord, selectedRelation, relationsList, workspaceCitations, selectedName, referenceRecordNames,
    relationTypes
  },
  selectedItems: {selectedNodeDisplay},
  views: {authoredConfig, layerName, viewScopeId},
  authoredScene: {authoredCanvas, versionedCanvas},
  history: {projectService},
  readingSelection: {singleReader, partner, inspection, activeRoute, panel},
  readingPlan: {readingContext, heldPlane, readingSelectedDisplay},
  travel: {canTravelLayer, routeOptions},
  inspectLine: {relationName, openRelationLine},
  connectionStyle: {activeLine},
  selectNode: {selectCanvasRecord},
  searchSelection: {rememberLookupOrigin, chooseSearchDisplay, chooseSearchResult},
}: Inputs) {
  function inspectSelection(): InspectSelection | undefined {
    if (!ws || !snapshot || !projection || (!selectedRecord && !selectedRelation)) return;
    const record = selectedRelation ? undefined : selectedRecord;
    const display =
      record && selectedNodeDisplay
        ? authoredConfig?.nodeDisplays.find((node) => node.id === selectedNodeDisplay.nodeDisplayId)
        : undefined;
    const renderId = activeLine?.renderId ?? (record ? (selectedNodeRenderId ?? `record:${record.id}`) : undefined);
    const layerId = activeLine?.layerId ?? display?.layerId;
    const position = renderId
      ? (authoredCanvas.scene?.positions.get(renderId) ??
        (record && !versionedCanvas.readingOrderOnly ? renderView?.positions[record.id] : undefined))
      : undefined;
    const related = selectedRelation
      ? [selectedRelation]
      : relationsList.filter((relation) => Object.values(relation.roles).some((ids) => ids.includes(record!.id)));
    function relatedUnits(document: NonNullable<Workspace['contexts']>[number]) {
      const memberships = document.memberships.filter((member) =>
        record
          ? member.subject.id === record.id
          : member.provenance.some((ref) => ref.kind === 'relation' && ref.id === selectedRelation?.id),
      );
      return new Set(memberships.map((member) => member.sectionId));
    }
    const contextUnits = context && relatedUnits(context);
    const contextAnchors = context?.anchors.filter(
      (anchor) =>
        anchor.subject.id === record?.id ||
        anchor.relationIds?.includes(selectedRelation?.id ?? '') ||
        contextUnits?.has(anchor.subject.id),
    );
    const anchorIds = contextAnchors?.length
      ? [...new Set(contextAnchors.map((anchor) => anchor.macroRecordId))]
      : (context?.context.macroAnchorIds ?? []);
    const versionedCitations = [...(workspaceCitations?.evidence?.citations.values() ?? [])];
    return {
      name: record ? selectedName : relationName(selectedRelation!.id),
      recordId: record?.id,
      relationId: selectedRelation?.id,
      nodeDisplayId: display?.id,
      displayId: activeLine?.displayId,
      branchId: activeLine?.branchId,
      workspaceId: ws.id,
      viewId: ws.view.id,
      viewLabel: typeof ws.view.label === 'string' && ws.view.label ? ws.view.label : '当前视图',
      graphRevision: snapshot.revision,
      viewRevision: projectService.historyState()?.revision ?? 0,
      projection: {
        level: projection.level ?? '当前尺度',
        contractVersion: authoredConfig?.version,
        visibleNodes: projection.nodes.length,
        visibleRelations: new Set(projection.edges.map((edge) => edge.relationId)).size,
        renderId,
      },
      layout: {
        source:
          versionedCanvas.readingOrderOnly && !position
            ? '聚焦阅读'
            : display?.position
              ? '作者位置覆盖'
              : authoredCanvas.scene
                ? 'ELK'
                : record && ws.view.positions[record.id]
                  ? '视图坐标'
                  : '空间投影布局',
        layer: layerId ? layerName(layerId) : undefined,
        position,
        fixed: display?.fixed,
        warnings: authoredCanvas.scene?.issues,
      },
      context: context
        ? {
            id: context.context.id,
            name: context.context.label,
            version: context.context.version,
            units: context.sections.filter((section) => contextUnits?.has(section.id)).map((section) => section.label),
            anchors: anchorIds.map((id) => ({id, name: referenceRecordNames.get(id) ?? '未命名锚点'})),
          }
        : undefined,
      relatedContexts: ws.contexts
        ?.filter((document) => document.context.id !== contextId && relatedUnits(document).size > 0)
        .map((document) => document.context.label),
      relations: related.map((relation) => {
        const evidence = collectRelationEvidence(
          relation,
          relationTypes.find((type) => type.id === relation.typeId),
          ws.contexts ?? [],
        );
        for (const citation of versionedCitations)
          if (citation.target.kind === 'relation' && citation.target.id === relation.id)
            evidence.sourceIds.add(citation.locator.sourceId);
        const status = relation.fields[ws.presentation.evidencePolicy.relationStatusField];
        return {
          id: relation.id,
          title: relationName(relation.id),
          status: typeof status === 'string' ? status : undefined,
          statusLabel: typeof status === 'string' ? (ws.presentation.evidencePolicy.statusLabels[status] ?? status) : undefined,
          sourceIds: [...evidence.sourceIds],
        };
      }),
      renderer: '3d' as const,
      zoom,
    };
  }
  useLayoutEffect(() => {
    const pending = pendingComparison.current;
    if (!pending || pending.scope !== viewScopeId) return;
    if (!previewReading || !detailsOpen || selectedNodeRenderId !== pending.primary) {
      pendingComparison.current = undefined;
      return;
    }
    if (!singleReader || !ws || pending.primary !== selectedNodeDisplay?.renderId) return;
    const {other} = pending;
    const renderId = nodeDisplayRenderId(ws.view.id, other.displayId);
    if (!partner) {
      inspection.open({kind: 'compare', partner: {recordId: other.recordId, renderId}});
      return;
    }
    pendingComparison.current = undefined;
    if (partner.renderId === renderId && comparisonBody.current) restoreComparison(comparisonBody.current, other);
  }, [viewScopeId, selectedNodeRenderId, selectedNodeDisplay?.renderId, singleReader, !!previewReading, detailsOpen, partner]);
  const previewTarget = inspection.dockTarget ?? activeRoute?.renderId ?? partner?.renderId;
  function compareWith(recordId: string, renderId: string) {
    if (panel?.kind !== 'compare' || recordId === selected) return;
    inspection.open({kind: 'compare', partner: {recordId, renderId}});
  }
  const canvasContext = useMemo(
    () => canvasReading(readingContext, previewTarget, heldPlane),
    [readingContext, previewTarget, heldPlane],
  );
  function inspectRoute(renderId: string, trigger?: HTMLElement) {
    if (!canTravelLayer('reading-selection') || !routeOptions.some((item) => item.renderId === renderId)) return;
    clearRelationSelection();
    if (previewReading) showReadingDock('details', true);
    inspection.open({kind: 'connection', renderId}, trigger);
  }
  // Following a relation participant is an explicit lookup, including when
  // the target occurrence is outside the current focus.
  function readOccurrence(node: AuthoredViewNodeDisplay) {
    if (
      !ws ||
      pendingLayerFocus.current ||
      pendingLayerReturn.current ||
      !canTravelLayer('reading-selection') ||
      !snapshot?.records.has(node.entityId)
    )
      return;
    inspection.reset();
    selectCanvasRecord(node.entityId, nodeDisplayRenderId(ws.view.id, node.id), false, {fromSearch: true});
    showReadingDock('details', true);
  }
  function openDirectoryRelation(id: string, primaryDisplayId = readingSelectedDisplay?.id) {
    const display = authoredConfig?.relationDisplays.find((item) => item.id === id);
    if (!ws || !display || !snapshot?.relations.has(display.relationId) || pendingLayerFocus.current || pendingLayerReturn.current)
      return;
    const branch = previewReading && (display.branches.find((item) => item.nodeDisplayId === primaryDisplayId) ?? display.branches[0]);
    if (branch) {
      const node = authoredConfig?.nodeDisplays.find((n) => n.id === branch.nodeDisplayId && n.layerId === display.layerId);
      if (node) readOccurrence(node);
    }
    const renderId = branch
      ? JSON.stringify(['relation-branch', ws.view.id, display.id, branch.id])
      : relationDisplayRenderId(ws.view.id, display.id);
    openRelationLine(display.relationId, renderId);
  }
  function readParticipant(recordId: string, role: string) {
    if (!authoredConfig || !previewReading || !canTravelLayer('reading-selection')) return;
    const display = authoredConfig.relationDisplays.find((d) => d.id === activeLine?.displayId);
    const branches = display?.branches.filter((item) => item.participantId === recordId) ?? [];
    const inRole = branches.filter((item) => item.role === role);
    const occurrences = new Set((inRole.length ? inRole : branches).map((b) => b.nodeDisplayId));
    const choices = authoredConfig.nodeDisplays.filter((n) => n.entityId === recordId && (!occurrences.size || occurrences.has(n.id)));
    if (choices.length === 1) {
      readOccurrence(choices[0]);
      return;
    }
    if (!choices.length) {
      setNotice('当前视图中没有这条记录。');
      return;
    }
    rememberLookupOrigin();
    setSearch(referenceRecordNames.get(recordId) ?? '');
    setDockTab('search');
    showReadingDock('hierarchy', true);
  }
  function locateObservation(id: string) {
    const node = authoredConfig?.nodeDisplays.find((n) => n.id === id);
    const record = node && snapshot?.records.get(node.entityId);
    if (node && record && canTravelLayer()) {
      inspection.reset();
      chooseSearchDisplay(record, node.id, false);
    }
  }
  function locateParticipant(id: string) {
    const record = snapshot?.records.get(id);
    if (!record || !canTravelLayer()) return;
    inspection.reset();
    if (authoredConfig?.nodeDisplays.filter((node) => node.entityId === id).length === 1) chooseSearchResult(record);
    else {
      rememberLookupOrigin();
      setSearch(referenceRecordNames.get(id) ?? '');
      setDockTab('search');
      if (previewReading) showReadingDock('hierarchy', true);
    }
  }

  return {
    inspectSelection, previewTarget, compareWith, canvasContext, inspectRoute, openDirectoryRelation,
    readParticipant, locateObservation, locateParticipant
  };
}

export type ReadingActions = ReturnType<typeof useReadingActions>;
