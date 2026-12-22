import {displayLabels} from '../../editor-panel-data';
import {useMemo} from 'react';
import type {AuthoredViewNodeDisplay} from '../../../../../packages/core-model/src/index.js';
import {sameValue} from '../../../../../packages/workspace-commands/src/value-equality.js';
import {readExchange} from '../../workspace';
import {disambiguateOptions} from '../../ReferenceSelect';
import {getName, referenceText} from '../../record-labels';
import type {AuthoringLayerContent} from '../../AuthoringLayerList';
import {selectedLayers} from '../../edit-display-focus';
import {similarRecordNames} from '../../record-similarity';
import {readRecordSeparation} from '../../../../../packages/workspace-commands/src/record-separation.js';
import {inspectAuthoredDisplay} from '../../../../../packages/view-engine/src/index.js';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {EditOperations} from '../useEditOperations';
import type {Availability} from '../project/createAvailability';
import type {Compare} from '../records/createCompare';

type Inputs =
  Pick<WorkbenchState, 'catalog' | 'reader' | 'session' | 'selection' | 'live' | 'feedback'> &
  Pick<WorkspaceModel, 'views' | 'catalogLabels' | 'contextProjection'> &
  Pick<EditOperations, 'inspectLine'> &
  {availability: Availability; compare: Compare};

export function useContents({
  catalog: {snapshot},
  reader: {previewReading},
  session: {ws, draftSession, latestWorkspace, currentSession},
  selection: {canvasSelection, canvasSelectionRef, replaceSelection},
  live: {liveQueue},
  feedback: {setNotice},
  views: {authoredConfig, authoringLayer},
  catalogLabels: {referenceRecordNames, relationTypes},
  contextProjection: {sceneGraph},
  inspectLine: {relationName},
  availability: {hasContextRestoreDraft},
  compare: {captureFusionSelection},
}: Inputs) {
  const nodeLabels = useMemo(
    () => displayLabels(authoredConfig?.nodeDisplays ?? [], (id) => referenceRecordNames.get(id) ?? '未命名节点'),
    [authoredConfig, referenceRecordNames],
  );
  const layerContents = useMemo(
    () =>
      new Map<string, AuthoringLayerContent>(
        (authoredConfig?.layers ?? []).map((layer) => [
          layer.id,
          {
            nodes: (authoredConfig?.nodeDisplays ?? [])
              .filter((item) => item.layerId === layer.id)
              .map((item) => ({
                id: item.id,
                label: nodeLabels.get(item.id)!,
              })),
            relations: disambiguateOptions(
              (authoredConfig?.relationDisplays ?? [])
                .filter((item) => item.layerId === layer.id)
                .map((item) => {
                  const rel = snapshot?.relations.get(item.relationId);
                  const name = rel && previewReading && referenceText(rel.fields[ws?.presentation.fieldRoles.label ?? 'name']);
                  return {
                    id: item.id,
                    label: name || relationName(item.relationId),
                    context: item.branches
                      .map((b) => referenceRecordNames.get(b.participantId))
                      .filter(Boolean)
                      .join('、'),
                  };
                }),
            ),
          },
        ]),
      ),
    [authoredConfig, nodeLabels, snapshot, !!previewReading, ws?.presentation, relationTypes, referenceRecordNames],
  );
  const layerRelationSummary = useMemo(() => {
    if (!authoringLayer || !sceneGraph) return;
    // Branches of the same display (including multiple semantics) count together.
    const complete = new Set<string>(),
      partial = new Set<string>();
    for (const edge of sceneGraph.edges)
      if (edge.layerId === authoringLayer.id) {
        (edge.partial ? partial : complete).add(edge.displayId);
      }
    if (partial.size) return `完整 ${complete.size} · 仅部分角色 ${partial.size}`;
  }, [authoringLayer, sceneGraph]);
  const layerSelectionCounts = useMemo(() => selectedLayers(authoredConfig, canvasSelection), [authoredConfig, canvasSelection]);
  const selectionSize = useMemo(() => new Set(canvasSelection.map((item) => item.recordId)).size, [canvasSelection]);
  const similarDisplays = useMemo(() => {
    if (!ws || !snapshot || !authoredConfig || canvasSelection.length !== 1) return [];
    const current = authoredConfig.nodeDisplays.find(
      (node) => node.id === canvasSelection[0]?.nodeDisplayId && node.entityId === canvasSelection[0]?.recordId,
    );
    if (!current) return [];
    const name = getName(snapshot.records.get(current.entityId), ws.presentation).trim().toLocaleLowerCase();
    if (!name) return [];
    let separated: string[][];
    try {
      separated =
        readRecordSeparation(
          (readExchange(ws.exchangeState) as Record<string, unknown> | undefined)?.mailuoRecordSeparation,
          new Set(snapshot.records.keys()),
        ) ?? [];
    } catch {
      return [];
    }
    return authoredConfig.nodeDisplays.filter((node) => {
      if (node.layerId !== current.layerId || node.entityId === current.entityId) return false;
      if (separated.some((pair) => pair.includes(current.entityId) && pair.includes(node.entityId))) return false;
      const other = getName(snapshot.records.get(node.entityId), ws.presentation);
      return similarRecordNames(name, other);
    });
  }, [ws, snapshot, authoredConfig, canvasSelection]);
  const similarGroups = useMemo(() => {
    const groups = new Map<string, typeof similarDisplays>();
    for (const node of similarDisplays) {
      const displays = groups.get(node.entityId);
      if (displays) displays.push(node);
      else groups.set(node.entityId, [node]);
    }
    return Array.from(groups, ([id, displays]) => ({id, displays}));
  }, [similarDisplays]);
  async function chooseSimilarDisplay(node: AuthoredViewNodeDisplay) {
    const first = structuredClone(canvasSelectionRef.current),
      session = draftSession,
      viewId = ws?.view.id;
    await liveQueue.current;
    const current = latestWorkspace.current,
      config = current && inspectAuthoredDisplay(current.view);
    if (
      !viewId ||
      session !== currentSession() ||
      current?.view.id !== viewId ||
      !sameValue(first, canvasSelectionRef.current) ||
      hasContextRestoreDraft(session) ||
      config?.status !== 'authored' ||
      !config.config.nodeDisplays.some((item) => item.id === node.id && item.entityId === node.entityId)
    ) {
      setNotice('项目、选择或输入已变化，请重新选择。');
      return;
    }
    const next = [
      ...first,
      {recordId: node.entityId, nodeDisplayId: node.id, renderId: JSON.stringify(['node-display', viewId, node.id])},
    ];
    if (!captureFusionSelection(next, session, viewId)) {
      setNotice('请选择同一图层中两个不同对象的具体显示。');
      return;
    }
    replaceSelection(next);
  }

  return {
    nodeLabels, layerContents, layerRelationSummary, layerSelectionCounts, selectionSize, similarGroups,
    chooseSimilarDisplay
  };
}
