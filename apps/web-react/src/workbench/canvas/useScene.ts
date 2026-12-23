import {useEffect, useMemo} from 'react';
import {SemanticProjector, type SemanticConfig} from '../../../../../packages/projection-engine/src/semantic.js';
import type {GraphProjection, ViewDefinition} from '../../../../../packages/core-model/src/index.js';
import {legacyPresentation} from '../../presentation';
import {projectContextAtScale} from '../../../../../packages/context-engine/src/index.js';
import {adjacencyProjection} from '../../../../../packages/projection-engine/src/index.js';
import type {WorkbenchState} from '../useWorkbenchState';
import type {ContextProjection} from '../context/useContextProjection';
import type {CatalogLabels} from '../records/useCatalogLabels';
import type {Views} from '../layers/useViews';
import type {History} from '../project/useHistory';
import type {AuthoredScene} from './useAuthoredScene';

type Inputs =
  Pick<WorkbenchState,
    'session' | 'searchForm' | 'catalog' | 'viewport' | 'selection' | 'research' | 'layers' | 'feedback'
  > &
  {
    contextProjection: ContextProjection; catalogLabels: CatalogLabels; views: Views; history: History;
    authoredScene: AuthoredScene;
  };

export function useScene({
  session: {ws, latestWorkspace},
  searchForm: {reveal},
  catalog: {snapshot},
  viewport: {zoom},
  selection: {selected},
  research: {context, contextPolicy, scopedSection},
  layers: {layerEditorOpen, setInitialLayerPreview, setLayerEditor},
  feedback: {setNotice},
  contextProjection: {sceneGraph, activeContextView},
  catalogLabels: {relationsList},
  views: {authoredView, viewScopeId, authoredConfig},
  history: {projectService},
  authoredScene: {projectRevision},
}: Inputs) {
  const semanticTier = ws?.presentation.fieldRoles.tier,
    semanticScope = ws?.presentation.fieldRoles.scope;
  const projector = useMemo(() => {
    const raw = (ws?.view.semanticProjection as SemanticConfig | undefined) ?? {
      granularityField: legacyPresentation.fieldRoles.tier,
      overviewTiers: ['macro'],
      rules: [{id: 'overview', enterZoom: 0, exitZoom: 0, allowedTiers: ['macro']}],
      portalLinks: {},
    };
    return new SemanticProjector(semanticTier ? {...raw, fieldRoles: {tier: semanticTier, scope: semanticScope || undefined}} : raw);
  }, [ws?.view, semanticTier, semanticScope]);
  // SemanticProjector keeps hysteresis and bundle state. A temporary visit must not change the original.
  const previewProjector = useMemo(() => new SemanticProjector(projector.config), [projector, !!reveal]);
  const authoredGraph = useMemo(() => sceneGraph && {...sceneGraph, level: 'overview'}, [sceneGraph]);
  const projection = useMemo(() => {
    if (!snapshot) return null;
    if (authoredGraph) return authoredGraph;
    // Preserve the mounted canvas during a geometry handoff. Building a
    // full adjacency graph here would synchronously project hidden layers.
    if (authoredConfig) return {nodes:[],edges:[],level:'overview',hiddenCount:snapshot.records.size};
    const options = {zoom, focusIds: [selected], expandedIds: new Set<string>(), viewport: {width: 1200, height: 750}, filters: {}};
    const activeProjector = reveal ? previewProjector : projector;
    let graph: GraphProjection;
    if (ws?.view.semanticProjection === undefined) {
      graph = {
        ...adjacencyProjection.project(snapshot.records, relationsList, {...options, expandedIds: new Set(snapshot.records.keys())}),
        level: 'overview',
        hiddenCount: 0,
      };
    } else {
      graph = activeProjector.project(snapshot.records, relationsList, options);
      if (context && contextPolicy) {
        const state = projectContextAtScale(context, contextPolicy, zoom, selected, activeContextView);
        const members = new Set(state.visibleMembershipIds);
        const ids = new Set(
          graph.nodes.flatMap((node) => {
            const record = node.entityId ? snapshot.records.get(node.entityId) : undefined;
            return record && activeProjector.config.overviewTiers.includes(String(record.fields[activeProjector.config.granularityField]))
              ? [record.id]
              : [];
          }),
        );
        for (const member of context.memberships)
          if (members.has(member.id) && (!scopedSection || member.sectionId === scopedSection.id) && member.subject.kind !== 'claim')
            ids.add(member.subject.id);
        const organized = adjacencyProjection.project(snapshot.records, relationsList, {...options, focusIds: [], expandedIds: ids});
        graph = {...organized, level: graph.level, hiddenCount: snapshot.records.size - ids.size};
      }
    }
    if (!reveal || !snapshot.records.has(reveal.recordId)) return graph;
    const ids = new Set(graph.nodes.flatMap((node) => (node.entityId ? [node.entityId] : [])));
    ids.add(reveal.recordId);
    const expanded = adjacencyProjection.project(snapshot.records, relationsList, {...options, focusIds: [], expandedIds: ids});
    const nodes = new Map([...graph.nodes, ...expanded.nodes].map((node) => [node.renderId, node]));
    return {...graph, nodes: [...nodes.values()], edges: expanded.edges, hiddenCount: Math.max(0, snapshot.records.size - ids.size)};
  }, [
    snapshot,
    relationsList,
    zoom,
    selected,
    projector,
    previewProjector,
    reveal,
    context,
    contextPolicy,
    scopedSection,
    activeContextView,
    ws?.view.semanticProjection,
    authoredGraph, authoredConfig,
  ]);
  const needsInitialLayer = layerEditorOpen && authoredView?.status === 'absent' && !!projection;
  useEffect(() => {
    if (!needsInitialLayer || !ws || !projection || !viewScopeId) {
      setInitialLayerPreview(undefined);
      return;
    }
    let active = true;
    const scope = viewScopeId,
      current = ws;
    void projectService.previewInitialLayer(ws.view.id, JSON.parse(JSON.stringify(projection))).then(
      (result) => {
        if (active && latestWorkspace.current === current) setInitialLayerPreview({...result, scope});
      },
      (error) => {
        if (active) {
          setNotice(error instanceof Error ? error.message : String(error));
          setLayerEditor(undefined);
        }
      },
    );
    return () => {
      active = false;
    };
  }, [needsInitialLayer, viewScopeId, needsInitialLayer ? projectRevision : undefined]);
  const renderView = useMemo(() => {
    if (!ws || !context || !contextPolicy || authoredConfig) return ws?.view;
    const spatial = ws.view.spatial as Record<string, unknown> | undefined;
    const isOverviewRecord = (id: string) =>
      projector.config.overviewTiers.includes(String(snapshot?.records.get(id)?.fields[projector.config.granularityField]));
    const crossScaleAnchors = context.anchors.flatMap((anchor) => {
      const ids =
        anchor.subject.kind === 'section'
          ? context.memberships
              .filter(
                (member) => member.sectionId === anchor.subject.id && member.status !== 'rejected' && member.subject.kind !== 'claim',
              )
              .map((member) => member.subject.id)
          : [anchor.subject.id];
      return ids
        .filter((id) => !isOverviewRecord(id))
        .map((recordId) => ({
          recordId,
          macroRecordId: anchor.macroRecordId,
          weight: anchor.weight ?? 1,
          mappingType: anchor.basis,
          basis: anchor.id,
        }));
    });
    const memberIds = new Set(
      context.memberships
        .filter((member) => member.status !== 'rejected' && member.subject.kind !== 'claim')
        .map((member) => member.subject.id),
    );
    const positions = Object.fromEntries(
      Object.entries(ws.view.positions).filter(([id]) => memberIds.has(id) || isOverviewRecord(id) || id === reveal?.recordId),
    );
    const saved =
      (ws.view.contextLayouts as Record<string, {positions: ViewDefinition['positions']}> | undefined)?.[context.context.id]?.positions ??
      {};
    const local = Object.fromEntries(
      Object.entries(saved).filter(
        ([id, point]) => memberIds.has(id) && !isOverviewRecord(id) && Number.isFinite(point?.x) && Number.isFinite(point?.y),
      ),
    );
    return {
      ...ws.view,
      positions: {...positions, ...local},
      contextPositionIds: Object.keys(local),
      contextMemberIds: [...memberIds],
      crossScaleAnchors,
      spatial: {...spatial, groups: []},
    };
  }, [ws?.view, context, contextPolicy, projector, snapshot, authoredConfig, reveal?.recordId]);

  return {projector, projection, renderView};
}

export type Scene = ReturnType<typeof useScene>;
