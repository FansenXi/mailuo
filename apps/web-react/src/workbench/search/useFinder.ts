import {useEffect, useMemo} from 'react';
import type {FieldDefinition, RecordEntity} from '../../../../../packages/core-model/src/index.js';
import {buildSpatialAdapter} from '../../spatial/spatial-adapter';
import {getName, referenceText} from '../../record-labels';
import {matchingRelations} from '../../VisibleRelationFinder';
import {indexSearchDisplays, otherReadingTargets, allSearchTitles, groupSearchResults} from '../../search-displays';
import {searchRecords} from '../../search-fields';
import {projectContextAtScale} from '../../../../../packages/context-engine/src/index.js';
import {scopedReading} from '../../preview-reading';
import {collapsedTopicDisplays} from '../../../../../packages/view-engine/src/topic-hierarchy.js';
import type {WorkbenchState} from '../useWorkbenchState';
import type {WorkspaceModel} from '../useWorkspaceModel';
import type {LineOptions} from '../relations/useLineOptions';

type Inputs =
  Pick<WorkbenchState,
    'searchForm' | 'session' | 'catalog' | 'selection' | 'viewport' | 'reader' | 'research' | 'dock' |
    'transitions' | 'layers'
  > &
  Pick<WorkspaceModel,
    'scene' | 'views' | 'catalogLabels' | 'authoredScene' | 'readingPlan' | 'contextProjection'
  > &
  {lineOptions: LineOptions};

export function useFinder({
  searchForm: {search, reveal, relationsOnly, setRelationsOnly},
  session: {ws},
  catalog: {snapshot},
  selection: {selected},
  viewport: {zoom},
  reader: {previewReading, hierarchyOpen},
  research: {context, contextPolicy, scopedSection},
  dock: {dockTab},
  transitions: {mode},
  layers: {layerEditorOpen},
  scene: {projection, renderView, projector},
  views: {authoredConfig, availableViews},
  catalogLabels: {relationsList, types, empty, referenceRecordNames, referenceSourceNames},
  authoredScene: {
    authoredNodeStyles, canvasSchema, authoredCanvas, revealedTopics, spatialProjectionPending,
    currentSpatialProjection
  },
  readingPlan: {previewReadingPlan},
  contextProjection: {activeContextView},
  lineOptions: {visibleRelationChoices},
}: Inputs) {
  // The 3D adapter can apply an organization view after the graph projection. Inspect that same adapter
  // while searching, so a node dropped by the renderer is never described as present on the canvas.
  const searchAdapters = useMemo(() => {
    if (!search || !ws || !snapshot || !projection || authoredConfig) return undefined;
    const input = {
      view: renderView ?? ws.view,
      graph: projection,
      records: snapshot.records,
      relations: relationsList,
      selectedId: selected,
      level: projection.level ?? 'overview',
      semanticZoom: zoom,
      presentation: ws.presentation,
    };
    try {
      const organization = reveal ? undefined : ws.organization;
      return {
        current: buildSpatialAdapter({...input, organization}),
        unrestricted: organization ? buildSpatialAdapter({...input, organization: undefined}) : undefined,
      };
    } catch {
      return undefined;
    }
  }, [search, ws, snapshot, projection, renderView, relationsList, selected, zoom, reveal, authoredConfig]);
  // In focused reading the projection is only a window on the authored view.
  // A search target outside it becomes the subject of the next projection.
  const searching = !!search.trim();
  const searchIndex = useMemo(
    () =>
      searching && authoredConfig && ws
        ? indexSearchDisplays(authoredConfig, ws.view.id, !!previewReading, authoredNodeStyles?.value?.styles, (id) =>
            getName(snapshot?.records.get(id), ws.presentation),
          )
        : undefined,
    [searching, authoredConfig, ws?.view.id, !!previewReading, authoredNodeStyles, snapshot, ws?.presentation],
  );
  const otherTargets = useMemo(
    () =>
      searching && previewReading && ws && snapshot && canvasSchema
        ? otherReadingTargets(availableViews, ws.view.id, snapshot, canvasSchema, {
            recordName: (id) => getName(snapshot.records.get(id), ws.presentation) || '找不到原记录',
            sourceName: (id) => referenceText(snapshot.sources.get(id)?.title) || '找不到原来源',
          })
        : undefined,
    [searching, !!previewReading, availableViews, ws?.view.id, ws?.presentation, snapshot, canvasSchema],
  );
  const searchTitles = useMemo(() => allSearchTitles(searchIndex, otherTargets), [searchIndex, otherTargets]);
  const searchSceneIds = useMemo(
    () => searchIndex && authoredCanvas.scene && new Set(authoredCanvas.scene.graph.nodes.map((node) => node.renderId)),
    [!!searchIndex, authoredCanvas.scene?.graph],
  );
  const foldedDisplays = useMemo(
    () =>
      searchIndex && authoredConfig && revealedTopics ? collapsedTopicDisplays(authoredConfig.nodeDisplays, revealedTopics) : undefined,
    [authoredConfig, revealedTopics, searchIndex],
  );
  function canLocateDisplay(layerVisible: boolean, renderId: string, displayId: string) {
    return (
      !layerVisible ||
      scopedReading(previewReadingPlan?.scope) ||
      !!foldedDisplays?.has(displayId) ||
      (searchSceneIds?.has(renderId) ?? !!authoredCanvas.scene?.graph.nodes.some((node) => node.renderId === renderId))
    );
  }
  function searchVisibility(record: RecordEntity): {visible: boolean; label: string; layerId?: string; locatable?: boolean} {
    const graphVisible = !!projection?.nodes.some((node) => node.entityId === record.id && node.kind === 'record');
    if (authoredConfig) {
      if (!authoredCanvas.scene) return {visible: false, label: '画布状态尚未就绪', locatable: false};
      if (graphVisible) {
        const savedVisible = authoredConfig.nodeDisplays.some(
          (node) => node.entityId === record.id && authoredConfig.layers.some((layer) => layer.id === node.layerId && layer.visible),
        );
        return {visible: true, label: '已在画布', layerId: savedVisible ? undefined : reveal?.layerId};
      }
      const display = authoredConfig.nodeDisplays.find((node) => node.entityId === record.id);
      if (display && foldedDisplays?.has(display.id)) return {visible: false, label: '在折叠分支中', layerId: display.layerId};
      if (display && previewReadingPlan?.scope === 'layer') return {visible: false, label: '其他图层', layerId: display.layerId};
      if (display && previewReadingPlan?.scope === 'focus') return {visible: false, label: '聚焦范围外', layerId: display.layerId};
      const layer = display && authoredConfig.layers.find((item) => item.id === display.layerId && !item.visible);
      return layer
        ? {visible: false, label: `已隐藏在「${layer.name}」图层`, layerId: layer.id}
        : {visible: false, label: '当前视图没有此对象的显示', locatable: false};
    }
    const spatialNode = searchAdapters?.current.projection.nodes.find((node) => node.entityId === record.id && node.kind === 'record');
    const layer = spatialNode && searchAdapters?.current.projection.layers.find((item) => item.id === spatialNode.layerId);
    if (!searchAdapters) return {visible: false, label: '画布状态尚未就绪'};
    const visible = !!spatialNode && !!layer && layer.weightTarget > 0;
    if (visible) return {visible: true, label: '已在画布'};
    if (context && contextPolicy && ws?.view.semanticProjection !== undefined) {
      const tier = record.fields[projector.config.granularityField];
      if (!projector.config.overviewTiers.includes(String(tier))) {
        const members = context.memberships.filter(
          (member) => member.subject.kind !== 'claim' && member.subject.id === record.id && member.status !== 'rejected',
        );
        if (!members.length) return {visible: false, label: '不在当前专题中'};
        const scoped = scopedSection ? members.filter((member) => member.sectionId === scopedSection.id) : members;
        if (!scoped.length) return {visible: false, label: '不在当前研究单元中'};
        const activeView = context.views.find((view) => view.id === activeContextView);
        const included = activeView
          ? scoped.filter(
              (member) =>
                activeView.visibleSectionIds.includes(member.sectionId) &&
                (!activeView.visibleMembershipIds || activeView.visibleMembershipIds.includes(member.id)),
            )
          : scoped;
        if (!included.length) return {visible: false, label: '已被当前研究视角筛选'};
        const expands = contextPolicy.levels.some(
          (level) =>
            level.minScale > zoom &&
            projectContextAtScale(context, contextPolicy, level.minScale, selected, activeContextView).visibleMembershipIds.some((id) =>
              included.some((member) => member.id === id),
            ),
        );
        if (expands) return {visible: false, label: '当前尺度尚未展开'};
      }
    }
    if (spatialNode && layer?.weightTarget === 0 && spatialNode.semanticLevel >= 2) return {visible: false, label: '当前尺度尚未展开'};
    if (
      graphVisible &&
      !spatialNode &&
      searchAdapters?.unrestricted?.projection.nodes.some((node) => node.kind === 'record' && node.entityId === record.id)
    )
      return {visible: false, label: '已被当前视角筛选'};
    return {visible: false, label: '当前未显示'};
  }
  function visibleTypeName(typeId: string) {
    const type = types.find((item) => item.id === typeId),
      label = type?.label?.trim() || '未命名类型';
    const same = types.filter((item) => (item.label?.trim() || '未命名类型') === label);
    return same.length > 1 ? `${label}（同名类型第 ${same.findIndex((item) => item.id === typeId) + 1} 项）` : label;
  }
  function visibleFieldName(typeId: string, field: FieldDefinition) {
    const label = field.label?.trim() || '未命名字段',
      fields = types.find((item) => item.id === typeId)?.fields ?? [];
    const same = fields.filter((item) => (item.label?.trim() || '未命名字段') === label);
    return same.length > 1 ? `${label}（同名字段第 ${same.findIndex((item) => item.id === field.id) + 1} 项）` : label;
  }
  const finderActive = hierarchyOpen && dockTab === 'search' && mode === 'explore' && !layerEditorOpen && !empty;
  const filterRelations = finderActive && relationsOnly;
  useEffect(() => {
    if (!finderActive) setRelationsOnly(false);
  }, [finderActive]);
  const relationResults =
    finderActive && !spatialProjectionPending && (filterRelations || search.trim())
      ? matchingRelations(visibleRelationChoices(), search)
      : [];
  const {searchMatches, searchFieldHits, searchDisplayHits} = useMemo(
    () => searchRecords(snapshot?.records.values() ?? [], types, search, referenceRecordNames, referenceSourceNames, searchTitles),
    [search, snapshot, types, referenceRecordNames, referenceSourceNames, searchTitles],
  );
  const {displayMatches, otherMatches, undisplayedMatches} = useMemo(
    () => groupSearchResults(searchMatches, searchIndex, otherTargets, searchDisplayHits),
    [searchIndex, searchMatches, otherTargets, searchDisplayHits],
  );
  function searchMatchDetail(record: RecordEntity, name: string) {
    if (searchDisplayHits.has(record.id) || name.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())) return;
    return (
      searchFieldHits
        .get(record.id)
        ?.map((hit) => visibleFieldName(hit.typeId, hit.field))
        .join('、') ?? '主题笔记'
    );
  }
  const searchNodes = currentSpatialProjection?.nodes ?? projection?.nodes;
  const searchMatchRenderIds = useMemo(() => {
    const renderIds = new Set<string>();
    if (!searchMatches.length) return renderIds;
    const matchedRecordIds = new Set(searchMatches.map((record) => record.id));
    for (const node of searchNodes ?? [])
      if (node.kind === 'record' && node.entityId && matchedRecordIds.has(node.entityId)) renderIds.add(node.renderId);
    return renderIds;
  }, [searchMatches, searchNodes]);

  return {
    searchAdapters, searchIndex, searchSceneIds, foldedDisplays, canLocateDisplay, searchVisibility,
    visibleTypeName, visibleFieldName, finderActive, filterRelations, relationResults, searchMatches,
    searchFieldHits, searchDisplayHits, displayMatches, otherMatches, undisplayedMatches, searchMatchDetail,
    searchMatchRenderIds
  };
}

export type Finder = ReturnType<typeof useFinder>;
